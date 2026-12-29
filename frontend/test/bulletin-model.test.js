import test from "node:test";
import assert from "node:assert/strict";
import {
  cleanIds,
  parseFilters,
  setFilters,
  formatDate,
  safeUrl,
  savedKey,
  readSaved,
  loadListing,
} from "../src/bulletin/model.js";
const base = parseFilters(new URLSearchParams());
test("unknown filters fall back to legitimate defaults", () => {
  assert.deepEqual(
    parseFilters(
      new URLSearchParams(
        "tab=constructor&date=x&category=NaN&page=-2&limit=999",
      ),
    ),
    base,
  );
});
test("changing collections/filter resets page; pagination preserves the query", () => {
  const old = new URLSearchParams("tab=old&page=3&q=term");
  const next = setFilters(old, { category: 2 });
  assert.equal(next.get("page"), null);
  assert.equal(next.get("q"), "term");
  assert.equal(old.get("page"), "3");
  assert.equal(setFilters(next, { page: 2 }).get("page"), "2");
  assert.equal(
    setFilters(next, { q: "", tab: "recent" }).toString(),
    "category=2",
  );
});
test("saved IDs are isolated by account; old guest bookmarks are retained, not cached notice contents", () => {
  assert.notEqual(savedKey("STUDENT", "a"), savedKey("STUDENT", "b"));
  assert.notEqual(savedKey("STUDENT", "a"), savedKey("PROFESSOR", "a"));
  assert.equal(savedKey("GUEST"), "noticeBookmarks");
  assert.deepEqual(cleanIds([1, 1, "2", -3, 4, {}, NaN]), [1, 4]);
  assert.deepEqual(readSaved("key", { getItem: () => "{broken" }), []);
});
test("zero saved IDs never sends an unbounded request", async () => {
  const r = await loadListing(
    { get: () => assert.fail() },
    { ...base, tab: "saved" },
    [],
  );
  assert.equal(r.pagination.totalItems, 0);
});
test("saved lookup chunks 101 exact IDs, preserves filters, enforces membership, sorts and paginates", async () => {
  const seen = [];
  const api = {
    get: async (_, { params }) => {
      seen.push(params);
      return {
        data: {
          data: {
            items: params.ids
              .split(",")
              .map(Number)
              .map((id) => ({ id, created_at: "2026-01-01" }))
              .concat({ id: 999, created_at: "2026-01-01" }),
          },
        },
      };
    },
  };
  const q = { ...base, tab: "saved", category: "1", search: " Lab ", page: 2 };
  const resp = await loadListing(
    api,
    q,
    Array.from({ length: 101 }, (_, i) => i + 1),
  );
  assert.deepEqual(
    seen.map((x) => x.ids.split(",").length),
    [100, 1],
  );
  assert.ok(
    seen.every(
      (x) =>
        x.tab === "saved" &&
        x.limit === 100 &&
        x.search === "Lab" &&
        x.categoryId === "1",
    ),
  );
  assert.deepEqual(
    resp.items.map((x) => x.id),
    [91, 90, 89, 88, 87, 86, 85, 84, 83, 82],
  );
  assert.equal(resp.pagination.totalPages, 11);
});
test("regular views keep normal pagination and old is never treated as a category ID", async () => {
  let p;
  const expected = { items: [], pagination: { totalItems: 0 } };
  const api = {
    get: async (_, o) => {
      p = o.params;
      return { data: { data: expected } };
    },
  };
  assert.equal(
    await loadListing(api, { ...base, tab: "old", date: "2026-12-20" }, []),
    expected,
  );
  assert.deepEqual(p, {
    tab: "old",
    page: 1,
    limit: 10,
    from: "2026-12-20T00:00:00+05:30",
    to: "2026-12-20T23:59:59.999999+05:30",
  });
});
test("notice date and attachment fallback are explicit", () => {
  assert.equal(formatDate("not-a-date"), "Date unavailable");
  assert.equal(formatDate("2026-12-29T20:00:00Z"), "30 Dec 2026");
  assert.equal(safeUrl("data:text/plain,hello"), null);
  assert.equal(
    safeUrl("https://example.org/file.pdf"),
    "https://example.org/file.pdf",
  );
});
