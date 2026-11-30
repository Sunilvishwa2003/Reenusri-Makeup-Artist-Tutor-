import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { randomUUID } from "node:crypto";
import { mkdir, mkdtemp, rm } from "node:fs/promises";
import { once } from "node:events";
import path from "node:path";
import { after, before, test } from "node:test";
import { setTimeout as delay } from "node:timers/promises";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";
import { createClient } from "@supabase/supabase-js";
import { GridFSBucket, MongoClient, type Db } from "mongodb";
import { chromium } from "playwright";
import sharp from "sharp";
import { createApplication } from "../../backend/app";
import { createAdministrator, newToken } from "../../backend/auth";
import { connectDatabase, initializeDatabase, settingsId } from "../../backend/database";
import { mediaPolicy } from "../../backend/media-config";
import type { Database } from "../../src/types/database";

const key = newToken();
const email = "admin@example.test";
const password = newToken();
const port = process.env.MONGO_TEST_PORT ?? "37427";
const host = "127.0.0.1:" + port;
const replica = "reenusriTest";
const name = "reenusri_test_" + randomUUID().replace(/-/g, "");
const frontend = "http://127.0.0.1:37429";
let origin: string;
let db: Db;
let client: MongoClient | undefined;
let mongo: ReturnType<typeof spawn> | undefined;
let directory: string | undefined;
let server: ReturnType<ReturnType<typeof createApplication>["listen"]> | undefined;
let token: string;
let adminId: string;

async function startFixture(binary: string) {
  const root = path.resolve(".npm-cache");
  await mkdir(root, { recursive: true });
  directory = await mkdtemp(path.join(root, "mongo-test-"));
  mongo = spawn(binary, ["--bind_ip", "127.0.0.1", "--port", port, "--dbpath", directory,
    "--replSet", replica, "--logpath", path.join(directory, "mongod.log")], { windowsHide: true, stdio: "ignore" });
  await once(mongo, "spawn");
  let initiated = false;
  let lastError: unknown;
  for (let attempt = 0; attempt < 60; attempt++) {
    const bootstrap = new MongoClient("mongodb://" + host + "/?directConnection=true", { serverSelectionTimeoutMS: 400 });
    try {
      const admin = bootstrap.db("admin");
      if (!initiated) {
        const state = await admin.command({ serverStatus: 1 });
        assert.equal(Number(state.pid), mongo.pid, "The fixture port must belong to the isolated process.");
        await admin.command({ replSetInitiate: { _id: replica, members: [{ _id: 0, host }] } });
        initiated = true;
      }
      if ((await admin.command({ hello: 1 })).isWritablePrimary) return "mongodb://" + host + "/?replicaSet=" + replica;
    } catch (error) {
      lastError = error;
      if (mongo.exitCode !== null) throw new Error("The isolated MongoDB process stopped.", { cause: error });
    } finally {
      await bootstrap.close();
    }
    await delay(200);
  }
  throw new Error("The isolated MongoDB replica set did not become ready.", { cause: lastError });
}

before(async () => {
  const binary = process.env.MONGO_TEST_BINARY;
  const uri = binary ? await startFixture(binary) : process.env.MONGODB_TEST_URI;
  assert.ok(uri?.startsWith("mongodb://127.0.0.1:"), "Use an isolated loopback MongoDB replica set.");
  ({ client, db } = await connectDatabase({ MONGODB_URI: uri, MONGODB_DATABASE: name, MONGO_STAGE: "local" }));
  await initializeDatabase(db);
  await createAdministrator(client, db, { email, password, displayName: "Test operator" });
  server = createApplication(client, db, { key, frontend }).listen(0, "127.0.0.1");
  await once(server, "listening");
  const address = server.address();
  assert.ok(address && typeof address !== "string");
  origin = "http://127.0.0.1:" + address.port;
  const session = await request("/cms/auth/sign-in", { email, password });
  assert.equal(session.status, 200);
  ({ token } = await session.json());
  ({ id: adminId } = await (await request("/cms/auth/session", undefined, token)).json());
});

after(async () => {
  try {
    if (server) await new Promise<void>((resolve, reject) => server!.close(error => error ? reject(error) : resolve()));
    try {
      if (db?.databaseName === name) await db.dropDatabase();
    } finally {
      await client?.close();
    }
  } finally {
    if (mongo?.exitCode === null) {
      const exited = once(mongo, "exit");
      mongo.kill();
      await exited;
    }
    if (directory) await removeFixtureDirectory(directory);
  }
});

function request(route: string, data?: unknown, session?: string, authorized = true) {
  return fetch(origin + route, {
    method: data === undefined ? "GET" : "POST",
    headers: {
      ...(authorized ? { "x-cms-key": key } : {}),
      ...(session ? { "x-cms-session": session } : {}),
      ...(data === undefined ? {} : { "Content-Type": "application/json" }),
    },
    ...(data === undefined ? {} : { body: JSON.stringify(data) }),
  });
}

function cms(session?: string) {
  return createClient<Database>(origin, "fixture", {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    global: { headers: { "x-cms-key": key, ...(session ? { "x-cms-session": session } : {}) } },
  });
}

async function removeFixtureDirectory(directory: string) {
  assert.equal(path.dirname(path.resolve(directory)), path.resolve(".npm-cache"));
  await rm(directory, { recursive: true, force: true, maxRetries: 5 });
}

