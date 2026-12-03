import { expect, type Page } from "playwright/test";
import type { VisualCmsFixture } from "./mongo-cms";

export async function signInThroughUi(page: Page, fixture: VisualCmsFixture) {
  await page.goto(fixture.siteUrl + "/admin/login");
  await page.getByLabel("Email address").fill(fixture.email);
  await page.getByLabel("Password", { exact: true }).fill(fixture.password);
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Overview" })).toBeVisible();
}

export async function expectNoHorizontalOverflow(page: Page) {
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
}
