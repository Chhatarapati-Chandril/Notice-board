import { useState } from "react";
import { useDispatch } from "react-redux";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { FiArrowRight, FiEye, FiEyeOff } from "react-icons/fi";
import CampusShell from "./CampusShell";
import api from "../redux/api";
import { studentLogin, professorLogin } from "../redux/authapi";
import { loginSuccess } from "../redux/authslice";
import { returnFromSearch, withReturnTo } from "./routes";
export default function CampusLogin({ administrator = false }) {
  const [role, setRole] = useState("STUDENT"),
    [identifier, setIdentifier] = useState(""),
    [password, setPassword] = useState(""),
    [secret, setSecret] = useState("");
  const [show, setShow] = useState(false),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  const dispatch = useDispatch(),
    navigate = useNavigate();
  const { search } = useLocation();
  const returnTo = returnFromSearch(search, { publisher: administrator });
  const expired = new URLSearchParams(search).get("expired") === "1";
  const student = !administrator && role === "STUDENT";
  const submit = async (e) => {
    e.preventDefault();
    if (busy) return;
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
      setBusy(false);
    }
  };
  return (
    <CampusShell>
      <main id="main" tabIndex="-1" className="campus-wrap campus-login">
        <section className="campus-login-intro">
          <p className="campus-kicker">
            <span className="press-rule" /> Campus communications
          </p>
          <h1>Campus access</h1>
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
            {administrator ? "Publisher sign in" : "Campus sign in"}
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
                <input
                  type="password"
                  autoComplete="off"
                  value={secret}
                  onChange={(e) => setSecret(e.target.value)}
                  required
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
