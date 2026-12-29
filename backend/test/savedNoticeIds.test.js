import assert from "node:assert/strict";
import test from "node:test";
import { MAX_SAVED_NOTICE_IDS, parseSavedNoticeIds } from "../src/validators/savedNoticeIds.js";

test("saved IDs preserve first occurrence and fit the PostgreSQL identity column", () => {
  assert.deepEqual(parseSavedNoticeIds("2147483647,2,2,1"), [2147483647, 2, 1]);
  const atLimit = Array.from({length: MAX_SAVED_NOTICE_IDS}, (_, i) => i + 1);
  assert.deepEqual(parseSavedNoticeIds(atLimit.join(",")), atLimit);
});

test("saved IDs reject malformed input and bound the raw batch before deduplication", () => {
  for (const invalid of [undefined, "", [], {}, ["1", "2"], "0", "-1", "1e2", "1.5", "1,,2",
    "2147483648", "1,null", " 2", Array(MAX_SAVED_NOTICE_IDS + 1).fill("1").join(",")]) {
    assert.throws(() => parseSavedNoticeIds(invalid), {statusCode: 400});
  }
});
