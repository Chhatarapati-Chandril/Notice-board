import { Link } from "react-router-dom";
import { useSelector } from "react-redux";
import { FiArrowUpRight, FiPlus } from "react-icons/fi";
import ProfileMenu from "../components/ProfileMenu";

export function CampusHeader() {
  const { role } = useSelector((s) => s.auth);
  const member = role && role !== "GUEST";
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
            <small>Haryana, India</small>
          </span>
        </Link>
        <nav aria-label="Account navigation">
          {role === "ADMIN" && (
            <Link className="campus-action primary" to="/post-notice">
              <FiPlus aria-hidden="true" /> Publish
            </Link>
          )}
          {member ? (
            <ProfileMenu />
          ) : (
            <Link className="campus-action" to="/login">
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
