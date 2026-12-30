import { useRef, useState } from "react";
import { useDispatch } from "react-redux";
import { useNavigate } from "react-router-dom";
import api from "../redux/api";
import { logout } from "../redux/authslice";
import { SignOutContext } from "./signOutContext";

// Keep feedback above the routed pages, so closing the account menu or
// navigating while a request is pending cannot start another sign-out.
export default function SignOutProvider({ children }) {
  const inFlight = useRef(false);
  const [signingOut, setSigningOut] = useState(false);
  const [error, setError] = useState("");
  const dispatch = useDispatch();
  const navigate = useNavigate();

  const signOut = async () => {
    if (inFlight.current) return;
    inFlight.current = true;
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
      inFlight.current = false;
      setSigningOut(false);
    }
    dispatch(logout());
    navigate("/login", { replace: true });
  };

  return (
    <SignOutContext.Provider value={{ signingOut, error, signOut }}>
      <span className="campus-sr" role="status">
        {signingOut ? "Signing out…" : ""}
      </span>
      {children}
    </SignOutContext.Provider>
  );
}
