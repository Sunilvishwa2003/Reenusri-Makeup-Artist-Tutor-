import { expect, test } from "playwright/test";
import { randomUUID } from "node:crypto";
import { GridFSBucket } from "mongodb";
import sharp from "sharp";
import { expectNoHorizontalOverflow, signInThroughUi } from "./fixtures/admin-ui";
import { startVisualCmsFixture, type VisualCmsFixture } from "./fixtures/mongo-cms";

let fixture: VisualCmsFixture;
test.setTimeout(90_000);
test.beforeAll(async () => { fixture = await startVisualCmsFixture(); });
test.afterAll(async () => { await fixture?.close(); });

test("visual fixture renders an authenticated homepage editor and captures a screenshot", async ({ page }) => {
  await signInThroughUi(page, fixture);
  await page.goto(fixture.siteUrl + "/admin/home");
  await expect(page.getByRole("heading", { name: /homepage/i })).toBeVisible();
  await expectNoHorizontalOverflow(page);
  await expect(page).toHaveScreenshot("homepage-editor.png", { fullPage: true, animations: "disabled" });
});

test("homepage editor saves changes and synchronizes published public content", async ({ page }) => {
  await signInThroughUi(page, fixture);
  const suffix = randomUUID().slice(0, 8); const heading = `E2E homepage ${suffix}`; const copy = `Generated homepage copy ${suffix}`;
  const hero = await fixture.db.collection("homepage_sections").findOne({ section_key: "hero" });
  expect(hero).not.toBeNull();
  const administrator = await fixture.db.collection("admin_credentials").findOne({ email: fixture.email });
  expect(typeof administrator?.id).toBe("string");
  const path = `${administrator!.id}/${randomUUID()}.webp`; const bytes = await sharp({ create: { width: 8, height: 8, channels: 3, background: "#b76e79" } }).webp().toBuffer();
  const bucket = new GridFSBucket(fixture.db, { bucketName: "cms_files" }); await new Promise<void>((resolve, reject) => { const stream = bucket.openUploadStream(`cms-media/${path}`, { metadata: { contentType: "image/webp" } }); stream.once("finish", resolve); stream.once("error", reject); stream.end(bytes); });
  await fixture.db.collection("media_assets").insertOne({ id: randomUUID(), path, title: `Fixture image ${suffix}`, alt_text: "Generated homepage image", mime_type: "image/webp", size_bytes: bytes.length, width: 8, height: 8, provider: "gridfs", archived_at: null, lifecycle_status: "active", created_at: new Date().toISOString(), updated_at: new Date().toISOString() });
  await page.goto(`${fixture.siteUrl}/admin/homepage/${hero!.id}/edit`);
  await page.getByLabel("Public heading", { exact: true }).fill(heading); await page.getByLabel("Public copy", { exact: true }).fill(copy);
  await page.getByLabel("Primary action label", { exact: true }).fill("Book fixture appointment");
  await page.getByLabel("Section image", { exact: true }).selectOption(path);
  await page.getByRole("button", { name: "Save changes" }).click(); await expect(page.getByRole("status")).toContainText("Changes saved");
  expect(await fixture.db.collection("homepage_sections").findOne({ id: hero!.id, heading, description: copy, image_path: path })).not.toBeNull();
  await page.reload(); await expect(page.getByLabel("Public heading", { exact: true })).toHaveValue(heading); await expect(page.getByLabel("Public copy", { exact: true })).toHaveValue(copy);
  await page.goto(fixture.siteUrl + "/"); await expect(page.getByRole("heading", { name: heading })).toBeVisible(); await expect(page.getByText(copy, { exact: true })).toBeVisible();
});

