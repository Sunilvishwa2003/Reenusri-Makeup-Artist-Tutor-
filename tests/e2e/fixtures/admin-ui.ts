import { expect, type Page } from "playwright/test";
import type { VisualCmsFixture } from "./mongo-cms";

export async function signInThroughUi(page: Page, fixture: VisualCmsFixture) {
  await page.goto(fixture.siteUrl + "/admin/login");
  await expect(page.getByRole("button", { name: "Sign in", exact: true })).toBeEnabled();
  await page.getByLabel("Email address").fill(fixture.email);
  await page.getByLabel("Password", { exact: true }).fill(fixture.password);
  await Promise.all([
    page.waitForURL(/\/admin(?:\?.*)?$/, { timeout: 15_000 }),
    page.getByRole("button", { name: "Sign in", exact: true }).click(),
  ]).catch(async error => {
    const message = await page.getByRole("alert").allTextContents().catch(() => []);
    throw new Error(`Administrator sign-in did not redirect to the dashboard. ${message.join(" ").slice(0, 300)}`, { cause: error });
  });
  await expect(page.getByRole("heading", { name: "Overview" })).toBeVisible();
}

export async function expectNoHorizontalOverflow(page: Page) {
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
}
