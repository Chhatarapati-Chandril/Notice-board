import { useEffect, useRef, useState } from "react";
import { useLocation } from "react-router-dom";
import { returnFromSearch, withReturnTo } from "../bulletin/routes";
import api from "../redux/api";
import { forgotPassword, resetPassword } from "../redux/authapi";
import PageFrame from "../editorial/PageFrame";
import {
  Field,
  Feedback,
  PasswordField,
  Receipt,
} from "../editorial/FormParts";
import useSubmission from "../editorial/useSubmission";

const steps = ["Find account", "Verify code", "Set password"];

export default function ForgotPassword() {
  const [step, setStep] = useState(0),
    [role, setRole] = useState("STUDENT");
  const [identifier, setIdentifier] = useState(""),
    [code, setCode] = useState("");
  const [context, setContext] = useState(""),
    [token, setToken] = useState("");
  const [password, setPassword] = useState(""),
    [confirm, setConfirm] = useState("");
  const { busy, error, setError, run } = useSubmission();
  const heading = useRef(null),
    prior = useRef(0);
  const student = role === "STUDENT";
  const { search } = useLocation();
  const login = withReturnTo("/login", returnFromSearch(search));
  useEffect(() => {
    if (prior.current !== step) heading.current?.focus();
    prior.current = step;
  }, [step]);
  const restart = () => {
    setContext("");
    setToken("");
    setCode("");
    setPassword("");
    setConfirm("");
    setError("");
    setStep(0);
  };
  const submit = (e) => {
    e.preventDefault();
    if (step === 2 && (!password.trim() || password !== confirm)) {
      setError(
        !password.trim()
          ? "Choose a password that is not blank."
          : "The two new passwords don’t match.",
      );
      e.currentTarget.elements[
        password.trim() ? "confirm-password" : "new-password"
      ].focus();
      return;
    }
    run(async () => {
      if (step === 0) {
        const res = await forgotPassword({
          role,
          [student ? "roll_no" : "email"]: identifier.trim(),
        });
        setContext(res.data.data.resetContext);
        setStep(1);
      } else if (step === 1) {
        const res = await api.post("/auth/verify-otp", {
          otp: code.trim(),
          resetContext: context,
        });
        setToken(res.data.data.reset_token);
        setCode("");
        setContext("");
        setStep(2);
      } else {
        await resetPassword({ reset_token: token, new_password: password });
        setPassword("");
        setConfirm("");
        setToken("");
        setStep(3);
      }
    }, "The request didn’t complete. Check your connection and try again.");
  };
  return (
    <PageFrame
      area="Campus account"
      title="Recover access"
      description="Reset your student or professor password using your registered email."
      back={login}
      backLabel="Back to sign in"
    >
      {step === 3 ? (
        <Receipt title="Password reset" to={login} action="Sign in">
          <p>Your new password is ready to use.</p>
        </Receipt>
      ) : (
        <div className="account-layout">
          <aside aria-label="Recovery progress">
            <h2>Account recovery</h2>
            <ol className="account-steps">
              {steps.map((label, i) => (
                <li key={label} aria-current={step === i ? "step" : undefined}>
                  {label}
                </li>
              ))}
            </ol>
          </aside>
          <section className="campus-form editorial-form">
            <p className="campus-kicker">Step {step + 1} of 3</p>
            <h2 tabIndex="-1" ref={heading}>
              {
                [
                  "Identify your account",
                  "Check your inbox",
                  "Choose a password",
                ][step]
              }
            </h2>
            <form onSubmit={submit} aria-busy={busy}>
              {step === 0 && (
                <>
                  <fieldset disabled={busy}>
                    <legend>Account type</legend>
                    <div className="campus-roles">
                      {["STUDENT", "PROFESSOR"].map((r) => (
                        <label key={r}>
                          <input
                            type="radio"
                            name="role"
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
                  <Field
                    id="account-id"
                    label={student ? "Roll number" : "Institute email"}
                    hint={
                      student
                        ? "Enter your 8-digit student roll number."
                        : "Use your iiitsonepat.ac.in institute email."
                    }
                  >
                    <input
                      id="account-id"
                      type={student ? "text" : "email"}
                      inputMode={student ? "numeric" : "email"}
                      pattern={student ? "[0-9]{8}" : undefined}
                      autoComplete="username"
                      required
                      readOnly={busy}
                      value={identifier}
                      onChange={(e) => setIdentifier(e.target.value)}
                      aria-describedby="account-id-hint"
                    />
                  </Field>
                </>
              )}
              {step === 1 && (
                <Field
                  id="verification-code"
                  label="Verification code"
                  hint="Enter the 6-digit code sent to your registered email."
                >
                  <input
                    id="verification-code"
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    required
                    pattern="[0-9]{6}"
                    maxLength={6}
                    value={code}
                    onChange={(e) => setCode(e.target.value)}
                    aria-describedby="verification-code-hint"
                  />
                </Field>
              )}
              {step === 2 && (
                <>
                  <PasswordField
                    id="new-password"
                    label="New password"
                    hint="Use at least 8 characters."
                    minLength={8}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                  />
                  <PasswordField
                    id="confirm-password"
                    label="Confirm new password"
                    minLength={8}
                    value={confirm}
                    onChange={(e) => setConfirm(e.target.value)}
                  />
                </>
              )}
              <Feedback error={error} />
              <button className="campus-submit" disabled={busy}>
                {busy
                  ? "Please wait…"
                  : ["Send verification code", "Verify code", "Reset password"][
                      step
                    ]}
              </button>
              {step > 0 && (
                <button
                  type="button"
                  className="campus-text-action"
                  disabled={busy}
                  onClick={restart}
                >
                  Start again with account details
                </button>
              )}
            </form>
          </section>
        </div>
      )}
    </PageFrame>
  );
}
