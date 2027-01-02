import pool from "../db/db.js";
import { createAdminMfaRetentionRunner } from "./adminMfaRetention.service.js";

export const runAdminMfaRetentionIfDue = createAdminMfaRetentionRunner({
  db: pool,
  onError: () => console.error("Administrator authenticator retention cleanup failed"),
});
