import test from "node:test";
import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { generate, generateSecret } from "otplib";
import { encryptMfaSecret, decryptMfaSecret, makeChallenge, challengeDigest, makeRecoveryCode,
  matchesRecoveryCode, verifyAuthenticator } from "../src/services/adminMfaCrypto.service.js";

test("encrypts authenticator secrets with account and purpose binding", () => {
  const env={ADMIN_MFA_CURRENT_KEY:"synthetic",ADMIN_MFA_KEYS_JSON:JSON.stringify({synthetic:randomBytes(32).toString("hex")})};
  const secret=generateSecret();
  const envelope=encryptMfaSecret(1,"factor",secret,env);
  assert.equal(decryptMfaSecret(1,"factor",envelope,env),secret);
  assert.throws(()=>decryptMfaSecret(2,"factor",envelope,env));
  assert.throws(()=>decryptMfaSecret(1,"enrollment",envelope,env));
  assert.throws(()=>decryptMfaSecret(1,"factor",envelope,{}));
  const tampered=Buffer.from(envelope.ciphertext);tampered[0]^=1;
  assert.throws(()=>decryptMfaSecret(1,"factor",{...envelope,ciphertext:tampered},env));
  assert.notDeepEqual(encryptMfaSecret(1,"factor",secret,env).nonce,envelope.nonce);
  assert.notEqual(envelope.ciphertext.toString(),secret);
});
test("recovery codes and challenge tokens persist only salted digests",()=>{
  const recovery=makeRecoveryCode();
  assert.ok(matchesRecoveryCode(recovery.value,recovery));
  assert.ok(matchesRecoveryCode(recovery.value.toUpperCase(),recovery));
  assert.equal(matchesRecoveryCode(makeRecoveryCode().value,recovery),false);
  assert.equal(matchesRecoveryCode("invalid",recovery),false);
  assert.equal(recovery.digest.length,32);
  assert.equal(recovery.salt.length,16);
  const ticket=makeChallenge();
  assert.equal(ticket.value.length,43);
  assert.deepEqual(challengeDigest(ticket.value),ticket.digest);
  assert.notEqual(makeChallenge().value,ticket.value);
  assert.equal(challengeDigest("invalid"),null);
});
test("standard authenticator codes allow bounded clock tolerance and reject already used timesteps",async()=>{
  const secret=generateSecret(),epoch=1700000012;
  const code=await generate({secret,epoch});
  const step=await verifyAuthenticator(secret,code,null,epoch);
  assert.equal(step,Math.floor(epoch/30));
  assert.equal(await verifyAuthenticator(secret,code,step,epoch),null);
  assert.equal(await verifyAuthenticator(secret,"wrong",null,epoch),null);
  const later=await generate({secret,epoch:epoch+30});
  assert.equal(await verifyAuthenticator(secret,later,step,epoch+30),step+1);
});

test("RFC 6238 SHA-1 standard time vector matches the six-digit authenticator representation", async () => {
  const secret = "GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ";
  // RFC 6238 Appendix B specifies 94287082 at Unix time 59; six digits
  // are the same truncation modulo 10^6.
  assert.equal(await generate({secret,epoch:59,algorithm:"sha1",digits:6,period:30}),"287082");
  assert.equal(await verifyAuthenticator(secret,"287082",null,59),1);
});