test("administrator cookies can be backed by authenticated, revocable Express sessions", async () => {
  assert.equal((await request("/rest/v1/services", undefined, undefined, false)).status, 401);
  assert.equal((await request("/rest/v1/bookings")).status, 403);
  assert.equal((await request("/rest/v1/admin_credentials", undefined, token)).status, 403);
  assert.equal((await request("/cms/auth/sign-in", { email, password: "wrong" })).status, 401);
  const login = await request("/cms/auth/sign-in", { email, password });
  const { token: separate } = await login.json();
  assert.equal((await request("/cms/auth/session", undefined, separate)).status, 200);
  assert.equal((await request("/cms/auth/sign-out", {}, separate)).status, 204);
  assert.equal((await request("/cms/auth/session", undefined, separate)).status, 401);
  assert.equal((await cms(token).from("admin_profiles").select("*").eq("id", adminId).maybeSingle()).data?.display_name, "Test operator");
});

test("save and publish a service, handle optimistic concurrency and keep drafts private", async () => {
  const admin = cms(token);
  const visitor = cms();
  const values = { title: "Fixture service", slug: "fixture-service", price_type: "enquire", publication_status: "draft" };
  const created = await admin.rpc("cms_save", { p_table: "services", p_values: values });
  assert.equal(created.error, null);
  const id = created.data!;
  assert.equal((await visitor.from("services").select("id").eq("id", id).maybeSingle()).data, null);
  const existing = await admin.from("services").select("*").eq("id", id).maybeSingle();
  assert.equal(existing.error, null);
  const published = await admin.rpc("cms_save", { p_table: "services", p_id: id, p_expected: existing.data!.updated_at,
    p_values: { ...values, publication_status: "published" } });
  assert.equal(published.error, null);
  assert.equal((await visitor.from("services").select("title").eq("id", id).maybeSingle()).data?.title, values.title);
  assert.equal((await admin.rpc("cms_save", { p_table: "services", p_id: id, p_expected: existing.data!.updated_at, p_values: values })).status, 409);
});

test("the singleton site settings record can be updated with its reserved ID", async () => {
  const admin = cms(token);
  const current = await admin.from("site_settings").select("*").eq("id", settingsId).maybeSingle();
  assert.equal(current.error, null);
  assert.ok(current.data);
  const saved = await admin.rpc("cms_save", {
    p_table: "site_settings",
    p_id: settingsId,
    p_expected: current.data.updated_at,
    p_values: { business_name: "Fixture site settings" },
  });
  assert.equal(saved.error, null);
  assert.equal(saved.data, settingsId);
});

test("concurrent bookings cannot reserve overlapping artist hours", async () => {
  const admin = cms(token);
  const visitor = cms();
  const artist = await admin.rpc("cms_save", { p_table: "artists", p_values: {
    title: "Fixture artist", slug: "fixture-artist", publication_status: "published",
  } });
  assert.equal(artist.error, null);
  const service = await admin.rpc("cms_save", { p_table: "services", p_artist_ids: [artist.data!], p_values: {
    title: "Fixture bookable service", slug: "fixture-bookable", price_type: "enquire", publication_status: "published", is_bookable: true,
  } });
  assert.equal(service.error, null);
  const future = new Date(Date.now() + 7 * 86400_000);
  const day = future.toISOString().slice(0, 10);
  const available = await admin.rpc("cms_save_artist_availability", { p_kind: "hours", p_values: {
    artist_id: artist.data!, day_of_week: future.getUTCDay(), working_start: "09:00", working_end: "18:00",
    effective_from: null, effective_until: null, is_available: true,
  } });
  assert.equal(available.error, null);
  const submission = {
    p_kind: "booking" as const, p_request: randomUUID(), p_preferences: {},
    p_values: { service_ids: [service.data!], preferred_artist_id: null, event_date: day, event_type: "Wedding",
      preferred_start_time: null, event_location: "Test location", venue_address: null, number_of_people: 1,
      customer_name: "Test request", customer_email: null, customer_phone: "+12025550123", customer_requirements: null, consent: true },
  };
  const first = await visitor.rpc("submit_notification_intake", submission);
  assert.equal(first.error, null);
  assert.equal((await visitor.rpc("submit_notification_intake", submission)).data, first.data);
  const second = await visitor.rpc("submit_notification_intake", { ...submission, p_request: randomUUID() });
  assert.equal(second.error, null);
  const rows = await admin.from("bookings").select("*").in("booking_reference", [first.data!, second.data!]);
  assert.equal(rows.data?.length, 2);
  const results = await Promise.all(rows.data!.map(row => admin.rpc("cms_update_booking", {
    p_id: row.id, p_expected: row.updated_at, p_values: { status: "confirmed", assigned_artist_id: artist.data!,
      event_date: day, start_local: day + "T17:00", end_local: day + "T18:00", final_amount_inr: null, admin_notes: null, reason: null },
  })));
  assert.deepEqual(results.map(result => result.status).sort(), [200, 409]);
});