test("core CMS creates category, artist, service and package through rendered editors", async ({ page }) => {
  await signInThroughUi(page, fixture);
  const suffix = Date.now().toString(36);
  async function save(module: string, values: Record<string, string>) {
    await page.goto(`${fixture.siteUrl}/admin/${module}/new`);
    for (const [label, value] of Object.entries(values)) await page.getByLabel(label, { exact: true }).fill(value);
    const publication = page.getByLabel("Publication", { exact: true });
    if (await publication.count()) await publication.selectOption("published");
    await page.getByRole("button", { name: "Save changes" }).click();
    await expect(page.getByRole("status")).toContainText("Changes saved");
  }
  await save("categories", { "Category name": `E2E category ${suffix}`, "URL slug": `e2e-category-${suffix}`, Description: "Generated category" });
  await save("artists", { "Artist name": `E2E artist ${suffix}`, "URL slug": `e2e-artist-${suffix}`, "Professional title": "Generated artist" });
  await save("services", { "Service name": `E2E service ${suffix}`, "URL slug": `e2e-service-${suffix}`, "Short description": "Generated service", "Full description": "Generated service description" });
  await page.goto(`${fixture.siteUrl}/admin/packages/new`);
  await page.getByLabel("Package name", { exact: true }).fill(`E2E package ${suffix}`);
  await page.getByLabel("Service", { exact: true }).selectOption({ label: `E2E service ${suffix}` });
  await page.getByLabel("Description", { exact: true }).fill("Generated package");
  await page.getByLabel("Publication", { exact: true }).selectOption("published");
  await page.getByRole("button", { name: "Save changes" }).click();
  await expect(page.getByRole("status")).toContainText("Changes saved");
  await expectNoHorizontalOverflow(page);
});

test("category editor completes record lifecycle", async ({ page }) => {
  await signInThroughUi(page, fixture); const suffix = randomUUID().slice(0, 8); const initial = `E2E lifecycle ${suffix}`; const updated = `${initial} updated`;
  await page.goto(`${fixture.siteUrl}/admin/categories/new`); await page.getByLabel("Category name", { exact: true }).fill(initial); await page.getByLabel("URL slug", { exact: true }).fill(`e2e-lifecycle-${suffix}`); await page.getByLabel("Category type", { exact: true }).selectOption("service"); await page.getByRole("button", { name: "Save changes" }).click(); await expect(page.getByRole("status")).toContainText("Changes saved");
  const record = await fixture.db.collection("categories").findOne({ slug: `e2e-lifecycle-${suffix}` }); expect(record).not.toBeNull();
  await page.goto(`${fixture.siteUrl}/admin/categories/${record!.id}/edit`);
  await page.getByLabel("Category name", { exact: true }).fill(""); await page.getByRole("button", { name: "Save changes" }).click();
  expect(await page.getByLabel("Category name", { exact: true }).evaluate(element => element instanceof HTMLInputElement && !element.checkValidity() && element.validationMessage.length > 0)).toBe(true);
  expect((await fixture.db.collection("categories").findOne({ title: initial }))?.title).toBe(initial);
  await page.getByLabel("Category name", { exact: true }).fill(updated); await page.getByLabel("Description", { exact: true }).fill("Generated lifecycle description"); await page.getByLabel("Publication", { exact: true }).selectOption("published"); await page.getByRole("button", { name: "Save changes" }).click(); await expect(page.getByRole("status")).toContainText("Changes saved");
  await expect.poll(async () => (await fixture.db.collection("categories").findOne({ id: record!.id }))?.publication_status).toBe("published"); await page.reload(); await expect(page.getByLabel("Category name", { exact: true })).toHaveValue(updated);
  await page.getByLabel("Publication", { exact: true }).selectOption("draft"); await page.getByRole("button", { name: "Save changes" }).click(); await expect(page.getByRole("status")).toContainText("Changes saved");
  await page.goto(`${fixture.siteUrl}/admin/categories/${record!.id}/edit`); const beforeArchive = await fixture.db.collection("categories").findOne({ id: record!.id });
  await page.getByRole("button", { name: "Archive" }).click(); await expect.poll(async () => (await fixture.db.collection("categories").findOne({ id: record!.id }))?.archived_at).not.toBeNull();
  await page.reload(); await expect(page.getByText("This record is archived. Restore it before publishing.", { exact: true })).toBeVisible(); await expect(page.getByRole("button", { name: "Restore as draft" })).toBeVisible();
  await page.getByRole("button", { name: "Restore as draft" }).click(); await expect.poll(async () => (await fixture.db.collection("categories").findOne({ id: record!.id }))?.archived_at).toBeNull(); await page.reload(); await expect(page.getByRole("button", { name: "Archive" })).toBeVisible(); await expect(page.getByLabel("Publication", { exact: true })).toHaveValue("draft");
  await page.getByLabel("Publication", { exact: true }).selectOption("published"); await page.getByRole("button", { name: "Save changes" }).click(); await expect(page.getByRole("status")).toContainText("Changes saved"); expect((await fixture.db.collection("categories").findOne({ id: record!.id }))?.publication_status).toBe("published");
});
