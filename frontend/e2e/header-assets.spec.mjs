import { test, expect } from "@playwright/test";
import { fixture } from "./fixtures.mjs";

test("campus header renders the canonical PNG and existing email links still serve it", async ({ page, request }) => {
  const canonical = "/assets/institute-header.png";
  const legacy = "/institute-masthead-review.png";

  await fixture(page);
  await page.goto("/");
  const header = page.locator(".campus-masthead-artwork img");
  await expect(header).toBeVisible();
  await expect(header).toHaveAttribute("src", canonical);
  await expect.poll(() => header.evaluate((image) => [image.naturalWidth, image.naturalHeight])).toEqual([1832, 220]);

  const current = await request.get(canonical);
  const previous = await request.get(legacy + "?source=synthetic-email", { maxRedirects: 0 });
  for (const response of [current, previous]) {
    expect(response.status()).toBe(200);
    expect(response.headers()["content-type"]).toContain("image/png");
  }
  expect(await previous.body()).toEqual(await current.body());
});
