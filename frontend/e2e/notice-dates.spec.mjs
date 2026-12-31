import { test, expect } from "@playwright/test";
import { fixture } from "./fixtures.mjs";

test.use({ timezoneId: "America/Los_Angeles" });

const rangeRequests = (calls) =>
  calls.filter((u) => u.pathname.endsWith("/notices") && u.searchParams.has("from"));

test("bounded native dates preserve valid selections and ignore invalid keyboard drafts or URL filters", async ({
  page,
}) => {
  // This is already 1 January at the institute, even though it is still
  // 31 December in both UTC and the browser's own timezone.
  await page.clock.setFixedTime(new Date("2030-12-31T20:00:00Z"));
  const calls = await fixture(page);
  await page.goto("/noticeboard/archive?q=Course");
  const field = page.getByLabel("Published on", { exact: true });
  await expect(field).toHaveAttribute("type", "date");
  await expect(field).toHaveAttribute("min", "2014-01-01");
  await expect(field).toHaveAttribute("max", "2031-01-01");
  await expect(field).toHaveAccessibleDescription(/1 Jan 2014 through 1 Jan 2031/);
  await field.fill("2014-01-01");
  await expect(page).toHaveURL(/date=2014-01-01/);
  await expect(field).toHaveValue("2014-01-01");
  await expect.poll(() => rangeRequests(calls).at(-1)?.searchParams.get("from"))
    .toBe("2014-01-01T00:00:00+05:30");
  expect(rangeRequests(calls).at(-1).searchParams.get("to"))
    .toBe("2014-01-01T23:59:59.999999+05:30");

  const committedURL = page.url();
  const originalCount = rangeRequests(calls).length;
  for (const [date, validity] of [
    ["2013-12-31", "rangeUnderflow"],
    ["2031-01-02", "rangeOverflow"],
  ]) {
    await field.fill(date);
    await expect(field).toHaveAttribute("aria-invalid", "true");
    expect(await field.evaluate((element, key) => element.validity[key], validity)).toBe(true);
    await expect(page.getByText(/Choose a date from 1 Jan 2014 through 1 Jan 2031/)).toBeVisible();
    await expect(page).toHaveURL(committedURL);
    // Chromium tabs through the native month/day/year segments before
    // leaving the date input. Verify actual keyboard departure and recovery.
    for (let segment = 0; segment < 5; segment++) {
      if (!(await field.evaluate((input) => input === document.activeElement))) break;
      await page.keyboard.press("Tab");
    }
    await expect(field).not.toBeFocused();
    await expect(field).toHaveValue("2014-01-01");
    await expect(field).not.toHaveAttribute("aria-invalid", "true");
  }
  expect(rangeRequests(calls)).toHaveLength(originalCount);

  await field.fill("2031-01-01");
  await expect(page).toHaveURL(/date=2031-01-01/);
  await expect.poll(() => rangeRequests(calls).at(-1)?.searchParams.get("from"))
    .toBe("2031-01-01T00:00:00+05:30");
  await page.goBack();
  await expect(field).toHaveValue("2014-01-01");
  await page.goForward();
  await expect(field).toHaveValue("2031-01-01");
  await expect.poll(() => rangeRequests(calls).at(-1)?.searchParams.get("from"))
    .toBe("2031-01-01T00:00:00+05:30");

  const validCalls = rangeRequests(calls).length;
  await page.goto("/noticeboard/archive?q=Course&date=2031-01-02");
  await expect(field).toHaveValue("");
  await expect(page.getByRole("searchbox")).toHaveValue("Course");
  await expect(page.getByRole("heading", { name: "No notices match these filters." })).toBeVisible();
  expect(rangeRequests(calls)).toHaveLength(validCalls);
});

test("the phone date control updates automatically at campus midnight without changing its layout or current filter", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.clock.install({ time: new Date("2030-12-31T18:29:00Z") });
  await fixture(page);
  await page.goto("/noticeboard?date=2030-12-31");
  const field = page.getByLabel("Published on", { exact: true });
  await expect(field).toBeVisible();
  await expect(field).toHaveAttribute("max", "2030-12-31");
  // The native bound refreshes from its timer with no reload or interaction.
  await page.clock.fastForward(60000);
  await expect(field).toHaveAttribute("min", "2014-01-01");
  await expect(field).toHaveAttribute("max", "2031-01-01");
  await expect(field).toHaveValue("2030-12-31");
  expect(await page.evaluate(() => document.documentElement.scrollWidth))
    .toBeLessThanOrEqual(390);
  await field.fill("2031-01-01");
  await expect(page).toHaveURL(/date=2031-01-01/);
});
