import { Link, useLocation } from "react-router-dom";
import { useSelector } from "react-redux";
import { returnFromSearch, withReturnTo } from "../bulletin/routes";
import PageFrame from "../editorial/PageFrame";

export default function Unauthorized() {
  const { role } = useSelector((s) => s.auth);
  const { search } = useLocation();
  const requested = returnFromSearch(search, { publisher: true });
  return (
    <PageFrame
      area="Campus access"
      title="Access restricted"
      description="This page is for bulletin administrators. You can still read the notices available to your account."
    >
      <div className="editorial-receipt">
        <Link className="campus-action primary" to="/noticeboard">
          Read the bulletin
        </Link>
        {(!role || role === "GUEST") && (
          <Link
            className="campus-action"
            to={withReturnTo("/admin/login", requested, { publisher: true })}
          >
            Publisher sign in
          </Link>
        )}
      </div>
    </PageFrame>
  );
}
