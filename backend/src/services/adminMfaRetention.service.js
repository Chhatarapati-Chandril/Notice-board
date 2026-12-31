// The retention job retains no secret material past its useful lifetime.
// Audit events contain only account ID, event name and timestamp.
export const ADMIN_MFA_AUDIT_RETENTION_DAYS = 90;
export const purgeExpiredAdminMfaState = async db => {
  await db.query("DELETE FROM admin_mfa_challenges WHERE expires_at < now()-interval '1 day'");
  await db.query("DELETE FROM admin_mfa_enrollments WHERE expires_at < now()-interval '1 day'");
  await db.query("DELETE FROM admin_mfa_attempts WHERE window_started_at < now()-interval '1 day'");
  await db.query("DELETE FROM admin_mfa_recovery_codes WHERE used_at < now()-interval '1 day'");
  await db.query("DELETE FROM admin_mfa_events WHERE occurred_at < now()-($1::integer*interval '1 day')",
    [ADMIN_MFA_AUDIT_RETENTION_DAYS]);
};

const DAY_MS = 24 * 60 * 60 * 1000;
const DAILY_SCHEDULER_TOLERANCE_MS = 60 * 1000;
const RETRY_MS = 60 * 60 * 1000;

// Scheduled and catch-up triggers share one process-local runner. No timers
// or requests are created to keep a free-tier host awake.
export const createAdminMfaRetentionRunner = ({ db, purge = purgeExpiredAdminMfaState, now = Date.now, onError = () => {} }) => {
  let nextAttempt = 0;
  let inFlight = null;
  return function runIfDue() {
    if (inFlight) return inFlight;
    if (now() < nextAttempt) return Promise.resolve(false);
    const startedAt = now();
    nextAttempt = startedAt + RETRY_MS;
    inFlight = Promise.resolve()
      .then(() => purge(db))
      // Base the next sweep on start time, allowing modest cron jitter so a
      // slow prior cleanup does not inadvertently skip the next daily wake.
      .then(() => { nextAttempt = startedAt + DAY_MS - DAILY_SCHEDULER_TOLERANCE_MS; return true; })
      .catch(() => { nextAttempt = now() + RETRY_MS; onError(); return false; })
      .finally(() => { inFlight = null; });
    return inFlight;
  };
};
