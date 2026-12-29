import { useRef, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { Link, useNavigate } from "react-router-dom";
import { FiChevronDown } from "react-icons/fi";
import { ROLES } from "../bulletin/model";
import api from "../redux/api";
import { logout } from "../redux/authslice";

export default function ProfileMenu() {
  const { role, userIdentifier } = useSelector((s) => s.auth);
  const ref = useRef(null),
    dispatch = useDispatch(),
    navigate = useNavigate();
  const [signingOut, setSigningOut] = useState(false);
  const [error, setError] = useState("");
  const close = () => {
    ref.current.open = false;
    ref.current.querySelector("summary").focus();
  };
  const signOut = async () => {
    if (signingOut) return;
    setSigningOut(true);
    setError("");
    try {
      await api.post("/auth/logout");
    } catch (e) {
      if (e.response?.status !== 401) {
        setError("Couldn’t sign out. Check your connection and try again.");
        return;
      }
    } finally {
      setSigningOut(false);
    }
    dispatch(logout());
    navigate("/login", { replace: true });
  };
  return (
    <details
      ref={ref}
      className="campus-account"
      onKeyDown={(e) => {
        if (e.key === "Escape") close();
      }}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget))
          ref.current.open = false;
      }}
    >
      <summary className="campus-action">
        {ROLES[role] || "Account"} <FiChevronDown aria-hidden="true" />
      </summary>
      <div className="campus-account-panel">
        {userIdentifier && <small>{userIdentifier}</small>}
        <Link to="/noticeboard" onClick={close}>
          Notice board
        </Link>
        {role === "ADMIN" && (
          <Link to="/admin/change-password" onClick={close}>
            Change password
          </Link>
        )}
        {error && <p role="alert">{error}</p>}
        <button type="button" aria-disabled={signingOut} onClick={signOut}>
          {signingOut ? "Signing out…" : "Sign out"}
        </button>
      </div>
    </details>
  );
}
