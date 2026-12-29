import { Link } from "react-router-dom";
import { FiArrowLeft } from "react-icons/fi";
import CampusShell from "../bulletin/CampusShell";
import "./editorial.css";

export default function PageFrame({
  area,
  title,
  description,
  back = "/noticeboard",
  backLabel = "Back to bulletin",
  children,
}) {
  return (
    <CampusShell>
      <main id="main" tabIndex="-1" className="campus-wrap editorial-page">
        <Link className="campus-text-action editorial-back" to={back}>
          <FiArrowLeft aria-hidden="true" />
          {backLabel}
        </Link>
        <header className="editorial-mast">
          <p className="campus-kicker">
            <span className="press-rule" />
            {area}
          </p>
          <h1>{title}</h1>
          <p>{description}</p>
        </header>
        {children}
      </main>
    </CampusShell>
  );
}
