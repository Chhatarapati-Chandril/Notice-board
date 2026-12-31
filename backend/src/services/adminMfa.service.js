import bcrypt from "bcrypt";
import pool from "../db/db.js";
import ApiError from "../utils/ApiError.js";
import { issueTokens } from "./auth.service.js";
import { verifyAdminSecret } from "./adminSecret.service.js";
import { BCRYPT_SALT_ROUNDS } from "../constants.js";
import { runAdminMfaRetentionIfDue } from "./adminMfaRetentionRuntime.js";
import { challengeDigest, makeChallenge, makeRecoveryCode, matchesRecoveryCode,
  makeAuthenticator, encryptMfaSecret, decryptMfaSecret, verifyAuthenticator } from "./adminMfaCrypto.service.js";

const LIMIT = 5;
const failure = (statusCode, message, code) => {
  const error = new ApiError(statusCode, message);
  if (code) error.code = code;
  return { failure: error };
};
const invalid = () => failure(401, "Verification was unsuccessful. Check your code and try again.", "MFA_VERIFICATION_FAILED");
const expiredTicket = () => failure(401, "Verification has expired or ended. Restart sign-in.", "MFA_CHALLENGE_EXPIRED");
const expiredSetup = () => failure(401, "Authenticator setup has expired or ended. Restart setup.", "MFA_SETUP_EXPIRED");
const sessionEnded = () => failure(401, "Session ended. Sign in again.", "SESSION_EXPIRED");
const limited = () => failure(429, "Too many verification attempts. Try again later.", "MFA_RATE_LIMITED");
const rejectFailure = result => { if (result.failure) throw result.failure; return result; };
const atomic = async work => {
  const db = await pool.connect();
  try {
    await db.query("BEGIN");
    const result = await work(db);
    await db.query("COMMIT");
    return result;
  } catch (error) { await db.query("ROLLBACK"); throw error; }
  finally { db.release(); }
};
const lockAdmin = async (db, value, byEmail = false) => {
  // All MFA state changes acquire the same administrator row first.
  const where = byEmail ? "LOWER(email)=LOWER($1)" : "id=$1";
  return (await db.query("SELECT id,email,password_hash,is_active,auth_version FROM admins WHERE " + where + " FOR UPDATE", [value])).rows[0];
};
const factorFor = async (db, id) => (await db.query("SELECT * FROM admin_mfa_factors WHERE admin_id=$1", [id])).rows[0];
const event = (db, id, name) => db.query("INSERT INTO admin_mfa_events(admin_id,event) VALUES($1,$2)", [id,name]);
const hasBudget = async (db,id) => {
  const {rows} = await db.query("SELECT failures FROM admin_mfa_attempts WHERE admin_id=$1 AND window_started_at > now()-interval '15 minutes'", [id]);
  return !rows[0] || rows[0].failures < LIMIT;
};
const recordFailure = async (db,id) => {
  await db.query(`INSERT INTO admin_mfa_attempts(admin_id,window_started_at,failures)
    VALUES ($1,now(),1) ON CONFLICT(admin_id) DO UPDATE SET
    failures=CASE WHEN admin_mfa_attempts.window_started_at <= now()-interval '15 minutes' THEN 1 ELSE admin_mfa_attempts.failures+1 END,
    window_started_at=CASE WHEN admin_mfa_attempts.window_started_at <= now()-interval '15 minutes' THEN now() ELSE admin_mfa_attempts.window_started_at END`, [id]);
  await event(db,id,"verification-failed");
};
const resetBudget = (db,id) => db.query("DELETE FROM admin_mfa_attempts WHERE admin_id=$1",[id]);
const validSession = (admin, enrolled, claims) =>
  !!admin?.is_active && (claims.adminVersion ?? 0) === admin.auth_version &&
  (enrolled ? claims.adminMethod === "totp" && Number.isInteger(claims.adminVersion)
    : process.env.ADMIN_MFA_REQUIRED !== "true" && (claims.adminMethod === "legacy" || claims.adminMethod === undefined));
