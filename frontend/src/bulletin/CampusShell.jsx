import { Link, NavLink, useLocation } from "react-router-dom";
import { useSelector } from "react-redux";
import { FiPlus } from "react-icons/fi";
import ProfileMenu from "../components/ProfileMenu";
import {
  HOME_PATH,
  BOARD_PATH,
  PUBLISH_PATH,
  hrefOf,
  withReturnTo,
} from "./routes";

const instituteName = "Indian Institute of Information Technology, Sonepat";
const portalName = "Notice Board";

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
      <div className="campus-wrap campus-masthead">
        <Link
          to={HOME_PATH}
          className="campus-masthead-artwork"
          aria-label={`${instituteName} ${portalName} home`}
        >
          <img
            src="/institute-masthead-review.png"
            alt="भारतीय सूचना प्रौद्योगिकी संस्थान सोनीपत — Indian Institute of Information Technology Sonepat. An Institute of National Importance."
            width="1832"
            height="220"
          />
        </Link>
        <div className="campus-masthead-service">
          <div>
            <span className="campus-masthead-title">{portalName}</span>
          </div>
          {(member || !signingIn) && (
            <nav aria-label="Account navigation">
              {role === "ADMIN" && (
                <Link className="campus-action primary" to={PUBLISH_PATH}>
                  <FiPlus aria-hidden="true" /> Publish
                </Link>
              )}
              {member ? (
                <ProfileMenu />
              ) : (
                <Link
                  className="campus-action campus-signin"
                  to={withReturnTo("/login", hrefOf(location))}
                >
                  Campus sign in
                </Link>
              )}
            </nav>
          )}
        </div>
      </div>
      <div className="campus-navigation">
        <nav className="campus-wrap" aria-label="Campus navigation">
          <NavLink end to={HOME_PATH}>
            Home
          </NavLink>
          <NavLink to={BOARD_PATH}>Notice board</NavLink>
        </nav>
      </div>
    </header>
  );
}
export function CampusFooter() {
  return (
    <footer className="campus-footer">
      <div className="campus-wrap">
        <Link to={HOME_PATH}>IIIT Sonepat {portalName}</Link>
        <span>Independently operated campus service</span>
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
