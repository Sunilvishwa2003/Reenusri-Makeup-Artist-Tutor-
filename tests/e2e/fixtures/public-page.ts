import { test as base, type Page } from "playwright/test";

type PublicPageFixture = { publicPage: Page };

export const test = base.extend<PublicPageFixture>({
  publicPage: async ({ browser }, use) => {
    const context = await browser.newContext();
    try { await use(await context.newPage()); }
    finally { await context.close(); }
  },
});

export { expect } from "playwright/test";
