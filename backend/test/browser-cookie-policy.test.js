import test from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";

for (const [mode, secure, sameSite] of [
  ["production", true, "None"],
  ["development", false, "Lax"],
  ["test", false, "Lax"],
]) {
  test(`session cookies: ${mode} keeps HttpOnly and a browser-accepted SameSite/Secure pair`, () => {
    // Isolate each module evaluation; never change the environment of concurrent tests.
    const moduleUrl = new URL("../src/constants.js", import.meta.url).href;
    const code = `import {cookieOptions} from ${JSON.stringify(moduleUrl)}; console.log(JSON.stringify(cookieOptions))`;
    const options = JSON.parse(
      execFileSync(process.execPath, ["--input-type=module", "--eval", code], {
        env: { ...process.env, NODE_ENV: mode },
        encoding: "utf8",
      }),
    );
    assert.deepEqual(options, { httpOnly: true, secure, sameSite });
  });
}