test("contact and course enquiries persist privately and notify the administrator", async () => {
  const admin = cms(token);
  const visitor = cms();
  const course = await admin.rpc("cms_save", { p_table: "courses", p_values: {
    title: "Fixture course", slug: "fixture-course", price_type: "enquire",
    publication_status: "published", accepts_enquiries: true,
  } });
  assert.equal(course.error, null);
  const day = new Date(Date.now() + 7 * 86400_000).toISOString().slice(0, 10);
  const batch = await admin.rpc("cms_save", { p_table: "course_batches", p_values: {
    course_id: course.data!, title: "Fixture batch", start_date: day, admission_status: "open",
    publication_status: "published", capacity: 1,
  } });
  assert.equal(batch.error, null);
  const choices = await visitor.rpc("public_course_batches", { p_courses: [course.data!] });
  assert.equal(choices.error, null);
  assert.equal(choices.data?.[0]?.id, batch.data);

  const general = await visitor.rpc("submit_notification_intake", {
    p_kind: "enquiry", p_request: randomUUID(), p_preferences: {},
    p_values: { customer_name: "Fixture customer", customer_phone: "+12025550123", customer_email: null,
      enquiry_type: "general", service_id: null, subject: null, message: "Synthetic enquiry", consent: true },
  });
  assert.equal(general.error, null);
  const request = await visitor.rpc("submit_notification_intake", {
    p_kind: "course", p_request: randomUUID(), p_preferences: {},
    p_values: { slug: "fixture-course", name: "Fixture customer", phone: "+12025550123", batch: batch.data, consent: true },
  });
  assert.equal(request.error, null);
  assert.equal((await visitor.from("enquiries").select("id")).status, 403);
  const saved = await admin.from("enquiries").select("*").eq("reference", request.data!).maybeSingle();
  assert.equal(saved.data?.course_id, course.data);
  assert.equal((await admin.rpc("cms_update_course_enquiry", { p_id: saved.data!.id,
    p_expected: saved.data!.updated_at, p_status: "admission_confirmed", p_batch: batch.data!,
  })).error, null);
  const inbox = await admin.from("notifications").select("reference,category").in("reference", [general.data!, request.data!]);
  assert.deepEqual(inbox.data?.map(item => item.category).sort(), ["courses", "enquiries"]);
});

test("upload intents require administrator access and reject expired finalization", async () => {
  const id = randomUUID();
  const claim = randomUUID();
  const payload = { p_id: id, p_title: "Expired intent fixture", p_alt: "", p_mime: "image/png", p_size: 8, p_gallery: false };
  assert.notEqual((await cms().rpc("cms_begin_media_upload", payload)).error, null);
  assert.equal(await db.collection("media_uploads").findOne({ id }), null);
  assert.equal((await cms(token).rpc("cms_begin_media_upload", payload)).error, null);
  assert.equal((await cms(token).rpc("cms_claim_media_upload", { p_id: id, p_claim: claim })).data, true);
  const bucket = new GridFSBucket(db, { bucketName: "cms_files" });
  const stored = bucket.openUploadStream(`cms-media/${adminId}/${id}.webp`, { metadata: { contentType: "image/webp" } });
  await pipeline(Readable.from([Buffer.alloc(8)]), stored);
  await db.collection("media_uploads").updateOne({ id }, { $set: { expires_at: new Date(Date.now() - 1_000).toISOString() } });
  const finish = { p_id: id, p_claim: claim, p_size: 8, p_width: 1, p_height: 1 };
  assert.notEqual((await cms().rpc("cms_finish_media_upload", finish)).error, null);
  assert.notEqual((await cms(token).rpc("cms_finish_media_upload", finish)).error, null);
  assert.equal(await db.collection("media_assets").findOne({ path: `${adminId}/${id}.webp` }), null);
  await bucket.delete(stored.id);
});

