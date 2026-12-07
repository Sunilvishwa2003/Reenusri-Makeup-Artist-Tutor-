import { expect, test } from "playwright/test";
import { randomUUID } from "node:crypto";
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
