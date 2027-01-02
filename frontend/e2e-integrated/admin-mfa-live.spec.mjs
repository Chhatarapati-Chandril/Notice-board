import { test, expect } from "@playwright/test";
import { createRequire } from "node:module";
import { pathToFileURL } from "node:url";
import { staffFixture } from "../../backend/scripts/publisher-browser-seed.js";
const requireBackend = createRequire(new URL("../../backend/package.json", import.meta.url));
const { generate } = await import(pathToFileURL(requireBackend.resolve("otplib")).href);

async function freshCode(secret, previousStep = -1) {
  const next = (previousStep + 1) * 30000 + 900;
  if (next > Date.now()) await new Promise(resolve => setTimeout(resolve, next - Date.now()));
  const epoch = Date.now() / 1000;
  return { code: await generate({ secret, epoch }), step: Math.floor(epoch / 30) };
}
async function credentials(page, password, legacy = false) {
  await page.getByLabel("Institute email").fill(staffFixture.mfaAdmin);
  if (legacy) await page.getByLabel("Admin secret", { exact: true }).fill(staffFixture.challenge);
  await page.getByLabel("Password", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
}
async function enterAuthenticator(page, secret, priorStep) {
  await expect(page.getByRole("heading", { name: "Authenticator code" })).toBeVisible();
  expect(await page.evaluate(() => localStorage.getItem("auth"))).toBeNull();
  const value = await freshCode(secret, priorStep);
  await page.getByLabel("Six-digit code").fill(value.code);
  await page.getByRole("button", { name: "Verify", exact: true }).click();
  await expect.poll(() => page.evaluate(() => JSON.parse(localStorage.getItem("auth"))?.role)).toBe("ADMIN");
  return value.step;
}
test("publisher enrollment, recovery-code regeneration, password change and replacement use real PostgreSQL verification", async ({ page }) => {
  // Actual time-step rollover is deliberate; tests never override MFA runtime time.
  test.setTimeout(240000);
  await page.goto("/admin/login");
  await credentials(page, staffFixture.password, true);
  await expect.poll(() => page.evaluate(() => JSON.parse(localStorage.getItem("auth"))?.role)).toBe("ADMIN");
  await page.goto("/admin/security");
  await page.getByLabel("Confirm your current password").fill(staffFixture.password);
  await page.getByRole("button", { name: "Set up authenticator" }).click();
  const secret = await page.getByLabel("Manual setup key").inputValue();
  const initial = await freshCode(secret);
  await page.getByLabel("Authenticator code").fill(initial.code);
  await page.getByRole("button", { name: "Confirm authenticator" }).click();
  await expect(page.getByRole("heading", { name: "Save your recovery codes" })).toBeVisible();
  expect(await page.evaluate(() => localStorage.getItem("auth"))).toBeNull();
  await page.getByRole("button", { name: "I saved my codes — sign in" }).click();
  await credentials(page, staffFixture.password);
  const signedInStep = await enterAuthenticator(page, secret, initial.step);
  await expect(page.getByRole("heading", { name: "Authenticator enabled" })).toBeVisible();

  // Ordinary signed-in regeneration, requiring a fresh password/TOTP step.
  await page.getByRole("button", { name: "Replace recovery codes" }).click();
  await page.getByLabel("Current password").fill(staffFixture.password);
  const regeneratedStep = await freshCode(secret, signedInStep);
  await page.getByLabel("Authenticator code").fill(regeneratedStep.code);
  await page.getByRole("button", { name: "Replace recovery codes" }).click();
  await expect(page.getByRole("heading", { name: "Save your recovery codes" })).toBeVisible();
  const code = await page.locator(".campus-form ul code").first().textContent();
  expect(await page.locator(".campus-form ul code").count()).toBe(10);
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem("auth"))?.role)).toBe("ADMIN");
  await page.getByRole("button", { name: "I saved my codes — done" }).click();
  await expect(page.getByRole("heading", { name: "Authenticator enabled" })).toBeVisible();

  // Existing password change is an authenticated step-up, not legacy-secret fallback.
  await page.goto("/admin/change-password");
  await page.getByLabel("Current password", { exact: true }).fill(staffFixture.password);
  await expect(page.getByLabel("Administrator secret", { exact: true })).toHaveCount(0);
  const changedStep = await freshCode(secret, regeneratedStep.step);
  await page.getByLabel("Authenticator code").fill(changedStep.code);
  const changedPassword = "synthetic-changed-publisher-password";
  await page.getByLabel("New password", { exact: true }).fill(changedPassword);
  await page.getByLabel("Confirm new password", { exact: true }).fill(changedPassword);
  await page.getByRole("button", { name: "Change password", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Password changed" })).toBeVisible();

  // Lost-device recovery must not sign in until replacement factor is confirmed.
  await page.locator("details.campus-account summary").click();
  await page.getByRole("button", { name: "Sign out", exact: true }).click();
  await page.goto("/admin/login?returnTo=%2Fadmin%2Fsecurity");
  await credentials(page, changedPassword);
  await page.getByRole("button", { name: "Use a recovery code" }).click();
  await page.getByLabel("Recovery code").fill(code);
  await page.getByRole("button", { name: "Verify", exact: true }).click();
  await expect(page.getByText(/Your recovery code has been used/)).toBeVisible();
  await expect(page.getByText(/Complete replacement by/)).toBeVisible();
  expect(await page.evaluate(() => localStorage.getItem("auth"))).toBeNull();
  await page.getByRole("button", { name: "Set up replacement" }).click();
  const newSecret = await page.getByLabel("Manual setup key").inputValue();
  const replaced = await freshCode(newSecret);
  await page.getByLabel("Authenticator code").fill(replaced.code);
  await page.getByRole("button", { name: "Confirm authenticator" }).click();
  await expect(page.getByRole("heading", { name: "Save your recovery codes" })).toBeVisible();
  expect(await page.evaluate(() => localStorage.getItem("auth"))).toBeNull();
  await page.getByRole("button", { name: "I saved my codes — sign in" }).click();
  await credentials(page, changedPassword);
  await enterAuthenticator(page, newSecret, replaced.step);
  await expect(page.getByRole("heading", { name: "Authenticator enabled" })).toBeVisible();
});
