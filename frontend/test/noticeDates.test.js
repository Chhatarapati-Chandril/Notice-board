import test from "node:test";
import assert from "node:assert/strict";
import {
  getNoticeDateBounds,
  isNoticeFilterDate,
  loadListing,
  millisecondsUntilNoticeDayChanges,
  parseFilters,
  setFilters,
} from "../src/bulletin/model.js";

const beforeMidnight = new Date("2030-12-31T18:29:59.999Z");
const afterMidnight = new Date("2030-12-31T18:30:00.000Z");

test("notice dates follow the institute calendar at Indian midnight and New Year", () => {
  assert.deepEqual(getNoticeDateBounds(beforeMidnight), {
    min: "2014-01-01",
    max: "2030-12-31",
  });
  assert.deepEqual(getNoticeDateBounds(afterMidnight), {
    min: "2014-01-01",
    max: "2031-01-01",
  });
  assert.equal(millisecondsUntilNoticeDayChanges(beforeMidnight), 1);
  assert.equal(millisecondsUntilNoticeDayChanges(afterMidnight), 86400000);
});

test("only real calendar days from 2014 through the inclusive campus day are allowed", () => {
  const bounds = getNoticeDateBounds(afterMidnight);
  for (const valid of ["2014-01-01", "2024-02-29", "2031-01-01"]) {
    assert.equal(isNoticeFilterDate(valid, bounds), true, valid);
  }
  for (const invalid of [
    "2013-12-31",
    "2031-01-02",
    "2032-01-01",
    "2025-02-29",
    "2024-04-31",
    "2024-2-29",
    "2024-02-29T00:00:00Z",
    "",
    null,
  ]) {
    assert.equal(isNoticeFilterDate(invalid, bounds), false, String(invalid));
  }
});

test("out-of-range shared URLs never issue a date range request or disturb other filters", async () => {
  const bounds = getNoticeDateBounds(afterMidnight);
  for (const date of ["2013-12-31", "2031-01-02", "2025-02-29"]) {
    const query = parseFilters(
      new URLSearchParams({ date, q: "Course", category: "1" }),
      "old",
      bounds,
    );
    assert.equal(query.date, "");
    let params;
    await loadListing(
      {
        get: async (_, opts) => {
          params = opts.params;
          return { data: { data: { items: [] } } };
        },
      },
      query,
      [],
    );
    assert.deepEqual(params, {
      tab: "old",
      page: 1,
      limit: 10,
      search: "Course",
      categoryId: "1",
    });
  }
});

test("date filter changes retain valid filters and remove out-of-range URL values", () => {
  const today = getNoticeDateBounds().max;
  const existing = new URLSearchParams({ q: "Course", date: today, page: "3" });
  assert.equal(setFilters(existing, { date: "2013-12-31" }).get("date"), today);
  assert.equal(setFilters(existing, { date: "9999-12-31" }).get("date"), today);
  const historical = setFilters(existing, { date: "2014-01-01" });
  assert.equal(historical.get("date"), "2014-01-01");
  assert.equal(historical.get("q"), "Course");
  assert.equal(historical.has("page"), false);
  assert.equal(setFilters(historical, { date: "" }).has("date"), false);
  const stale = new URLSearchParams("date=2013-12-31&q=Course");
  assert.equal(setFilters(stale, { category: "1" }).has("date"), false);
});
