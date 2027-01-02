import { useRef, useState } from "react";
import { useDispatch } from "react-redux";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { FiArrowRight, FiEye, FiEyeOff } from "react-icons/fi";
import CampusShell from "./CampusShell";
import { AuthenticatorSetup, RecoveryCodes, MfaUncertainResult } from "../components/AuthenticatorSetup";
import { formatMfaDeadline } from "../components/mfaDeadline";
import api from "../redux/api";
import { studentLogin, professorLogin } from "../redux/authapi";
import { loginSuccess } from "../redux/authslice";
import { HOME_PATH, returnFromSearch, withReturnTo } from "./routes";
export default function CampusLogin({ administrator = false }) {
  const [role, setRole] = useState("STUDENT"),
    [identifier, setIdentifier] = useState(""),
    [password, setPassword] = useState(""),
    [secret, setSecret] = useState("");
  const [show, setShow] = useState(false),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  // A stage owns only the transient data it needs. No challenge, setup
  // key, recovery code or ticket is persisted to browser storage.
  const [mfaStage, setMfaStage] = useState(null);
  const [factorCode, setFactorCode] = useState("");
  const [recoveryMode, setRecoveryMode] = useState(false);
  const factorInput = useRef(null);
  const requestLock = useRef(false);
  const dispatch = useDispatch(),
    navigate = useNavigate();
  const { search } = useLocation();
  const returnTo = returnFromSearch(search, {
    publisher: administrator,
    fallback: HOME_PATH,
  });
  const expired = new URLSearchParams(search).get("expired") === "1";
  const student = !administrator && role === "STUDENT";
  const submit = async (e) => {
    e.preventDefault();
    if (requestLock.current) return;
    requestLock.current = true;
    setBusy(true);
    setError("");
    try {
      const trimmed = identifier.trim();
      const response = administrator
        ? await api.post("/auth/admin/login", {
            email: trimmed,
            password,
            admin_secret: secret,
          })
        : student
          ? await studentLogin({ roll_no: trimmed, password })
          : await professorLogin({ email: trimmed, password });
      if (administrator && response.data.data.mfaRequired) {
        setMfaStage({ kind: "verify", challenge: response.data.data.challenge, expiresAt: response.data.data.challengeExpiresAt });
        setPassword(""); setSecret(""); setFactorCode(""); setRecoveryMode(false);
        return;
      }
      dispatch(
        loginSuccess({
          role: administrator ? "ADMIN" : role,
          token: response.data.data.accessToken,
          userIdentifier: trimmed,
          userId: response.data.data.userId,
        }),
      );
      navigate(returnTo, { replace: true });
    } catch (e) {
      setError(
        e.response?.data?.message ||
          "Sign in didn’t complete. Check your connection and try again.",
      );
    } finally {
      requestLock.current = false;
      setBusy(false);
    }
  };
  const verifyFactor = async event => {
    event.preventDefault();
    if (requestLock.current || mfaStage?.kind !== "verify") return;
    requestLock.current = true;
    const payload = { challenge: mfaStage.challenge, ...(recoveryMode ? { recoveryCode: factorCode } : { code: factorCode }) };
    setBusy(true); setError(""); setFactorCode("");
    try {
      const { data: { data } } = await api.post("/auth/admin/mfa/verify", payload);
      if (data.replacementRequired) {
        setMfaStage({ kind: "recover", ticket: data.recoveryTicket, expiresAt: data.recoveryExpiresAt, setup: null });
        setRecoveryMode(false);
      } else {
        setMfaStage(null);
        dispatch(loginSuccess({ role: "ADMIN", token: data.accessToken, userIdentifier: identifier.trim(), userId: data.userId }));
        navigate(returnTo, { replace: true });
      }
    } catch (err) {
      const failure = err.response?.data;
      if (failure?.code === "MFA_CHALLENGE_EXPIRED") {
        setMfaStage({ kind: "expired", recovery: false }); setRecoveryMode(false);
      }
      setError(failure?.message || "Verification was unsuccessful. Try again.");
      factorInput.current?.focus();
    } finally { requestLock.current = false; setBusy(false); }
  };
  const replacement = async code => {
    if (requestLock.current || mfaStage?.kind !== "recover") return;
    requestLock.current = true;
    setBusy(true); setError("");
    try {
      if (!mfaStage.setup) {
        const response = await api.post("/auth/admin/mfa/recover", { recoveryTicket: mfaStage.ticket });
        setMfaStage({ ...mfaStage, setup: response.data.data });
      } else {
        const response = await api.post("/auth/admin/mfa/recover/confirm", { recoveryTicket: mfaStage.ticket, enrollmentToken: mfaStage.setup.enrollmentToken, code });
        setMfaStage({ kind: "receipt", codes: response.data.data.recoveryCodes });
      }
    } catch (err) {
      const failure = err.response?.data;
      if (mfaStage.setup && (!err.response || err.response.status >= 500)) {
        setMfaStage({ kind: "uncertain" });
      } else if (failure?.code === "MFA_CHALLENGE_EXPIRED") {
        setMfaStage({ kind: "expired", recovery: true });
        setError("Recovery has ended. The recovery code you used is no longer valid.");
      } else {
        if (failure?.code === "MFA_SETUP_EXPIRED") setMfaStage({ ...mfaStage, setup: null });
        setError(failure?.message || "Unable to complete recovery. Check the connection or restart sign-in.");
      }
    } finally { requestLock.current = false; setBusy(false); }
  };
  const restart = () => {
    setMfaStage(null); setFactorCode(""); setRecoveryMode(false); setPassword(""); setSecret(""); setError("");
  };
  if (administrator && mfaStage) return <CampusShell>
    <main id="main" className="campus-wrap campus-login">
      <section className="campus-login-intro"><h1>Publisher verification</h1><p>Confirm your identity to access publisher options.</p></section>
      {mfaStage.kind === "receipt" ? <RecoveryCodes codes={mfaStage.codes} onContinue={restart} /> :
      mfaStage.kind === "uncertain" ? <MfaUncertainResult operation="replacement" onContinue={restart} /> :
      <section className="campus-form">
        {error && <p role="alert" className="campus-error">{error}</p>}
        {mfaStage.kind === "expired" ? <>
          <h2>{mfaStage.recovery ? "Recovery ended" : "Verification ended"}</h2>
          <p>{mfaStage.recovery ? "Restart sign-in with another unused recovery code. If you have no codes left, contact authorized institutional support." : "Restart sign-in to request a new verification challenge."}</p>
        </> : mfaStage.kind === "verify" ?
          <form onSubmit={verifyFactor} aria-busy={busy}>
            <h2>{recoveryMode ? "Use a recovery code" : "Authenticator code"}</h2>
            <label className="campus-field">{recoveryMode ? "Recovery code" : "Six-digit code"}
              <input ref={factorInput} value={factorCode} onChange={event => setFactorCode(event.target.value)} inputMode={recoveryMode ? "text" : "numeric"} autoComplete="one-time-code" maxLength={recoveryMode ? 35 : 6} pattern={recoveryMode ? undefined : "[0-9]{6}"} required autoFocus />
            </label>
            {formatMfaDeadline(mfaStage.expiresAt) && <p>Verify by {formatMfaDeadline(mfaStage.expiresAt)}.</p>}
            <button className="campus-submit" disabled={busy}>{busy ? "Verifying…" : "Verify"}</button>
            <button className="campus-text-action" type="button" disabled={busy} onClick={() => { setRecoveryMode(!recoveryMode); setFactorCode(""); setError(""); }}>{recoveryMode ? "Use authenticator instead" : "Use a recovery code"}</button>
          </form> : <>
            <p role="status">Your recovery code has been used. {formatMfaDeadline(mfaStage.expiresAt) ? `Complete replacement by ${formatMfaDeadline(mfaStage.expiresAt)}.` : "Complete replacement before the recovery session expires."}</p>
            {mfaStage.setup ? <AuthenticatorSetup setup={mfaStage.setup} busy={busy} onConfirm={replacement} /> : <>
              <h2>Replace your authenticator</h2>
              <p>Recovery requires configuring a new authenticator before you can sign in. If the recovery session ends, you will need another unused code.</p>
              <button className="campus-submit" disabled={busy} onClick={() => replacement()}>{busy ? "Preparing…" : "Set up replacement"}</button>
            </>}
          </>}
        <button type="button" className="campus-text-action" disabled={busy} onClick={restart}>Restart sign-in</button>
      </section>}
    </main>
  </CampusShell>;
  return (
    <CampusShell>
      <main id="main" tabIndex="-1" className="campus-wrap campus-login">
        <section className="campus-login-intro">
          <h1>{administrator ? "Publisher sign in" : "Campus sign in"}</h1>
          <p>
            {administrator
              ? "Sign in to publish and manage notices for the campus community."
              : "Sign in to read notices shared with your campus role. Public announcements are open to everyone."}
          </p>
          <Link className="campus-text-action" to="/noticeboard">
            Read the public bulletin <FiArrowRight aria-hidden="true" />
          </Link>
        </section>
        <section className="campus-form" aria-labelledby="sign-in-title">
          <h2 id="sign-in-title">
            {administrator ? "Publisher credentials" : "Account details"}
          </h2>
          {expired && (
            <p className="campus-session-message" role="status">
              Your session ended. Sign in again to continue where you left off.
            </p>
          )}
          <form onSubmit={submit}>
            {!administrator && (
              <fieldset>
                <legend>Account type</legend>
                <div className="campus-roles">
                  {["STUDENT", "PROFESSOR"].map((r) => (
                    <label key={r}>
                      <input
                        name="role"
                        type="radio"
                        checked={role === r}
                        onChange={() => {
                          setRole(r);
                          setIdentifier("");
                          setError("");
                        }}
                      />
                      {r === "STUDENT" ? "Student" : "Professor"}
                    </label>
                  ))}
                </div>
              </fieldset>
            )}
            <label className="campus-field">
              {student ? "Roll number" : "Institute email"}
              <input
                type={student ? "text" : "email"}
                inputMode={student ? "numeric" : "email"}
                autoComplete="username"
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                required
              />
            </label>
            {administrator && (
              <label className="campus-field">
                Admin secret
                <small id="admin-secret-hint">Only needed for accounts without an authenticator.</small>
                <input
                  type="password"
                  autoComplete="off"
                  value={secret}
                  aria-label="Admin secret"
                  aria-describedby="admin-secret-hint"
                  onChange={(e) => setSecret(e.target.value)}
                />
              </label>
            )}
            <div className="campus-field">
              <label htmlFor="campus-password">Password</label>
              <div className="campus-pass">
                <input
                  id="campus-password"
                  type={show ? "text" : "password"}
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                />
                <button
                  type="button"
                  className="campus-icon"
                  aria-label={show ? "Hide password" : "Show password"}
                  aria-pressed={show}
                  onClick={() => setShow((v) => !v)}
                >
                  {show ? <FiEyeOff /> : <FiEye />}
                </button>
              </div>
            </div>
            {error && (
              <p role="alert" className="campus-error">
                {error}
              </p>
            )}
            <button className="campus-submit" disabled={busy}>
              {busy ? "Signing in…" : "Sign in"}
            </button>
          </form>
          {!administrator && (
            <div className="campus-login-links">
              <Link
                className="campus-text-action"
                to={withReturnTo("/forgot-password", returnTo)}
              >
                Forgot password?
              </Link>
              <Link
                className="campus-text-action"
                to={withReturnTo("/admin/login", returnTo, { publisher: true })}
              >
                Publisher access
              </Link>
            </div>
          )}
        </section>
      </main>
    </CampusShell>
  );
}
