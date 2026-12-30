import {
  FiArrowRight,
  FiBookmark,
  FiFileText,
  FiEdit2,
  FiTrash2,
} from "react-icons/fi";
import { Link } from "react-router-dom";
import { formatDate } from "./model";
import { EDIT_PATH } from "./routes";

export function BoardState({ title, note, action, label, error = false }) {
  return (
    <div className="board-state" role={error ? "alert" : "status"}>
      <span className="board-state-icon" aria-hidden="true">
        <FiFileText />
      </span>
      <div>
        <h3>{title}</h3>
        <p>{note}</p>
        {action && (
          <button className="campus-text-action" onClick={action}>
            {label} <FiArrowRight aria-hidden="true" />
          </button>
        )}
      </div>
    </div>
  );
}
export function NoticeList({
  items,
  saved,
  onOpen,
  noticeLocation,
  fromBoard,
  onSave,
  admin,
  onDelete,
}) {
  return (
    <>
      <div className="notice-table-head" aria-hidden="true">
        <span>Published</span>
        <span>Notice</span>
        <span>{admin ? "Actions" : "Saved"}</span>
      </div>
      <ol className="notice-ledger">
        {items.map((n) => (
          <li key={n.id}>
            <div className="notice-date">
              <time dateTime={n.created_at}>{formatDate(n.created_at)}</time>
            </div>
            <div className="notice-description">
              <h3>
                <Link
                  to={noticeLocation(n.id)}
                  state={{ fromBoard }}
                  data-notice-id={n.id}
                  onClick={(event) => onOpen(event, n.id)}
                >
                  {n.title}
                </Link>
              </h3>
              <small>{n.category?.name || "Notice"}</small>
            </div>
            <div className="notice-tools">
              <button
                className="campus-icon"
                aria-label={`Save ${n.title}`}
                aria-pressed={saved.includes(n.id)}
                onClick={() => onSave(n.id)}
              >
                <FiBookmark />
              </button>
              {admin && (
                <>
                  <Link
                    className="campus-icon"
                    aria-label={`Edit ${n.title}`}
                    to={EDIT_PATH(n.id)}
                    state={{ fromBoard }}
                  >
                    <FiEdit2 />
                  </Link>
                  <button
                    className="campus-icon"
                    aria-label={`Delete ${n.title}`}
                    onClick={() => onDelete(n)}
                  >
                    <FiTrash2 />
                  </button>
                </>
              )}
            </div>
          </li>
        ))}
      </ol>
    </>
  );
}
