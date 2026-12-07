import { expect, test } from "playwright/test";
import { randomUUID } from "node:crypto";
import { GridFSBucket } from "mongodb";
import sharp from "sharp";
import axe from "axe-core";
import { settingsId } from "../../backend/database";
import { signInThroughUi } from "./fixtures/admin-ui";
import { startProductionCmsFixture, type VisualCmsFixture } from "./fixtures/mongo-cms";

let fixture: VisualCmsFixture;
test.setTimeout(90_000);
test.beforeAll(async () => { fixture = await startProductionCmsFixture(); });
test.afterAll(async () => { await fixture?.close(); });

test("production build preserves administrator authentication and session boundaries", async ({ browser }) => {
  const page = await browser.newPage();
  await page.goto(fixture.siteUrl + "/admin/login");
  await page.getByLabel("Email address").fill("invalid@example.test");
  await page.getByLabel("Password", { exact: true }).fill("invalid-password");
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(page.getByText("The email or password could not be verified.", { exact: true })).toBeVisible();
  await expect(page).toHaveURL(/\/admin\/login/);

  await page.getByLabel("Email address").fill(fixture.email);
  await page.getByLabel("Password", { exact: true }).fill(fixture.password);
  await Promise.all([
    page.waitForURL(/\/admin(?:\?.*)?$/, { timeout: 15_000 }),
    page.getByRole("button", { name: "Sign in", exact: true }).click(),
  ]);
  await expect(page.getByRole("heading", { name: "Overview" })).toBeVisible();
  const session = (await page.context().cookies()).find(cookie => cookie.name === "reenusri-admin");
  expect(session).toMatchObject({ httpOnly: true, sameSite: "Lax" });
  expect(session?.secure).toBe(new URL(fixture.siteUrl).protocol === "https:");

  await page.reload();
  await expect(page.getByRole("heading", { name: "Overview" })).toBeVisible();
  await page.goto(fixture.siteUrl + "/admin/services");
  await expect(page.getByRole("heading", { name: /services/i })).toBeVisible();

  await page.getByText("E2E administrator", { exact: true }).click();
  await page.getByRole("button", { name: "Sign out", exact: true }).click();
  await page.waitForURL(/\/admin\/login/);
  await page.goto(fixture.siteUrl + "/admin/services");
  await page.waitForURL(/\/admin\/login/);
});

test("production build accepts generated booking and course enquiry workflows", async ({ page }) => {
  const suffix = randomUUID().slice(0, 8); const now = new Date().toISOString();
  const serviceId = randomUUID(); const courseId = randomUUID();
  const serviceTitle = `E2E booking service ${suffix}`; const courseTitle = `E2E course ${suffix}`;
  await fixture.db.collection("services").insertOne({ id: serviceId, title: serviceTitle, slug: `e2e-booking-${suffix}`, category_id: null,
    short_description: "Generated service", description: "Generated service", cover_path: null, inclusions: [], price_inr: null, price_type: "enquire",
    duration_minutes: null, is_featured: false, is_bookable: true, seo_title: null, seo_description: null, publication_status: "published", archived_at: null, published_at: now, display_order: 0, created_at: now, updated_at: now });
  await fixture.db.collection("courses").insertOne({ id: courseId, title: courseTitle, slug: `e2e-course-${suffix}`, image_path: null, banner_path: null,
    short_description: "Generated course", description: "Generated course", syllabus: [], level: null, duration_minutes: null, duration_value: null, duration_unit: null,
    price_type: "enquire", price_inr: null, training_mode: null, batch_start: null, batch_end: null, available_seats: null, certification: null,
    learning_outcomes: [], requirements: [], seo_title: null, seo_description: null, syllabus_version: "1", eligibility: null, is_featured: false,
    accepts_enquiries: true, publication_status: "published", archived_at: null, published_at: now, display_order: 0, created_at: now, updated_at: now });

  const bookingEmail = `booking-${suffix}@example.test`; const enquiryEmail = `course-${suffix}@example.test`;
  await page.goto(fixture.siteUrl + "/booking"); await page.getByRole("checkbox", { name: serviceTitle, exact: true }).check(); await page.getByRole("button", { name: "Continue", exact: true }).click();
  await page.getByLabel("Event type").selectOption({ index: 1 }); await page.getByLabel("Event date").fill("2030-01-01"); await page.getByLabel("Number of people").fill("1"); await page.getByLabel("City or area").fill("Coimbatore"); await page.getByRole("button", { name: "Continue", exact: true }).click();
  await page.getByLabel("Full name").fill(`Booking ${suffix}`); await page.getByLabel("Mobile number").fill("9876543210"); await page.getByLabel("Email address (optional)").fill(bookingEmail); await page.getByRole("checkbox", { name: /I agree that the team may use/i }).check(); await page.getByRole("button", { name: "Continue", exact: true }).click();
  await page.getByRole("button", { name: "Submit booking request", exact: true }).click(); await expect(page.getByRole("heading", { name: "Booking request received" })).toBeVisible();
  await expect.poll(() => fixture.db.collection("bookings").countDocuments({ customer_email: bookingEmail })).toBe(1);

  await page.goto(`${fixture.siteUrl}/contact?type=course&course=e2e-course-${suffix}`); await page.getByLabel("Full name").fill(`Course ${suffix}`); await page.getByLabel("Mobile number").fill("9876543210"); await page.getByLabel("Email (optional)").fill(enquiryEmail); await page.getByRole("checkbox", { name: /I agree that the academy/i }).check(); await page.getByRole("button", { name: "Send course enquiry", exact: true }).click(); await expect(page.getByRole("heading", { name: "Enquiry received" })).toBeVisible();
  await expect.poll(() => fixture.db.collection("enquiries").countDocuments({ customer_email: enquiryEmail, course_id: courseId })).toBe(1);

  await signInThroughUi(page, fixture); await page.goto(fixture.siteUrl + "/admin/bookings"); await expect(page.getByText(`Booking ${suffix}`, { exact: true })).toBeVisible(); await page.goto(fixture.siteUrl + "/admin/enquiries"); await expect(page.getByText(`Course ${suffix}`, { exact: true })).toBeVisible();
});

