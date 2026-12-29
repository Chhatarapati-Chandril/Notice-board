import { defineConfig } from "@playwright/test";
const port = Number(process.env.BULLETIN_UI_PORT || 4427);
export default defineConfig({
  testDir: "./e2e",
  outputDir: "test-results/components-" + port,
  forbidOnly: true,
  fullyParallel: false,
  workers: 1,
  retries: 0,
  reporter: [
    ["list"],
    ["./e2e/no-skips.mjs"],
    ...(process.env.CI ? [["html", { open: "never" }]] : []),
  ],
  use: {
    baseURL: "http://127.0.0.1:" + port,
    viewport: { width: 1440, height: 900 },
    trace: "retain-on-failure",
    ...(process.env.BULLETIN_CHROMIUM
      ? {
          launchOptions: {
            executablePath: process.env.BULLETIN_CHROMIUM,
            args: ["--no-sandbox", "--disable-dev-shm-usage", "--disable-gpu"],
          },
        }
      : {}),
  },
  webServer: {
    command:
      "npm run preview -- --host 127.0.0.1 --port " + port + " --strictPort",
    url: "http://127.0.0.1:" + port,
    reuseExistingServer: false,
  },
});
