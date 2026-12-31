import { useRef, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { Navigate, useNavigate } from "react-router-dom";
import { logout } from "../redux/authslice";
import api from "../redux/api";
import PageFrame from "../editorial/PageFrame";
import { AuthenticatorSetup, RecoveryCodes, MfaUncertainResult } from "../components/AuthenticatorSetup";
import MfaStatusFeedback from "../components/MfaStatusFeedback";
import useAdminMfaStatus from "../components/useAdminMfaStatus";
import { withReturnTo } from "../bulletin/routes";

export default function AdminMfaSettings() {
  const { isAuthenticated, role } = useSelector(state => state.auth);
  const authorized = isAuthenticated && role === "ADMIN";
  const { status, retry } = useAdminMfaStatus(authorized);
  const [password, setPassword] = useState("");
  const [code, setCode] = useState("");
  const [setup, setSetup] = useState(null);
  const [receipt, setReceipt] = useState(null);
  const [uncertain, setUncertain] = useState(null);
  const [regenerating, setRegenerating] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const dispatch = useDispatch(), navigate = useNavigate();
  const requestLock = useRef(false);

  const run = async (work, onUncertain) => {
    if (requestLock.current) return;
    requestLock.current = true;
    setBusy(true); setError("");
    try { await work(); }
    catch (err) {
      if (onUncertain && (!err.response || err.response.status >= 500)) {
        onUncertain();
        return;
      }
      if (err.response?.data?.code === "MFA_SETUP_EXPIRED") {
        setSetup(null); setPassword("");
      }
      setError(err.response?.data?.message || "Unable to complete this request. Check your connection and try again.");
    } finally { requestLock.current = false; setBusy(false); }
  };
  const start = event => {
    event.preventDefault();
    run(async () => {
      const response = await api.post("/auth/admin/mfa/enroll", { password });
      setPassword(""); setSetup(response.data.data);
    });
  };
  const confirm = code => run(async () => {
    const response = await api.post("/auth/admin/mfa/enroll/confirm", { enrollmentToken: setup.enrollmentToken, code });
    setSetup(null); setReceipt({ codes: response.data.data.recoveryCodes, needsSignIn: true });
    dispatch(logout());
  }, () => {
    setSetup(null); setPassword(""); setCode(""); setUncertain("enrollment");
    dispatch(logout());
  });
  const regenerate = event => {
    event.preventDefault();
    const submitted = { password, code };
    setPassword(""); setCode("");
    run(async () => {
      const response = await api.post("/auth/admin/mfa/recovery-codes", submitted);
      setRegenerating(false);
      setReceipt({ codes: response.data.data.recoveryCodes, needsSignIn: false });
    }, () => {
      setRegenerating(false); setUncertain("regeneration");
    });
  };
  const done = () => {
    const needsSignIn = receipt.needsSignIn;
    setReceipt(null);
    if (needsSignIn) navigate(withReturnTo("/admin/login", "/admin/security", { publisher: true }), { replace: true });
  };
  const continueUncertain = () => {
    const needsSignIn = uncertain === "enrollment";
    setUncertain(null);
    if (needsSignIn) navigate(withReturnTo("/admin/login", "/admin/security", { publisher: true }), { replace: true });
  };
  const cancel = () => {
    setSetup(null); setRegenerating(false); setPassword(""); setCode(""); setError("");
  };
  if (!receipt && !uncertain && !authorized)
    return <Navigate to={withReturnTo("/admin/login", "/admin/security", { publisher: true })} replace />;
  return <PageFrame title="Authenticator security" description="Protect your publisher account with two-step verification.">
    {error && <p role="alert" className="campus-error">{error}</p>}
    {receipt ? <RecoveryCodes codes={receipt.codes} needsSignIn={receipt.needsSignIn} onContinue={done} /> :
      uncertain ? <MfaUncertainResult operation={uncertain} onContinue={continueUncertain} /> :
      <section className="campus-form">
        {status.kind !== "ready" ? <MfaStatusFeedback status={status} retry={retry} /> :
          status.data.enrolled ? regenerating ?
            <form onSubmit={regenerate} aria-busy={busy}>
              <h2>Replace recovery codes</h2>
              <p>This immediately invalidates your previous recovery codes and unfinished recovery setup. You’ll need a fresh authenticator code.</p>
              <label className="campus-field">Current password<input type="password" autoComplete="current-password" value={password} onChange={event => setPassword(event.target.value)} required /></label>
              <label className="campus-field">Authenticator code<input value={code} onChange={event => setCode(event.target.value)} inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" maxLength={6} required /></label>
              <button className="campus-submit" disabled={busy}>{busy ? "Replacing…" : "Replace recovery codes"}</button>
              <button type="button" className="campus-text-action" disabled={busy} onClick={cancel}>Cancel</button>
            </form> : <>
              <h2>Authenticator enabled</h2>
              <p>Your account requires a code from your authenticator at sign-in. Keep your recovery codes safe.</p>
              <button type="button" className="campus-action" onClick={() => setRegenerating(true)}>Replace recovery codes</button>
            </> :
          !status.data.enrollmentEnabled ? <><h2>Setup unavailable</h2><p>Authenticator enrollment is not enabled yet.</p></> :
          setup ? <>
            <AuthenticatorSetup setup={setup} busy={busy} onConfirm={confirm} />
            <button type="button" className="campus-text-action" disabled={busy} onClick={cancel}>Restart setup</button>
          </> :
          <form onSubmit={start} aria-busy={busy}>
            <h2>Enable an authenticator</h2>
            <label className="campus-field">Confirm your current password<input type="password" autoComplete="current-password" value={password} onChange={event => setPassword(event.target.value)} required /></label>
            <button className="campus-submit" disabled={busy}>{busy ? "Preparing…" : "Set up authenticator"}</button>
          </form>}
      </section>}
  </PageFrame>;
}