test("production hero selects one image per viewport and labels the floating contact landmark", async ({ page }) => {
  const hero = await fixture.db.collection("homepage_sections").findOne({ section_key: "hero" });
  expect(hero).not.toBeNull();
  const id = (await fixture.db.collection("admin_credentials").findOne({ email: fixture.email }))?.id;
  if (typeof id !== "string") throw new Error("Fixture administrator ID is missing.");
  const mobilePath = `${id}/${randomUUID()}.webp`;
  const desktopPath = `${id}/${randomUUID()}.webp`;
  const bytes = await sharp({ create: { width: 32, height: 36, channels: 3, background: "#b76e79" } }).webp().toBuffer();
  const bucket = new GridFSBucket(fixture.db, { bucketName: "cms_files" });
  for (const path of [mobilePath, desktopPath]) {
    const stream = bucket.openUploadStream(`cms-media/${path}`, { metadata: { contentType: "image/webp" } });
    await new Promise<void>((resolve, reject) => { stream.once("finish", resolve); stream.once("error", reject); stream.end(bytes); });
  }
  const timestamp = new Date().toISOString();
  await fixture.db.collection("media_assets").insertMany([mobilePath, desktopPath].map(path => ({ id: randomUUID(), path, title: "Generated hero test image", alt_text: "Generated makeup artist portrait", mime_type: "image/webp", size_bytes: bytes.length, width: 32, height: 36, provider: "gridfs", archived_at: null, lifecycle_status: "active", created_at: timestamp, updated_at: timestamp })));
  await fixture.db.collection("homepage_sections").updateOne({ id: hero!.id }, { $set: { image_path: desktopPath, mobile_image_path: mobilePath } });
  await fixture.db.collection("site_settings").updateOne({ id: settingsId }, { $set: { whatsapp: "15555550123" } });

  for (const [width, imagePath] of [[320, mobilePath], [1440, desktopPath]] as const) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto(fixture.siteUrl + "/", { waitUntil: "domcontentloaded" });
    const image = page.locator(".hero-photo-frame img");
    await expect.poll(() => image.evaluate(element => element instanceof HTMLImageElement && element.complete && element.naturalWidth > 0)).toBe(true);
    expect(new URL(await image.evaluate(element => (element as HTMLImageElement).currentSrc)).pathname).toBe(`/api/media/${imagePath}`);
  }
  for (const reducedMotion of ["no-preference", "reduce"] as const) {
    await page.emulateMedia({ reducedMotion });
    for (const width of [320, 375, 390, 768, 1024, 1440, 1920]) {
      await page.setViewportSize({ width, height: 900 });
      await page.goto(fixture.siteUrl + "/", { waitUntil: "domcontentloaded" });
      await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
      await page.waitForTimeout(950);
      await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    }
  }
  await expect(page.getByRole("complementary", { name: "Quick contact" }).getByRole("link", { name: /contact reenusri on whatsapp/i })).toBeVisible();
  await page.addScriptTag({ content: axe.source });
  const accessibility = await page.evaluate(async () => {
    const engine = (window as Window & { axe?: { run: (context: Document, options: object) => Promise<{ violations: Array<{ id: string }> }> } }).axe;
    if (!engine) throw new Error("Axe did not load in the page.");
    return (await engine.run(document, { runOnly: { type: "rule", values: ["color-contrast", "region"] } })).violations.map(({ id }) => id);
  });
  expect(accessibility).toEqual([]);
});
