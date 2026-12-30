import { test, expect } from "@playwright/test";
import { fixture } from "./fixtures.mjs";

async function focusField(page, field, keyboard) {
  await expect(field).toBeVisible();
  if (keyboard) {
    // An actual keyboard journey from the page, rather than element.focus().
    await page.locator("body").click({ position: { x: 1, y: 1 } });
    for (let i = 0; i < 50; i++) {
      await page.keyboard.press("Tab");
      if (await field.evaluate((el) => el === document.activeElement)) break;
    }
  } else {
    await field.click({ position: { x: 5, y: 16 } });
    if (await field.evaluate((el) => el.tagName === "SELECT"))
      await page.keyboard.press("Escape");
  }
  await expect(field).toBeFocused();
  return field.evaluate((el) => {
    const boundary = el.closest(".notice-search-field") || el;
    const style = getComputedStyle(boundary);
    const rgb = (color) =>
      color
        .match(/\d+(?:\.\d+)?/g)
        .slice(0, 3)
        .map(Number);
    const luminosity = (color) =>
      rgb(color)
        .map((channel) => {
          const n = channel / 255;
          return n <= 0.04045 ? n / 12.92 : ((n + 0.055) / 1.055) ** 2.4;
        })
        .reduce((sum, n, i) => sum + n * [0.2126, 0.7152, 0.0722][i], 0);
    const a = luminosity(style.backgroundColor),
      b = luminosity(style.outlineColor);
    return {
      width: style.outlineWidth,
      offset: style.outlineOffset,
      style: style.outlineStyle,
      contrast: (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05),
      border: style.borderColor,
      color: style.outlineColor,
      visible: el.matches(":focus-visible"),
    };
  });
}

async function restrainedField(page, field) {
  for (const keyboard of [false, true]) {
    const ring = await focusField(page, field, keyboard);
    expect(ring).toMatchObject({
      width: "2px",
      offset: "-2px",
      style: "solid",
    });
    expect(ring.color).toBe(ring.border);
    expect(ring.contrast).toBeGreaterThanOrEqual(3);
    if (keyboard) expect(ring.visible).toBe(true);
  }
}

test("search and account form fields have one quiet accessible pointer/keyboard focus boundary", async ({
  page,
}) => {
  test.setTimeout(90_000); // Multiple full keyboard journeys across four routes.
  await fixture(page);
  for (const [path, selectors] of [
    [
      "/noticeboard",
      [
        "#board-search",
        "#board-category",
        "#board-date",
        ".board-pagination select",
      ],
    ],
    [
      "/login",
      [
        ".campus-form input:not([type=radio]):not([type=password])",
        "#campus-password",
      ],
    ],
    ["/forgot-password", ["#account-id"]],
    [
      "/admin/login",
      [".campus-form input[type=email]", ".campus-form input[type=password]"],
    ],
  ]) {
    await page.goto(path);
    for (const selector of selectors)
      await restrainedField(page, page.locator(selector).first());
  }
});

test("publisher fields retain keyboard focus, text selection and forced-colors visibility without an outer blue box", async ({
  page,
}) => {
  await fixture(page);
  await page.addInitScript(() =>
    localStorage.setItem(
      "auth",
      JSON.stringify({
        role: "ADMIN",
        token: "synthetic-focus-fixture",
        userIdentifier: "publisher@example.invalid",
      }),
    ),
  );
  await page.goto("/noticeboard/publish");
  const textarea = page.getByLabel("Notice text", { exact: true });
  for (const label of [
    "Title (required)",
    "Category (required)",
    "Audience (required)",
    "Notice text",
  ]) {
    await restrainedField(page, page.getByLabel(label, { exact: true }));
  }
  await textarea.fill("Synthetic text remains selectable");
  await textarea.selectText();
  expect(
    await textarea.evaluate((el) => el.selectionEnd - el.selectionStart),
  ).toBe("Synthetic text remains selectable".length);
  await page.emulateMedia({ forcedColors: "active" });
  const ring = await focusField(page, textarea, true);
  expect(ring).toMatchObject({
    width: "2px",
    offset: "-2px",
    style: "solid",
    visible: true,
  });
  expect(ring.contrast).toBeGreaterThanOrEqual(3);
  // Links and buttons continue to expose a separate strong keyboard indicator.
  await page.keyboard.press("Tab");
  await expect(page.locator(":focus-visible")).toBeVisible();
});

test("password visibility controls remain transparent to pointer input and accessible by keyboard", async ({
  page,
}) => {
  await fixture(page);
  for (const path of ["/login", "/admin/login"]) {
    await page.goto(path);
    const password = page.getByLabel("Password", { exact: true });
    const toggle = page.locator(".campus-pass > .campus-icon");
    await expect(toggle).toHaveAccessibleName("Show password");
    const background = () => toggle.evaluate((el) => getComputedStyle(el).backgroundColor);
    await expect(password).toHaveAttribute("type", "password");
    await toggle.hover();
    expect(await background()).toBe("rgba(0, 0, 0, 0)");
    const size = await toggle.boundingBox();
    expect(size.width).toBeGreaterThanOrEqual(44);
    expect(size.height).toBeGreaterThanOrEqual(44);
    await page.mouse.down();
    expect(await background()).toBe("rgba(0, 0, 0, 0)");
    await page.mouse.up();
    await expect(password).toHaveAttribute("type", "text");
    await expect(toggle).toHaveAttribute("aria-pressed", "true");
    await expect(toggle).toHaveAccessibleName("Hide password");
    expect(await background()).toBe("rgba(0, 0, 0, 0)");
    await password.click();
    await page.keyboard.press("Tab");
    await expect(toggle).toBeFocused();
    expect(await toggle.evaluate((el) => ({
      visible: el.matches(":focus-visible"),
      outline: getComputedStyle(el).outlineStyle,
      width: getComputedStyle(el).outlineWidth,
    }))).toEqual({ visible: true, outline: "solid", width: "3px" });
    await page.keyboard.press("Space");
    await expect(password).toHaveAttribute("type", "password");
    await expect(toggle).toHaveAttribute("aria-pressed", "false");
  }
});
