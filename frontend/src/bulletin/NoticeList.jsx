import {
  FiArrowRight,
  FiBookmark,
  FiFileText,
  FiEdit2,
  FiTrash2,
} from "react-icons/fi";
import { Link } from "react-router-dom";
import { formatDate } from "./model";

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
export function NoticeList({ items, saved, onOpen, onSave, admin, onDelete }) {
  return (
    <ol className="notice-ledger">
      {items.map((n) => (
        <li key={n.id}>
          <div className="notice-date">
            <time dateTime={n.created_at}>{formatDate(n.created_at)}</time>
          </div>
          <div className="notice-description">
            <small>{n.category?.name || "Notice"}</small>
            <h3>
              <button
                type="button"
                onClick={(e) => onOpen(n.id, e.currentTarget)}
              >
                {n.title}
              </button>
            </h3>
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
                  to={`/noticeboard/edit/${n.id}`}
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
  );
}
