import { useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { loginSuccess } from "../redux/authslice";
import api from "../redux/api";
import PageFrame from "../editorial/PageFrame";
import { Feedback, PasswordField, Receipt } from "../editorial/FormParts";
import useSubmission from "../editorial/useSubmission";
import useAdminMfaStatus from "../components/useAdminMfaStatus";
import MfaStatusFeedback from "../components/MfaStatusFeedback";

const empty = {
  curr_password: "",
  admin_secret: "",
  code: "",
  new_password: "",
  confirm_password: "",
};

export default function AdminChangePassword() {
  const [form, setForm] = useState(empty);
  const [done, setDone] = useState(false);
  const { status, retry } = useAdminMfaStatus();
  const enrolled = status.kind === "ready" && status.data.enrolled;
  const { busy, error, run, setError } = useSubmission();
  const { role, userIdentifier, userId } = useSelector((s) => s.auth);
  const dispatch = useDispatch();
  const change = ({ target }) => {
    setError("");
    setForm((old) => ({ ...old, [target.name]: target.value }));
  };
  const submit = (e) => {
    e.preventDefault();
    if (status.kind !== "ready") return;
    if (!form.new_password.trim()) {
      setError("Choose a password that is not blank.");
      e.currentTarget.elements.new_password.focus();
      return;
    }
    if (form.new_password !== form.confirm_password) {
      setError("The two new passwords don’t match.");
      e.currentTarget.elements.confirm_password.focus();
      return;
    }
    if (form.new_password === form.curr_password) {
      setError("Choose a different password from your current password.");
      e.currentTarget.elements.new_password.focus();
      return;
    }
    run(async () => {
      const { curr_password, new_password, admin_secret, code } = form;
      const res = await api.patch("/auth/admin/change-password", {
        curr_password,
        new_password,
        ...(enrolled?{code}:{admin_secret}),
      });
      if (res.data.data?.accessToken)
        dispatch(
          loginSuccess({
            token: res.data.data.accessToken,
            role,
            userIdentifier,
            userId,
          }),
        );
      setForm(empty);
      setDone(true);
    }, "We couldn’t confirm the password change. Check your connection before trying again.");
  };
  return (
    <PageFrame
      title="Change password"
      description="Update the password for your publisher account."
    >
      {done ? (
        <Receipt title="Password changed" />
      ) : (
        <div className="account-layout">
          <aside>
            <h2>Account verification</h2>
            <p className="editorial-hint">
              {status.kind === "ready" ? <>You’ll need your current password and {enrolled?"a fresh authenticator code.":"the administrator secret."} All fields are required.</> : "Verification requirements appear after account settings load."}
            </p>
          </aside>
          <section
            className="campus-form editorial-form"
            aria-label="Publisher password"
          >
            {status.kind === "ready" ? <form onSubmit={submit} aria-busy={busy}>
              <PasswordField
                id="curr_password"
                label="Current password"
                autoComplete="current-password"
                value={form.curr_password}
                onChange={change}
              />
              {enrolled?<label className="campus-field">Authenticator code
                <input name="code" value={form.code} onChange={change} inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" maxLength={6} required />
              </label>:<PasswordField
                id="admin_secret"
                label="Administrator secret"
                autoComplete="off"
                value={form.admin_secret}
                onChange={change}
              />}
              <PasswordField
                id="new_password"
                label="New password"
                hint="Use at least 8 characters."
                minLength={8}
                value={form.new_password}
                onChange={change}
              />
              <PasswordField
                id="confirm_password"
                label="Confirm new password"
                minLength={8}
                value={form.confirm_password}
                onChange={change}
              />
              <Feedback error={error} />
              <button className="campus-submit" disabled={busy}>
                {busy ? "Updating…" : "Change password"}
              </button>
            </form> : <MfaStatusFeedback status={status} retry={retry} />}
          </section>
        </div>
      )}
    </PageFrame>
  );
}
