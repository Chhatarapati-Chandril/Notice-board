import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { fixture } from "./fixtures.mjs";

async function publisher(page) {
  await fixture(page);
  await page.addInitScript(() =>
    localStorage.setItem(
      "auth",
      JSON.stringify({
        role: "ADMIN",
        token: "local-ui-fixture",
        userIdentifier: "publisher@example.invalid",
      }),
    ),
  );
}
const heading = (page, name) =>
  page.getByRole("heading", { name, exact: true });
const successful = (route, data, status = 200) =>
  route.fulfill({ status, json: { success: true, data } });
const fail = (route, message, status = 400) =>
  route.fulfill({ status, json: { success: false, message } });
async function accessible(page) {
  const result = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
    .analyze();
  expect(
    result.violations.map((v) => [v.id, v.nodes.map((n) => n.target)]),
  ).toEqual([]);
}

test("publisher retains valid files and draft on upload failure; successful retry sends only selected files once", async ({
  page,
}) => {
  await publisher(page);
  const posts = [];
  let allowPost, entered;
  const pending = new Promise((r) => (allowPost = r)),
    submitted = new Promise((r) => (entered = r));
  await page.route("**/api/v1/noticeboard/notices", async (route) => {
    if (route.request().method() !== "POST") return route.fallback();
    posts.push(route.request().postDataBuffer().toString("utf8"));
    if (posts.length === 1) {
      entered();
      await pending;
      return fail(
        route,
        "Attachment upload failed. The notice was not published.",
        502,
      );
    }
    return successful(route, { noticeId: 62 }, 201);
  });
  await page.goto("/post-notice");
  await page.getByLabel("Title (required)").fill("Exam timetable");
  await page.getByLabel("Category (required)").selectOption("2");
  await page.getByLabel("Audience (required)").selectOption("BOTH");
  const input = page.getByLabel("Attach files");
  await input.setInputFiles({
    name: "timetable.pdf",
    mimeType: "application/pdf",
    buffer: Buffer.from("fixture"),
  });
  await input.setInputFiles({
    name: "discard.txt",
    mimeType: "text/plain",
    buffer: Buffer.from("fixture"),
  });
  await input.setInputFiles({
    name: "unsupported.exe",
    mimeType: "application/octet-stream",
    buffer: Buffer.from("fixture"),
  });
  await expect(page.getByRole("alert")).toContainText(
    "not a supported file type",
  );
  await page.getByRole("button", { name: "Remove discard.txt" }).click();
  await page.getByRole("button", { name: "Publish notice" }).click();
  await submitted;
  await expect(page.getByRole("button", { name: "Saving…" })).toBeDisabled();
  allowPost();
  await expect(page.getByRole("alert")).toContainText("not published");
  await expect(input).toBeVisible();
  await expect(page.getByLabel("Title (required)")).toHaveValue(
    "Exam timetable",
  );
  await expect(
    page.getByRole("list", { name: "Selected files" }),
  ).toContainText("timetable.pdf");
  await page.getByRole("button", { name: "Publish notice" }).click();
  await expect(heading(page, "Notice published")).toBeVisible();
  expect(posts).toHaveLength(2);
  expect(posts[1]).toContain('filename="timetable.pdf"');
  expect(posts[1]).not.toContain("discard.txt");
  expect(posts[1]).not.toContain('name="content"');
  expect(posts[1]).toContain("BOTH");
});

test("editor keeps real nested category and plural audience; attachment-only updates never replace its files", async ({
  page,
}) => {
  await publisher(page);
  let patch;
  // Retired membership is still stored on the notice; the active catalog is empty.
  await page.route("**/api/v1/noticeboard/categories", (r) =>
    successful(r, []),
  );
  await page.route("**/api/v1/noticeboard/notices/705", async (route) => {
    if (route.request().method() === "GET")
      return successful(route, {
        id: 705,
        title: "Revised deadline",
        content: null,
        category: { id: 2, name: "Examination Cell" },
        audience: "STUDENTS",
        files: [
          {
            original_name: "Exam schedule.pdf",
            file_url: "https://example.invalid/file.pdf",
          },
        ],
      });
    patch = route.request().postDataJSON();
    return successful(route, null);
  });
  await page.goto("/noticeboard/edit/705");
  await expect(page.getByLabel("Category (required)")).toHaveValue("2");
  await expect(
    page.getByLabel("Category (required)").locator("option:checked"),
  ).toHaveText("Examination Cell (existing category)");
  await expect(page.getByLabel("Audience (required)")).toHaveValue("STUDENTS");
  await expect(
    page.getByRole("link", { name: /Exam schedule.pdf/ }),
  ).toHaveAttribute("href", "https://example.invalid/file.pdf");
  await page.getByLabel("Audience (required)").selectOption("PROFESSORS");
  await page.getByRole("button", { name: "Save changes" }).click();
  await expect(heading(page, "Changes saved")).toBeVisible();
  expect(patch).toEqual({
    title: "Revised deadline",
    content: "",
    categoryId: "2",
    audience: "PROFESSORS",
  });
});

