import cron from "node-cron";
import { runAdminMfaRetentionIfDue } from "../services/adminMfaRetentionRuntime.js";

cron.schedule("15 3 * * *", () => { void runAdminMfaRetentionIfDue(); });
