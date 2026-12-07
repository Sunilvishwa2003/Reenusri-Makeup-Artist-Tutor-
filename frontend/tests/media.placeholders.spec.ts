import { randomUUID } from "node:crypto";
import { GridFSBucket } from "mongodb";
import sharp from "sharp";
import { expect, test } from "playwright/test";
import { headers, signIn, startMongoCmsFixture, type MongoCmsFixture } from "./fixtures/mongo-cms";

let fixture: MongoCmsFixture; let token: string;
test.beforeAll(async () => { fixture = await startMongoCmsFixture(); token = await signIn(fixture); });
test.afterAll(async () => { await fixture?.close(); });

test("@gridfs persists, serves and removes generated media through the protected CMS API", async ({ request }) => {
  const id = randomUUID(); const image = await sharp({ create: { width: 8, height: 8, channels: 3, background: "#b76e79" } }).webp().toBuffer();
  const begin = await request.post(fixture.origin + "/rest/v1/rpc/cms_begin_media_upload", { headers: { ...headers(fixture, token), "content-type": "application/json" }, data: { p_id: id, p_title: "E2E GridFS image", p_alt: "Generated image", p_mime: "image/webp", p_size: image.length, p_gallery: false } }); expect(begin.status()).toBe(200);
  const claim = randomUUID(); expect(await (await request.post(fixture.origin + "/rest/v1/rpc/cms_claim_media_upload", { headers: { ...headers(fixture, token), "content-type": "application/json" }, data: { p_id: id, p_claim: claim } })).json()).toBe(true);
  const job = await fixture.db.collection("media_uploads").findOne({ id }); const path = String(job?.output_path); expect(path).toMatch(/\.webp$/);
  const bucket = new GridFSBucket(fixture.db, { bucketName: "cms_files" }); await new Promise<void>((resolve, reject) => { const stream = bucket.openUploadStream(`cms-media/${path}`, { metadata: { contentType: "image/webp" } }); stream.once("finish", () => resolve()); stream.once("error", reject); stream.end(image); });
  expect((await request.post(fixture.origin + "/rest/v1/rpc/cms_finish_media_upload", { headers: { ...headers(fixture, token), "content-type": "application/json" }, data: { p_id: id, p_claim: claim, p_size: image.length, p_width: 8, p_height: 8 } })).status()).toBe(200);
  expect(await fixture.db.collection("media_assets").findOne({ path })).not.toBeNull();
  const signed = await request.post(fixture.origin + `/storage/v1/object/sign/cms-media/${path}`, { headers: headers(fixture, token) }); expect(signed.status()).toBe(200);
  const download = await request.get(fixture.origin + "/storage/v1" + (await signed.json() as { signedURL: string }).signedURL); expect(download.status()).toBe(200); expect(download.headers()["content-type"]).toMatch(/image\/webp/);
  expect((await request.post(fixture.origin + "/rest/v1/rpc/cms_remove_media", { headers: { ...headers(fixture, token), "content-type": "application/json" }, data: { p_path: path } })).status()).toBe(200);
  expect((await fixture.db.collection("media_assets").findOne({ path }))?.lifecycle_status).toBe("deleted"); expect(await bucket.find({ filename: `cms-media/${path}` }).next()).toBeNull();
});

test.skip("@cloudinary live-provider uploads need an approved fixture; configuration and policy are covered by Mongo integration tests", async () => {});
