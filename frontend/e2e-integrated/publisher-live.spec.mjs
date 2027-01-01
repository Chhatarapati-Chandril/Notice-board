import { test, expect } from "@playwright/test";
import { staffFixture as credentials } from "../../backend/scripts/publisher-browser-seed.js";

// No mocked API, auth injection or provider calls: all credentials and notices exist
// only in the test server's guarded, empty, loopback PostgreSQL database.
async function signIn(page, role) {
  await page.goto(role === "ADMIN" ? "/admin/login" : "/login");
  if (role === "PROFESSOR")
    await page.getByLabel("Professor", { exact: true }).check();
  await page
    .getByLabel(role === "STUDENT" ? "Roll number" : "Institute email")
    .fill(credentials[role.toLowerCase()]);
  if (role === "ADMIN")
    await page
      .getByLabel("Admin secret", { exact: true })
      .fill(credentials.challenge);
  await page.getByLabel("Password", { exact: true }).fill(credentials.password);
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(
    page
      .getByRole("main")
      .getByRole("heading", { name: "Campus portal", exact: true }),
  ).toBeVisible();
  expect(new URL(page.url()).pathname).toBe("/");
  const main = page.getByRole("main");
  await expect(
    main.getByRole("link", { name: "Publish a notice Create a notice and choose the readers who can see it.", exact: true }),
  ).toHaveCount(role === "ADMIN" ? 1 : 0);
  await main.getByRole("link", { name: "Notice board Read the latest academic, examination and campus notices.", exact: true }).click();
  await expect(page).toHaveURL(/\/noticeboard$/);
}

test("publisher creates, edits audience and deletes; real student and professor see the correct editions", async ({
  page,
  browser,
  baseURL,
}) => {
  // Three independently authenticated browser contexts and all publishing lifecycle steps.
  test.setTimeout(90_000);
  const title = "Campus publisher verification circular",
    revised = title + " (revised)";
  const student = await browser.newPage({ baseURL }),
    professor = await browser.newPage({ baseURL });
  try {
    await signIn(page, "ADMIN");
    const sessionCookies = (await page.context().cookies()).filter((c) =>
      ["accessToken", "refreshToken"].includes(c.name),
    );
    expect(sessionCookies.map((c) => c.name).sort()).toEqual([
      "accessToken",
      "refreshToken",
    ]);
    expect(
      sessionCookies.every(
        (c) => c.httpOnly && !c.secure && c.sameSite === "Lax",
      ),
    ).toBe(true);
    await page.getByRole("link", { name: "Publish", exact: true }).click();
    await page.getByLabel("Title (required)").fill(title);
    await page
      .getByLabel("Category (required)")
      .selectOption({ label: "Academics" });
    await page
      .getByLabel("Audience (required)")
      .selectOption({ label: "Students" });
    await page.getByRole("button", { name: "Publish notice" }).click();
    await expect(page.getByRole("alert")).toContainText("notice text");
    await expect(page.getByLabel("Notice text")).toBeFocused();
    // Exercise an expired access session: remove only the access cookie. The
    // real refresh cookie remains. Never inject credentials or fake the API.
    await page.context().clearCookies({ name: "accessToken" });
    const refreshed = page.waitForResponse(
      (r) =>
        new URL(r.url()).pathname === "/api/v1/auth/refresh" &&
        r.request().method() === "POST",
    );
    await page
      .getByLabel("Notice text")
      .fill("Synthetic registration instruction.");
    await page.getByRole("button", { name: "Publish notice" }).click();
    await expect(
      page.getByRole("heading", { name: "Notice published", exact: true }),
    ).toBeFocused();
    expect((await refreshed).status()).toBe(200);
    await page.getByRole("link", { name: "Return to bulletin" }).click();
    await expect(
      page.getByRole("link", { name: title, exact: true }),
    ).toBeVisible();

    await signIn(student, "STUDENT");
    await signIn(professor, "PROFESSOR");
    await expect(
      student.getByRole("link", { name: title, exact: true }),
    ).toBeVisible();
    await expect(
      professor.getByRole("link", {
        name: "Professor-only review meeting",
        exact: true,
      }),
    ).toBeVisible();
    await expect(
      professor.getByRole("link", { name: title, exact: true }),
    ).toHaveCount(0);
    await student.goto("/post-notice");
    await expect(
      student.getByRole("heading", { name: "Access restricted" }),
    ).toBeVisible();
    await page
      .getByRole("link", { name: "Edit " + title, exact: true })
      .click();
    await expect(
      page.getByLabel("Category (required)").locator("option:checked"),
    ).toHaveText("Academics");
    await expect(page.getByLabel("Audience (required)")).toHaveValue(
      "STUDENTS",
    );
    await page.getByLabel("Title (required)").fill(revised);
    await page.getByLabel("Audience (required)").selectOption("PROFESSORS");
    await page.getByRole("button", { name: "Save changes" }).click();
    await expect(
      page.getByRole("heading", { name: "Changes saved", exact: true }),
    ).toBeFocused();
    await professor.reload();
    await expect(
      professor.getByRole("link", { name: revised, exact: true }),
    ).toBeVisible();
    await student.getByRole("link", { name: "Read the bulletin" }).click();
    await expect(
      student.getByRole("link", {
        name: "Student-only course notice",
        exact: true,
      }),
    ).toBeVisible();
    await expect(
      student.getByRole("link", { name: revised, exact: true }),
    ).toHaveCount(0);
    await page.getByRole("link", { name: "Return to bulletin" }).click();
    page.once("dialog", (d) => d.dismiss());
    await page
      .getByRole("button", { name: "Delete " + revised, exact: true })
      .click();
    await expect(
      page.getByRole("link", { name: revised, exact: true }),
    ).toBeVisible();
    page.once("dialog", (d) => d.accept());
    await page
      .getByRole("button", { name: "Delete " + revised, exact: true })
      .click();
    await expect(
      page.getByRole("link", { name: revised, exact: true }),
    ).toHaveCount(0);
    await professor.reload();
    await expect(
      professor.getByRole("link", {
        name: "Professor-only review meeting",
        exact: true,
      }),
    ).toBeVisible();
    await expect(
      professor.getByRole("link", { name: revised, exact: true }),
    ).toHaveCount(0);
  } finally {
    await student.close();
    await professor.close();
  }
});
