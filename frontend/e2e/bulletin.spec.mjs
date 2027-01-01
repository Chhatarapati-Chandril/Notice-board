import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

import { fixture, notices, archived } from "./fixtures.mjs";
test("public entrance renders real controls and keyboard-accessible detail and attachments", async ({
  page,
}) => {
  await fixture(page);
  await page.goto("/");
  await expect(
    page.getByRole("heading", { name: "Campus portal", exact: true }),
  ).toBeVisible();
  await page
    .getByRole("main")
    .getByRole("link", { name: "Notice board Read the latest academic, examination and campus notices.", exact: true })
    .click();
  await expect(
    page.getByRole("heading", { name: "Current notices" }),
  ).toBeVisible();
  const cat = await page.locator("#board-category").boundingBox();
  const day = await page.locator("#board-date").boundingBox();
  expect(Math.abs(cat.y - day.y)).toBeLessThan(2);
  const title = page.getByRole("link", {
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
    page.getByRole("link", { name: notices[0].title, exact: true }),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "Clear filters", exact: true })
    .first()
    .click();
  await page.getByRole("button", { name: "Next page" }).click();
  await expect(page.getByText("Page 2 of 2")).toBeVisible();
  await expect(
    page.getByRole("link", { name: notices[10].title, exact: true }),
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
    page.getByRole("link", { name: archived.title, exact: true }),
  ).toBeVisible();
  await page.reload();
  await expect(
    page.getByRole("link", { name: archived.title, exact: true }),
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
    page.getByRole("link", { name: notices[0].title, exact: true }),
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
    page.getByRole("link", { name: notices[0].title, exact: true }),
  ).toBeVisible();
});
for (const collection of [
  {
    tab: "recent",
    path: "/noticeboard",
    emptyTitle: "No current notices yet.",
    emptyNote: "When notices are published for your audience, they’ll appear here.",
    action: "Browse the archive",
    nextPath: "/noticeboard/archive",
    nextLabel: "Archive",
    nextTitle: "Notice archive",
    nextRecord: archived,
    nextTab: "old",
  },
  {
    tab: "old",
    path: "/noticeboard/archive",
    emptyTitle: "No archived notices yet.",
    emptyNote: "Notices move to the archive after 30 days.",
    action: "View current notices",
    nextPath: "/noticeboard",
    nextLabel: "Current",
    nextTitle: "Current notices",
    nextRecord: notices[0],
    nextTab: "recent",
  },
]) {
  test(`unfiltered ${collection.tab === "recent" ? "current" : "archive"} empty collection offers a useful alternative`, async ({
    page,
    baseURL,
  }) => {
    const calls = await fixture(page, {
      emptyCollections: [collection.tab],
    });
    await page.goto(collection.path);
    const empty = page.getByRole("status").filter({
      has: page.getByRole("heading", {
        name: collection.emptyTitle,
        exact: true,
      }),
    });
    await expect(empty).toBeVisible();
    await expect(empty).toContainText(collection.emptyNote);
    await expect(page.getByText("0 notices", { exact: true })).toBeVisible();
    await expect(page.getByRole("alert")).toHaveCount(0);
    await expect(
      page.getByRole("button", { name: "Clear filters", exact: true }),
    ).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Next page" })).toHaveCount(0);
    await empty.getByRole("button", { name: collection.action }).click();
    await expect(page).toHaveURL(new URL(collection.nextPath, baseURL).href);
    await expect(
      page.getByRole("heading", { name: collection.nextTitle, exact: true }),
    ).toBeVisible();
    await expect(
      page
        .getByRole("navigation", { name: "Notice collections" })
        .getByRole("link", { name: collection.nextLabel, exact: true }),
    ).toHaveAttribute("aria-current", "page");
    await expect(
      page.getByRole("link", { name: collection.nextRecord.title, exact: true }),
    ).toBeVisible();
    const listingCalls = calls.filter((u) => u.pathname.endsWith("/notices"));
    expect(
      listingCalls.some((u) => u.searchParams.get("tab") === collection.tab),
    ).toBe(true);
    expect(
      listingCalls.some((u) => u.searchParams.get("tab") === collection.nextTab),
    ).toBe(true);
    expect(
      listingCalls.every(
        (u) =>
          !["search", "categoryId", "from", "to"].some((k) =>
            u.searchParams.has(k),
          ),
      ),
    ).toBe(true);
  });
}

