import { test, expect } from "@playwright/test";
import { staffFixture as credentials } from "../../backend/scripts/publisher-browser-seed.js";

async function completeLogin(page, role) {
  if (role === "PROFESSOR")
    await page.getByLabel("Professor", { exact: true }).check();
  await page
    .getByLabel(role === "STUDENT" ? "Roll number" : "Institute email")
    .fill(credentials[role.toLowerCase()]);
  if (role === "ADMIN")
    await page.getByLabel("Admin secret").fill(credentials.challenge);
  await page.getByLabel("Password", { exact: true }).fill(credentials.password);
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
}
test("a direct restricted record respects real database audience; campus sign-in returns to that exact record", async ({
  page,
  browser,
  baseURL,
}) => {
  const student = await browser.newPage({ baseURL });
  const professor = await browser.newPage({ baseURL });
  try {
    await student.goto("/login");
    await completeLogin(student, "STUDENT");
    await expect(
      student.getByRole("heading", { name: "Campus portal", exact: true }),
    ).toBeVisible();
    await student
      .getByRole("main")
      .getByRole("link", { name: "Notice board Read the latest academic, examination and campus notices.", exact: true })
      .click();
    const title = "Student-only course notice";
    const record = student.getByRole("link", { name: title, exact: true });
    await expect(record).toBeVisible();
    const href = await record.getAttribute("href");
    await record.click();
    await expect(
      student.getByRole("dialog").getByRole("heading", { name: title }),
    ).toBeVisible();
    await page.goto(href);
    await expect(page.getByRole("dialog")).toContainText("Notice unavailable");
    await expect(page.getByText(title, { exact: true })).toHaveCount(0);
    await page
      .getByRole("dialog")
      .getByRole("link", { name: "Campus sign in" })
      .click();
    await completeLogin(page, "STUDENT");
    await expect(page).toHaveURL(new URL(href, baseURL).href);
    await expect(
      page.getByRole("dialog").getByRole("heading", { name: title }),
    ).toBeVisible();
    await page.reload();
    await expect(page.getByRole("dialog")).toContainText(title);
    await page.getByRole("button", { name: "Close notice" }).click();
    await expect(page).toHaveURL(/\/noticeboard$/);
    // The ordinary student session survives reload and signs out through the real API.
    await page.getByText("Student", { exact: true }).click();
    await page.getByRole("button", { name: "Sign out", exact: true }).click();
    await expect(page).toHaveURL(/\/login$/);
    await page.goto("/");
    await expect(page.getByText("Public access", { exact: true })).toBeVisible();
    await page.reload();
    await expect(page.getByText("Public access", { exact: true })).toBeVisible();
    await professor.goto("/login");
    await completeLogin(professor, "PROFESSOR");
    await expect(
      professor.getByRole("heading", { name: "Campus portal", exact: true }),
    ).toBeVisible();
    await professor.goto(href);
    await expect(professor.getByRole("dialog")).toContainText(
      "Notice unavailable",
    );
    await expect(professor.getByText(title, { exact: true })).toHaveCount(0);
  } finally {
    await student.close();
    await professor.close();
  }
});
test("a guest opening the old publisher route can sign in and reach the real canonical editor", async ({
  page,
}) => {
  await page.goto("/post-notice");
  await expect(
    page.getByRole("heading", { name: "Access restricted" }),
  ).toBeVisible();
  await page.getByRole("link", { name: "Publisher sign in" }).click();
  await completeLogin(page, "ADMIN");
  await expect(page).toHaveURL(/\/noticeboard\/publish$/);
  await expect(
    page.getByRole("heading", { name: "Publish a notice" }),
  ).toBeVisible();
  await page.reload();
  await expect(
    page.getByRole("heading", { name: "Publish a notice" }),
  ).toBeVisible();
  // Both actual test session cookies expire while the publisher has a form open.
  await page.context().clearCookies({ name: /^(accessToken|refreshToken)$/ });
  await page
    .getByLabel("Title (required)")
    .fill("Expired-route fixture should not publish");
  await page
    .getByLabel("Category (required)")
    .selectOption({ label: "Academics" });
  await page
    .getByLabel("Notice text")
    .fill("Synthetic expired session attempt.");
  await page.getByRole("button", { name: "Publish notice" }).click();
  await expect(
    page.getByRole("heading", { name: "Publisher sign in" }),
  ).toBeVisible();
  await expect(page.getByRole("main").getByRole("status")).toContainText(
    "Your session ended",
  );
  expect(new URL(page.url()).searchParams.get("returnTo")).toBe(
    "/noticeboard/publish",
  );
  await completeLogin(page, "ADMIN");
  await expect(page).toHaveURL(/\/noticeboard\/publish$/);
  await expect(
    page.getByRole("heading", { name: "Publish a notice" }),
  ).toBeVisible();
  await page.goto("/noticeboard");
  await expect(
    page.getByText("Expired-route fixture should not publish", { exact: true }),
  ).toHaveCount(0);
});
