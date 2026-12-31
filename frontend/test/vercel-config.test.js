import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { Buffer } from "node:buffer";

const config = JSON.parse(readFileSync(new URL("../vercel.json", import.meta.url), "utf8"));

test("Vercel builds the Vite frontend using the committed lockfile", () => {
  assert.equal(config.framework, "vite");
  assert.equal(config.installCommand, "npm ci");
  assert.equal(config.buildCommand, "npm run build");
  assert.equal(config.outputDirectory, "dist");
});

test("the API rewrite precedes the SPA fallback and preserves the API path", () => {
  const api = config.rewrites.findIndex((route) => route.source === "/api/:path*");
  const spa = config.rewrites.findIndex((route) => route.destination === "/index.html");
  assert.ok(api >= 0 && spa > api);
  const destination = new URL(config.rewrites[api].destination);
  assert.equal(destination.protocol, "https:");
  assert.equal(destination.pathname, config.rewrites[api].source);
  assert.equal(destination.username, "");
  assert.equal(destination.password, "");
  assert.equal(destination.search, "");
  assert.equal(destination.hash, "");
  assert.equal(config.rewrites[spa].source, "/(.*)");
});

test("API responses are never cached by the frontend deployment", () => {
  const api = config.headers.find((route) => route.source === "/api/:path*");
  assert.ok(api);
  const headers = new Map(api.headers.map(({ key, value }) => [key.toLowerCase(), value.toLowerCase()]));
  assert.equal(headers.get("x-vercel-enable-rewrite-caching"), "0");
  for (const header of ["cache-control", "cdn-cache-control", "vercel-cdn-cache-control"]) {
    assert.equal(headers.get(header), "no-store");
  }
});

test("frontend responses retain conservative browser security defaults", () => {
  const defaults = config.headers[0];
  assert.equal(defaults.source, "/(.*)");
  const headers = new Map(defaults.headers.map(({ key, value }) => [key.toLowerCase(), value]));
  assert.equal(headers.get("x-content-type-options"), "nosniff");
  assert.equal(headers.get("referrer-policy"), "strict-origin-when-cross-origin");
  assert.equal(headers.get("permissions-policy"), "camera=(), microphone=(), geolocation=()");
});

test("the old email header URL rewrites to one canonical PNG before the SPA fallback", () => {
  const legacy = config.rewrites.findIndex((route) => route.source === "/institute-masthead-review.png");
  const spa = config.rewrites.findIndex((route) => route.destination === "/index.html");
  assert.ok(legacy >= 0 && legacy < spa);
  assert.equal(config.rewrites[legacy].destination, "/assets/institute-header.png");
  const image = readFileSync(new URL("../public/assets/institute-header.png", import.meta.url));
  assert.deepEqual(image.subarray(0, 8), Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));
  assert.equal(existsSync(new URL("../public/institute-masthead-review.png", import.meta.url)), false);
});
