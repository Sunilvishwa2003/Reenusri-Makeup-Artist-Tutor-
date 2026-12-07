import { test, expect } from "playwright/test";
import { startLocalFixture } from "./fixtures/local-server";

test("Chromium launches and navigates to an independent local HTTP server", async ({ page }) => {
  const fixture = await startLocalFixture();
  try {
    const response = await page.goto(fixture.url, { waitUntil: "domcontentloaded" });
    expect(response?.status()).toBe(200);
    await expect(page.getByRole("heading", { name: "Browser diagnostic ready" })).toBeVisible();
  } finally { await fixture.stop(); }
});
