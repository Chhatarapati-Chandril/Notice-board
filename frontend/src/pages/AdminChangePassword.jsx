import { useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { loginSuccess } from "../redux/authslice";
import api from "../redux/api";
import PageFrame from "../editorial/PageFrame";
import { Feedback, PasswordField, Receipt } from "../editorial/FormParts";
import useSubmission from "../editorial/useSubmission";

const empty = {
  curr_password: "",
  admin_secret: "",
  new_password: "",
  confirm_password: "",
};

export default function AdminChangePassword() {
  const [form, setForm] = useState(empty);
  const [done, setDone] = useState(false);
  const { busy, error, run, setError } = useSubmission();
  const { role, userIdentifier,userId } = useSelector((s) => s.auth);
  const dispatch = useDispatch();
  const change = ({ target }) => {
    setError("");
    setForm((old) => ({ ...old, [target.name]: target.value }));
  };
  const submit = (e) => {
    e.preventDefault();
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
      const { curr_password, new_password, admin_secret } = form;
      const res = await api.patch("/auth/admin/change-password", {
        curr_password,
        new_password,
        admin_secret,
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
      area="Publisher account"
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
              You’ll need your current password and the administrator secret.
              All fields are required.
            </p>
          </aside>
          <section
            className="campus-form editorial-form"
            aria-label="Publisher password"
          >
            <form onSubmit={submit} aria-busy={busy}>
              <PasswordField
                id="curr_password"
                label="Current password"
                autoComplete="current-password"
                value={form.curr_password}
                onChange={change}
              />
              <PasswordField
                id="admin_secret"
                label="Administrator secret"
                autoComplete="off"
                value={form.admin_secret}
                onChange={change}
              />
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
            </form>
          </section>
        </div>
      )}
    </PageFrame>
  );
}