test("media provider configuration is explicit and fail-closed", async () => {
  const fake = { MEDIA_STORAGE_PROVIDER: "gridfs", CLOUDINARY_UPLOADS_ENABLED: "false", NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME: "fixture",
    CLOUDINARY_API_KEY: "fixture-key", CLOUDINARY_API_SECRET: "fixture-secret" };
  assert.equal(mediaPolicy(fake).provider, "gridfs");
  assert.equal(mediaPolicy(fake).uploadsAvailable, true);
  assert.equal(mediaPolicy({ ...fake, MEDIA_STORAGE_PROVIDER: "cloudinary" }).uploadsAvailable, false);
  assert.equal(mediaPolicy({ ...fake, MEDIA_STORAGE_PROVIDER: "cloudinary", CLOUDINARY_UPLOADS_ENABLED: "true" }).uploadsAvailable, true);
  assert.throws(() => mediaPolicy({ ...fake, MEDIA_STORAGE_PROVIDER: "invalid" }));
  assert.throws(() => mediaPolicy({ ...fake, CLOUDINARY_UPLOADS_ENABLED: "maybe" }));
  assert.throws(() => mediaPolicy({ MEDIA_STORAGE_PROVIDER: "cloudinary", CLOUDINARY_UPLOADS_ENABLED: "true" }));
  const names = Object.keys(fake) as (keyof typeof fake)[];
  const original = names.map(name => process.env[name]);
  let gridServer: ReturnType<ReturnType<typeof createApplication>["listen"]> | undefined;
  let disabledServer: typeof gridServer;
  try {
    names.forEach(name => { process.env[name] = fake[name]; });
    gridServer = createApplication(client!, db, { key, frontend }).listen(0, "127.0.0.1");
    await once(gridServer, "listening");
    const address = gridServer.address();
    assert.ok(address && typeof address !== "string");
    const base = `http://127.0.0.1:${address.port}`;
    assert.equal((await fetch(base + "/cms/media/status", { headers: { "x-cms-key": key } })).status, 403);
    const status = await fetch(base + "/cms/media/status", { headers: { "x-cms-key": key, "x-cms-session": token } });
    assert.equal((await status.json()).provider, "gridfs");
    const fixture = createClient<Database>(base, "fixture", { auth: { persistSession: false }, global: { headers: { "x-cms-key": key, "x-cms-session": token } } });
    const id = randomUUID();
    assert.equal((await fixture.rpc("cms_begin_media_upload", { p_id: id, p_title: "GridFS configuration fixture", p_alt: "", p_mime: "image/png", p_size: 8, p_gallery: false })).error, null);
    assert.equal((await db.collection("media_uploads").findOne({ id }))?.provider, "gridfs");
    const incomingPath = `${adminId}/${id}.png`;
    const grant = await fixture.storage.from("cms-media-incoming").createSignedUploadUrl(incomingPath);
    assert.ok(grant.data);
    assert.equal((await fetch(grant.data.signedUrl, { method: "PUT", headers: { "Content-Type": "image/png" }, body: new Uint8Array(8) })).status, 200);
    process.env.MEDIA_STORAGE_PROVIDER = "cloudinary";
    disabledServer = createApplication(client!, db, { key, frontend }).listen(0, "127.0.0.1");
    await once(disabledServer, "listening");
    const disabledAddress = disabledServer.address();
    assert.ok(disabledAddress && typeof disabledAddress !== "string");
    const disabledBase = `http://127.0.0.1:${disabledAddress.port}`;
    const blocked = createClient<Database>(disabledBase, "fixture", { auth: { persistSession: false }, global: { headers: { "x-cms-key": key, "x-cms-session": token } } });
    const rejected = await blocked.rpc("cms_begin_media_upload", { p_id: randomUUID(), p_title: "Blocked fixture", p_alt: "", p_mime: "image/png", p_size: 8, p_gallery: false });
    assert.equal(rejected.error?.code, "55000");
    const previousClaim = randomUUID();
    const oldId = randomUUID();
    await db.collection("media_uploads").insertOne({ id: oldId, owner_id: adminId, provider: "cloudinary", state: "working", claim: previousClaim,
      cloudinary_public_id: `reenusri/${adminId}/${oldId}`, cloudinary_resource_type: "image",
      expires_at: new Date(Date.now() + 60_000).toISOString(), lease_until: new Date(Date.now() + 60_000).toISOString() });
    assert.equal((await blocked.rpc("cms_finish_media_upload", { p_id: oldId, p_claim: previousClaim, p_size: 8, p_width: 1, p_height: 1 })).error?.code, "55000");
    assert.equal((await db.collection("media_uploads").findOne({ id: oldId }))?.state, "working");
    process.env.CLOUDINARY_API_SECRET = "";
    await db.collection("media_uploads").updateOne({ id: oldId }, { $set: { lease_until: new Date(Date.now() - 1_000).toISOString() } });
    assert.equal((await blocked.rpc("cms_cancel_media_upload", { p_id: oldId })).data, false);
    assert.equal((await db.collection("media_uploads").findOne({ id: oldId }))?.state, "working");
  } finally {
    names.forEach((name, index) => { if (original[index] === undefined) delete process.env[name]; else process.env[name] = original[index]; });
    if (gridServer) await new Promise<void>((resolve, reject) => gridServer!.close(error => error ? reject(error) : resolve()));
    if (disabledServer) await new Promise<void>((resolve, reject) => disabledServer!.close(error => error ? reject(error) : resolve()));
  }
});

test("Cloudinary test uploads cannot be enabled on a nonfixture database", () => {
  assert.throws(() => createApplication(client!, client!.db("production"), { key, frontend, cloudinaryTestOnly: true }), /isolated local test fixture/);
});

test("GridFS deletion protects shared references and removes the stored file idempotently", async () => {
  const path = `${adminId}/${randomUUID()}.webp`;
  const bucket = new GridFSBucket(db, { bucketName: "cms_files" });
  await pipeline(Readable.from([Buffer.from("isolated test image")]), bucket.openUploadStream(`cms-media/${path}`));
  await db.collection("media_assets").insertOne({ id: randomUUID(), path, title: "Deletion fixture", mime_type: "image/webp" });
  const first = randomUUID();
  const second = randomUUID();
  await db.collection("gallery").insertMany([
    { id: first, media_path: path, publication_status: "draft" },
    { id: second, media_path: path, publication_status: "archived" },
  ]);
  assert.notEqual((await cms().rpc("cms_remove_media", { p_path: path })).error, null);
  assert.notEqual((await cms(token).rpc("cms_remove_media", { p_path: path })).error, null);
  await db.collection("gallery").deleteOne({ id: first });
  assert.notEqual((await cms(token).rpc("cms_remove_media", { p_path: path })).error, null);
  assert.ok(await bucket.find({ filename: `cms-media/${path}` }).next());
  await db.collection("gallery").deleteOne({ id: second });
  await db.collection("media_assets").updateOne({ path }, { $set: { lifecycle_status: "deletion_pending", deletion_requested_at: new Date().toISOString() } });
  assert.notEqual((await cms(token).rpc("cms_remove_media", { p_path: path })).error, null, "An active deletion cannot be processed twice.");
  await db.collection("media_assets").updateOne({ path }, { $set: { deletion_requested_at: new Date(Date.now() - 600_000).toISOString() } });
  assert.equal((await cms(token).rpc("cms_remove_media", { p_path: path })).error, null);
  assert.equal(await bucket.find({ filename: `cms-media/${path}` }).next(), null);
  assert.equal((await db.collection("media_assets").findOne({ path }))?.lifecycle_status, "deleted");
  assert.equal((await cms(token).rpc("cms_remove_media", { p_path: path })).error, null);
});