const sessionClaims = (admin, enrolled) => ({adminVersion:admin.auth_version,adminMethod:enrolled?"totp":"legacy"});
const mint = async (db,admin,enrolled) => ({
  ...(await issueTokens({userId:admin.id,role:"ADMIN",adminSession:sessionClaims(admin,enrolled),db})),
  userId:admin.id,role:"ADMIN",
});
export const assertAdminSession = async claims => {
  const {rows} = await pool.query(`SELECT a.id,a.is_active,a.auth_version,
    EXISTS(SELECT 1 FROM admin_mfa_factors f WHERE f.admin_id=a.id) AS enrolled
    FROM admins a WHERE a.id=$1`,[claims.userId]);
  if (!validSession(rows[0],rows[0]?.enrolled,claims)) throw sessionEnded().failure;
  // Catch up after a legitimate DB-backed administrator request. Tests invoke
  // the retention runner explicitly; production health probes never trigger it.
  if (process.env.NODE_ENV !== "test") void runAdminMfaRetentionIfDue();
};
const validateAuthenticated = (admin,factor,claims) => validSession(admin,!!factor,{adminVersion:claims.adminVersion,adminMethod:claims.adminMethod});
const createTicket = async(db,admin,purpose) => {
  const ticket = makeChallenge();
  await db.query("DELETE FROM admin_mfa_challenges WHERE admin_id=$1 AND expires_at < now()-interval '1 day'",[admin.id]);
  const {rows:[row]} = await db.query(`INSERT INTO admin_mfa_challenges(digest,admin_id,auth_version,purpose,expires_at)
    VALUES($1,$2,$3,$4,now()+interval '5 minutes') RETURNING expires_at`,[ticket.digest,admin.id,admin.auth_version,purpose]);
  return { value:ticket.value, expiresAt:row.expires_at.toISOString() };
};
const ticketAdmin = async(db,digest) => {
  if (!digest) return null;
  const {rows} = await db.query("SELECT admin_id FROM admin_mfa_challenges WHERE digest=$1",[digest]);
  return rows[0] ? lockAdmin(db,rows[0].admin_id) : null;
};
const ticketFor = async(db,digest,admin,purpose) => {
  if (!digest || !admin?.is_active) return null;
  const {rows} = await db.query(`SELECT * FROM admin_mfa_challenges WHERE digest=$1 AND admin_id=$2
    AND auth_version=$3 AND purpose=$4 AND consumed_at IS NULL AND expires_at>now() AND attempts<$5 FOR UPDATE`,
    [digest,admin.id,admin.auth_version,purpose,LIMIT]);
  return rows[0] || null;
};
const failTicket = async(db,digest,id) => {
  await db.query("UPDATE admin_mfa_challenges SET attempts=attempts+1 WHERE digest=$1",[digest]);
  await recordFailure(db,id);
  return invalid();
};
const consumeTicket = (db,digest) => db.query("UPDATE admin_mfa_challenges SET consumed_at=now() WHERE digest=$1",[digest]);

export const beginAdminLogin = async ({email,password,admin_secret}) => rejectFailure(await atomic(async db => {
  const admin = await lockAdmin(db,email,true);
  if (!admin?.is_active) return failure(401,"Invalid credentials");
  if (typeof password !== "string" || !await bcrypt.compare(password,admin.password_hash)) return failure(401,"Invalid credentials");
  const factor = await factorFor(db,admin.id);
  if (!factor) {
    if (process.env.ADMIN_MFA_REQUIRED === "true") return failure(403,"Authenticator enrollment is required. Contact the authorized administrator.");
    verifyAdminSecret(admin_secret);
    return mint(db,admin,false);
  }
  // A valid password gives only a purpose-bound challenge, never a session.
  if (!await hasBudget(db,admin.id)) return limited();
  const ticket=await createTicket(db,admin,"login");
  return {mfaRequired:true,challenge:ticket.value,challengeExpiresAt:ticket.expiresAt};
}));

