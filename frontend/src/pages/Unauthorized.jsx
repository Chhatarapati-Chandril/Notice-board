import { Link } from "react-router-dom";
import PageFrame from "../editorial/PageFrame";

export default function Unauthorized() {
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
      </div>
    </PageFrame>
  );
}
