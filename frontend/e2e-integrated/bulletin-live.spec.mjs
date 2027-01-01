import { test, expect } from "@playwright/test";
// No route intercepts or storage seeding: Chromium → Vite → Express → disposable PG17.
test("a visitor opens the campus board, finds a real archived notice and saves it across reload", async ({
  page,
}) => {
  await page.goto("/");
  await expect(
    page.getByRole("heading", { name: "Campus portal", exact: true }),
  ).toBeVisible();
  await page
    .getByRole("main")
    .getByRole("link", { name: "Notice board Read the latest academic, examination and campus notices.", exact: true })
    .click();
  await expect(
    page.getByRole("link", {
      name: "Visitor reading-room hours",
      exact: true,
    }),
  ).toBeVisible();
  await expect(page.getByText("Student-only course notice")).toHaveCount(0);
  await expect(page.getByText("Professor-only review meeting")).toHaveCount(0);
  await page.getByRole("link", { name: "Archive", exact: true }).click();
  const title = "Archived public circular";
  await page
    .getByRole("button", { name: "Save " + title, exact: true })
    .click();
  await page.getByRole("link", { name: "Saved", exact: true }).click();
  await page.reload();
  await page.getByRole("link", { name: title, exact: true }).click();
  const d = page.getByRole("dialog");
  await expect(d.getByRole("heading", { name: title })).toBeVisible();
  await expect(d).toContainText(
    "Synthetic announcement for browser verification.",
  );
  await page.keyboard.press("Escape");
  await expect(d).toHaveCount(0);
});
