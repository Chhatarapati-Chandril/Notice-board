// Test-only fixture. Never accepts a remote or previously initialized database.
import assert from "node:assert/strict";
import { seedPublisherAccounts } from "./publisher-browser-seed.js";
import { randomBytes } from "node:crypto";
import { readFile } from "node:fs/promises";
const dsn = new URL(process.env.TEST_DATABASE_URL);
assert.ok(
  ["localhost", "127.0.0.1", "[::1]"].includes(dsn.hostname) &&
    dsn.pathname === "/noticeboard_browser",
  "Use a fresh localhost database named noticeboard_browser",
);
assert.equal(
  process.env.NODE_ENV,
  "test",
  "This fixture is never a production entry point",
);
process.env.DATABASE_URL = dsn.href;
for (const key of [
  "ACCESS_TOKEN_SECRET",
  "REFRESH_TOKEN_SECRET",
  "PASSWORD_RESET_TOKEN_SECRET",
  "ADMIN_LOGIN_SECRET",
])
  process.env[key] = randomBytes(32).toString("hex");
Object.assign(process.env, {
  ACCESS_TOKEN_EXPIRY: "15m",
  REFRESH_TOKEN_EXPIRY: "7d",
  REFRESH_TOKEN_EXPIRY_DAYS: "7",
  BREVO_API_KEY: "unused-test-fixture",
  ADMIN_MFA_ENROLLMENT_ENABLED:"true",
  ADMIN_MFA_CURRENT_KEY:"synthetic-browser",
  ADMIN_MFA_KEYS_JSON:JSON.stringify({"synthetic-browser":randomBytes(32).toString("hex")}),
});
const { default: pool } = await import("../src/db/db.js");
const {
  rows: [{ count }],
} = await pool.query(
  "SELECT count(*)::int AS count FROM information_schema.tables WHERE table_schema='public' AND table_type='BASE TABLE'",
);
assert.equal(count, 0, "Refusing to change an initialized database.");
await pool.query(
  await readFile(new URL("../sql/schema.sql", import.meta.url), "utf8"),
);
await pool.query(
  await readFile(new URL("../sql/seed.sql", import.meta.url), "utf8"),
);
await seedPublisherAccounts(pool);
const {
  rows: [cat],
} = await pool.query("SELECT id FROM notice_categories WHERE name='Academics'");
const {
  rows: [admin],
} = await pool.query(
  "INSERT INTO admins(email,password_hash) VALUES('fixture@example.invalid','not-a-valid-login-hash') RETURNING id",
);
for (const [title, audience, age] of [
  ["Visitor reading-room hours", "PUBLIC", 0],
  ["Archived public circular", "PUBLIC", 45],
  ["Student-only course notice", "STUDENTS", 0],
  ["Professor-only review meeting", "PROFESSORS", 0],
]) {
  await pool.query(
    "INSERT INTO notices(title,content,audience,notice_category_id,posted_by,created_at) VALUES($1,$2,$3,$4,$5,now()-($6::int * INTERVAL '1 day'))",
    [
      title,
      "Synthetic announcement for browser verification.",
      audience,
      cat.id,
      admin.id,
      age,
    ],
  );
}
const { default: app } = await import("../src/app.js");
const server = app.listen(4488, "127.0.0.1");
const stop = () =>
  server.close(async () => {
    await pool.end();
    process.exit(0);
  });
process.on("SIGTERM", stop);
process.on("SIGINT", stop);
