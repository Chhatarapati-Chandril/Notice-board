// Imported only by the disposable browser fixture, never by application startup.
import assert from "node:assert/strict";
import bcrypt from "bcrypt";

export const staffFixture = Object.freeze({
  admin: "browser.publisher@iiitsonepat.ac.in",
  mfaAdmin: "mfa.browser.publisher@iiitsonepat.ac.in",
  professor: "browser.faculty@iiitsonepat.ac.in",
  student: "00009942",
  password: "synthetic-browser-password",
  challenge: "local-browser-publisher-only",
});

export async function seedPublisherAccounts(pool) {
  const url = new URL(process.env.DATABASE_URL);
  assert.equal(process.env.NODE_ENV, "test");
  assert.ok(["localhost", "127.0.0.1", "[::1]"].includes(url.hostname));
  assert.equal(url.pathname, "/noticeboard_browser");
  const result = await pool.query("SELECT current_database() AS db");
  assert.equal(result.rows[0].db, "noticeboard_browser");
  process.env.ADMIN_LOGIN_SECRET = staffFixture.challenge;
  const hash = await bcrypt.hash(staffFixture.password, 4);
  await pool.query("INSERT INTO admins(email,password_hash) VALUES($1,$2)", [
    staffFixture.admin,
    hash,
  ]);
  await pool.query("INSERT INTO admins(email,password_hash) VALUES($1,$2)", [staffFixture.mfaAdmin,hash]);
  await pool.query(
    "INSERT INTO students(roll_no,password_hash) VALUES($1,$2)",
    [staffFixture.student, hash],
  );
  await pool.query(
    "INSERT INTO professors(email,password_hash) VALUES($1,$2)",
    [staffFixture.professor, hash],
  );
}
