import { defineConfig } from "playwright/test";

export default defineConfig({
  testDir: "./tests/e2e",
  timeout: 30_000,
  globalSetup: "./tests/e2e/global-setup.ts",
  globalTeardown: "./tests/e2e/global-teardown.ts",
  reporter: [["line"], ["json", { outputFile: ".artifacts/e2e/results.json" }], ["html", { outputFolder: ".artifacts/e2e/html", open: "never" }]],
  use: { headless: true, screenshot: "only-on-failure", trace: "retain-on-failure" },
});
