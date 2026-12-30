export const VIEWS = {
  recent: {
    label: "Current",
    title: "Current notices",
    note: "Published in the past 30 days.",
  },
  old: {
    label: "Archive",
    title: "Notice archive",
    note: "Notices published more than 30 days ago.",
  },
  saved: {
    label: "Saved",
    title: "Saved notices",
    note: "Bookmarked on this device, from any publication date.",
  },
};
export const PAGE_SIZES = [10, 20, 30, 50];
export const AUDIENCES = {
  PUBLIC: "Everyone",
  STUDENTS: "Students",
  PROFESSORS: "Professors",
  BOTH: "Students and professors",
};
export const ROLES = {
  GUEST: "Public",
  STUDENT: "Student",
  PROFESSOR: "Professor",
  ADMIN: "Administrator",
};
const dateOptions = {
  day: "numeric",
  month: "short",
  year: "numeric",
  timeZone: "Asia/Kolkata",
};
const dateFormat = new Intl.DateTimeFormat("en-GB", dateOptions);
export const formatDate = (value) =>
  value && Number.isFinite(Date.parse(value))
    ? dateFormat.format(new Date(value))
    : "Date unavailable";
export const safeUrl = (value) => {
  try {
    const u = new URL(value);
    return /^https?:$/.test(u.protocol) ? u.href : null;
  } catch {
    return null;
  }
};
export const savedKey = (role, identifier) =>
  role && role !== "GUEST"
    ? "bulletin.saved:" + role + ":" + (identifier || "account")
    : "noticeBookmarks";
export const cleanIds = (value) =>
  Array.isArray(value)
    ? [
        ...new Set(
          value.filter(
            (id) => Number.isSafeInteger(id) && id > 0 && id <= 2147483647,
          ),
        ),
      ]
    : [];
export function readSaved(key, storage) {
  try {
    return cleanIds(JSON.parse(storage.getItem(key)));
  } catch {
    return [];
  }
}
function validCalendarDay(value) {
  if (!/^[1-9]\d{3}-\d{2}-\d{2}$/.test(value)) return false;
  const instant = new Date(value + "T00:00:00Z");
  return (
    Number.isFinite(instant.getTime()) &&
    instant.toISOString().slice(0, 10) === value
  );
}
export function parseFilters(params, pathTab) {
  const tab = pathTab ?? params.get("tab");
  const size = Number(params.get("limit"));
  const category = params.get("category") || "";
  const date = params.get("date") || "";
  const page = Number(params.get("page"));
  return {
    tab: Object.hasOwn(VIEWS, tab) ? tab : "recent",
    search: params.get("q") || "",
    category:
      /^[1-9]\d*$/.test(category) && Number(category) <= 2147483647
        ? category
        : "",
    date: validCalendarDay(date) ? date : "",
    limit: PAGE_SIZES.includes(size) ? size : PAGE_SIZES[0],
    page:
      Number.isSafeInteger(page) && page > 0 && page <= 2147483647 ? page : 1,
  };
}
export function setFilters(current, changes) {
  const next = new URLSearchParams(current);
  if (!Object.hasOwn(changes, "page")) next.delete("page");
  for (const [key, value] of Object.entries(changes)) {
    if (
      value === "" ||
      (key === "tab" && value === "recent") ||
      (key === "limit" && Number(value) === 10) ||
      (key === "page" && Number(value) === 1)
    )
      next.delete(key);
    else next.set(key, String(value));
  }
  return next;
}
export async function loadListing(api, query, ids, signal) {
  const { tab, page, limit, search, category, date } = query;
  const params = {
    tab,
    page,
    limit,
    ...(search.trim() && { search: search.trim() }),
    ...(category && { categoryId: category }),
    ...(date && {
      from: date + "T00:00:00+05:30",
      to: date + "T23:59:59.999999+05:30",
    }),
  };
  const fetch = async (p) =>
    (await api.get("/noticeboard/notices", { params: p, signal })).data.data;
  if (tab !== "saved") return fetch(params);
  // Query only exact saved IDs. The server enforces audience for each chunk,
  // including archived notices; no notice body or title persists on the device.
  const rows = [];
  for (let i = 0; i < ids.length; i += 100) {
    const allowed = ids.slice(i, i + 100);
    const result = await fetch({
      ...params,
      page: 1,
      limit: 100,
      ids: allowed.join(","),
    });
    rows.push(...result.items.filter((n) => allowed.includes(n.id)));
  }
  rows.sort(
    (a, b) =>
      Date.parse(b.created_at) - Date.parse(a.created_at) || b.id - a.id,
  );
  return {
    items: rows.slice((page - 1) * limit, page * limit),
    pagination: {
      page,
      limit,
      totalItems: rows.length,
      totalPages: Math.ceil(rows.length / limit),
    },
  };
}
