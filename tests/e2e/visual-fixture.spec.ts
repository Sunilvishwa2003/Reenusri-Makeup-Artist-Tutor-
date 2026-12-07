import { expect, test } from "./fixtures/public-page";
import type { BrowserContext } from "playwright/test";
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
  await expect(page).toHaveScreenshot("homepage-editor.png", { fullPage: true, animations: "disabled", caret: "initial" });
});

test("public homepage fits the supported viewport widths", async ({ page }) => {
  await page.goto(fixture.siteUrl + "/");
  for (const width of [320, 375, 390, 768, 1024, 1440, 1920]) {
    await page.setViewportSize({ width, height: 900 });
    await expectNoHorizontalOverflow(page);
  }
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
  let publicContext: BrowserContext | undefined;
  try {
  await signInThroughUi(page, fixture); const suffix = randomUUID().slice(0, 8); const initial = `E2E lifecycle ${suffix}`; const updated = `${initial} updated`;
  await page.goto(`${fixture.siteUrl}/admin/categories/new`); await page.getByLabel("Category name", { exact: true }).fill(initial); await page.getByLabel("URL slug", { exact: true }).fill(`e2e-lifecycle-${suffix}`); await page.getByLabel("Category type", { exact: true }).selectOption("service"); await page.getByRole("button", { name: "Save changes" }).click(); await expect(page.getByRole("status")).toContainText("Changes saved");
  const record = await fixture.db.collection("categories").findOne({ slug: `e2e-lifecycle-${suffix}` }); expect(record).not.toBeNull();
  await page.goto(`${fixture.siteUrl}/admin/categories/${record!.id}/edit`);
  await page.getByLabel("Category name", { exact: true }).fill(""); await page.getByRole("button", { name: "Save changes" }).click();
  expect(await page.getByLabel("Category name", { exact: true }).evaluate(element => element instanceof HTMLInputElement && !element.checkValidity() && element.validationMessage.length > 0)).toBe(true);
  expect((await fixture.db.collection("categories").findOne({ title: initial }))?.title).toBe(initial);
  await page.getByLabel("Category name", { exact: true }).fill(updated); await page.getByLabel("Description", { exact: true }).fill("Generated lifecycle description"); await page.getByLabel("Publication", { exact: true }).selectOption("published"); await page.getByRole("button", { name: "Save changes" }).click(); await expect(page.getByRole("status")).toContainText("Changes saved");
  await expect.poll(async () => (await fixture.db.collection("categories").findOne({ id: record!.id }))?.publication_status).toBe("published"); await page.reload(); await expect(page.getByLabel("Category name", { exact: true })).toHaveValue(updated);
  const serviceTitle = `E2E category service ${suffix}`;
  await page.goto(`${fixture.siteUrl}/admin/services/new`); await page.getByLabel("Service name", { exact: true }).fill(serviceTitle); await page.getByLabel("URL slug", { exact: true }).fill(`e2e-category-service-${suffix}`); await page.getByLabel("Service category", { exact: true }).selectOption(record!.id); await page.getByLabel("Publication", { exact: true }).selectOption("published"); await page.getByRole("button", { name: "Save changes" }).click(); await expect(page.getByRole("status")).toContainText("Changes saved");
  expect((await fixture.db.collection("services").findOne({ title: serviceTitle }))?.category_id).toBe(record!.id);
  const browser = page.context().browser(); if (!browser) throw new Error("Playwright browser is unavailable");
  publicContext = await browser.newContext(); const publicPage = await publicContext.newPage();
  await publicPage.goto(fixture.siteUrl + "/services"); await expect(publicPage.getByRole("button", { name: updated, exact: true })).toBeVisible(); await publicPage.getByRole("button", { name: updated, exact: true }).click(); await expect(publicPage.getByText(serviceTitle, { exact: true })).toBeVisible();
  await page.goto(`${fixture.siteUrl}/admin/categories/${record!.id}/edit`);
  await page.getByLabel("Publication", { exact: true }).selectOption("draft"); await page.getByRole("button", { name: "Save changes" }).click(); await expect(page.getByRole("status")).toContainText("Changes saved");
  await expect.poll(async () => { const category = await fixture.db.collection("categories").findOne({ id: record!.id }); return { publication: category?.publication_status, archived: category?.archived_at ?? null }; }).toEqual({ publication: "draft", archived: null });
  await publicPage.goto(fixture.siteUrl + "/services"); await expect(publicPage.getByRole("button", { name: updated, exact: true })).toHaveCount(0);
  await page.goto(`${fixture.siteUrl}/admin/categories/${record!.id}/edit`); const beforeArchive = await fixture.db.collection("categories").findOne({ id: record!.id });
  expect(beforeArchive).not.toBeNull();
  await page.getByRole("button", { name: "Archive" }).click(); await expect.poll(async () => { const current = await fixture.db.collection("categories").findOne({ id: record!.id }); return Boolean(current && current.archived_at && current.publication_status === "draft" && current.updated_at !== beforeArchive?.updated_at); }).toBe(true);
  await publicPage.goto(fixture.siteUrl + "/services"); await expect(publicPage.getByRole("button", { name: updated, exact: true })).toHaveCount(0);
  await page.reload(); await expect(page.getByText("This record is archived. Restore it before publishing.", { exact: true })).toBeVisible(); await expect(page.getByRole("button", { name: "Restore as draft" })).toBeVisible();
  await page.getByRole("button", { name: "Restore as draft" }).click(); await expect.poll(async () => { const current = await fixture.db.collection("categories").findOne({ id: record!.id }); return Boolean(current && current.publication_status === "draft" && current.archived_at === null); }).toBe(true); await publicPage.goto(fixture.siteUrl + "/services"); await expect(publicPage.getByRole("button", { name: updated, exact: true })).toHaveCount(0); await page.reload(); await expect(page.getByRole("button", { name: "Archive" })).toBeVisible(); await expect(page.getByLabel("Publication", { exact: true })).toHaveValue("draft");
  const categoryId = record!.id; const editorUrl = `${fixture.siteUrl}/admin/categories/${categoryId}/edit`;
  await page.goto(editorUrl); const beforeRepublish = await fixture.db.collection("categories").findOne({ id: categoryId }); expect(beforeRepublish).not.toBeNull();
  await page.getByLabel("Publication", { exact: true }).selectOption("published"); await page.getByRole("button", { name: "Save changes", exact: true }).click();
  await expect.poll(async () => { const current = await fixture.db.collection("categories").findOne({ id: categoryId }); return Boolean(current && current.publication_status === "published" && current.archived_at === null && current.updated_at !== beforeRepublish?.updated_at); }, { timeout: 15_000 }).toBe(true);
  await page.goto(editorUrl); await expect(page.getByLabel("Publication", { exact: true })).toHaveValue("published"); await publicPage.goto(fixture.siteUrl + "/services"); const categoryFilter = publicPage.getByRole("button", { name: updated, exact: true }); await expect(categoryFilter).toBeVisible(); await categoryFilter.click(); await expect(publicPage.getByText(serviceTitle, { exact: true })).toBeVisible();
  } finally { await publicContext?.close(); }
});

