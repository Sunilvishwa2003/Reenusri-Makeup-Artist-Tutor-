import { defineConfig } from "playwright/test";

export default defineConfig({
  testDir: "./tests",
  testMatch: "**/*.spec.ts",
  timeout: 30_000,
  expect: { timeout: 15_000 },
  workers: 1, // Fixtures share frontend/.next while each starts its own MongoDB and Next.js process.
  globalSetup: "./tests/global-setup.ts",
  globalTeardown: "./tests/global-teardown.ts",
  reporter: [["line"], ["json", { outputFile: ".artifacts/e2e/results.json" }], ["html", { outputFolder: ".artifacts/e2e/html", open: "never" }]],
  use: { headless: true, screenshot: "only-on-failure", trace: "retain-on-failure" },
});
