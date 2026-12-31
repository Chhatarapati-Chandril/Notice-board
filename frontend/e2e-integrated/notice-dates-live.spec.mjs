import { test, expect } from "@playwright/test";
import { getNoticeDateBounds } from "../src/bulletin/model.js";

// Chromium → Vite → Express → a fresh disposable PostgreSQL fixture.
// Read the actual seed publication date rather than depending on the test date.
test("publication dates filter real PostgreSQL notices in the institute calendar", async ({
  page,
}) => {
  await page.goto("/noticeboard/archive");
  const archiveNotice = page.getByRole("link", {
    name: "Archived public circular",
    exact: true,
  });
  await expect(archiveNotice).toBeVisible();
  const stamp = await page
    .getByRole("listitem")
    .filter({ has: archiveNotice })
    .locator("time")
    .getAttribute("datetime");
  const { max: publishedOn } = getNoticeDateBounds(new Date(stamp));
  const field = page.getByLabel("Published on", { exact: true });
  await expect(field).toHaveAttribute("min", "2014-01-01");
  await expect(field).toHaveAttribute("max", getNoticeDateBounds().max);

  const dateResponse = (date) =>
    page.waitForResponse((response) => {
      const url = new URL(response.url());
      return url.pathname.endsWith("/noticeboard/notices") &&
        url.searchParams.get("from") === date + "T00:00:00+05:30";
    });
  const selected = dateResponse(publishedOn);
  await field.fill(publishedOn);
  const response = await selected;
  expect(response.ok()).toBeTruthy();
  const { data } = await response.json();
  expect(data.items.map(({ title }) => title)).toEqual(["Archived public circular"]);
  await expect(archiveNotice).toBeVisible();

  const earliest = dateResponse("2014-01-01");
  await field.fill("2014-01-01");
  const empty = await earliest;
  expect(empty.ok()).toBeTruthy();
  expect((await empty.json()).data.pagination.totalItems).toBe(0);
  await expect(page.getByRole("heading", { name: "No notices match these filters." })).toBeVisible();
  await page.getByRole("button", { name: "Clear filters", exact: true }).first().click();
  await expect(archiveNotice).toBeVisible();
  await expect(field).toHaveValue("");
});
