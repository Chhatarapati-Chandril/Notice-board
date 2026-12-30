import { Link, useLocation } from "react-router-dom";
import { useSelector } from "react-redux";
import { FiArrowUpRight, FiPlus } from "react-icons/fi";
import ProfileMenu from "../components/ProfileMenu";
import { PUBLISH_PATH, hrefOf, withReturnTo } from "./routes";

export function CampusHeader() {
  const { role } = useSelector((s) => s.auth);
  const location = useLocation();
  const member = role && role !== "GUEST";
  const signingIn = ["/login", "/admin/login", "/forgot-password"].includes(
    location.pathname,
  );
  return (
    <header className="campus-header">
      <a href="#main" className="campus-skip">
        Skip to content
      </a>
      <div className="campus-wrap campus-header-inner">
        <Link
          to="/noticeboard"
          className="campus-brand"
          aria-label="IIIT Sonepat campus bulletin"
        >
          <img src="/logo.png" alt="" width="44" height="44" />
          <span>
            <strong>IIIT Sonepat</strong>
            <small>Academic notice portal</small>
          </span>
        </Link>
        <nav aria-label="Account navigation">
          {role === "ADMIN" && (
            <Link className="campus-action primary" to={PUBLISH_PATH}>
              <FiPlus aria-hidden="true" /> Publish
            </Link>
          )}
          {member ? (
            <ProfileMenu />
          ) : signingIn ? (
            <Link className="campus-action" to="/noticeboard">
              Public bulletin
            </Link>
          ) : (
            <Link
              className="campus-action campus-signin"
              to={withReturnTo("/login", hrefOf(location))}
            >
              Campus sign in <FiArrowUpRight aria-hidden="true" />
            </Link>
          )}
        </nav>
      </div>
    </header>
  );
}
export function CampusFooter() {
  return (
    <footer className="campus-footer">
      <div className="campus-wrap">
        <span>
          IIIT Sonepat <i>/</i> Campus Bulletin
        </span>
        <span>Student-built campus project</span>
      </div>
    </footer>
  );
}
export default function CampusShell({ children }) {
  return (
    <div className="campus">
      <CampusHeader />
      {children}
      <CampusFooter />
    </div>
  );
}