export const verifyAdminLogin = async ({challenge,code,recoveryCode}) => rejectFailure(await atomic(async db => {
  const digest=challengeDigest(challenge), admin=await ticketAdmin(db,digest);
  if (!await ticketFor(db,digest,admin,"login")) return expiredTicket();
  if (!await hasBudget(db,admin.id)) return limited();
  const factor=await factorFor(db,admin.id);
  if (!factor) return expiredTicket();
  if (recoveryCode !== undefined) {
    if (code !== undefined) return invalid();
    const {rows}=await db.query("SELECT id,salt,digest FROM admin_mfa_recovery_codes WHERE admin_id=$1 AND used_at IS NULL ORDER BY id",[admin.id]);
    const match=rows.find(row=>matchesRecoveryCode(recoveryCode,row));
    if (!match) return failTicket(db,digest,admin.id);
    await db.query("UPDATE admin_mfa_recovery_codes SET used_at=now() WHERE id=$1 AND used_at IS NULL",[match.id]);
    await consumeTicket(db,digest);
    await resetBudget(db,admin.id);
    await event(db,admin.id,"recovery-start");
    const ticket=await createTicket(db,admin,"replacement");
    return {replacementRequired:true,recoveryTicket:ticket.value,recoveryExpiresAt:ticket.expiresAt};
  }
  const step=await verifyAuthenticator(decryptMfaSecret(admin.id,"factor",factor),code,factor.last_step);
  if (step === null) return failTicket(db,digest,admin.id);
  await db.query("UPDATE admin_mfa_factors SET last_step=$2 WHERE admin_id=$1",[admin.id,step]);
  await consumeTicket(db,digest);
  await resetBudget(db,admin.id);
  await event(db,admin.id,"login-success");
  return mint(db,admin,true);
}));

export const adminMfaStatus = async user => {
  const {rows}=await pool.query("SELECT EXISTS(SELECT 1 FROM admin_mfa_factors WHERE admin_id=$1) AS enrolled",[user.id]);
  return { enrolled:rows[0].enrolled, enrollmentEnabled:process.env.ADMIN_MFA_ENROLLMENT_ENABLED==="true" };
};
const startSetup = async(db,admin,replacementDigest=null,replacementExpiresAt=null) => {
  const {secret,qr}=await makeAuthenticator(admin.email);
  const encrypted=encryptMfaSecret(admin.id,"enrollment",secret);
  const token=makeChallenge();
  const {rows:[row]}=await db.query(`INSERT INTO admin_mfa_enrollments(admin_id,auth_version,token_digest,replacement_digest,key_id,nonce,ciphertext,tag,expires_at)
    VALUES($1,$2,$3,$4,$5,$6,$7,$8,LEAST(now()+interval '5 minutes',COALESCE($9::timestamptz,now()+interval '5 minutes')))
    ON CONFLICT(admin_id) DO UPDATE SET auth_version=excluded.auth_version,token_digest=excluded.token_digest,
    replacement_digest=excluded.replacement_digest,key_id=excluded.key_id,nonce=excluded.nonce,ciphertext=excluded.ciphertext,
    tag=excluded.tag,expires_at=excluded.expires_at,attempts=0 RETURNING expires_at`,
    [admin.id,admin.auth_version,token.digest,replacementDigest,encrypted.key_id,encrypted.nonce,encrypted.ciphertext,encrypted.tag,replacementExpiresAt]);
  await event(db,admin.id,"enrollment-start");
  return { enrollmentToken:token.value,qr,manualKey:secret,expiresAt:row.expires_at.toISOString() };
};
export const startAdminEnrollment = async(user,password) => rejectFailure(await atomic(async db => {
  const admin=await lockAdmin(db,user.id),factor=admin && await factorFor(db,admin.id);
  if (!validateAuthenticated(admin,factor,user)) return sessionEnded();
  if (factor) return failure(409,"An authenticator is already configured.");
  if (process.env.ADMIN_MFA_ENROLLMENT_ENABLED!=="true") return failure(503,"Authenticator setup is not available.");
  if (!await hasBudget(db,admin.id)) return limited();
  if (typeof password!=="string" || !await bcrypt.compare(password,admin.password_hash)) {
    await recordFailure(db,admin.id); return invalid();
  }
  return startSetup(db,admin);
}));
export const startReplacement = async(recoveryTicket) => rejectFailure(await atomic(async db => {
  const digest=challengeDigest(recoveryTicket),admin=await ticketAdmin(db,digest);
  const ticket=await ticketFor(db,digest,admin,"replacement");
  if (!ticket || !await factorFor(db,admin.id)) return expiredTicket();
  if (!await hasBudget(db,admin.id)) return limited();
  return startSetup(db,admin,digest,ticket.expires_at);
}));

