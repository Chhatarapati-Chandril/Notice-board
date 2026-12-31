import { useContext, useRef } from "react";
import { useSelector } from "react-redux";
import { Link } from "react-router-dom";
import { FiChevronDown, FiLoader } from "react-icons/fi";
import { ROLES } from "../bulletin/model";
import { SignOutContext } from "./signOutContext";

export default function ProfileMenu() {
  const { role, userIdentifier } = useSelector((s) => s.auth);
  const ref = useRef(null);
  const { signingOut, error, signOut } = useContext(SignOutContext);
  const close = () => {
    ref.current.open = false;
    ref.current.querySelector("summary").focus();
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
        {ROLES[role] || "Account"}{" "}
        {signingOut ? (
          <FiLoader className="campus-account-pending" aria-hidden="true" />
        ) : (
          <FiChevronDown aria-hidden="true" />
        )}
      </summary>
      <div className="campus-account-panel">
        {userIdentifier && <small>{userIdentifier}</small>}
        {role === "ADMIN" && (
          <>
            <Link to="/admin/change-password" onClick={close}>Change password</Link>
            <Link to="/admin/security" onClick={close}>Authenticator security</Link>
          </>
        )}
        {error && <p role="alert">{error}</p>}
        <button
          type="button"
          aria-disabled={signingOut}
          aria-busy={signingOut}
          onClick={signOut}
        >
          {signingOut ? "Signing out…" : "Sign out"}
        </button>
      </div>
    </details>
  );
}
