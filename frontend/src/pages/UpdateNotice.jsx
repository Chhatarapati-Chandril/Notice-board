import { useParams } from "react-router-dom";
import NoticeEditor from "../editorial/NoticeEditor";

export default function UpdateNotice() {
  const { id } = useParams();
  return <NoticeEditor id={id} />;
}
