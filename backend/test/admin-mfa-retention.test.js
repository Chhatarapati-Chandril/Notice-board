import test from "node:test";
import assert from "node:assert/strict";
import { createAdminMfaRetentionRunner } from "../src/services/adminMfaRetention.service.js";

test("retention catches up on startup or legitimate resume, without overlapping or repeated cleanup", async () => {
  let clock = 1000, calls = 0, release;
  const db = {};
  const runner = createAdminMfaRetentionRunner({ db, now: () => clock, purge: async received => {
    assert.equal(received, db);
    calls++;
    await new Promise(resolve => { release = resolve; });
  } });
  const startup = runner();
  const simultaneous = runner();
  assert.equal(startup, simultaneous);
  await Promise.resolve();
  assert.equal(calls, 1);
  clock += 2000; // A cleanup can finish after its scheduled start.
  release();
  assert.equal(await startup, true);
  assert.equal(await runner(), false);
  clock += 24 * 60 * 60 * 1000 - 2001; // Next schedule arrives with slight jitter.
  const resumed = runner();
  await Promise.resolve();
  assert.equal(calls, 2);
  release();
  assert.equal(await resumed, true);
});

test("retention failures are contained and retry only after bounded backoff", async () => {
  let clock = 1000, calls = 0, failures = 0;
  const runner = createAdminMfaRetentionRunner({ db: {}, now: () => clock,
    purge: async () => { calls++; if (calls === 1) throw new Error("synthetic failure"); },
    onError: () => { failures++; },
  });
  assert.equal(await runner(), false);
  assert.equal(failures, 1);
  assert.equal(await runner(), false);
  assert.equal(calls, 1);
  clock += 60 * 60 * 1000;
  assert.equal(await runner(), true);
  assert.equal(calls, 2);
});
