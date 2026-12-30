import { defineConfig } from "@playwright/test";
import config from "./playwright.config.mjs";
export default defineConfig({
  ...config,
  testDir: "./e2e-integrated",
  outputDir: "test-results/integrated",
  webServer: [
    {
      command: "node ../backend/scripts/serve-browser-fixture.js",
      env: { NODE_ENV: "test" },
      url: "http://127.0.0.1:4488/health",
      reuseExistingServer: false,
    },
    {
      ...config.webServer,
      env: { BULLETIN_TEST_API_PROXY: "http://127.0.0.1:4488" },
    },
  ],
});