test("a delayed notice detail error recovers through retry without losing filters or focus", async ({
  page,
  baseURL,
}) => {
  await fixture(page);
  const collectionPath = "/noticeboard?q=Course&category=1";
  await page.goto(collectionPath);
  const opener = page.getByRole("link", {
    name: notices[0].title,
    exact: true,
  });
  let releaseFailure;
  const firstResponse = new Promise((resolve) => {
    releaseFailure = resolve;
  });
  let detailRequests = 0;
  await page.route(`**/api/v1/noticeboard/notices/${notices[0].id}`, async (route) => {
    detailRequests++;
    if (detailRequests === 1) {
      await firstResponse;
      return route.fulfill({ status: 503, json: { data: null } });
    }
    return route.fallback();
  });
  const dialog = page.getByRole("dialog");
  try {
    await opener.click();
    await expect(dialog.getByRole("status")).toHaveText("Opening notice…");
  } finally {
    releaseFailure();
  }
  await expect(
    dialog.getByRole("heading", { name: "This notice couldn’t be opened." }),
  ).toBeVisible();
  await expect(
    dialog.getByRole("heading", { name: "Notice unavailable" }),
  ).toHaveCount(0);
  const detailURL = page.url();
  await dialog.getByRole("button", { name: "Try again", exact: true }).click();
  await expect(
    dialog.getByRole("heading", { name: notices[0].title, exact: true }),
  ).toBeVisible();
  await expect(
    dialog.getByRole("link", { name: /Semester schedule/ }),
  ).toHaveAttribute("href", "https://example.org/semester.pdf");
  expect(detailRequests).toBe(2);
  await expect(page).toHaveURL(detailURL);
  await expect(page).toHaveTitle(new RegExp(notices[0].title));
  await page.keyboard.press("Escape");
  await expect(dialog).toHaveCount(0);
  await expect(page).toHaveURL(new URL(collectionPath, baseURL).href);
  await expect(page.getByRole("searchbox")).toHaveValue("Course");
  await expect(page.getByLabel("Category", { exact: true })).toHaveValue("1");
  await expect(opener).toBeFocused();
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
      .getByRole("link", { name: notices[0].title, exact: true })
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
for (const surface of ["home", "bulletin", "notice detail", "sign-in"]) {
  test(surface + " has no automated WCAG A/AA violations", async ({ page }) => {
    // axe traverses the full rendered tree; keep the default deadline on normal interactions.
    test.setTimeout(90_000);
    await fixture(page);
    await page.goto(
      surface === "home"
        ? "/"
        : surface === "sign-in"
          ? "/login"
          : "/noticeboard",
    );
    if (surface === "home")
      await expect(
        page.getByRole("heading", { name: "Campus portal", exact: true }),
      ).toBeVisible();
    else if (surface === "sign-in")
      await expect(page.getByLabel("Roll number")).toBeVisible();
    else {
      const title = page.getByRole("link", {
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

for (const [layout, viewport] of [
  ["desktop", { width: 1440, height: 900 }],
  ["mobile", { width: 390, height: 844 }],
]) {
  test(`${layout}: slow sign-out shows feedback, prevents repeat requests across navigation, and permits retry`, async ({
    page,
  }) => {
    await fixture(page);
    await page.setViewportSize(viewport);
    let calls = 0;
    let releaseFailure;
    const pendingFailure = new Promise((resolve) => {
      releaseFailure = resolve;
    });
    await page.route("**/api/v1/auth/logout", async (route) => {
      calls++;
      if (calls === 1) {
        await pendingFailure;
        return route.fulfill({
          status: 503,
          json: { message: "Temporarily unavailable" },
        });
      }
      return route.fulfill({ status: 200, json: { data: {} } });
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
    const account = page.getByRole("navigation", {
      name: "Account navigation",
    });
    const signOut = account.getByRole("button", {
      name: "Sign out",
      exact: true,
    });
    const busyButton = account.getByRole("button", {
      name: "Signing out…",
      exact: true,
    });
    const opening = account.locator("summary");
    const pendingIndicator = opening.locator(".campus-account-pending");

    try {
      await page.goto("/noticeboard");
      await opening.click();
      await signOut.click();
      await expect.poll(() => calls).toBe(1);
      await expect(busyButton).toBeVisible();
      await expect(busyButton).toBeDisabled();
      await expect(busyButton).toHaveAttribute("aria-busy", "true");
      await expect(busyButton).toHaveCSS("cursor", "progress");
      await expect(busyButton).toBeFocused();
      await expect(pendingIndicator).toBeVisible();
      await expect(
        page.getByRole("status").filter({ hasText: "Signing out…" }),
      ).toHaveCount(1);

      // Native pointer and keyboard events must not enqueue another request.
      const button = await busyButton.boundingBox();
      await page.mouse.click(
        button.x + button.width / 2,
        button.y + button.height / 2,
      );
      await page.keyboard.press("Enter");
      await page.keyboard.press("Escape");
      await expect(busyButton).toBeHidden();
      await expect(pendingIndicator).toBeVisible();

      // Navigation stays usable, even when CampusShell changes routes.
      await page
        .getByRole("navigation", { name: "Campus navigation" })
        .getByRole("link", { name: "Home", exact: true })
        .click();
      await expect(page).toHaveURL(/\/$/);
      await expect(
        page.getByRole("heading", { name: "Campus portal", exact: true }),
      ).toBeVisible();
      await expect(pendingIndicator).toBeVisible();
      await opening.click();
      await expect(busyButton).toBeDisabled();
      await busyButton.focus();
      await page.keyboard.press("Space");
      expect(calls).toBe(1);

      releaseFailure();
      await expect(account.getByRole("alert")).toContainText("Couldn’t sign out");
      await expect(signOut).toBeEnabled();
      await expect(signOut).toHaveAttribute("aria-busy", "false");
      await expect(signOut).toHaveCSS("cursor", "pointer");
      await expect(pendingIndicator).toHaveCount(0);
      expect(
        await page.evaluate(() => JSON.parse(localStorage.getItem("auth")).role),
      ).toBe("STUDENT");

      await signOut.click();
      await expect(page).toHaveURL(/\/login$/);
      expect(calls).toBe(2);
      expect(await page.evaluate(() => localStorage.getItem("auth"))).toBeNull();
    } finally {
      releaseFailure();
    }
  });
}

test("semantic collection and notice links keep filters through back, forward, reload and a new tab", async ({
  page,
  context,
}) => {
  await fixture(page);
  await page.goto("/home?tab=old&q=Previous&category=3");
  await expect(page).toHaveURL(
    /\/noticeboard\/archive\?q=Previous&category=3$/,
  );
  const link = page.getByRole("link", { name: archived.title, exact: true });
  const target = await link.getAttribute("href");
  expect(target).toMatch(/^\/noticeboard\/notices\/1\?/);
  await link.click();
  await expect(page.getByRole("dialog")).toContainText(archived.title);
  await expect(page).toHaveURL(/\/noticeboard\/notices\/1\?/);
  await page.goBack();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(link).toBeFocused();
  await expect(page.getByRole("searchbox")).toHaveValue("Previous");
  await page.goForward();
  await expect(page.getByRole("dialog")).toContainText(archived.title);
  await page.reload();
  await expect(page.getByRole("dialog")).toContainText(archived.title);
  await expect(page).toHaveTitle(new RegExp(archived.title));
  await page.getByRole("button", { name: "Close notice" }).click();
  await expect(page).toHaveURL(
    /\/noticeboard\/archive\?q=Previous&category=3$/,
  );
  const direct = await context.newPage();
  await fixture(direct);
  try {
    await direct.goto(target);
    await expect(direct.getByRole("dialog")).toContainText(archived.title);
    await direct.keyboard.press("Escape");
    await expect(direct).toHaveURL(
      /\/noticeboard\/archive\?q=Previous&category=3$/,
    );
    await expect(
      direct.getByRole("heading", { name: "Notice archive" }),
    ).toBeFocused();
  } finally {
    await direct.close();
  }
});
test("unknown paths are explicit and invalid/missing notice IDs cannot leak or cause malformed requests", async ({
  page,
}) => {
  const calls = await fixture(page);
  await page.goto("/not-a-real-page");
  await expect(
    page.getByRole("heading", { name: "Page not found" }),
  ).toBeVisible();
  await expect(page).toHaveTitle(/Page not found/);
  await page.goto("/noticeboard/notices/not-a-number");
  await expect(
    page
      .getByRole("dialog")
      .getByRole("heading", { name: "Notice unavailable" }),
  ).toBeVisible();
  expect(calls.some((u) => u.pathname.includes("not-a-number"))).toBe(false);
  await page.getByRole("button", { name: "Return to the board" }).click();
  await expect(page).toHaveURL(/\/noticeboard$/);
  await page.goto("/noticeboard/notices/99999");
  await expect(page.getByRole("dialog")).toContainText("Notice unavailable");
  await expect(
    page.getByRole("dialog").getByRole("button", { name: "Try again" }),
  ).toHaveCount(0);
  await page
    .getByRole("dialog")
    .getByRole("link", { name: "Campus sign in" })
    .click();
  await expect(page).toHaveURL(/\/login\?returnTo=/);
  expect(new URL(page.url()).searchParams.get("returnTo")).toBe(
    "/noticeboard/notices/99999",
  );
});
test("publisher alias guard restores a safe requested URL after sign-in", async ({
  page,
}) => {
  await fixture(page);
  await page.route("**/api/v1/auth/admin/login", (r) =>
    r.fulfill({
      status: 200,
      json: { data: { accessToken: "fixture", role: "ADMIN", userId: 42 } },
    }),
  );
  await page.goto("/post-notice");
  await expect(
    page.getByRole("heading", { name: "Access restricted" }),
  ).toBeVisible();
  await page.getByRole("link", { name: "Publisher sign in" }).click();
  await expect(page).toHaveURL(/\/admin\/login\?returnTo=/);
  await page.getByLabel("Institute email").fill("publisher@example.invalid");
  await page.getByLabel("Admin secret").fill("synthetic");
  await page.getByLabel("Password", { exact: true }).fill("synthetic-password");
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(page).toHaveURL(/\/noticeboard\/publish$/);
  await expect(
    page.getByRole("heading", { name: "Publish a notice" }),
  ).toBeVisible();
});
test("the local typeface really renders and phone reader controls stay accessible", async ({
  page,
}) => {
  await fixture(page);
  await page.setViewportSize({ width: 320, height: 780 });
  await page.goto("/noticeboard");
  const heading = page.getByRole("heading", {
    name: "Notice board",
    exact: true,
  });
  await expect(heading).toBeVisible();
  await expect(
    page.getByRole("link", { name: notices[0].title, exact: true }),
  ).toBeVisible();
  const fonts = await page.evaluate(async () => {
    const result = [];
    for (const family of ["Source Serif 4 Variable", "Open Sans Variable"]) {
      const faces = await document.fonts.load(
        `400 31px "${family}"`,
        "Notice board",
      );
      result.push({
        family,
        loaded: faces.some(
          (f) => f.family.includes(family) && f.status === "loaded",
        ),
      });
    }
    return result;
  });
  expect(fonts.every((f) => f.loaded)).toBe(true);
  const session = await page.context().newCDPSession(page);
  await session.send("DOM.enable");
  await session.send("CSS.enable");
  const tree = await session.send("DOM.getDocument");
  for (const [selector, family] of [
    [".bulletin-mast h1", /Source Serif 4/i],
    [".notice-description a", /Open Sans/i],
  ]) {
    const { nodeId } = await session.send("DOM.querySelector", {
      nodeId: tree.root.nodeId,
      selector,
    });
    const used = await session.send("CSS.getPlatformFontsForNode", { nodeId });
    expect(
      used.fonts.some(
        (f) => f.isCustomFont && family.test(f.familyName) && f.glyphCount > 0,
      ),
    ).toBe(true);
    const weight = await page
      .locator(selector)
      .first()
      .evaluate((el) => Number(getComputedStyle(el).fontWeight));
    expect(weight).toBeLessThanOrEqual(500);
  }
  await expect(page.locator(".press-rule, .campus-kicker")).toHaveCount(0);
  for (const control of [
    page.getByRole("button", { name: "Filters", exact: true }),
    page.getByRole("button", { name: "Save " + notices[0].title, exact: true }),
    page.getByRole("link", { name: "Archive", exact: true }),
  ]) {
    const box = await control.boundingBox();
    expect(box.height).toBeGreaterThanOrEqual(44);
    expect(box.width).toBeGreaterThanOrEqual(44);
  }
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
});

test("the portal is a real navigable directory, restores history and preserves legacy home links", async ({
  page,
}) => {
  await fixture(page);
  await page.goto("/home");
  await expect(page).toHaveURL(/\/$/);
  const main = page.getByRole("main");
  const routes = [
    ["Notice board Read the latest academic, examination and campus notices.", "/noticeboard", "Current notices"],
    ["Notice archive Find notices published more than 30 days ago.", "/noticeboard/archive", "Notice archive"],
    ["Saved notices Return to notices bookmarked on this browser.", "/noticeboard/saved", "Saved notices"],
    ["Campus sign in Use a student or professor account to read notices for your role.", "/login", "Campus sign in"],
    ["Account recovery Reset a student or professor password.", "/forgot-password", "Recover access"],
    ["Publisher access Sign in to publish or manage notices as an administrator.", "/admin/login", "Publisher sign in"],
  ];
  await expect(main.getByRole("link")).toHaveCount(routes.length);
  for (const [name, path, title] of routes) {
    const link = main.getByRole("link", { name, exact: true });
    await expect(link).toHaveAttribute("href", path);
    await link.click();
    await expect(
      page.getByRole("heading", { name: title, exact: true }),
    ).toBeVisible();
    expect(new URL(page.url()).pathname).toBe(path);
    await page.reload();
    await expect(
      page.getByRole("heading", { name: title, exact: true }),
    ).toBeVisible();
    await page.goBack();
    await expect(
      page.getByRole("heading", { name: "Campus portal", exact: true }),
    ).toBeVisible();
  }
  await main.getByRole("link", { name: "Notice board Read the latest academic, examination and campus notices.", exact: true }).click();
  await page.goBack();
  await page.goForward();
  await expect(
    page.getByRole("heading", { name: "Current notices", exact: true }),
  ).toBeVisible();
  await page.goto("/home/noticeboard?tab=old");
  await expect(page).toHaveURL(/\/noticeboard\/archive$/);
  await page
    .getByRole("navigation", { name: "Campus navigation" })
    .getByRole("link", { name: "Home", exact: true })
    .click();
  await expect(
    page.getByRole("heading", { name: "Campus portal", exact: true }),
  ).toBeVisible();
  await page.reload();
  await expect(main.getByRole("link")).toHaveCount(routes.length);
  for (const width of [320, 390]) {
    await page.setViewportSize({ width, height: 844 });
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
    for (const link of await main.getByRole("link").all()) {
      const bounds = await link.boundingBox();
      expect(bounds.height).toBeGreaterThanOrEqual(44);
      expect(bounds.width).toBeGreaterThanOrEqual(44);
    }
  }
});

for (const role of ["STUDENT", "PROFESSOR", "ADMIN"]) {
  test(`portal directory exposes only real ${role.toLowerCase()} destinations`, async ({
    page,
  }) => {
    await fixture(page);
    await page.addInitScript(
      (role) =>
        localStorage.setItem(
          "auth",
          JSON.stringify({ role, userIdentifier: "fixture" }),
        ),
      role,
    );
    await page.goto("/");
    const main = page.getByRole("main");
    await expect(
      main.getByRole("heading", { name: "Campus portal", exact: true }),
    ).toBeVisible();
    await expect(
      main.getByRole("link", { name: "Notice board Read the latest academic, examination and campus notices.", exact: true }),
    ).toBeVisible();
    await expect(
      main.getByRole("link", { name: "Campus sign in Use a student or professor account to read notices for your role.", exact: true }),
    ).toHaveCount(0);
    await expect(
      main.getByRole("link", { name: "Publisher access Sign in to publish or manage notices as an administrator.", exact: true }),
    ).toHaveCount(0);
    await expect(
      main.getByRole("link", { name: "Publish a notice Create a notice and choose the readers who can see it.", exact: true }),
    ).toHaveCount(role === "ADMIN" ? 1 : 0);
    await expect(
      main.getByRole("link", { name: "Change password Manage your publisher password.", exact: true }),
    ).toHaveCount(role === "ADMIN" ? 1 : 0);
    await expect(
      main.getByRole("link", { name: "Account recovery Reset a student or professor password.", exact: true }),
    ).toHaveCount(role === "ADMIN" ? 0 : 1);
  });
}

test("sign-in from the notice board returns to that board, not the portal", async ({
  page,
}) => {
  await fixture(page);
  await page.route("**/api/v1/auth/student/login", (r) =>
    r.fulfill({
      status: 200,
      json: { data: { accessToken: "fixture", role: "STUDENT", userId: 42 } },
    }),
  );
  await page.goto("/noticeboard");
  await page
    .getByRole("navigation", { name: "Account navigation" })
    .getByRole("link", { name: "Campus sign in", exact: true })
    .click();
  expect(new URL(page.url()).searchParams.get("returnTo")).toBe("/noticeboard");
  await page.getByLabel("Roll number").fill("88112233");
  await page.getByLabel("Password", { exact: true }).fill("synthetic-password");
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(page).toHaveURL(/\/noticeboard$/);
  await expect(
    page.getByRole("heading", { name: "Current notices", exact: true }),
  ).toBeVisible();
  await expect(
    page.getByText("Student notices", { exact: true }),
  ).toBeVisible();
});

test("rapid independent filter events compose in committed history before React's next render", async ({
  page,
}) => {
  const calls = await fixture(page);
  await page.goto("/noticeboard");
  await page
    .locator('#board-category option[value="1"]')
    .waitFor({ state: "attached" });
  await page.getByRole("searchbox").fill("Course");
  // Deliver genuine DOM form events in the same browser task, deliberately
  // before React Router commits its deferred render. No navigation mocks or waits.
  const trace = await page.evaluate(() => {
    const category = document.querySelector("#board-category"),
      date = document.querySelector("#board-date"),
      trace = [];
    document.querySelector(".notice-search-field button").click();
    trace.push(location.search);
    category.value = "1";
    category.dispatchEvent(new Event("change", { bubbles: true }));
    trace.push(location.search);
    Object.getOwnPropertyDescriptor(
      HTMLInputElement.prototype,
      "value",
    ).set.call(date, "2026-12-26");
    date.dispatchEvent(new Event("input", { bubbles: true }));
    date.dispatchEvent(new Event("change", { bubbles: true }));
    trace.push(location.search);
    return trace;
  });
  expect(trace).toEqual([
    "?q=Course",
    "?q=Course&category=1",
    "?q=Course&category=1&date=2026-12-26",
  ]);
  await expect(page.getByText("1 notice", { exact: true })).toBeVisible();
  await expect(
    page.getByRole("link", { name: notices[0].title, exact: true }),
  ).toBeVisible();
  await expect(page).toHaveURL(
    /\/noticeboard\?q=Course&category=1&date=2026-12-26$/,
  );
  await page.reload();
  await expect(page.getByRole("searchbox")).toHaveValue("Course");
  await expect(page.getByLabel("Category", { exact: true })).toHaveValue("1");
  await expect(page.getByLabel("Published on")).toHaveValue("2026-12-26");
  await expect(page.getByText("1 notice", { exact: true })).toBeVisible();
  expect(
    calls.some(
      (u) =>
        u.pathname.endsWith("/notices") &&
        u.searchParams.get("search") === "Course" &&
        u.searchParams.get("categoryId") === "1" &&
        u.searchParams.get("from") === "2026-12-26T00:00:00+05:30",
    ),
  ).toBe(true);
  await page.goBack();
  await expect(page).toHaveURL(/\?q=Course&category=1$/);
  await expect(page.getByLabel("Published on")).toHaveValue("");
  await expect(page.getByRole("searchbox")).toHaveValue("Course");
  await page.goBack();
  await expect(page).toHaveURL(/\?q=Course$/);
  await expect(page.getByLabel("Category", { exact: true })).toHaveValue("");
  await page.goForward();
  await page.goForward();
  await expect(page.getByText("1 notice", { exact: true })).toBeVisible();
  await expect(page.getByRole("searchbox")).toHaveValue("Course");
  await expect(page.getByLabel("Category", { exact: true })).toHaveValue("1");
  await expect(page.getByLabel("Published on")).toHaveValue("2026-12-26");
});