test("artist editor completes record lifecycle", async ({ page, publicPage }) => {
  await signInThroughUi(page, fixture); const suffix = randomUUID().slice(0, 8); const initial = `E2E artist ${suffix}`; const updated = `${initial} updated`; const slug = `e2e-artist-${suffix}`;
  await page.goto(`${fixture.siteUrl}/admin/artists/new`); await page.getByLabel("URL slug", { exact: true }).fill(slug); await page.getByRole("button", { name: "Save changes", exact: true }).click(); expect(await page.getByLabel("Artist name", { exact: true }).evaluate(element => element instanceof HTMLInputElement && !element.checkValidity() && element.validationMessage.length > 0)).toBe(true); expect(await fixture.db.collection("artists").countDocuments({ slug })).toBe(0);
  await page.getByLabel("Artist name", { exact: true }).fill(initial); await page.getByRole("button", { name: "Save changes", exact: true }).click(); await expect.poll(async () => fixture.db.collection("artists").countDocuments({ slug }), { timeout: 15_000 }).toBe(1);
  const artist = await fixture.db.collection("artists").findOne({ slug }); expect(artist).not.toBeNull(); expect(artist?.title).toBe(initial); const editorUrl = `${fixture.siteUrl}/admin/artists/${artist!.id}/edit`; await page.goto(editorUrl); await expect(page.getByLabel("Artist name", { exact: true })).toHaveValue(initial);
  await page.goto(editorUrl); await page.getByLabel("Artist name", { exact: true }).fill(""); await page.getByRole("button", { name: "Save changes" }).click(); expect(await page.getByLabel("Artist name", { exact: true }).evaluate(element => element instanceof HTMLInputElement && !element.checkValidity() && element.validationMessage.length > 0)).toBe(true); expect(await fixture.db.collection("artists").countDocuments({ slug })).toBe(1);
  const before = await fixture.db.collection("artists").findOne({ id: artist!.id }); await page.getByLabel("Artist name", { exact: true }).fill(updated); await page.getByLabel("Professional title", { exact: true }).fill("Generated artist profile"); await page.getByRole("button", { name: "Save changes" }).click();
  await expect.poll(async () => { const current = await fixture.db.collection("artists").findOne({ id: artist!.id }); return Boolean(current && current.title === updated && current.professional_title === "Generated artist profile" && current.updated_at !== before?.updated_at); }).toBe(true);
  expect(await fixture.db.collection("artists").countDocuments({ slug })).toBe(1); await page.goto(editorUrl); await expect(page.getByLabel("Artist name", { exact: true })).toHaveValue(updated); await expect(page.getByLabel("Professional title", { exact: true })).toHaveValue("Generated artist profile");
  const publishFrom = await fixture.db.collection("artists").findOne({ id: artist!.id }); await page.getByLabel("Publication", { exact: true }).selectOption("published"); await page.getByRole("button", { name: "Save changes", exact: true }).click(); await expect.poll(async () => { const current = await fixture.db.collection("artists").findOne({ id: artist!.id }); return Boolean(current && current.publication_status === "published" && current.archived_at === null && current.updated_at !== publishFrom?.updated_at); }).toBe(true); await page.goto(editorUrl); await expect(page.getByLabel("Publication", { exact: true })).toHaveValue("published");
  const serviceTitle = `E2E artist service ${suffix}`; const serviceSlug = `e2e-artist-service-${suffix}`;
  await page.goto(`${fixture.siteUrl}/admin/services/new`); await page.getByLabel("Service name", { exact: true }).fill(serviceTitle); await page.getByLabel("URL slug", { exact: true }).fill(serviceSlug); await page.getByLabel("Publication", { exact: true }).selectOption("published"); await page.getByRole("checkbox", { name: updated, exact: true }).check(); await page.getByRole("button", { name: "Save changes", exact: true }).click(); await expect(page.getByRole("status")).toContainText("Changes saved");
  const service = await fixture.db.collection("services").findOne({ slug: serviceSlug }); expect(service).not.toBeNull(); const expectArtistServiceRelationship = async () => { await expect.poll(() => fixture.db.collection("artist_services").countDocuments({ artist_id: artist!.id, service_id: service!.id })).toBe(1); }; await expectArtistServiceRelationship(); await publicPage.goto(`${fixture.siteUrl}/services/${serviceSlug}`); await expect(publicPage.getByRole("heading", { name: serviceTitle, exact: true })).toBeVisible(); await expect(publicPage.getByText(updated, { exact: true })).toBeVisible(); await page.goto(`${fixture.siteUrl}/admin/services/${service!.id}/edit`); await expect(page.getByRole("checkbox", { name: updated, exact: true })).toBeChecked();
  await page.goto(editorUrl); const unpublishFrom = await fixture.db.collection("artists").findOne({ id: artist!.id }); await page.getByLabel("Publication", { exact: true }).selectOption("draft"); await page.getByRole("button", { name: "Save changes", exact: true }).click(); await expect.poll(async () => { const current = await fixture.db.collection("artists").findOne({ id: artist!.id }); return Boolean(current && current.publication_status === "draft" && current.archived_at === null && current.updated_at !== unpublishFrom?.updated_at); }).toBe(true); await expectArtistServiceRelationship();
  await page.goto(editorUrl); const beforeArchive = await fixture.db.collection("artists").findOne({ id: artist!.id }); expect(beforeArchive).not.toBeNull(); await page.getByRole("button", { name: "Archive", exact: true }).click(); await expect.poll(async () => { const current = await fixture.db.collection("artists").findOne({ id: artist!.id }); return Boolean(current && current.publication_status === "draft" && current.archived_at && current.updated_at !== beforeArchive?.updated_at); }).toBe(true); await expectArtistServiceRelationship(); await page.reload(); await expect(page.getByText("This record is archived. Restore it before publishing.", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Restore as draft", exact: true }).click(); await expect.poll(async () => { const current = await fixture.db.collection("artists").findOne({ id: artist!.id }); return Boolean(current && current.publication_status === "draft" && current.archived_at === null && current.title === updated && current.professional_title === "Generated artist profile"); }).toBe(true); await expectArtistServiceRelationship();
  await page.goto(editorUrl); const beforeRepublish = await fixture.db.collection("artists").findOne({ id: artist!.id }); await page.getByLabel("Publication", { exact: true }).selectOption("published"); await page.getByRole("button", { name: "Save changes", exact: true }).click(); await expect.poll(async () => { const current = await fixture.db.collection("artists").findOne({ id: artist!.id }); return Boolean(current && current.publication_status === "published" && current.archived_at === null && current.updated_at !== beforeRepublish?.updated_at); }).toBe(true); await expectArtistServiceRelationship(); await page.goto(editorUrl); await expect(page.getByLabel("Publication", { exact: true })).toHaveValue("published"); await page.goto(`${fixture.siteUrl}/admin/services/${service!.id}/edit`); await expect(page.getByRole("checkbox", { name: updated, exact: true })).toBeChecked();
});
