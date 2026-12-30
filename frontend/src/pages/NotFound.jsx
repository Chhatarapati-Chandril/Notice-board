import { Link } from "react-router-dom";
import PageFrame from "../editorial/PageFrame";
export default function NotFound({ notice = false }) {
  return (
    <PageFrame
      area="Campus communications"
      title={notice ? "Notice unavailable" : "Page not found"}
      description={
        notice
          ? "This notice may have been removed or may not be available to your account."
          : "This address doesn't identify a page on the bulletin. Use the board to find current or archived notices."
      }
    >
      <div className="editorial-receipt">
        <Link className="campus-action primary" to="/noticeboard">
          Read the bulletin
        </Link>
      </div>
    </PageFrame>
  );
}