test("GridFS accepts a one-use upload grant and serves only authorized media", async () => {
  const admin = cms(token);
  const visitor = cms();
  const id = randomUUID();
  const claim = randomUUID();
  const source = new File([new Uint8Array([1, 2, 3])], "source.png", { type: "image/png" });
  const begin = await admin.rpc("cms_begin_media_upload", { p_id: id, p_title: "Fixture", p_alt: "Test media",
    p_mime: source.type, p_size: source.size, p_gallery: true });
  assert.equal(begin.error, null);
  const incoming = admin.storage.from("cms-media-incoming");
  const inPath = adminId + "/" + id + ".png";
  const target = await incoming.createSignedUploadUrl(inPath);
  assert.equal(target.error, null);
  const send = () => fetch(target.data!.signedUrl, { method: "PUT", body: source });
  assert.equal((await send()).status, 200);
  assert.equal((await send()).status, 404);
  assert.equal((await incoming.info(inPath)).data?.size, source.size);
  assert.equal((await incoming.download(inPath)).data?.size, source.size);
  assert.equal((await admin.rpc("cms_claim_media_upload", { p_id: id, p_claim: claim })).data, true);
  const output = new File([new Uint8Array([4, 5, 6])], "output.webp", { type: "image/webp" });
  const outPath = adminId + "/" + id + ".webp";
  const assets = admin.storage.from("cms-media");
  assert.equal((await assets.upload(outPath, output, { contentType: output.type })).error, null);
  assert.equal((await admin.rpc("cms_finish_media_upload", {
    p_id: id, p_claim: claim, p_size: output.size, p_width: 1, p_height: 1,
  })).error, null);
  assert.equal((await visitor.storage.from("cms-media").createSignedUrl(outPath, 60)).data, null);
  const preview = await assets.createSignedUrl(outPath, 60);
  assert.equal(preview.error, null);
  assert.equal((await fetch(preview.data!.signedUrl, { headers: { Range: "bytes=0-1" } })).status, 206);
  const draft = await admin.from("gallery").select("*").eq("media_path", outPath).maybeSingle();
  assert.equal(draft.error, null);
  assert.equal((await admin.rpc("cms_save", { p_table: "gallery", p_id: draft.data!.id, p_expected: draft.data!.updated_at,
    p_values: { title: "Published fixture", publication_status: "published" },
  })).error, null);
  const publicMedia = await visitor.storage.from("cms-media").createSignedUrl(outPath, 60);
  assert.equal(publicMedia.error, null);
  assert.equal((await fetch(publicMedia.data!.signedUrl)).status, 200);
});

