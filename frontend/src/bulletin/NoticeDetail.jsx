import { useEffect, useRef } from "react";
import { FiX, FiArrowUpRight, FiPaperclip } from "react-icons/fi";
import { AUDIENCES, formatDate, safeUrl } from "./model";

export default function NoticeDetail({ item, state, onClose, onRetry }) {
  const dialog = useRef(null);
  useEffect(() => {
    const el = dialog.current;
    el.showModal();
    return () => el.close();
  }, []);
  return (
    <dialog
      ref={dialog}
      className="campus-dialog"
      aria-labelledby="notice-heading"
      onCancel={onClose}
      onClick={(e) => {
        if (e.target === dialog.current) onClose();
      }}
    >
      <article>
        <header>
          <span className="campus-kicker">Notice details</span>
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
        ) : state === "error" ? (
          <>
            <h2 id="notice-heading">This notice couldn’t be opened.</h2>
            <p>It may no longer be available to this account.</p>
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