test("mobile recovery preserves failed step, supports both identities and changes password only after code verification", async ({
  page,
}) => {
  await fixture(page);
  await page.setViewportSize({ width: 320, height: 700 });
  const payloads = [];
  await page.route("**/api/v1/auth/*", async (route) => {
    const url = new URL(route.request().url()),
      body = route.request().postDataJSON();
    payloads.push([url.pathname, body]);
    if (url.pathname.endsWith("/forgot-password"))
      return successful(route, { resetContext: "synthetic-context" });
    if (url.pathname.endsWith("/verify-otp"))
      return body.otp === "555666"
        ? successful(route, { reset_token: "synthetic-ticket" })
        : fail(route, "Invalid OTP");
    if (url.pathname.endsWith("/reset-password"))
      return successful(route, null);
    return fail(route, "Unexpected request");
  });
  await page.goto("/forgot-password");
  await page.getByLabel("Roll number").fill("123");
  await page.getByRole("button", { name: "Send verification code" }).click();
  await expect(page.getByLabel("Roll number")).toBeFocused();
  expect(payloads).toHaveLength(0);
  await page.getByLabel("Roll number").fill("00009941");
  await page.getByRole("button", { name: "Send verification code" }).click();
  await expect(heading(page, "Check your inbox")).toBeFocused();
  await page
    .getByRole("button", { name: "Start again with account details" })
    .click();
  await page.getByLabel("Professor", { exact: true }).check();
  await page.getByLabel("Institute email").fill("fixture@example.invalid");
  await page.getByRole("button", { name: "Send verification code" }).click();
  await page.getByLabel("Verification code", { exact: true }).fill("111111");
  await page.getByRole("button", { name: "Verify code", exact: true }).click();
  await expect(page.getByRole("alert")).toHaveText("Invalid OTP");
  await page.getByLabel("Verification code", { exact: true }).fill("555666");
  await page.getByRole("button", { name: "Verify code", exact: true }).click();
  await expect(heading(page, "Choose a password")).toBeFocused();
  await page
    .getByLabel("New password", { exact: true })
    .fill("new-test-password");
  await page
    .getByLabel("Confirm new password", { exact: true })
    .fill("not-the-same");
  await page.getByRole("button", { name: "Reset password" }).click();
  await expect(page.getByRole("alert")).toContainText("don’t match");
  await page
    .getByLabel("Confirm new password", { exact: true })
    .fill("new-test-password");
  await page.getByRole("button", { name: "Reset password" }).click();
  await expect(heading(page, "Password reset")).toBeFocused();
  expect(payloads[0][1]).toEqual({ role: "STUDENT", roll_no: "00009941" });
  expect(payloads[1][1]).toEqual({
    role: "PROFESSOR",
    email: "fixture@example.invalid",
  });
  expect(payloads.at(-1)[1]).toEqual({
    reset_token: "synthetic-ticket",
    new_password: "new-test-password",
  });
  expect(
    await page.evaluate(() => [
      document.documentElement.scrollWidth <= innerWidth,
      sessionStorage.getItem("resetContext"),
    ]),
  ).toEqual([true, null]);
});

test("publisher password change validates confirmation and adopts the rotated access token", async ({
  page,
}) => {
  await publisher(page);
  let sent;
  await page.route("**/api/v1/auth/admin/mfa/status", (r) => successful(r,{enrolled:false,enrollmentEnabled:false}));
  await page.route("**/api/v1/auth/admin/change-password", (r) => {
    sent = r.request().postDataJSON();
    return successful(r, { accessToken: "rotated-fixture-token" });
  });
  await page.goto("/admin/change-password");
  await page
    .getByLabel("Current password", { exact: true })
    .fill("current-test-password");
  await page
    .getByLabel("Administrator secret", { exact: true })
    .fill("test-challenge");
  await page
    .getByLabel("New password", { exact: true })
    .fill("current-test-password");
  await page
    .getByLabel("Confirm new password", { exact: true })
    .fill("current-test-password");
  await page
    .getByRole("button", { name: "Change password", exact: true })
    .click();
  await expect(page.getByRole("alert")).toContainText("different password");
  expect(sent).toBeUndefined();
  await page
    .getByLabel("New password", { exact: true })
    .fill("replacement-test-password");
  await page
    .getByLabel("Confirm new password", { exact: true })
    .fill("replacement-test-password");
  await page
    .getByRole("button", { name: "Change password", exact: true })
    .click();
  await expect(heading(page, "Password changed")).toBeVisible();
  expect(sent).toEqual({
    curr_password: "current-test-password",
    admin_secret: "test-challenge",
    new_password: "replacement-test-password",
  });
  expect(
    await page.evaluate(() => JSON.parse(localStorage.getItem("auth")).token),
  ).toBe("rotated-fixture-token");
});

test("staff desk retries category failure, handles an empty registry and stays keyboard-accessible at 320px", async ({
  page,
}) => {
  await publisher(page);
  let loads = 0;
  await page.route("**/api/v1/noticeboard/categories", (r) =>
    ++loads === 1
      ? fail(r, "Transient failure", 503)
      : loads === 2
        ? successful(r, [])
        : r.fallback(),
  );
  await page.setViewportSize({ width: 320, height: 750 });
  await page.goto("/post-notice");
  await expect(page.getByRole("alert")).toContainText("couldn’t load");
  await page.getByRole("button", { name: "Try again" }).click();
  await expect(page.getByRole("alert")).toContainText(
    "No publication categories",
  );
  await page.getByRole("button", { name: "Try again" }).focus();
  await page.keyboard.press("Enter");
  await expect(page.getByLabel("Title (required)")).toBeVisible();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  await accessible(page);
});

for (const [path, title] of [
  ["/post-notice", "Publish a notice"],
  ["/admin/change-password", "Change password"],
  ["/forgot-password", "Identify your account"],
]) {
  test(`desktop form accessibility: ${title}`, async ({ page }) => {
    await publisher(page);
    await page.goto(path);
    await expect(heading(page, title)).toBeVisible();
    if (path === "/post-notice")
      await expect(page.getByLabel("Title (required)")).toBeVisible();
    await accessible(page);
  });
}
