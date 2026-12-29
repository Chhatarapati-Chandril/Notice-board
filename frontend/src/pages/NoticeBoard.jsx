import { useCallback, useMemo, useRef, useState } from "react";
import { useSearchParams, Link } from "react-router-dom";
import { useSelector } from "react-redux";
import {
  FiArrowLeft,
  FiArrowRight,
  FiBookmark,
  FiArchive,
  FiList,
} from "react-icons/fi";
import api from "../redux/api";
import CampusShell from "../bulletin/CampusShell";
import CampusDrawing from "../bulletin/CampusDrawing";
import NoticeDetail from "../bulletin/NoticeDetail";
import BoardFilters from "../bulletin/BoardFilters";
import { NoticeList, BoardState } from "../bulletin/NoticeList";
import {
  VIEWS,
  ROLES,
  PAGE_SIZES,
  loadListing,
  parseFilters,
  readSaved,
  savedKey,
  setFilters,
} from "../bulletin/model";
import useResource from "../bulletin/useResource";

const getCategories = (signal) =>
  api.get("/noticeboard/categories", { signal }).then((r) => r.data.data);
const ICONS = { recent: FiList, old: FiArchive, saved: FiBookmark };
const EMPTY = [];
export default function NoticeBoard() {
  const { role, userIdentifier, userId } = useSelector((s) => s.auth);
  const key = savedKey(role, userId ? "id:"+userId : userIdentifier);
  return <Board key={key} role={role || "GUEST"} storageKey={key} />;
}
function Board({ role, storageKey }) {
  const [params, setParams] = useSearchParams(),
    query = useMemo(() => parseFilters(params), [params]);
  const [saved, setSaved] = useState(() => readSaved(storageKey, localStorage));
  const [selected, setSelected] = useState(null),
    [message, setMessage] = useState("");
  const opener = useRef(null);
  const openNotice = (id, el) => {
    opener.current = el;
    setSelected(id);
  };
  const closeNotice = () => {
    setSelected(null);
    requestAnimationFrame(() => opener.current?.focus());
  };
  const ids = query.tab === "saved" ? saved : EMPTY;
  const listing = useResource(
    useCallback((signal) => loadListing(api, query, ids, signal), [query, ids]),
  );
  const categories = useResource(getCategories);
  const detail = useResource(
    useMemo(
      () =>
        selected !== null
          ? (signal) =>
              api
                .get("/noticeboard/notices/" + selected, { signal })
                .then((r) => r.data.data)
          : null,
      [selected],
    ),
  );
  const view = VIEWS[query.tab],
    rows = listing.data?.items || EMPTY,
    pager = listing.data?.pagination,
    pages = Math.max(1, pager?.totalPages || 0);
  const filtered = !!(query.search || query.date || query.category),
    clear = () => update({ q: "", date: "", category: "" });
  const update = (changes) => setParams((p) => setFilters(p, changes));
  const toggle = (id) => {
    const next = saved.includes(id)
      ? saved.filter((n) => n !== id)
      : [...saved, id];
    setSaved(next);
    try {
      localStorage.setItem(storageKey, JSON.stringify(next));
    } catch {
      setMessage(
        "Saved for this visit only; your browser storage is unavailable.",
      );
    }
  };
  const remove = async (n) => {
    if (!window.confirm(`Delete “${n.title}”? This removes it from the board.`))
      return;
    try {
      await api.delete("/noticeboard/notices/" + n.id);
      setMessage("Notice deleted.");
      if (rows.length === 1 && query.page > 1) update({ page: query.page - 1 });
      else listing.retry();
    } catch {
      setMessage("The notice couldn’t be deleted. Please try again.");
    }
  };
  return (
    <CampusShell>
      <main id="main" className="campus-wrap bulletin-main">
        <section className="bulletin-mast">
          <div>
            <p className="campus-kicker">
              <span className="press-rule" /> Campus communications
            </p>
            <h1>
              Campus Bulletin<span>.</span>
            </h1>
            <p>
              Academic notices, examinations and announcements from across the
              institute.
            </p>
          </div>
          <CampusDrawing />
        </section>
        <div className="bulletin-layout">
          <aside className="bulletin-sidebar">
            <p className="campus-kicker">Browse the board</p>
            <nav aria-label="Notice collections">
              {Object.entries(VIEWS).map(([key, { label }]) => {
                const Icon = ICONS[key];
                return (
                  <Link
                    key={key}
                    to={{
                      pathname: "/noticeboard",
                      search: setFilters(params, {
                        tab: key,
                        date: "",
                        category: "",
                        q: "",
                      }).toString(),
                    }}
                    aria-current={key === query.tab ? "page" : undefined}
                  >
                    <Icon aria-hidden="true" />
                    {label}
                  </Link>
                );
              })}
            </nav>
            <div className="bulletin-audience">
              <span className="campus-kicker">Your access</span>
              <strong>{ROLES[role]} board</strong>
              <p>
                {role === "GUEST"
                  ? "You’re reading public notices. Sign in for announcements shared with your campus role."
                  : "Notices visible to your campus role appear here."}
              </p>
              {role === "GUEST" && (
                <Link to="/login">
                  Campus sign in <FiArrowRight aria-hidden="true" />
                </Link>
              )}
            </div>
          </aside>
          <section className="bulletin-feed" aria-labelledby="feed-title">
            <div className="feed-heading">
              <div>
                <h2 id="feed-title">{view.title}</h2>
                <p>
                  {query.date
                    ? "Showing the selected publication date."
                    : view.note}
                </p>
              </div>
              {pager && (
                <span className="result-count" aria-live="polite">
                  {pager.totalItems}{" "}
                  {pager.totalItems === 1 ? "notice" : "notices"}
                </span>
              )}
            </div>
            <BoardFilters
              key={query.search}
              query={query}
              categories={categories.data || EMPTY}
              categoryState={categories.state}
              retryCategories={categories.retry}
              update={update}
            />
            {filtered && (
              <div className="board-filter-status">
                {query.search && <span>Results for “{query.search}” </span>}
                <button className="campus-text-action" onClick={clear}>
                  Clear filters
                </button>
              </div>
            )}
            {message && (
              <p role="status" className="board-filter-status">
                {message}
              </p>
            )}
            {listing.state === "loading" ? (
              <BoardState
                title="Loading notices…"
                note="Retrieving the latest entries."
              />
            ) : listing.state === "error" ? (
              <BoardState
                error
                title="The board couldn’t load."
                note="Your filters are still here. Try again to reconnect."
                action={listing.retry}
                label="Retry"
              />
            ) : rows.length > 0 ? (
              <NoticeList
                items={rows}
                saved={saved}
                onOpen={openNotice}
                onSave={toggle}
                admin={role === "ADMIN"}
                onDelete={remove}
              />
            ) : query.page > pages ? (
              <BoardState
                title="This page is no longer available."
                note="The number of notices has changed."
                action={() => update({ page: 1 })}
                label="Go to first page"
              />
            ) : filtered ? (
              <BoardState
                title="No notices match these filters."
                note="Try a different title, category or publication date."
                action={clear}
                label="Clear filters"
              />
            ) : query.tab === "saved" ? (
              <BoardState
                title="No saved notices to show."
                note="Use the bookmark beside a notice to keep it on this device."
              />
            ) : (
              <BoardState
                title={
                  query.tab === "old"
                    ? "No archived notices yet."
                    : "No current notices yet."
                }
                note={
                  query.tab === "old"
                    ? "Notices move to the archive after 30 days."
                    : "When notices are published for your audience, they’ll appear here."
                }
                action={() =>
                  update({ tab: query.tab === "recent" ? "old" : "recent" })
                }
                label={
                  query.tab === "recent"
                    ? "Browse the archive"
                    : "View current notices"
                }
              />
            )}
            {pager && pager.totalItems > 0 && (
              <div className="board-pagination">
                <label>
                  Per page{" "}
                  <select
                    value={query.limit}
                    onChange={(e) => update({ limit: e.target.value })}
                  >
                    {PAGE_SIZES.map((n) => (
                      <option key={n}>{n}</option>
                    ))}
                  </select>
                </label>
                <div>
                  <button
                    className="campus-icon"
                    disabled={query.page <= 1}
                    onClick={() => update({ page: query.page - 1 })}
                    aria-label="Previous page"
                  >
                    <FiArrowLeft />
                  </button>
                  <span>
                    Page {query.page} of {pages}
                  </span>
                  <button
                    className="campus-icon"
                    disabled={query.page >= pages}
                    onClick={() => update({ page: query.page + 1 })}
                    aria-label="Next page"
                  >
                    <FiArrowRight />
                  </button>
                </div>
              </div>
            )}
          </section>
        </div>
      </main>
      {selected !== null && (
        <NoticeDetail
          item={detail.data}
          state={detail.state}
          onRetry={detail.retry}
          onClose={closeNotice}
        />
      )}
    </CampusShell>
  );
}
