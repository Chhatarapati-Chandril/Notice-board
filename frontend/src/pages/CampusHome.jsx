import { Link } from "react-router-dom";
import { useSelector } from "react-redux";
import { FiArrowRight } from "react-icons/fi";
import CampusShell from "../bulletin/CampusShell";
import { PUBLISH_PATH, COLLECTIONS } from "../bulletin/routes";
import { ROLES } from "../bulletin/model";

const notices = [
  {
    title: "Notice board",
    to: COLLECTIONS.recent,
    description: "Read the latest academic, examination and campus notices.",
  },
  {
    title: "Notice archive",
    to: COLLECTIONS.old,
    description: "Find notices published more than 30 days ago.",
  },
  {
    title: "Saved notices",
    to: COLLECTIONS.saved,
    description: "Return to notices bookmarked on this browser.",
  },
];
const recovery = {
  title: "Account recovery",
  to: "/forgot-password",
  description: "Reset a student or professor password.",
};
const guestAccounts = [
  {
    title: "Campus sign in",
    to: "/login",
    description:
      "Use a student or professor account to read notices for your role.",
  },
  recovery,
  {
    title: "Publisher access",
    to: "/admin/login",
    description: "Sign in to publish or manage notices as an administrator.",
  },
];
const publisherAccounts = [
  {
    title: "Publish a notice",
    to: PUBLISH_PATH,
    description: "Create a notice and choose the readers who can see it.",
  },
  {
    title: "Change password",
    to: "/admin/change-password",
    description: "Manage your publisher password.",
  },
];

function Directory({ title, id, entries }) {
  return (
    <section className="portal-section" aria-labelledby={id}>
      <h2 id={id}>{title}</h2>
      <ul className="portal-directory">
        {entries.map(({ title: label, to, description }, index) => (
          <li key={to}>
            <Link
              to={to}
              className="portal-destination"
              aria-label={label}
              aria-describedby={id + "-description-" + index}
            >
              <span className="portal-link-title">
                {label}
                <FiArrowRight aria-hidden="true" />
              </span>
              <span
                id={id + "-description-" + index}
                className="portal-description"
              >
                {description}
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

export default function CampusHome() {
  const { role } = useSelector((s) => s.auth);
  const member = role && role !== "GUEST";
  const entries =
    role === "ADMIN" ? publisherAccounts : member ? [recovery] : guestAccounts;
  return (
    <CampusShell>
      <main id="main" tabIndex="-1" className="campus-wrap campus-home">
        <header className="portal-intro">
          <div>
            <h1>Campus portal</h1>
            <p>
              Read institute announcements and access the services available to
              your campus account.
            </p>
          </div>
          <p className="portal-access">
            {member
              ? `Signed in as ${(ROLES[role] || "campus member").toLowerCase()}`
              : "Public access"}
          </p>
        </header>
        <Directory title="Notices" id="portal-notices" entries={notices} />
        <Directory
          title={
            role === "ADMIN" ? "Publishing and account" : "Account services"
          }
          id="portal-account"
          entries={entries}
        />
      </main>
    </CampusShell>
  );
}
