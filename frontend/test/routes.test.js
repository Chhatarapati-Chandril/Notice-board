import test from "node:test";
import assert from "node:assert/strict";
import {
  boardRoute,
  canonicalCollection,
  collectionLocation,
  detailLocation,
  hrefOf,
  safeReturnTo,
  validNoticeId,
  isPublisherPath,
  withReturnTo,
  returnFromSearch,
  pageTitle,
  updateCollectionLocation,
} from "../src/bulletin/routes.js";
import { parseFilters } from "../src/bulletin/model.js";

test("semantic collections migrate legacy tabs and retain all query filters", () => {
  assert.deepEqual(
    canonicalCollection("/home", "?tab=old&q=semester&category=2&page=3"),
    {
      pathname: "/noticeboard/archive",
      search: "?q=semester&category=2&page=3",
    },
  );
  assert.equal(
    hrefOf(canonicalCollection("/noticeboard/saved", "?tab=old&q=x")),
    "/noticeboard/saved?q=x",
  );
  assert.equal(
    hrefOf(canonicalCollection("/", "?tab=unknown")),
    "/noticeboard",
  );
  assert.equal(canonicalCollection("/home/not-a-page", ""), null);
  assert.equal(boardRoute("/noticeboard/missing"), null);
  assert.equal(boardRoute("/noticeboard/archive").tab, "old");
  const detail = detailLocation(2, "saved", "?category=3&page=2");
  assert.equal(
    hrefOf(detail),
    "/noticeboard/notices/2?category=3&page=2&tab=saved",
  );
  assert.equal(
    hrefOf(collectionLocation("saved", detail.search)),
    "/noticeboard/saved?category=3&page=2",
  );
});
test("record IDs and query values cannot become malformed backend parameters", () => {
  for (const value of [
    "0",
    "-1",
    "2199999999",
    "2e3",
    "02",
    "2/3",
    "abc",
    null,
  ])
    assert.equal(validNoticeId(value), null);
  assert.equal(validNoticeId("2147483647"), 2147483647);
  assert.deepEqual(boardRoute("/noticeboard/notices/0"), {
    detail: true,
    id: null,
  });
  assert.deepEqual(boardRoute("/noticeboard/notices/7"), {
    detail: true,
    id: 7,
  });
  const bad = parseFilters(
    new URLSearchParams(
      "category=999999999999&date=2026-02-30&page=99999999999999",
    ),
    "old",
  );
  assert.equal(bad.category, "");
  assert.equal(bad.date, "");
  assert.equal(bad.page, 1);
  assert.equal(bad.tab, "old");
  assert.equal(
    parseFilters(new URLSearchParams("date=2028-02-29")).date,
    "2028-02-29",
  );
});
test("auth return stays within real same-origin role-appropriate routes", () => {
  for (const value of [
    "https://evil.invalid/x",
    "//evil.invalid/x",
    "/\\evil.invalid/noticeboard",
    "/login?returnTo=/noticeboard",
    "javascript:alert(1)",
    "/noticeboard/notices/999999999999",
    "/not-real",
  ])
    assert.equal(safeReturnTo(value, { publisher: true }), "/noticeboard");
  assert.equal(
    safeReturnTo("/noticeboard/notices/21?tab=old&q=a"),
    "/noticeboard/notices/21?tab=old&q=a",
  );
  assert.equal(safeReturnTo("/post-notice"), "/noticeboard");
  assert.equal(
    safeReturnTo("/post-notice", { publisher: true }),
    "/noticeboard/publish",
  );
  assert.equal(
    safeReturnTo("/noticeboard/edit/12", { publisher: true }),
    "/noticeboard/notices/12/edit",
  );
  assert.equal(
    safeReturnTo("/noticeboard/notices/21", { collectionOnly: true }),
    "/noticeboard",
  );
  assert.equal(isPublisherPath("/noticeboard/notices/12/edit"), true);
  assert.equal(isPublisherPath("/noticeboard/notices/12"), false);
  const link = withReturnTo("/login", "/noticeboard/archive?q=x");
  assert.equal(
    returnFromSearch(link.split("?")[1]),
    "/noticeboard/archive?q=x",
  );
  assert.equal(pageTitle("/made-up"), "Page not found");
});

test("the real campus home is the default sign-in return; explicit and legacy board destinations survive", () => {
  assert.equal(canonicalCollection("/", ""), null);
  assert.equal(canonicalCollection("/home", ""), null);
  assert.equal(
    hrefOf(canonicalCollection("/home/noticeboard", "")),
    "/noticeboard",
  );
  assert.equal(returnFromSearch(""), "/");
  assert.equal(returnFromSearch("?returnTo=https://outside.invalid"), "/");
  assert.equal(safeReturnTo("/home"), "/");
  assert.equal(safeReturnTo("/", { collectionOnly: true }), "/noticeboard");
  assert.equal(withReturnTo("/login", "/"), "/login");
  assert.equal(
    returnFromSearch(withReturnTo("/login", "/noticeboard").split("?")[1]),
    "/noticeboard",
  );
  assert.equal(
    returnFromSearch(
      withReturnTo("/forgot-password", "/noticeboard/archive?q=x").split(
        "?",
      )[1],
    ),
    "/noticeboard/archive?q=x",
  );
});

test("filter changes compose with the latest committed collection URL and respect route boundaries", () => {
  let location = { pathname: "/noticeboard", search: "?page=4" };
  location = updateCollectionLocation(location, { q: "Course" });
  location = updateCollectionLocation(location, { category: "1" });
  location = updateCollectionLocation(location, { date: "2026-12-26" });
  assert.equal(
    hrefOf(location),
    "/noticeboard?q=Course&category=1&date=2026-12-26",
  );
  location = updateCollectionLocation(location, { page: 2 });
  assert.equal(
    hrefOf(location),
    "/noticeboard?q=Course&category=1&date=2026-12-26&page=2",
  );
  assert.equal(
    hrefOf(
      updateCollectionLocation(
        { pathname: "/noticeboard/archive", search: "?q=x" },
        { category: "2" },
      ),
    ),
    "/noticeboard/archive?q=x&category=2",
  );
  assert.equal(
    hrefOf(
      updateCollectionLocation(
        { pathname: "/noticeboard/notices/2", search: "?tab=saved&q=x" },
        { category: "3" },
      ),
    ),
    "/noticeboard/saved?q=x&category=3",
  );
  assert.equal(
    updateCollectionLocation(
      { pathname: "/login", search: "" },
      { q: "stale" },
    ),
    null,
  );
});
