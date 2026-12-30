import { useEffect, useRef } from "react";
import { Link } from "react-router-dom";
import { FiX, FiArrowUpRight, FiPaperclip } from "react-icons/fi";
import { AUDIENCES, formatDate, safeUrl } from "./model";

export default function NoticeDetail({
  item,
  state,
  signIn,
  onClose,
  onRetry,
}) {
  const dialog = useRef(null);
  useEffect(() => {
    const el = dialog.current;
    el.showModal();
    return () => el.close();
  }, []);
  useEffect(() => {
    if (state === "ready" && item?.title)
      document.title = `${item.title} | IIIT Sonepat`;
    else if (state === "unavailable")
      document.title = "Notice unavailable | IIIT Sonepat";
  }, [item, state]);
  return (
    <dialog
      ref={dialog}
      className="campus-dialog"
      aria-labelledby="notice-heading"
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onClick={(e) => {
        if (e.target === dialog.current) onClose();
      }}
    >
      <article>
        <header>
          <span className="campus-dialog-label">Notice details</span>
          <button
            className="campus-icon"
            onClick={onClose}
            aria-label="Close notice"
            autoFocus
          >
            <FiX />
          </button>
        </header>
        {state === "loading" ? (
          <h2 id="notice-heading" role="status">
            Opening notice…
          </h2>
        ) : state === "unavailable" ? (
          <>
            <h2 id="notice-heading">Notice unavailable</h2>
            <p>
              This notice may have been removed or may not be available to your
              account.
            </p>
            <div className="detail-actions">
              <button className="campus-action" onClick={onClose}>
                Return to the board
              </button>
              {signIn && (
                <Link className="campus-action primary" to={signIn}>
                  Campus sign in
                </Link>
              )}
            </div>
          </>
        ) : state === "error" ? (
          <>
            <h2 id="notice-heading">This notice couldn’t be opened.</h2>
            <p>Check your connection and try again.</p>
            <button className="campus-action" onClick={onRetry}>
              Try again
            </button>
          </>
        ) : (
          <>
            <div className="campus-small-meta">
              {item.category?.name} <span> / </span>{" "}
              {formatDate(item.created_at)}
            </div>
            <h2 id="notice-heading">{item.title}</h2>
            {item.audience && (
              <p className="campus-small-meta">
                Audience: {AUDIENCES[item.audience] || item.audience}
              </p>
            )}
            {item.content && <p className="campus-body-copy">{item.content}</p>}
            {item.files?.length > 0 && (
              <section aria-label="Attachments">
                <h3>Attachments</h3>
                {item.files.map((f, i) => {
                  const url = safeUrl(f.file_url);
                  return (
                    url && (
                      <a
                        className="campus-attachment"
                        key={f.file_url + i}
                        href={url}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        <FiPaperclip aria-hidden="true" />
                        <span>
                          {f.original_name || "Attachment " + (i + 1)}
                        </span>
                        <FiArrowUpRight aria-hidden="true" />
                        <span className="campus-sr"> (opens in a new tab)</span>
                      </a>
                    )
                  );
                })}
              </section>
            )}
          </>
        )}
      </article>
    </dialog>
  );
}
