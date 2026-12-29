import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

import { fixture, notices, archived } from "./fixtures.mjs";
test("public entrance renders real controls and keyboard-accessible detail and attachments", async ({
  page,
}) => {
  await fixture(page);
  await page.goto("/");
  await expect(
    page.getByRole("heading", { name: "Current notices" }),
  ).toBeVisible();
  const cat = await page.locator("#board-category").boundingBox();
  const day = await page.locator("#board-date").boundingBox();
  expect(Math.abs(cat.y - day.y)).toBeLessThan(2);
  const title = page.getByRole("button", {
    name: notices[0].title,
    exact: true,
  });
  await title.focus();
  await page.keyboard.press("Enter");
  const d = page.getByRole("dialog");
  await expect(
    d.getByRole("heading", { name: notices[0].title }),
  ).toBeVisible();
  await expect(
    d.getByRole("link", { name: /Semester schedule/ }),
  ).toHaveAttribute("href", "https://example.org/semester.pdf");
  await page.keyboard.press("Escape");
  await expect(d).toHaveCount(0);
  await expect(title).toBeFocused();
});
test("combined search/category/date survive reload; clearing restores count and pagination", async ({
  page,
}) => {
  await fixture(page);
  await page.goto("/noticeboard");
  await page.getByRole("searchbox").fill("Course");
  await page
    .getByRole("button", { name: "Search notices", exact: true })
    .click();
  await page.getByLabel("Category", { exact: true }).selectOption("1");
  await page.getByLabel("Published on").fill("2026-12-26");
  await expect(page.getByText("1 notice", { exact: true })).toBeVisible();
  await page.reload();
  await expect(page.getByRole("searchbox")).toHaveValue("Course");
  await expect(
    page.getByRole("button", { name: notices[0].title, exact: true }),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "Clear filters", exact: true })
    .first()
    .click();
  await page.getByRole("button", { name: "Next page" }).click();
  await expect(page.getByText("Page 2 of 2")).toBeVisible();
  await expect(
    page.getByRole("button", { name: notices[10].title, exact: true }),
  ).toBeVisible();
});
test("archive and saved share exact ID lookup, persist reload and never request 10000", async ({
  page,
}) => {
  const calls = await fixture(page);
  await page.goto("/noticeboard");
  await page.getByRole("link", { name: "Archive", exact: true }).click();
  await page
    .getByRole("button", { name: "Save " + archived.title, exact: true })
    .click();
  await page.getByRole("link", { name: "Saved", exact: true }).click();
  await expect(
    page.getByRole("button", { name: archived.title, exact: true }),
  ).toBeVisible();
  await page.reload();
  await expect(
    page.getByRole("button", { name: archived.title, exact: true }),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "Save " + archived.title, exact: true })
    .click();
  await expect(
    page.getByRole("heading", { name: "No saved notices to show." }),
  ).toBeVisible();
  expect(
    calls.some(
      (u) =>
        u.searchParams.get("ids") === "1" &&
        u.searchParams.get("tab") === "saved",
    ),
  ).toBe(true);
  expect(calls.some((u) => u.searchParams.get("limit") === "10000")).toBe(
    false,
  );
});
test("network error is not an empty feed; retry recovers without losing location", async ({
  page,
}) => {
  await fixture(page, { fail: true });
  await page.goto("/noticeboard?q=Course");
  await expect(page.getByRole("alert")).toContainText("couldn’t load");
  await page.getByRole("button", { name: "Retry", exact: true }).click();
  await expect(
    page.getByRole("button", { name: notices[0].title, exact: true }),
  ).toBeVisible();
  await expect(page.getByRole("searchbox")).toHaveValue("Course");
});
test("unmatched filters offer clear next action rather than a fake empty bulletin", async ({
  page,
}) => {
  await fixture(page);
  await page.goto("/noticeboard?q=unmatched");
  await expect(
    page.getByRole("heading", { name: "No notices match these filters." }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Clear filters" }).first().click();
  await expect(
    page.getByRole("button", { name: notices[0].title, exact: true }),
  ).toBeVisible();
});
test("sign-in prompts for the real role credential and stays on bad password; guests cannot publish", async ({
  page,
}) => {
  await fixture(page);
  await page.route("**/api/v1/auth/professor/login", (r) =>
    r.fulfill({ status: 401, json: { message: "Invalid credentials" } }),
  );
  await page.goto("/login");
  await expect(page.getByLabel("Roll number")).toBeVisible();
  await page.getByLabel("Professor", { exact: true }).check();
  await page.getByLabel("Institute email").fill("fixture@example.edu");
  await page
    .getByLabel("Password", { exact: true })
    .fill("deliberately-invalid-fixture");
  await page.getByRole("button", { name: "Show password" }).click();
  await expect(page.getByLabel("Password", { exact: true })).toHaveAttribute(
    "type",
    "text",
  );
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(page.getByRole("alert")).toContainText("Invalid credentials");
  await expect(page).toHaveURL(/\/login$/);
  await page.goto("/post-notice");
  await expect(page).toHaveURL(/unauthorized/);
});
test("320px and 390px views expose collections, search and notice detail without horizontal scrolling", async ({
  page,
}) => {
  await fixture(page);
  for (const width of [320, 390]) {
    await page.setViewportSize({ width, height: 780 });
    await page.goto("/noticeboard");
    await expect(
      page.getByRole("link", { name: "Archive", exact: true }),
    ).toBeVisible();
    await page
      .getByRole("button", { name: notices[0].title, exact: true })
      .click();
    await expect(page.getByRole("dialog")).toContainText(
      "Semester schedule.pdf",
    );
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
    await page.getByRole("button", { name: "Close notice" }).click();
  }
});
for (const surface of ["bulletin", "notice detail", "sign-in"]) {
  test(surface + " has no automated WCAG A/AA violations", async ({ page }) => {
    // axe traverses the full rendered tree; keep the default deadline on normal interactions.
    test.setTimeout(90_000);
    await fixture(page);
    await page.goto(surface === "sign-in" ? "/login" : "/noticeboard");
    if (surface === "sign-in")
      await expect(page.getByLabel("Roll number")).toBeVisible();
    else {
      const title = page.getByRole("button", {
        name: notices[0].title,
        exact: true,
      });
      await expect(title).toBeVisible();
      if (surface === "notice detail") {
        await title.click();
        await expect(
          page
            .getByRole("dialog")
            .getByRole("heading", { name: notices[0].title }),
        ).toBeVisible();
      }
    }
    const r = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
      .analyze();
    expect(
      r.violations.map((v) => [v.id, v.nodes.map((n) => n.target)]),
    ).toEqual([]);
  });
}

test("mobile filters are progressive, labelled and retain the active selection", async ({
  page,
}) => {
  await fixture(page);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/noticeboard");
  const toggle = page.getByRole("button", { name: "Filters", exact: true });
  await expect(toggle).toHaveAttribute("aria-expanded", "false");
  await expect(
    page.getByRole("combobox", { name: "Category", exact: true }),
  ).toBeHidden();
  await toggle.click();
  await page
    .getByRole("combobox", { name: "Category", exact: true })
    .selectOption("2");
  await expect(
    page.getByRole("button", { name: "Filters (1)", exact: true }),
  ).toBeVisible();
  await expect(page.getByText("3 notices")).toBeVisible();
});

test("a failed sign-out is not misrepresented as a public session; successful retry clears it", async ({
  page,
}) => {
  await fixture(page);
  let failed = false;
  await page.route("**/api/v1/auth/logout", (r) => {
    if (!failed) {
      failed = true;
      return r.fulfill({
        status: 503,
        json: { message: "Temporarily unavailable" },
      });
    }
    return r.fulfill({ status: 200, json: { data: {} } });
  });
  await page.addInitScript(() => {
    if (!sessionStorage.getItem("initialized-test-session")) {
      localStorage.setItem(
        "auth",
        JSON.stringify({ role: "STUDENT", userIdentifier: "88112233" }),
      );
      sessionStorage.setItem("initialized-test-session", "1");
    }
  });
  await page.goto("/noticeboard");
  await page.getByText("Student", { exact: true }).click();
  await page.getByRole("button", { name: "Sign out", exact: true }).click();
  await expect(page.getByRole("alert")).toContainText("Couldn’t sign out");
  expect(
    await page.evaluate(() => JSON.parse(localStorage.getItem("auth")).role),
  ).toBe("STUDENT");
  await page.getByRole("button", { name: "Sign out", exact: true }).click();
  await expect(page).toHaveURL(/\/login$/);
  expect(await page.evaluate(() => localStorage.getItem("auth"))).toBeNull();
});
