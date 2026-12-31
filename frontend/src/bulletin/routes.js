import { parseFilters, setFilters } from "./model.js";

/** Public routes are stable, shareable and separate from publisher operations. */
export const HOME_PATH = "/";
export const BOARD_PATH = "/noticeboard";
export const PUBLISH_PATH = `${BOARD_PATH}/publish`;
export const COLLECTIONS = {
  recent: BOARD_PATH,
  old: `${BOARD_PATH}/archive`,
  saved: `${BOARD_PATH}/saved`,
};
const collectionByPath = Object.fromEntries(
  Object.entries(COLLECTIONS).map(([tab, path]) => [path, tab]),
);
const base = "https://campus.invalid";

export function validNoticeId(value) {
  const str = String(value ?? "");
  if (!/^[1-9]\d*$/.test(str)) return null;
  const id = Number(str);
  return Number.isSafeInteger(id) && id <= 2147483647 ? id : null;
}
export function normalizePath(path) {
  return path.toLowerCase().replace(/\/+$/, "") || "/";
}
export function boardRoute(pathname) {
  const path = normalizePath(pathname);
  if (Object.hasOwn(collectionByPath, path))
    return { tab: collectionByPath[path], detail: false };
  const match = /^\/noticeboard\/notices\/([^/]+)$/.exec(path);
  return match ? { detail: true, id: validNoticeId(match[1]) } : null;
}
export function collectionLocation(tab, params) {
  const query = new URLSearchParams(params);
  query.delete("tab");
  return {
    pathname: COLLECTIONS[tab] ?? BOARD_PATH,
    search: query.size ? `?${query}` : "",
  };
}
/** Apply each filter to the committed browser URL, not a potentially stale
 * React render. Rapid independent filter events must compose in history. */
export function updateCollectionLocation(location, changes) {
  const route = boardRoute(location.pathname);
  if (!route) return null;
  const params = new URLSearchParams(location.search);
  const tab = changes.tab ?? route.tab ?? parseFilters(params).tab;
  return collectionLocation(tab, setFilters(params, changes));
}
export function detailLocation(id, tab, params) {
  const query = new URLSearchParams(params);
  query.delete("tab");
  if (tab !== "recent") query.set("tab", tab);
  return {
    pathname: `${BOARD_PATH}/notices/${id}`,
    search: query.size ? `?${query}` : "",
  };
}
export const hrefOf = ({ pathname, search = "" }) => pathname + search;
export const EDIT_PATH = (id) => `${BOARD_PATH}/notices/${id}/edit`;

/** Former query-based collections and home routes keep working, with one canonical URL. */
export function canonicalCollection(pathname, search) {
  const path = normalizePath(pathname);
  const params = new URLSearchParams(search);
  // The portal is home again. Only older home links carrying notice filters
  // (or the explicit former board alias) should go to a collection.
  const legacyHomeFilters =
    ["/", "/home"].includes(path) &&
    ["tab", "q", "category", "date", "page", "limit"].some((key) =>
      params.has(key),
    );
  const alias = path === "/home/noticeboard" || legacyHomeFilters;
  if (!alias && !Object.hasOwn(collectionByPath, path)) return null;
  const explicit = collectionByPath[path];
  const legacy = params.get("tab");
  const tab =
    explicit && explicit !== "recent"
      ? explicit
      : Object.hasOwn(COLLECTIONS, legacy)
        ? legacy
        : "recent";
  return collectionLocation(tab, params);
}
function normalizePublisherPath(path) {
  if (path === "/post-notice" || path === PUBLISH_PATH) return PUBLISH_PATH;
  if (["/admin/change-password","/admin/security"].includes(path)) return path;
  const match =
    /^\/noticeboard\/(?:edit\/([^/]+)|notices\/([^/]+)\/edit)$/.exec(path);
  const id = validNoticeId(match?.[1] ?? match?.[2]);
  return id === null ? null : EDIT_PATH(id);
}
export function isPublisherPath(pathname) {
  return normalizePublisherPath(normalizePath(pathname)) !== null;
}
/** Never follow arbitrary external destinations, credentials, or a sign-in loop. */
export function safeReturnTo(
  value,
  { publisher = false, collectionOnly = false, fallback = BOARD_PATH } = {},
) {
  if (
    typeof value !== "string" ||
    !value.startsWith("/") ||
    value.startsWith("//") ||
    value.includes("\\")
  )
    return fallback;
  let url;
  try {
    url = new URL(value, base);
  } catch {
    return fallback;
  }
  if (url.origin !== base || url.username || url.password) return fallback;
  const path = normalizePath(url.pathname);
  const canonical = canonicalCollection(path, url.search);
  if (canonical) return hrefOf(canonical);
  if (collectionOnly) return fallback;
  if (path === HOME_PATH || path === "/home") return HOME_PATH;
  const record = boardRoute(path);
  if (record?.detail && record.id !== null) return path + url.search;
  const admin = publisher ? normalizePublisherPath(path) : null;
  return admin ? admin + url.search : fallback;
}
export function withReturnTo(path, value, options = {}) {
  const fallback =
    options.fallback ??
    (["/login", "/admin/login", "/forgot-password"].includes(path)
      ? HOME_PATH
      : BOARD_PATH);
  const destination = safeReturnTo(value, { ...options, fallback });
  if (destination === fallback) return path;
  return `${path}?${new URLSearchParams({ returnTo: destination })}`;
}
export const returnFromSearch = (search, options = {}) =>
  safeReturnTo(new URLSearchParams(search).get("returnTo"), {
    fallback: HOME_PATH,
    ...options,
  });
export function pageTitle(pathname) {
  const path = normalizePath(pathname);
  const record = boardRoute(path);
  if (record)
    return record.detail
      ? "Notice details"
      : {
          recent: "Current notices",
          old: "Notice archive",
          saved: "Saved notices",
        }[record.tab];
  if (isPublisherPath(path))
    return path.includes("edit")
      ? "Edit notice"
      : path.includes("password")
        ? "Change password"
        : path === "/admin/security" ? "Authenticator security" : "Publish a notice";
  return (
    {
      "/login": "Campus sign in",
      "/admin/login": "Publisher sign in",
      "/forgot-password": "Recover access",
      "/unauthorized": "Access restricted",
    }[path] ||
    (["/", "/home", "/home/noticeboard"].includes(path)
      ? "Campus portal"
      : "Page not found")
  );
}