const replaceRecoveryCodes = async(db,adminId) => {
  await db.query("DELETE FROM admin_mfa_recovery_codes WHERE admin_id=$1",[adminId]);
  const codes=Array.from({length:10},makeRecoveryCode);
  for(const item of codes) await db.query("INSERT INTO admin_mfa_recovery_codes(admin_id,salt,digest) VALUES($1,$2,$3)",[adminId,item.salt,item.digest]);
  return codes.map(item=>item.value);
};

const completeSetup = async(db,admin,token,code,replacementDigest=null) => {
  const digest=challengeDigest(token);
  if (!digest) return expiredSetup();
  const {rows}=await db.query(`SELECT * FROM admin_mfa_enrollments WHERE admin_id=$1 AND auth_version=$2
    AND token_digest=$3 AND replacement_digest IS NOT DISTINCT FROM $4::bytea AND expires_at>now() AND attempts<$5 FOR UPDATE`,
    [admin.id,admin.auth_version,digest,replacementDigest,LIMIT]);
  const pending=rows[0];
  if (!pending) return expiredSetup();
  if (!await hasBudget(db,admin.id)) return limited();
  const secret=decryptMfaSecret(admin.id,"enrollment",pending);
  const step=await verifyAuthenticator(secret,code,null);
  if (step===null) {
    await db.query("UPDATE admin_mfa_enrollments SET attempts=attempts+1 WHERE admin_id=$1",[admin.id]);
    await recordFailure(db,admin.id); return invalid();
  }
  const encrypted=encryptMfaSecret(admin.id,"factor",secret);
  await db.query(`INSERT INTO admin_mfa_factors(admin_id,key_id,nonce,ciphertext,tag,last_step)
    VALUES($1,$2,$3,$4,$5,$6) ON CONFLICT(admin_id) DO UPDATE SET key_id=excluded.key_id,nonce=excluded.nonce,
    ciphertext=excluded.ciphertext,tag=excluded.tag,last_step=excluded.last_step,enrolled_at=now()`,
    [admin.id,encrypted.key_id,encrypted.nonce,encrypted.ciphertext,encrypted.tag,step]);
  const codes=await replaceRecoveryCodes(db,admin.id);
  await db.query("UPDATE admins SET auth_version=auth_version+1 WHERE id=$1",[admin.id]);
  await db.query("DELETE FROM refresh_tokens WHERE user_type='ADMIN' AND user_id=$1",[admin.id]);
  await db.query("DELETE FROM admin_mfa_challenges WHERE admin_id=$1",[admin.id]);
  await db.query("DELETE FROM admin_mfa_enrollments WHERE admin_id=$1",[admin.id]);
  await resetBudget(db,admin.id);
  await event(db,admin.id,replacementDigest ? "factor-replaced" : "enrolled");
  return {recoveryCodes:codes,signInRequired:true};
};
export const confirmAdminEnrollment = async(user,{enrollmentToken,code}) => rejectFailure(await atomic(async db => {
  const admin=await lockAdmin(db,user.id),factor=admin && await factorFor(db,admin.id);
  if (!validateAuthenticated(admin,factor,user)) return sessionEnded();
  if (factor) return expiredSetup();
  if (process.env.ADMIN_MFA_ENROLLMENT_ENABLED!=="true") return failure(503,"Authenticator setup is not available.");
  return completeSetup(db,admin,enrollmentToken,code);
}));
export const confirmReplacement = async({recoveryTicket,enrollmentToken,code}) => rejectFailure(await atomic(async db => {
  const digest=challengeDigest(recoveryTicket),admin=await ticketAdmin(db,digest);
  if (!await ticketFor(db,digest,admin,"replacement") || !await factorFor(db,admin.id)) return expiredTicket();
  return completeSetup(db,admin,enrollmentToken,code,digest);
}));