test("browser opens the dashboard, publishes homepage copy and signs out", {
  skip: process.env.MONGO_TEST_BROWSER !== "1", timeout: 150_000,
}, async () => {
  let uploadServer: typeof server;
  let browserBackend = origin;
  if (process.env.CLOUDINARY_UPLOAD_TEST === "1") {
    (await import("node:process")).loadEnvFile(".env.local");
    uploadServer = createApplication(client!, db, { key, frontend, cloudinaryTestOnly: true }).listen(0, "127.0.0.1");
    await once(uploadServer, "listening");
    const address = uploadServer.address();
    assert.ok(address && typeof address !== "string");
    browserBackend = `http://127.0.0.1:${address.port}`;
  }
  const app = spawn(process.execPath, ["./node_modules/next/dist/bin/next", "start", "-H", "127.0.0.1", "-p", "37429"], {
    windowsHide: true, stdio: "pipe", env: {
      ...process.env, NODE_ENV: "production", CMS_BACKEND: "mongo", DEPLOYMENT_ENV: "local",
      MONGO_API_ORIGIN: browserBackend, MONGO_PRODUCTION_API_ORIGIN: "", MONGO_API_KEY: key, MONGO_FRONTEND_ORIGIN: frontend,
      NEXT_TELEMETRY_DISABLED: "1",
    },
  });
  let logs = "";
  app.stdout.on("data", data => { logs += data; });
  app.stderr.on("data", data => { logs += data; });
  try {
    let ready = false;
    for (let attempt = 0; attempt < 60; attempt++) {
      try {
        ready = (await fetch(frontend + "/api/health", { signal: AbortSignal.timeout(1000) })).ok;
      } catch { /* The development server is still starting. */ }
      if (ready || app.exitCode !== null) break;
      await delay(300);
    }
    assert.ok(ready, "Next.js can reach the configured Express backend.");
    const browser = await chromium.launch({ args: ["--host-resolver-rules=MAP cms-lan.test 127.0.0.1"] });
    try {
      const context = await browser.newContext({ viewport: { width: 375, height: 850 } });
      const page = await context.newPage();
      const privatePath = `${adminId}/${randomUUID()}.webp`;
      const privateBytes = Buffer.from([82, 73, 70, 70, 0, 0, 0, 0, 87, 69, 66, 80]);
      await pipeline(Readable.from([privateBytes]), new GridFSBucket(db, { bucketName: "cms_files" }).openUploadStream(`cms-media/${privatePath}`, { metadata: { contentType: "image/webp" } }));
      await db.collection("media_assets").insertOne({ id: randomUUID(), path: privatePath, title: "Private fixture", alt_text: "", mime_type: "image/webp", size_bytes: privateBytes.length, created_at: new Date().toISOString(), updated_at: new Date().toISOString() });
      assert.equal((await page.request.get(`${frontend}/api/admin/media/${privatePath}`)).status(), 401);
      await page.goto("http://cms-lan.test:37429/admin/login");
      assert.equal(new URL(page.url()).origin, frontend, "HTTP network sign-in redirects to the local origin.");
      await page.getByRole("button", { name: "Sign in", exact: true }).waitFor();
      await page.goto(frontend);
      await page.getByRole("link", { name: "Admin Dashboard" }).click();
      await page.getByRole("heading", { name: "Administrator sign-in" }).waitFor();
      await page.getByLabel("Email address").fill(email);
      await page.getByLabel("Password", { exact: true }).fill(password);
      await page.getByRole("button", { name: "Sign in", exact: true }).click();
      await page.getByRole("heading", { name: "Overview" }).waitFor();
      assert.equal((await page.request.get(`${frontend}/api/admin/media/${privatePath}`)).status(), 200);
      assert.equal((await page.request.get(`${frontend}/api/media/${privatePath}`)).status(), 404);
      if (process.env.CLOUDINARY_UPLOAD_TEST === "1") {
        const title = `browser-upload-${randomUUID()}`;
        const png = await sharp({ create: { width: 8, height: 8, channels: 3, background: "#b76e79" } }).png().toBuffer();
        const { v2: cloudinary } = await import("cloudinary");
        try {
          await page.goto(`${frontend}/admin/media`);
          await page.waitForFunction(() => {
            const input = document.querySelector('input[type="file"]');
            return input && Object.keys(input).some(key => key.startsWith("__reactProps$"));
          });
          await page.getByLabel("I have permission to use these files").check();
          for (const sample of [
            { name: "invalid.txt", mimeType: "text/plain", buffer: Buffer.from("fixture") },
            { name: "empty.png", mimeType: "image/png", buffer: Buffer.alloc(0) },
            { name: "oversized.png", mimeType: "image/png", buffer: Buffer.alloc(11 * 1024 * 1024) },
          ]) {
            await page.getByLabel("Choose media files").setInputFiles(sample);
            await page.getByText(sample.name, { exact: true }).waitFor();
            await page.getByText(sample.mimeType === "text/plain" ? "Unsupported file type." : "File is empty or exceeds the upload limit.").waitFor();
            assert.equal(await page.getByRole("button", { name: "Upload to media library" }).isDisabled(), true);
            await page.getByRole("button", { name: `Remove ${sample.name} from queue` }).click();
          }
          await page.getByLabel("Choose media files").setInputFiles({ name: `${title}.png`, mimeType: "image/png", buffer: png });
          await page.getByRole("button", { name: "Upload to media library" }).click();
          await page.getByText("Saved", { exact: true }).waitFor({ timeout: 45_000 });
          const job = await db.collection("media_uploads").findOne({ title, owner_id: adminId, provider: "cloudinary", state: "complete" });
          assert.ok(job);
          const asset = await db.collection("media_assets").findOne({ path: job.output_path, provider: "cloudinary" });
          assert.ok(asset?.cloudinary_asset_id);
          assert.equal((await page.request.get(`${frontend}/api/admin/media/${job.output_path}`)).status(), 200);
          const fixtureAdmin = cms(token);
          const hero = await fixtureAdmin.from("homepage_sections").select("*").eq("section_key", "hero").maybeSingle();
          assert.ok(hero.data);
          assert.ok(await db.collection("homepage_sections").findOne({ id: hero.data.id }), "The editor selected a real hero record.");
          assert.ok(await db.collection("media_assets").findOne({ path: job.output_path, lifecycle_status: { $nin: ["deletion_pending", "deletion_failed", "deleted"] } }), "The uploaded media is selectable.");
          assert.match(asset.mime_type, /^image\//);
          assert.equal((await fixtureAdmin.rpc("cms_save", { p_table: "homepage_sections", p_id: hero.data.id,
            p_expected: hero.data.updated_at, p_values: { title: hero.data.title, publication_status: "published", image_path: job.output_path } })).error, null);
          assert.ok((await cms().from("media_assets").select("path").eq("path", job.output_path).maybeSingle()).data, "Public media metadata is visible after publishing the hero.");
          const visitor = await browser.newContext();
          try {
            const publicPage = await visitor.newPage();
            const src = `/api/media/${job.output_path}`;
            for (const width of [320, 375, 390, 768, 1024, 1440, 1920]) {
              await publicPage.setViewportSize({ width, height: 900 });
              await publicPage.goto(frontend);
              assert.equal((await publicPage.request.get(frontend + src)).status(), 200, "Published hero media is available anonymously.");
              assert.equal(await publicPage.locator(`.hero-photo-frame img[src$="${src}"]`).count(), 1, "The published hero renders the selected media reference.");
              await publicPage.waitForFunction((url) => {
                const image = document.querySelector(`.hero-photo-frame img[src$="${url}"]`);
                return image instanceof HTMLImageElement && image.complete && image.naturalWidth > 0;
              }, src);
              assert.equal(await publicPage.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
              if (width === 390) {
                const timing = await publicPage.evaluate((url) => {
                  const entry = performance.getEntriesByType("resource").find(item => item.name.endsWith(url)) as PerformanceResourceTiming | undefined;
                  return entry ? { durationMs: Math.round(entry.duration), transferBytes: entry.transferSize } : null;
                }, src);
                assert.ok(timing);
                console.log(`Generated 8x8 hero at 390px: ${timing.durationMs} ms resource duration; ${timing.transferBytes} bytes transfer size.`);
              }
            }
            await publicPage.route(`**${src}`, route => route.abort());
            await publicPage.reload();
            await publicPage.getByRole("img", { name: /image unavailable/ }).waitFor();
            assert.equal(await publicPage.locator(`.hero-photo-frame img[src$="${src}"]`).count(), 0);
          } finally { await visitor.close(); }
          const changedHero = await fixtureAdmin.from("homepage_sections").select("*").eq("section_key", "hero").maybeSingle();
          assert.ok(changedHero.data);
          assert.equal((await fixtureAdmin.rpc("cms_save", { p_table: "homepage_sections", p_id: changedHero.data.id,
            p_expected: changedHero.data.updated_at, p_values: { title: changedHero.data.title, publication_status: "published", image_path: null } })).error, null);
          assert.equal((await page.request.get(`${frontend}/api/media/${job.output_path}`)).status(), 404);
          await db.collection("gallery").deleteMany({ media_path: job.output_path });
          assert.equal((await cms(token).rpc("cms_remove_media", { p_path: job.output_path })).error, null);
          await assert.rejects(() => cloudinary.api.resource(job.cloudinary_public_id, { type: "authenticated", resource_type: "image" }));
        } finally {
          const job = await db.collection("media_uploads").findOne({ title, owner_id: adminId, provider: "cloudinary" });
          if (job && job.cloudinary_public_id === `reenusri/${adminId}/${job.id}`) {
            const cleanup = await cloudinary.uploader.destroy(job.cloudinary_public_id, { type: "authenticated", resource_type: "image", invalidate: true });
            assert.ok(["ok", "not found"].includes(cleanup.result), "Generated Cloudinary test media must be cleaned up.");
          }
        }
      }
      if (process.env.CLOUDINARY_DELIVERY_TEST === "1") {
        const { loadEnvFile } = await import("node:process");
        loadEnvFile(".env.local");
        const { v2: cloudinary } = await import("cloudinary");
        cloudinary.config({ cloud_name: process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME, api_key: process.env.CLOUDINARY_API_KEY,
          api_secret: process.env.CLOUDINARY_API_SECRET, secure: true });
        const imageId = randomUUID();
        const publicId = `reenusri/${adminId}/${imageId}`;
        const cloudPath = `${adminId}/${imageId}.png`;
        let uploaded = false;
        try {
          const png = await sharp({ create: { width: 8, height: 8, channels: 3, background: "#b76e79" } }).png().toBuffer();
          const image = await cloudinary.uploader.upload(`data:image/png;base64,${png.toString("base64")}`, {
            public_id: publicId, type: "authenticated", resource_type: "image", overwrite: false,
          });
          assert.equal(image.public_id, publicId);
          assert.equal(image.type, "authenticated");
          uploaded = true;
          const unsignedUrl = cloudinary.url(publicId, { resource_type: "image", type: "authenticated", format: image.format, secure: true, sign_url: false });
          assert.ok(!(await fetch(unsignedUrl)).ok, "The provider must reject the unsigned authenticated image URL.");
          await db.collection("media_assets").insertOne({ id: randomUUID(), path: cloudPath, provider: "cloudinary", cloudinary_public_id: publicId,
            cloudinary_asset_id: image.asset_id, resource_type: "image", delivery_type: "authenticated", format: image.format,
            mime_type: "image/png", size_bytes: image.bytes, title: "Cloudinary delivery fixture", alt_text: "Test image", archived_at: null,
            created_at: new Date().toISOString(), updated_at: new Date().toISOString() });
          const signedOut = await browser.newContext();
          try { assert.equal((await signedOut.request.get(`${frontend}/api/admin/media/${cloudPath}`)).status(), 401); }
          finally { await signedOut.close(); }
          const adminPreview = await page.request.get(`${frontend}/api/admin/media/${cloudPath}`);
          assert.equal(adminPreview.status(), 200);
          assert.match(adminPreview.headers()["cache-control"], /no-store/);
          await page.goto(`${frontend}/admin/media`);
          await page.waitForFunction((src) => { const image = document.querySelector(`img[src="${src}"]`); return image instanceof HTMLImageElement && image.complete && image.naturalWidth > 0; }, `/api/admin/media/${cloudPath}`);
          assert.equal((await page.request.get(`${frontend}/api/media/${cloudPath}`)).status(), 404);
          const galleryId = randomUUID();
          await db.collection("gallery").insertOne({ id: galleryId, title: "Fixture", media_path: cloudPath, publication_status: "published", archived_at: null });
          const published = await page.request.get(`${frontend}/api/media/${cloudPath}`);
          assert.equal(published.status(), 200);
          assert.match(published.headers()["cache-control"], /no-store/);
          const grant = await cms().storage.from("cms-media").createSignedUrl(cloudPath, 90);
          const oldGrant = grant.data?.signedUrl;
          assert.ok(oldGrant);
          await db.collection("homepage_sections").updateOne({ section_key: "hero" }, { $set: { image_path: cloudPath } });
          const anonymous = await browser.newContext();
          try {
            const publicPage = await anonymous.newPage();
            await publicPage.goto(frontend);
            const heroImage = publicPage.locator(`img[src$="/api/media/${cloudPath}"]`);
            await heroImage.waitFor();
            await publicPage.waitForFunction((src) => { const image = document.querySelector(`img[src$="${src}"]`); return image instanceof HTMLImageElement && image.complete && image.naturalWidth > 0; }, `/api/media/${cloudPath}`);
          } finally { await anonymous.close(); }
          await db.collection("homepage_sections").updateOne({ section_key: "hero" }, { $set: { image_path: null } });
          await db.collection("gallery").updateOne({ id: galleryId }, { $set: { publication_status: "draft" } });
          assert.equal((await page.request.get(`${frontend}/api/media/${cloudPath}`)).status(), 404);
          assert.equal((await page.request.get(oldGrant)).status(), 404, "A previously issued grant must stop working after unpublishing.");
          await db.collection("gallery").updateOne({ id: galleryId }, { $set: { publication_status: "published" } });
          assert.equal((await page.request.get(`${frontend}/api/media/${cloudPath}`)).status(), 200);
          await db.collection("gallery").updateOne({ id: galleryId }, { $set: { publication_status: "published", archived_at: new Date().toISOString() } });
          assert.equal((await page.request.get(`${frontend}/api/media/${cloudPath}`)).status(), 404);
          assert.notEqual((await cms().rpc("cms_remove_media", { p_path: cloudPath })).error, null, "Anonymous deletion is denied.");
          assert.notEqual((await cms(token).rpc("cms_remove_media", { p_path: cloudPath })).error, null, "Archived content still protects referenced media.");
          await db.collection("gallery").deleteOne({ id: galleryId });
          const removedViaApi = await cms(token).rpc("cms_remove_media", { p_path: cloudPath });
          assert.equal(removedViaApi.error, null);
          assert.equal((await db.collection("media_assets").findOne({ path: cloudPath }))?.lifecycle_status, "deleted");
          await assert.rejects(() => cloudinary.api.resource(publicId, { type: "authenticated", resource_type: "image" }));
          assert.equal((await cms(token).rpc("cms_remove_media", { p_path: cloudPath })).error, null, "Repeated deletion is idempotent.");
          uploaded = false;
          const invalidId = randomUUID();
          const invalidPath = `${adminId}/${invalidId}.png`;
          await db.collection("media_assets").insertOne({ id: "invalid", path: invalidPath, provider: "cloudinary", cloudinary_public_id: `reenusri/${adminId}/${invalidId}`,
            cloudinary_asset_id: "fixture", resource_type: "image", delivery_type: "authenticated", format: "png", mime_type: "image/png", size_bytes: 10, archived_at: null });
          assert.equal((await page.request.get(`${frontend}/api/admin/media/${invalidPath}`)).status(), 404);
          await db.collection("media_assets").updateOne({ path: invalidPath }, { $set: { id: randomUUID() } });
          assert.equal((await page.request.get(`${frontend}/api/admin/media/${invalidPath}`)).status(), 503);
        } finally {
          if (uploaded) {
            const removed = await cloudinary.uploader.destroy(publicId, { resource_type: "image", type: "authenticated", invalidate: true });
            assert.ok(["ok", "not found"].includes(removed.result), "The generated test asset must be cleaned up.");
          }
        }
      }
      const session = (await context.cookies()).find(cookie => cookie.name === "reenusri-admin");
      assert.ok(session?.httpOnly);
      assert.equal(session.sameSite, "Lax");
      assert.equal(session.secure, true);
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth));
      await page.setViewportSize({ width: 1440, height: 900 });
      const sections = page.getByRole("navigation", { name: "CMS sections" });
      await sections.getByRole("link", { name: "Services", exact: true }).click();
      await page.waitForURL(frontend + "/admin/services");
      assert.notEqual(new URL(page.url()).pathname, "/admin/login", "Services");
      await page.goto(frontend + "/admin/enquiries");
      assert.equal(new URL(page.url()).pathname, "/admin/enquiries");
      await page.reload();
      assert.equal(new URL(page.url()).pathname, "/admin/enquiries");
      await page.goto(frontend + "/admin/settings/" + settingsId + "/edit");
      await page.getByRole("heading", { name: "Fixture site settings" }).waitFor();
      const admin = cms(token);
      const hero = await admin.from("homepage_sections").select("*").eq("section_key", "hero").maybeSingle();
      assert.ok(hero.data);
      assert.equal((await admin.rpc("cms_save", { p_table: "homepage_sections", p_id: hero.data.id,
        p_expected: hero.data.updated_at, p_values: { title: hero.data.title, heading: "Fixture homepage headline",
          publication_status: "published" } })).error, null);
      await page.goto(frontend);
      await page.getByRole("heading", { name: "Fixture homepage headline" }).waitFor();
      await page.goto(frontend + "/services");
      await page.getByRole("heading", { name: "Fixture service", exact: true }).waitFor();
      await page.goto(frontend + "/admin");
      await page.setViewportSize({ width: 375, height: 850 });
      await page.getByRole("button", { name: "CMS menu" }).click();
      await page.getByRole("button", { name: "Log out", exact: true }).click();
      await page.getByRole("heading", { name: "Administrator sign-in" }).waitFor();
      assert.equal((await context.cookies()).some(cookie => cookie.name === "reenusri-admin"), false);
    } finally {
      await browser.close();
    }
  } catch (error) {
    throw new Error(logs.slice(-4500), { cause: error });
  } finally {
    if (uploadServer) await new Promise<void>((resolve, reject) => uploadServer!.close(error => error ? reject(error) : resolve()));
    if (app?.exitCode === null) {
      const exited = once(app, "exit");
      app.kill();
      await exited;
    }
  }
});
