import { createCipheriv, createDecipheriv, createHash, randomBytes, timingSafeEqual } from "node:crypto";
import { generateSecret, generateURI, verify } from "otplib";
import QRCode from "qrcode";

const aad = (adminId, purpose, keyId) =>
  Buffer.from(JSON.stringify(["notice-board/admin-totp/v1", String(adminId), purpose, keyId]));
const keyFor = (keyId, env = process.env) => {
  let values;
  try { values = JSON.parse(env.ADMIN_MFA_KEYS_JSON || "{}"); } catch { throw new Error("Authenticator encryption is unavailable"); }
  const value = Object.hasOwn(values, keyId) ? values[keyId] : null;
  if (typeof value !== "string" || !/^[a-f0-9]{64}$/i.test(value)) throw new Error("Authenticator encryption is unavailable");
  return Buffer.from(value, "hex");
};
export const encryptMfaSecret = (adminId, purpose, secret, env = process.env) => {
  const keyId = env.ADMIN_MFA_CURRENT_KEY;
  if (!keyId || !/^[a-z0-9_-]{1,32}$/i.test(keyId)) throw new Error("Authenticator encryption is unavailable");
  const nonce = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", keyFor(keyId, env), nonce);
  cipher.setAAD(aad(adminId, purpose, keyId));
  return { key_id: keyId, nonce, ciphertext: Buffer.concat([cipher.update(secret, "utf8"), cipher.final()]), tag: cipher.getAuthTag() };
};
export const decryptMfaSecret = (adminId, purpose, row, env = process.env) => {
  const decipher = createDecipheriv("aes-256-gcm", keyFor(row.key_id, env), row.nonce, { authTagLength: 16 });
  decipher.setAAD(aad(adminId, purpose, row.key_id));
  decipher.setAuthTag(row.tag);
  return Buffer.concat([decipher.update(row.ciphertext), decipher.final()]).toString("utf8");
};
export const challengeDigest = value => typeof value === "string" && /^[A-Za-z0-9_-]{43}$/.test(value)
  ? createHash("sha256").update(value).digest() : null;
export const makeChallenge = () => {
  const value = randomBytes(32).toString("base64url");
  return { value, digest: challengeDigest(value) };
};
const canonicalCode = value => typeof value === "string" && /^[a-f0-9]{8}(?:-[a-f0-9]{8}){3}$/i.test(value)
  ? value.replaceAll("-", "").toLowerCase() : null;
const recoveryDigest = (value, salt) => createHash("sha256")
  .update("notice-board/admin-recovery/v1\0").update(salt).update(value).digest();
export const makeRecoveryCode = () => {
  const value = randomBytes(16).toString("hex").match(/.{8}/g).join("-");
  const salt = randomBytes(16);
  return { value, salt, digest: recoveryDigest(canonicalCode(value), salt) };
};
export const matchesRecoveryCode = (value, row) => {
  const code = canonicalCode(value);
  return Boolean(code && timingSafeEqual(recoveryDigest(code, row.salt), row.digest));
};
export const makeAuthenticator = async email => {
  const secret = generateSecret();
  const uri = generateURI({ issuer: "IIIT Sonepat Notice Board", label: email, secret });
  return { secret, qr: await QRCode.toDataURL(uri, { width: 240, margin: 2 }) };
};
export const verifyAuthenticator = async (secret, token, afterTimeStep, epoch = Date.now() / 1000) => {
  if (typeof token !== "string" || !/^\d{6}$/.test(token)) return null;
  const result = await verify({ secret, token, epoch, epochTolerance: [5, 0],
    ...(afterTimeStep === null || afterTimeStep === undefined ? {} : { afterTimeStep: Number(afterTimeStep) }) });
  return result.valid ? result.timeStep : null;
};
