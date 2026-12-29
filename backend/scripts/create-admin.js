import "dotenv/config";
import pg from "pg";
import bcrypt from "bcrypt";
import normalizeEmail from "../src/validators/email.rule.js";
import isValidPassword from "../src/validators/password.rule.js";
import { BCRYPT_SALT_ROUNDS } from "../src/constants.js";

const email = normalizeEmail(process.env.NOTICE_ADMIN_EMAIL);
const password = process.env.NOTICE_ADMIN_PASSWORD;
const connectionString = process.env.DIRECT_DATABASE_URL || process.env.DATABASE_URL;

if (!connectionString || !email || !isValidPassword(password) || password.length < 12) {
  throw new Error("Set DATABASE_URL, a valid NOTICE_ADMIN_EMAIL, and NOTICE_ADMIN_PASSWORD (12+ characters)");
}
const client = new pg.Client({ connectionString, connectionTimeoutMillis: 15000 });
try {
  await client.connect();
  const passwordHash = await bcrypt.hash(password, BCRYPT_SALT_ROUNDS);
  await client.query("INSERT INTO admins (email, password_hash) VALUES ($1, $2)", [email, passwordHash]);
  console.log("Admin account created.");
} finally {
  await client.end();
}
