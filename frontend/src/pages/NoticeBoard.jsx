import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useLocation, useNavigate, Link } from "react-router-dom";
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
import {
  boardRoute,
  collectionLocation,
  detailLocation,
  hrefOf,
  withReturnTo,
} from "../bulletin/routes";

const getCategories = (signal) =>
  api.get("/noticeboard/categories", { signal }).then((r) => r.data.data);
const ICONS = { recent: FiList, old: FiArchive, saved: FiBookmark };
const EMPTY = [];
export default function NoticeBoard() {
  const { role, userIdentifier, userId } = useSelector((s) => s.auth);
  const key = savedKey(role, userId ? "id:" + userId : userIdentifier);
  return <Board key={key} role={role || "GUEST"} storageKey={key} />;
}
function Board({ role, storageKey }) {
  const location = useLocation(),
    navigate = useNavigate();
  const route = boardRoute(location.pathname);
  const params = useMemo(
    () => new URLSearchParams(location.search),
    [location.search],
  );
  // Only the collection and filters drive listing requests. Opening a record adds
  // a route segment (and optionally a legacy tab parameter), not a new feed query.
  const tab = route.tab ?? parseFilters(params).tab;
  const filterKey = useMemo(() => {
    const filters = new URLSearchParams(params);
    filters.delete("tab");
    return filters.toString();
  }, [params]);
  const query = useMemo(
    () => parseFilters(new URLSearchParams(filterKey), tab),
    [filterKey, tab],
  );
  const [saved, setSaved] = useState(() => readSaved(storageKey, localStorage));
  const [message, setMessage] = useState("");
  const selected = route.id ?? null,
    isDetail = route.detail;
  const opener = useRef(null),
    priorDetail = useRef(isDetail),
    feedTitle = useRef(null);
  const onOpen = (event, id) => {
    if (
      event.button === 0 &&
      !event.ctrlKey &&
      !event.metaKey &&
      !event.shiftKey &&
      !event.altKey
    )
      opener.current = { element: event.currentTarget, id };
  };
  const currentCollection = collectionLocation(query.tab, params);
  const closeNotice = () => {
    if (location.state?.fromBoard === hrefOf(currentCollection)) navigate(-1);
    else navigate(currentCollection, { replace: true });
  };
  useEffect(() => {
    if (priorDetail.current && !isDetail) {
      const frame = requestAnimationFrame(() => {
        const previous = opener.current;
        const target = previous?.element.isConnected
          ? previous.element
          : previous
            ? document.querySelector(`[data-notice-id="${previous.id}"]`)
            : null;
        (target || feedTitle.current)?.focus();
      });
      priorDetail.current = isDetail;
      return () => cancelAnimationFrame(frame);
    }
    priorDetail.current = isDetail;
  }, [isDetail]);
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
  const update = (changes) =>
    navigate(
      collectionLocation(changes.tab ?? query.tab, setFilters(params, changes)),
    );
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
      <main id="main" tabIndex="-1" className="campus-wrap bulletin-main">
        <section className="bulletin-mast">
          <div>
            <p className="campus-kicker">
              <span className="press-rule" /> Campus communications
            </p>
            <h1>Campus Bulletin</h1>
            <p>
              Academic notices, examinations and announcements from across the
              institute.
            </p>
          </div>
          <div className="bulletin-context">
            <span className="campus-kicker">Your access</span>
            <strong>{ROLES[role]} board</strong>
            <p>
              {role === "GUEST"
                ? "Public notices. Sign in for announcements shared with your campus role."
                : "Notices visible to your campus role appear here."}
            </p>
          </div>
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
                    to={collectionLocation(
                      key,
                      setFilters(params, {
                        tab: key,
                        date: "",
                        category: "",
                        q: "",
                      }),
                    )}
                    aria-current={key === query.tab ? "page" : undefined}
                  >
                    <Icon aria-hidden="true" />
                    {label}
                  </Link>
                );
              })}
            </nav>
          </aside>
          <section className="bulletin-feed" aria-labelledby="feed-title">
            <div className="feed-heading">
              <div>
                <h2 id="feed-title" ref={feedTitle} tabIndex="-1">
                  {view.title}
                </h2>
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
                onOpen={onOpen}
                noticeLocation={(id) => detailLocation(id, query.tab, params)}
                fromBoard={hrefOf(currentCollection)}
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
      {isDetail && (
        <NoticeDetail
          item={detail.data}
          state={
            selected === null || [403, 404].includes(detail.status)
              ? "unavailable"
              : detail.state
          }
          signIn={
            role === "GUEST" && selected !== null
              ? withReturnTo("/login", hrefOf(location))
              : null
          }
          onRetry={detail.retry}
          onClose={closeNotice}
        />
      )}
    </CampusShell>
  );
}
