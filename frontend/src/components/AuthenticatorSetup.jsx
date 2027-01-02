import { useEffect, useRef, useState } from "react";
import { formatMfaDeadline } from "./mfaDeadline";

export function AuthenticatorSetup({ setup, busy, onConfirm }) {
  const [code, setCode] = useState("");
  const heading = useRef(null);
  useEffect(() => { heading.current?.focus(); }, []);
  const deadline = formatMfaDeadline(setup.expiresAt);
  return (
    <form onSubmit={event => {
      event.preventDefault();
      if (!busy) { onConfirm(code); setCode(""); }
    }} aria-busy={busy}>
      <h2 ref={heading} tabIndex="-1">Connect your authenticator</h2>
      <p>Scan the code with Google Authenticator or a compatible app. You can also enter the setup key manually.</p>
      <img src={setup.qr} alt="Authenticator setup QR code" width="240" height="240" style={{ maxWidth: "100%", height: "auto" }} />
      <p><label className="campus-field">Manual setup key<input readOnly value={setup.manualKey} autoComplete="off" /></label></p>
      <label className="campus-field">Authenticator code
        <input value={code} onChange={event => setCode(event.target.value)} inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" maxLength={6} required />
      </label>
      <button className="campus-submit" disabled={busy}>{busy ? "Verifying…" : "Confirm authenticator"}</button>
      <p>{deadline ? `Complete verification by ${deadline}.` : "The setup expires shortly."}</p>
    </form>
  );
}

export function RecoveryCodes({ codes, onContinue, needsSignIn = true }) {
  const heading = useRef(null);
  useEffect(() => { heading.current?.focus(); }, []);
  return <section className="campus-form" aria-labelledby="recovery-title">
    <h2 id="recovery-title" ref={heading} tabIndex="-1">Save your recovery codes</h2>
    <p>Keep these private and somewhere safe. Each code can be used once. They will not be shown again. If you lose access to your authenticator, a recovery code lets you set up a replacement.</p>
    <ul>{codes.map(code => <li key={code}><code style={{ overflowWrap: "anywhere" }}>{code}</code></li>)}</ul>
    <p>{needsSignIn ? "For your security, you need to sign in again. Wait for a fresh authenticator code if you just used one." : "Your previous recovery codes and unfinished recovery sessions are now invalid."}</p>
    <button className="campus-submit" onClick={onContinue}>{needsSignIn ? "I saved my codes — sign in" : "I saved my codes — done"}</button>
  </section>;
}

// An interrupted response does not tell us whether the server transaction
// committed. Never blindly resend a confirmation or reveal its setup secret.
export function MfaUncertainResult({ operation, onContinue }) {
  const heading = useRef(null);
  useEffect(() => { heading.current?.focus(); }, []);
  const regeneration = operation === "regeneration";
  return <section className="campus-form" aria-labelledby="mfa-uncertain-heading">
    <h2 id="mfa-uncertain-heading" ref={heading} tabIndex="-1">Result could not be confirmed</h2>
    {regeneration ? <>
      <p>We couldn’t confirm whether your recovery codes were replaced. Do not rely on your previous codes until you have confirmed a new set.</p>
      <p>Return to authenticator security and explicitly replace the codes with your current password and a fresh authenticator code.</p>
    </> : <>
      <p>We couldn’t confirm whether your new authenticator was saved. Do not resubmit the same confirmation.</p>
      <p>Sign in again and try the authenticator you just scanned if prompted. If it works, open Authenticator security and replace your recovery codes using a fresh code.</p>
      {operation === "enrollment" && <p>If you are not asked for an authenticator, setup may not have completed. Sign in with your existing credentials and restart setup.</p>}
      <p>If you cannot sign in, use another unused saved recovery code if you have one, or contact authorized institutional support.</p>
    </>}
    <button className="campus-submit" onClick={onContinue}>{regeneration ? "Return to authenticator security" : "Return to sign-in"}</button>
  </section>;
}