export const rotateAdminRefresh = async(claims,token) => rejectFailure(await atomic(async db => {
  const admin=await lockAdmin(db,claims.userId),factor=admin && await factorFor(db,admin.id);
  if (!validSession(admin,!!factor,claims)) return sessionEnded();
  const {rowCount}=await db.query(`DELETE FROM refresh_tokens WHERE token=$1 AND user_id=$2
    AND user_type='ADMIN' AND expires_at>now()`,[token,admin.id]);
  if (rowCount!==1) return sessionEnded();
  return mint(db,admin,!!factor);
}));

export const changeAdminPasswordWithPolicy = async(user,{curr_password,new_password,admin_secret,code}) => rejectFailure(await atomic(async db => {
  const admin=await lockAdmin(db,user.id),factor=admin && await factorFor(db,admin.id);
  if (!validateAuthenticated(admin,factor,user)) return sessionEnded();
  if (!factor) verifyAdminSecret(admin_secret);
  else if (!await hasBudget(db,admin.id)) return limited();
  if (!await bcrypt.compare(curr_password,admin.password_hash)) {
    if (factor) await recordFailure(db,admin.id);
    return failure(401,"Current password is incorrect");
  }
  if (factor) {
    const step=await verifyAuthenticator(decryptMfaSecret(admin.id,"factor",factor),code,factor.last_step);
    if (step===null) { await recordFailure(db,admin.id); return invalid(); }
    await db.query("UPDATE admin_mfa_factors SET last_step=$2 WHERE admin_id=$1",[admin.id,step]);
    await resetBudget(db,admin.id);
  }
  const hash=await bcrypt.hash(new_password,BCRYPT_SALT_ROUNDS);
  const {rows}=await db.query("UPDATE admins SET password_hash=$2,auth_version=auth_version+1 WHERE id=$1 RETURNING auth_version",[admin.id,hash]);
  admin.auth_version=rows[0].auth_version;
  await db.query("DELETE FROM refresh_tokens WHERE user_type='ADMIN' AND user_id=$1",[admin.id]);
  await db.query("DELETE FROM admin_mfa_challenges WHERE admin_id=$1",[admin.id]);
  await db.query("DELETE FROM admin_mfa_enrollments WHERE admin_id=$1",[admin.id]);
  await event(db,admin.id,"password-changed");
  return mint(db,admin,!!factor);
}));

// Regeneration is an ordinary authenticated step-up, not a factor replacement.
// The existing factor and active sessions are retained; any issued recovery
// replacement ticket is revoked with the old code set in the same transaction.
export const regenerateAdminRecoveryCodes = async(user,{password,code}) => rejectFailure(await atomic(async db => {
  const admin=await lockAdmin(db,user.id),factor=admin && await factorFor(db,admin.id);
  if (!validateAuthenticated(admin,factor,user)) return sessionEnded();
  if (!factor) return failure(409,"Set up an authenticator before generating recovery codes.");
  if (!await hasBudget(db,admin.id)) return limited();
  if (typeof password!=="string" || !await bcrypt.compare(password,admin.password_hash)) {
    await recordFailure(db,admin.id); return invalid();
  }
  const step=await verifyAuthenticator(decryptMfaSecret(admin.id,"factor",factor),code,factor.last_step);
  if (step===null) { await recordFailure(db,admin.id); return invalid(); }
  await db.query("UPDATE admin_mfa_factors SET last_step=$2 WHERE admin_id=$1",[admin.id,step]);
  const recoveryCodes=await replaceRecoveryCodes(db,admin.id);
  await db.query("DELETE FROM admin_mfa_challenges WHERE admin_id=$1 AND purpose='replacement'",[admin.id]);
  await db.query("DELETE FROM admin_mfa_enrollments WHERE admin_id=$1 AND replacement_digest IS NOT NULL",[admin.id]);
  await resetBudget(db,admin.id);
  await event(db,admin.id,"recovery-regenerated");
  return {recoveryCodes,signInRequired:false};
}));
