import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { createServer as createTcpServer } from "node:net";
import { randomUUID } from "node:crypto";
import { mkdir, mkdtemp, rm } from "node:fs/promises";
import { once } from "node:events";
import path from "node:path";
import { after, before, test } from "node:test";
import { setTimeout as delay } from "node:timers/promises";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";
import { GridFSBucket, MongoClient, type Db } from "mongodb";
import { chromium } from "playwright";
import sharp from "sharp";
import * as axe from "axe-core";
import { createApplication } from "../../app";
import { consumePasswordRecovery, createAdministrator, createPasswordRecovery, digest, identifySession, newToken, signIn } from "../../auth";
import { connectDatabase, initializeDatabase, settingsId } from "../../database";
import { mediaPolicy } from "../../media-config";
import { deleteMediaSafely } from "../../media-lifecycle";
import { MongoCmsClient } from "../../../frontend/src/lib/mongo-cms";

const key = newToken();
const email = "admin@example.test";
const password = newToken();
const port = process.env.MONGO_TEST_PORT ?? "37427";
const host = "127.0.0.1:" + port;
const replica = "reenusriTest";
const name = "reenusri_test_" + randomUUID().replace(/-/g, "");
const frontendPort = Number(process.env.MONGO_TEST_FRONTEND_PORT ?? "37429");
const frontend = "http://127.0.0.1:" + frontendPort;
let origin: string;
let db: Db;
let client: MongoClient | undefined;
let mongo: ReturnType<typeof spawn> | undefined;
let directory: string | undefined;
let server: ReturnType<ReturnType<typeof createApplication>["listen"]> | undefined;
let token: string;
let adminId: string;
let fixtureUri: string;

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
  assert.ok(uri && uri.startsWith("mongodb://127.0.0.1:"), "Use an isolated loopback MongoDB replica set.");
  fixtureUri = uri;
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
  return new MongoCmsClient(session, { url: origin, key });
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

test("sign-in rejects inactive profiles and rate limits without revealing account state", async () => {
  const inactiveEmail = "inactive@example.test";
  await createAdministrator(client!, db, { email: inactiveEmail, password: "Inactive fixture password 2026", displayName: "Inactive fixture" });
  await db.collection("admin_profiles").updateOne({ display_name: "Inactive fixture" }, { $set: { is_active: false } });
  const inactive = await request("/cms/auth/sign-in", { email: inactiveEmail, password: "Inactive fixture password 2026" });
  assert.equal(inactive.status, 401);
  assert.equal((await inactive.json()).message, "The credentials could not be verified for an administrator account.");

  await db.collection("rate_limits").deleteMany({});
  for (let attempt = 0; attempt < 8; attempt++) assert.equal((await request("/cms/auth/sign-in", { email, password: "wrong" })).status, 401);
  assert.equal((await request("/cms/auth/sign-in", { email, password })).status, 429);
  await db.collection("rate_limits").deleteMany({});
});

test("password recovery stores only a short-lived hash, consumes once, and revokes sessions", async () => {
  const recoveryEmail = "recovery@example.test";
  const priorPassword = "Initial recovery password 2026";
  await createAdministrator(client!, db, { email: recoveryEmail, password: priorPassword, displayName: "Recovery fixture" });
  const initialSession = await signIn(db, { email: recoveryEmail, password: priorPassword });
  const recoveryAccount = await db.collection("admin_credentials").findOne({ email: recoveryEmail });
  assert.ok(recoveryAccount);
  assert.equal(await createPasswordRecovery(db, "unknown@example.test"), null, "Unknown addresses do not disclose account membership.");
  const recovery = await createPasswordRecovery(db, recoveryEmail);
  assert.ok(recovery);
  const stored = await db.collection("password_reset_tokens").findOne({ admin_id: recoveryAccount.id });
  assert.ok(stored?.token_hash);
  assert.notEqual(stored?.token_hash, recovery.token, "Plain reset tokens are never persisted.");
  assert.equal(typeof stored?.created_at, "object");
  await consumePasswordRecovery(client!, db, { token: recovery.token, password: "Replacement password 2026" });
  await assert.rejects(() => consumePasswordRecovery(client!, db, { token: recovery.token, password: "Another replacement 2026" }));
  await assert.rejects(() => signIn(db, { email: recoveryEmail, password: priorPassword }));
  const renewed = await signIn(db, { email: recoveryEmail, password: "Replacement password 2026" });
  assert.ok(renewed.token);
  assert.equal(await identifySession(db, digest(initialSession.token)), null, "Existing sessions are revoked after recovery.");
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
    p_values: { business_name: "Fixture site settings", business_description: "Fixture business description" },
  });
  assert.equal(saved.error, null);
  assert.equal(saved.data, settingsId);
  assert.equal((await admin.from("site_settings").select("business_description").eq("id", settingsId).maybeSingle()).data?.business_description,
    "Fixture business description");
});

test("branding image references are public only while assigned and block permanent deletion", async () => {
  const admin = cms(token);
  const path = `${adminId}/${randomUUID()}.webp`;
  await db.collection("media_assets").insertOne({ id: randomUUID(), path, title: "Branding fixture", alt_text: "Test branding image",
    mime_type: "image/webp", size_bytes: 12, width: 1, height: 1, provider: "gridfs", lifecycle_status: "active" });
  const current = await admin.from("site_settings").select("*").eq("id", settingsId).maybeSingle();
  assert.ok(current.data);
  assert.equal((await admin.rpc("cms_save", { p_table: "site_settings", p_id: settingsId, p_expected: current.data.updated_at,
    p_values: { business_name: current.data.business_name, social_image_path: path, mobile_logo_path: path, fallback_image_path: path } })).error, null);
  assert.ok((await cms().from("media_assets").select("path").eq("path", path).maybeSingle()).data, "Assigned branding media is visible to crawlers.");
  assert.notEqual((await admin.rpc("cms_remove_media", { p_path: path })).error, null, "Assigned branding media is protected from deletion.");
  const updated = await admin.from("site_settings").select("*").eq("id", settingsId).maybeSingle();
  assert.ok(updated.data);
  assert.equal((await admin.rpc("cms_save", { p_table: "site_settings", p_id: settingsId, p_expected: updated.data.updated_at,
    p_values: { business_name: updated.data.business_name, social_image_path: null, mobile_logo_path: null, fallback_image_path: null } })).error, null);
  assert.equal((await admin.rpc("cms_remove_media", { p_path: path })).error, null);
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
  const outbox = await db.collection("notification_outbox").find({ reference: { $in: [general.data!, request.data!] } }).toArray();
  assert.deepEqual(outbox.map(item => item.event_type).sort(), ["course_enquiry_created", "enquiry_received"]);
  assert.ok(outbox.every(item => item.status === "queued" && typeof item.idempotency_key === "string"), "Intake writes durable idempotent outbox events in the same transaction.");
});

test("an eligible service enquiry converts once, retains its source link, and notifications are readable", async () => {
  const admin = cms(token);
  const visitor = cms();
  const service = await admin.from("services").select("id").eq("slug", "fixture-bookable").maybeSingle();
  assert.ok(service.data?.id);
  const enquiry = await visitor.rpc("submit_notification_intake", {
    p_kind: "enquiry", p_request: randomUUID(), p_preferences: {},
    p_values: { customer_name: "Conversion fixture", customer_phone: "+12025550126", customer_email: null,
      enquiry_type: "service", service_id: service.data.id, subject: "Booking conversion", message: "Generated conversion fixture", consent: true },
  });
  assert.equal(enquiry.error, null);
  const source = await admin.from("enquiries").select("*").eq("reference", enquiry.data!).maybeSingle();
  assert.ok(source.data);
  const future = new Date(Date.now() + 21 * 86_400_000).toISOString().slice(0, 10);
  const conversion = await admin.rpc("cms_convert_enquiry", {
    p_id: source.data.id, p_expected: source.data.updated_at, p_request: randomUUID(), p_source: "phone",
    p_values: { service_ids: [service.data.id], preferred_artist_id: null, event_date: future, event_type: "Wedding",
      preferred_start_time: null, event_location: "Generated test location", venue_address: null, number_of_people: 1,
      customer_name: source.data.customer_name, customer_email: source.data.customer_email, customer_phone: source.data.customer_phone,
      customer_requirements: source.data.message, consent: true },
  });
  assert.equal(conversion.error, null);
  const booking = await admin.from("bookings").select("id,enquiry_id").eq("id", conversion.data!).maybeSingle();
  assert.equal(booking.data?.enquiry_id, source.data.id, "Converted bookings retain the original enquiry relation.");
  const updated = await admin.from("enquiries").select("*").eq("id", source.data.id).maybeSingle();
  assert.equal(updated.data?.converted_booking_id, conversion.data);
  assert.notEqual((await admin.rpc("cms_convert_enquiry", {
    p_id: source.data.id, p_expected: updated.data!.updated_at, p_request: randomUUID(), p_source: "phone",
    p_values: { service_ids: [service.data.id], preferred_artist_id: null, event_date: future, event_type: "Wedding",
      preferred_start_time: null, event_location: "Generated test location", venue_address: null, number_of_people: 1,
      customer_name: source.data.customer_name, customer_email: source.data.customer_email, customer_phone: source.data.customer_phone,
      customer_requirements: source.data.message, consent: true },
  })).error, null, "A converted enquiry cannot create a duplicate booking.");
  assert.equal((await admin.rpc("cms_notification_read", { p_id: null })).error, null);
  assert.equal((await admin.from("notifications").select("id").is("read_at", null)).data?.length, 0);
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
    const fixture = new MongoCmsClient(token, { url: base, key });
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
    const blocked = new MongoCmsClient(token, { url: disabledBase, key });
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

test("an injected provider deletion failure stays retriable and never reports success", async () => {
  const id = randomUUID();
  const path = `${adminId}/${id}.png`;
  await db.collection("media_assets").insertOne({ id: randomUUID(), path, title: "Provider failure fixture", mime_type: "image/png",
    provider: "cloudinary", cloudinary_public_id: `reenusri/${adminId}/${id}`, cloudinary_asset_id: "fixture-id",
    resource_type: "image", delivery_type: "authenticated", lifecycle_status: "active" });
  await assert.rejects(() => deleteMediaSafely(client!, db, adminId, path, async () => false));
  assert.equal((await db.collection("media_assets").findOne({ path }))?.lifecycle_status, "deletion_failed");
  let attempts = 0;
  await deleteMediaSafely(client!, db, adminId, path, async () => { attempts++; return true; });
  assert.equal(attempts, 1);
  assert.equal((await db.collection("media_assets").findOne({ path }))?.lifecycle_status, "deleted");
  await deleteMediaSafely(client!, db, adminId, path, async () => { attempts++; return true; });
  assert.equal(attempts, 1, "Repeating a confirmed deletion must not call the provider again.");
});

test("an interrupted deletion after provider confirmation remains recoverable", async () => {
  const id = randomUUID();
  const path = `${adminId}/${id}.png`;
  await db.collection("media_assets").insertOne({ id: randomUUID(), path, title: "Interrupted provider deletion fixture", mime_type: "image/png",
    provider: "cloudinary", cloudinary_public_id: `reenusri/${adminId}/${id}`, cloudinary_asset_id: "fixture-id",
    resource_type: "image", delivery_type: "authenticated", lifecycle_status: "active" });
  await assert.rejects(() => deleteMediaSafely(client!, db, adminId, path, async () => {
    await db.collection("media_assets").updateOne({ path }, { $set: { deletion_requested_at: new Date(Date.now() - 600_000).toISOString() } });
    return true;
  }), /Deletion status changed/);
  assert.equal((await db.collection("media_assets").findOne({ path }))?.lifecycle_status, "deletion_pending");
  await deleteMediaSafely(client!, db, adminId, path, async () => true);
  assert.equal((await db.collection("media_assets").findOne({ path }))?.lifecycle_status, "deleted");
});

test("media reconciliation is dry-run first, protects references, and serializes safe cleanup", async () => {
  const admin = cms(token);
  const bucket = new GridFSBucket(db, { bucketName: "cms_files" });
  const makeExpiredJob = async (suffix: string) => {
    const id = randomUUID();
    const source = `${adminId}/${id}.png`;
    const output = `${adminId}/${id}.webp`;
    const past = new Date(Date.now() - 48 * 60 * 60_000).toISOString();
    await db.collection("media_uploads").insertOne({ id, owner_id: adminId, source_path: source, output_path: output, preview_path: null,
      mime_type: "image/png", size_bytes: 4, title: `Reconciliation ${suffix}`, alt_text: "", make_gallery_draft: false,
      state: "cancelled", claim: null, lease_until: null, expires_at: past, cleaned_at: null, provider: "gridfs", created_at: past, updated_at: past });
    await pipeline(Readable.from([Buffer.from("test")]), bucket.openUploadStream(`cms-media-incoming/${source}`));
    await pipeline(Readable.from([Buffer.from("test")]), bucket.openUploadStream(`cms-media/${output}`));
    return { id, source, output };
  };
  const safe = await makeExpiredJob("safe");
  const protectedJob = await makeExpiredJob("protected");
  const malformed = await makeExpiredJob("malformed");
  await db.collection("media_uploads").updateOne({ id: malformed.id }, { $set: { output_path: `${adminId}/${randomUUID()}.webp` } });
  await db.collection("media_assets").insertOne({ id: randomUUID(), path: protectedJob.output, title: "Protected reconciliation fixture", alt_text: "",
    mime_type: "image/webp", size_bytes: 4, provider: "gridfs", lifecycle_status: "active" });
  await db.collection("gallery").insertOne({ id: randomUUID(), title: "Protected", media_path: protectedJob.output, publication_status: "draft" });
  const stalePath = `${adminId}/${randomUUID()}.webp`;
  await pipeline(Readable.from([Buffer.from("test")]), bucket.openUploadStream(`cms-media/${stalePath}`));
  await db.collection("media_assets").insertOne({ id: randomUUID(), path: stalePath, title: "Stale deletion fixture", alt_text: "", mime_type: "image/webp", size_bytes: 4,
    provider: "gridfs", lifecycle_status: "deletion_failed", deletion_requested_at: new Date(Date.now() - 48 * 60 * 60_000).toISOString() });

  const scan = await admin.rpc("cms_media_reconciliation_scan", { p_grace_hours: 24 });
  assert.equal((await cms().rpc("cms_media_reconciliation_scan", { p_grace_hours: 24 })).status, 403);
  assert.equal((await cms().rpc("cms_media_reconciliation_cleanup", { p_grace_hours: 24, p_candidates: [`upload:${safe.id}`] })).status, 403);
  assert.equal(scan.error, null);
  const candidates = scan.data as { candidates: { key: string; safe: boolean; action: string }[] };
  assert.equal(candidates.candidates.find(item => item.key === `upload:${safe.id}`)?.safe, true);
  assert.equal(candidates.candidates.find(item => item.key === `upload:${protectedJob.id}`)?.safe, false, "Referenced media stays outside reconciliation cleanup.");
  assert.equal(candidates.candidates.find(item => item.key === `upload:${malformed.id}`)?.safe, false, "Mismatched upload paths are never eligible for cleanup.");
  assert.equal(candidates.candidates.find(item => item.key === `asset:${stalePath}`)?.action, "retry_deletion");
  assert.ok(await bucket.find({ filename: `cms-media/${safe.output}` }).next(), "Dry-run must not delete files.");
  assert.equal((await admin.rpc("cms_media_reconciliation_cleanup", { p_grace_hours: 24, p_candidates: [`upload:${protectedJob.id}`] })).status, 409);

  const [first, second] = await Promise.all([
    admin.rpc("cms_media_reconciliation_cleanup", { p_grace_hours: 24, p_candidates: [`upload:${safe.id}`] }),
    admin.rpc("cms_media_reconciliation_cleanup", { p_grace_hours: 24, p_candidates: [`upload:${safe.id}`] }),
  ]);
  assert.ok([first, second].some(result => result.error === null));
  assert.equal((await db.collection("media_uploads").findOne({ id: safe.id }))?.cleaned_at !== null, true);
  assert.equal(await bucket.find({ filename: `cms-media/${safe.output}` }).next(), null);
  assert.equal(await db.collection("audit_logs").countDocuments({ entity: "media_uploads", operation: "reconciliation_cleaned", entity_id: safe.id }), 1,
    "A cleanup lease allows only one successful concurrent finalization.");
  assert.equal((await admin.rpc("cms_media_reconciliation_cleanup", { p_grace_hours: 24, p_candidates: [`upload:${safe.id}`] })).status, 409,
    "A repeated cleanup does not delete anything else or report a new success.");
  assert.equal((await admin.rpc("cms_media_reconciliation_cleanup", { p_grace_hours: 24, p_candidates: [`asset:${stalePath}`] })).error, null);
  assert.equal((await db.collection("media_assets").findOne({ path: stalePath }))?.lifecycle_status, "deleted");
  assert.equal(await bucket.find({ filename: `cms-media/${stalePath}` }).next(), null);
  assert.ok(await bucket.find({ filename: `cms-media/${protectedJob.output}` }).next(), "Protected file remains intact.");
});

test("the isolated Express CMS can stop and restart with normal GridFS configuration", async () => {
  const oldOrigin = origin;
  const oldServer = server;
  assert.ok(oldServer);
  await new Promise<void>((resolve, reject) => oldServer.close(error => error ? reject(error) : resolve()));
  const stopped = await fetch(oldOrigin + "/health").catch(() => null);
  assert.equal(stopped, null, "The prior isolated Express listener has stopped.");
  server = createApplication(client!, db, { key, frontend }).listen(0, "127.0.0.1");
  await once(server, "listening");
  const address = server.address();
  assert.ok(address && typeof address !== "string");
  origin = `http://127.0.0.1:${address.port}`;
  assert.equal((await request("/health")).status, 200);
  assert.equal((await request("/cms/auth/session", undefined, token)).status, 200, "Existing authenticated sessions survive an Express restart.");
  const restarted = cms(token);
  const id = randomUUID();
  assert.equal((await restarted.rpc("cms_begin_media_upload", { p_id: id, p_title: "Restart fixture", p_alt: "", p_mime: "image/png", p_size: 8, p_gallery: false })).error, null);
  assert.equal((await db.collection("media_uploads").findOne({ id }))?.provider, "gridfs", "Restart reads the normal GridFS configuration.");
});

test("concurrent attachment and deletion cannot leave a broken media reference", async () => {
  const path = `${adminId}/${randomUUID()}.webp`;
  const id = randomUUID();
  const updated = new Date().toISOString();
  const bucket = new GridFSBucket(db, { bucketName: "cms_files" });
  await pipeline(Readable.from([Buffer.from("test")]), bucket.openUploadStream(`cms-media/${path}`));
  await db.collection("media_assets").insertOne({ id: randomUUID(), path, title: "Race fixture", mime_type: "image/webp", lifecycle_status: "active" });
  await db.collection("services").insertOne({ id, title: "Race service", slug: `race-${id}`, publication_status: "draft", archived_at: null, updated_at: updated });
  const [deletion, attachment] = await Promise.all([
    cms(token).rpc("cms_remove_media", { p_path: path }),
    cms(token).rpc("cms_save", { p_table: "services", p_id: id, p_expected: updated, p_values: { title: "Race service", cover_path: path } }),
  ]);
  assert.notEqual(deletion.error === null, attachment.error === null, "Exactly one conflicting request must succeed.");
  const service = await db.collection("services").findOne({ id });
  const asset = await db.collection("media_assets").findOne({ path });
  if (service?.cover_path === path) assert.notEqual(asset?.lifecycle_status, "deleted");
  if (asset?.lifecycle_status === "deleted") assert.notEqual(service?.cover_path, path);
});

test("concurrent deletion and a rejected replacement preserve media integrity", async () => {
  const bucket = new GridFSBucket(db, { bucketName: "cms_files" });
  const current = `${adminId}/${randomUUID()}.webp`;
  const unused = `${adminId}/${randomUUID()}.webp`;
  for (const path of [current, unused]) {
    await pipeline(Readable.from([Buffer.from("fixture")]), bucket.openUploadStream(`cms-media/${path}`));
    await db.collection("media_assets").insertOne({ id: randomUUID(), path, title: "Concurrency fixture", mime_type: "image/webp", lifecycle_status: "active" });
  }
  const id = randomUUID();
  const updated = new Date().toISOString();
  await db.collection("services").insertOne({ id, title: "Replacement fixture", slug: `replacement-${id}`, cover_path: current,
    publication_status: "draft", archived_at: null, updated_at: updated });
  const failed = await cms(token).rpc("cms_save", { p_table: "services", p_id: id, p_expected: updated,
    p_values: { title: "Replacement fixture", cover_path: `${adminId}/${randomUUID()}.webp` } });
  assert.notEqual(failed.error, null);
  assert.equal((await db.collection("services").findOne({ id }))?.cover_path, current);
  assert.ok(await bucket.find({ filename: `cms-media/${current}` }).next(), "Failed replacement leaves the original file intact.");
  const results = await Promise.all([cms(token).rpc("cms_remove_media", { p_path: unused }), cms(token).rpc("cms_remove_media", { p_path: unused })]);
  assert.ok(results.some(result => result.error === null));
  assert.equal((await db.collection("media_assets").findOne({ path: unused }))?.lifecycle_status, "deleted");
  assert.equal(await bucket.find({ filename: `cms-media/${unused}` }).next(), null);
  assert.equal(await db.collection("audit_logs").countDocuments({ entity: "media_assets", operation: "deleted", entity_id: unused }), 1);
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
  const outputBytes = await sharp({ create: { width: 1, height: 1, channels: 3, background: "#b76e79" } }).webp().toBuffer();
  const output = new File([new Uint8Array(outputBytes)], "output.webp", { type: "image/webp" });
  const outPath = adminId + "/" + id + ".webp";
  const assets = admin.storage.from("cms-media");
  const damaged = new File([new Uint8Array([4, 5, 6])], "damaged.webp", { type: "image/webp" });
  assert.equal((await assets.upload(outPath, damaged, { contentType: damaged.type })).error, null);
  assert.notEqual((await admin.rpc("cms_finish_media_upload", { p_id: id, p_claim: claim, p_size: damaged.size, p_width: 1, p_height: 1 })).error, null,
    "A forged or corrupt image cannot be registered through the trusted Express API.");
  assert.equal(await db.collection("media_assets").findOne({ path: outPath }), null);
  const damagedFile = await new GridFSBucket(db, { bucketName: "cms_files" }).find({ filename: `cms-media/${outPath}` }).next();
  assert.ok(damagedFile);
  await new GridFSBucket(db, { bucketName: "cms_files" }).delete(damagedFile._id);
  assert.equal((await assets.upload(outPath, output, { contentType: output.type })).error, null);
  assert.notEqual((await admin.rpc("cms_finish_media_upload", { p_id: id, p_claim: claim, p_size: output.size, p_width: 2, p_height: 1 })).error, null,
    "The backend rejects dimensions that disagree with decoded image metadata.");
  const finish = { p_id: id, p_claim: claim, p_size: output.size, p_width: 1, p_height: 1 };
  const finalized = await Promise.all([admin.rpc("cms_finish_media_upload", finish), admin.rpc("cms_finish_media_upload", finish)]);
  assert.equal(finalized.filter(result => result.error === null).length, 1, "Only one concurrent finalization can register the upload.");
  assert.equal(await db.collection("media_assets").countDocuments({ path: outPath }), 1);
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
  skip: process.env.MONGO_TEST_BROWSER !== "1", timeout: 360_000,
}, async () => {
  let uploadServer: typeof server;
  let browserBackend = origin;
  let backendProcess: ReturnType<typeof spawn> | undefined;
  let backendPort = 0;
  async function stopProcess(child: ReturnType<typeof spawn> | undefined) {
    if (!child || child.exitCode !== null) return;
    const exited = once(child, "exit");
    if (process.platform === "win32" && child.pid) {
      const killer = spawn("taskkill", ["/pid", String(child.pid), "/t", "/f"], { windowsHide: true, stdio: "ignore" });
      await once(killer, "exit");
    } else child.kill();
    await exited;
  }
  async function awaitHealth(url: string, child: ReturnType<typeof spawn>) {
    for (let attempt = 0; attempt < 100; attempt++) {
      try { if ((await fetch(url, { signal: AbortSignal.timeout(1000) })).ok) return; } catch { /* Startup or restart. */ }
      if (child.exitCode !== null) break;
      await delay(200);
    }
    throw new Error("The isolated application process failed to start.");
  }
  function startBackend() {
    return spawn(process.execPath, ["--import", "tsx", "server.ts"], { windowsHide: true, stdio: "ignore", env: {
      ...process.env, MONGODB_URI: fixtureUri, MONGODB_DATABASE: name, MONGO_STAGE: "local", MONGO_API_KEY: key,
      BACKEND_HOST: "127.0.0.1", BACKEND_PORT: String(backendPort), MONGO_FRONTEND_ORIGIN: frontend,
      MEDIA_STORAGE_PROVIDER: "gridfs", CLOUDINARY_UPLOADS_ENABLED: "false",
    } });
  }
  if (process.env.CLOUDINARY_UPLOAD_TEST === "1") {
    (await import("node:process")).loadEnvFile("../.env.local");
    uploadServer = createApplication(client!, db, { key, frontend, cloudinaryTestOnly: true }).listen(0, "127.0.0.1");
    await once(uploadServer, "listening");
    const address = uploadServer.address();
    assert.ok(address && typeof address !== "string");
    browserBackend = `http://127.0.0.1:${address.port}`;
  } else {
    const listener = createTcpServer();
    const configuredPort = Number(process.env.MONGO_TEST_BACKEND_PORT);
    assert.ok(Number.isInteger(configuredPort) && configuredPort > 1024 && configuredPort < 65536,
      "Set MONGO_TEST_BACKEND_PORT and build Next.js with the matching MONGO_API_ORIGIN for the isolated browser test.");
    listener.listen(configuredPort, "127.0.0.1");
    await once(listener, "listening");
    const address = listener.address();
    assert.ok(address && typeof address !== "string");
    backendPort = address.port;
    await new Promise<void>((resolve, reject) => listener.close(error => error ? reject(error) : resolve()));
    browserBackend = `http://127.0.0.1:${backendPort}`;
    backendProcess = startBackend();
    await awaitHealth(`${browserBackend}/health`, backendProcess);
  }
  let logs = "";
  function startNext() {
  const child = spawn(process.execPath, ["../node_modules/next/dist/bin/next", "start", "-H", "127.0.0.1", "-p", String(frontendPort)], {
    cwd: "../frontend",
    windowsHide: true, stdio: "pipe", env: {
      ...process.env, NODE_ENV: "production", CMS_BACKEND: "mongo", DEPLOYMENT_ENV: "local",
      MONGO_API_ORIGIN: browserBackend, MONGO_PRODUCTION_API_ORIGIN: "", MONGO_API_KEY: key, MONGO_FRONTEND_ORIGIN: frontend,
      NEXT_TELEMETRY_DISABLED: "1",
    },
    });
    child.stdout.on("data", data => { logs += data; });
    child.stderr.on("data", data => { logs += data; });
    return child;
  }
  let app = startNext();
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
      if (process.env.CLOUDINARY_UPLOAD_TEST !== "1") {
        const title = `invalid-image-${randomUUID()}`;
        const jpeg = await sharp({ create: { width: 8, height: 8, channels: 3, background: "#b76e79" } }).jpeg().toBuffer();
        const samples = [
          { name: `${title}-jpeg.jpg`, mimeType: "image/jpeg", buffer: Buffer.from([0xff, 0xd8, 0xff, 0x00, 0x01]) },
          { name: `${title}-png.png`, mimeType: "image/png", buffer: Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00]) },
          { name: `${title}-webp.webp`, mimeType: "image/webp", buffer: Buffer.from("RIFF0000WEBPbroken") },
          { name: `${title}-renamed.jpg`, mimeType: "image/jpeg", buffer: Buffer.from("%PDF-1.7 test file") },
          { name: `${title}-renamed.png`, mimeType: "image/png", buffer: Buffer.from("%PDF-1.7 test file") },
          { name: `${title}-mismatch.png`, mimeType: "image/png", buffer: jpeg },
        ];
        await page.goto(`${frontend}/admin/media`);
        await page.getByLabel("I have permission to use these files").check();
        for (const sample of samples) {
          await page.getByLabel("Choose media files").setInputFiles(sample);
          await page.getByRole("button", { name: "Upload to media library" }).click();
          await page.getByText("Upload failed", { exact: true }).waitFor({ timeout: 30_000 });
          assert.equal(await db.collection("media_assets").countDocuments({ title: sample.name.replace(/\.[^.]+$/, "") }), 0,
            "Invalid image data cannot become a registered media asset.");
          await page.getByRole("button", { name: `Remove ${sample.name} from queue` }).click();
        }
        // The upload UI is exercised separately by the guarded Cloudinary journey.
        // This long GridFS restart/public-delivery path starts from a generated,
        // valid GridFS asset to keep its scope independent of browser transfer timing.
        const fixtureImage = await sharp({ create: { width: 8, height: 8, channels: 3, background: "#b76e79" } }).webp().toBuffer();
        const fixturePath = `${adminId}/${randomUUID()}.webp`;
        await pipeline(Readable.from([fixtureImage]), new GridFSBucket(db, { bucketName: "cms_files" }).openUploadStream(`cms-media/${fixturePath}`, { metadata: { contentType: "image/webp" } }));
        await db.collection("media_assets").insertOne({ id: randomUUID(), path: fixturePath, title: "Generated public media fixture", alt_text: "Generated test image",
          mime_type: "image/webp", size_bytes: fixtureImage.length, width: 8, height: 8, provider: "gridfs", lifecycle_status: "active",
          created_at: new Date().toISOString(), updated_at: new Date().toISOString() });
        const storedAsset = await db.collection("media_assets").findOne({ path: fixturePath });
        assert.ok(storedAsset, "The generated valid GridFS asset is available for delivery checks.");
        const hero = await cms(token).from("homepage_sections").select("*").eq("section_key", "hero").maybeSingle();
        assert.ok(hero.data);
        assert.equal((await cms(token).rpc("cms_save", { p_table: "homepage_sections", p_id: hero.data.id, p_expected: hero.data.updated_at,
          p_values: { title: hero.data.title, publication_status: "published", image_path: storedAsset.path } })).error, null);
        const src = `/api/media/${storedAsset.path}`;
        await page.goto(frontend);
        await page.waitForFunction(url => [...document.querySelectorAll(`img[src$="${url}"]`)].some(image => image instanceof HTMLImageElement && image.complete && image.naturalWidth > 0), src);
        await stopProcess(app);
        await stopProcess(backendProcess);
        assert.equal(await fetch(frontend + "/api/health").catch(() => null), null, "The isolated Next.js process stopped.");
        assert.equal(await fetch(browserBackend + "/health").catch(() => null), null, "The isolated Express process stopped.");
        backendProcess = startBackend();
        await awaitHealth(`${browserBackend}/health`, backendProcess);
        app = startNext();
        await awaitHealth(`${frontend}/api/health`, app);
        await page.goto(frontend);
        await page.waitForFunction(url => [...document.querySelectorAll(`img[src$="${url}"]`)].some(image => image instanceof HTMLImageElement && image.complete && image.naturalWidth > 0), src);
        assert.equal((await page.request.get(`${frontend}/api/admin/media/${storedAsset.path}`)).status(), 200, "Admin session and preview survive process restarts.");
        assert.equal((await page.request.get(`${frontend}/api/media/${storedAsset.path}`)).status(), 200, "Published media survives process restarts.");
        const savedHero = await cms(token).from("homepage_sections").select("*").eq("section_key", "hero").maybeSingle();
        assert.ok(savedHero.data);
        assert.equal((await cms(token).rpc("cms_save", { p_table: "homepage_sections", p_id: savedHero.data.id, p_expected: savedHero.data.updated_at,
          p_values: { title: savedHero.data.title, publication_status: "published", image_path: null } })).error, null);
        const categoryId = randomUUID();
        const categoryTitle = `Fixture category ${categoryId}`;
        await db.collection("categories").insertOne({ id: categoryId, title: categoryTitle, slug: `fixture-${categoryId}`, kind: "service", image_path: storedAsset.path,
          publication_status: "published", archived_at: null, display_order: 0, created_at: new Date().toISOString(), updated_at: new Date().toISOString() });
        for (const width of [320, 375, 390, 768, 1024, 1440, 1920]) {
          await page.setViewportSize({ width, height: 900 });
          await page.goto(`${frontend}/services`);
          const category = page.getByRole("button", { name: categoryTitle });
          await category.waitFor();
          assert.equal(await category.locator(`img[src$="/api/media/${storedAsset.path}"]`).count(), 1, "Published category uses the protected media route.");
          await page.waitForFunction(url => [...document.querySelectorAll('button[aria-controls="service-filter-results"] img')].some(image => image instanceof HTMLImageElement && image.getAttribute("src")?.endsWith(url) && image.complete && image.naturalWidth > 0), `/api/media/${storedAsset.path}`);
          assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true, `No service-page overflow at ${width}px.`);
          await category.click();
          assert.equal(await category.getAttribute("aria-pressed"), "true");
          if (width === 375) {
            await mkdir(".npm-cache/ui-001", { recursive: true });
            await page.screenshot({ path: ".npm-cache/ui-001/services-mobile.png", fullPage: true });
          }
        }
        await db.collection("categories").updateOne({ id: categoryId }, { $set: { publication_status: "draft" } });
        await page.reload();
        assert.equal(await page.getByRole("button", { name: categoryTitle }).count(), 0, "Draft categories do not appear publicly.");
        assert.equal((await page.request.get(`${frontend}/api/media/${storedAsset.path}`)).status(), 404, "A draft category cannot make its image public.");
        await page.setViewportSize({ width: 375, height: 900 });
        const menu = page.getByRole("button", { name: "Open menu" });
        await menu.click();
        await page.keyboard.press("Escape");
        assert.equal(await menu.getAttribute("aria-expanded"), "false");
        assert.equal(await menu.evaluate(element => element === document.activeElement), true, "Escape returns focus to the navigation toggle.");
        await page.addScriptTag({ content: axe.source });
        const accessibility = await page.evaluate(async () => {
          const engine = (window as unknown as { axe: { run: (selector: string, options: object) => Promise<{ violations: { id: string }[] }> } }).axe;
          return engine.run('section[aria-labelledby="service-categories-title"]', { runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag22aa"] } });
        });
        assert.deepEqual(accessibility.violations.map(item => item.id), [], "The service filter section passes the selected automated accessibility rules.");
        await page.emulateMedia({ reducedMotion: "reduce" });
        await page.goto(frontend);
        assert.equal(await page.locator(".motion-reveal").first().evaluate(element => getComputedStyle(element).animationName), "none");
        await page.emulateMedia({ reducedMotion: "no-preference" });
        const publicRoutes = ["/", "/about", "/services", "/portfolio", "/courses", "/testimonials", "/booking", "/contact", "/privacy-policy", "/terms-and-conditions", "/booking-policy"];
        const adminRoutes = ["/admin", "/admin/services", "/admin/categories", "/admin/artists", "/admin/courses", "/admin/gallery", "/admin/media", "/admin/packages", "/admin/bookings", "/admin/calendar", "/admin/availability", "/admin/enquiries", "/admin/notifications", "/admin/testimonials", "/admin/faqs", "/admin/homepage", "/admin/settings", "/admin/profile"];
        for (const width of [320, 768, 1440]) {
          await page.setViewportSize({ width, height: 900 });
          for (const route of [...publicRoutes, ...adminRoutes]) {
            const response = await page.goto(frontend + route);
            assert.equal(response?.status(), 200, `${route} loads at ${width}px.`);
            try {
              await page.waitForLoadState("domcontentloaded");
              assert.equal(await page.locator("html").evaluate(element => element.scrollWidth <= window.innerWidth), true, `${route} has no horizontal overflow at ${width}px.`);
            } catch (error) { throw new Error(`Responsive check failed for ${route} at ${width}px.`, { cause: error }); }
          }
          const missing = await page.goto(`${frontend}/nonexistent-ui-test-page`);
          assert.equal(missing?.status(), 404);
          await page.getByRole("link", { name: "Back to home" }).waitFor();
          assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
          if (width === 1440) {
            await page.goto(`${frontend}/admin`);
            await page.screenshot({ path: ".npm-cache/ui-001/admin-desktop.png", fullPage: true });
            await page.goto(frontend);
            await page.screenshot({ path: ".npm-cache/ui-001/home-desktop.png", fullPage: true });
          }
        }
        await page.goto(`${frontend}/admin`);
        await page.getByRole("heading", { name: "Overview" }).waitFor();
      }
      if (process.env.CLOUDINARY_UPLOAD_TEST === "1") {
        const title = `browser-upload-${randomUUID()}`;
        const png = await sharp({ create: { width: 8, height: 8, channels: 3, background: "#b76e79" } }).png().toBuffer();
        const jpeg = await sharp({ create: { width: 8, height: 8, channels: 3, background: "#b76e79" } }).jpeg().toBuffer();
        const webp = await sharp({ create: { width: 8, height: 8, channels: 3, background: "#b76e79" } }).webp().toBuffer();
        const testTitles = [`${title}-retry`, `${title}-png`, `${title}-jpeg`, `${title}-webp`];
        const { v2: cloudinary } = await import("cloudinary");
        try {
          await page.goto(`${frontend}/admin/media`);
          await page.waitForFunction(() => {
            const input = document.querySelector('input[type="file"]');
            return input && Object.keys(input).some(key => key.startsWith("__reactProps$"));
          });
          await page.getByRole("button", { name: "Run dry-run scan" }).click();
          await page.getByText("A media asset, upload, or content reference still exists; no cleanup can run.").waitFor({ timeout: 45_000 });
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
          let releaseBlockedUpload: (() => void) | undefined;
          const heldUpload = new Promise<void>(resolve => { releaseBlockedUpload = resolve; });
          await page.route("https://api.cloudinary.com/**", async route => { await heldUpload; await route.abort(); });
          await page.getByLabel("Choose media files").setInputFiles({ name: `${title}-retry.png`, mimeType: "image/png", buffer: png });
          await page.getByRole("button", { name: "Upload to media library" }).click();
          await page.getByRole("button", { name: "Cancel upload" }).waitFor();
          await page.getByRole("button", { name: "Cancel upload" }).click();
          releaseBlockedUpload?.();
          await page.getByText("Cancelled", { exact: true }).waitFor();
          await page.unroute("https://api.cloudinary.com/**");
          await page.getByRole("button", { name: "Retry", exact: true }).click();
          await page.getByText("Saved", { exact: true }).waitFor({ timeout: 45_000 });
          await page.getByLabel("Choose media files").setInputFiles([
            { name: `${title}-png.png`, mimeType: "image/png", buffer: png },
            { name: `${title}-jpeg.jpg`, mimeType: "image/jpeg", buffer: jpeg },
            { name: `${title}-webp.webp`, mimeType: "image/webp", buffer: webp },
          ]);
          await page.getByRole("button", { name: "Upload to media library" }).click();
          await page.getByText("Saved", { exact: true }).nth(3).waitFor({ timeout: 60_000 });
          const jobs = await db.collection("media_uploads").find({ title: { $in: testTitles }, owner_id: adminId, provider: "cloudinary", state: "complete" }).toArray();
          assert.equal(jobs.length, 4, "Retry and multi-file uploads finalize exactly once each.");
          assert.deepEqual([...new Set(jobs.map(job => job.mime_type))].sort(), ["image/jpeg", "image/png", "image/webp"]);
          const job = jobs.find(item => item.title === `${title}-png`);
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
            p_expected: hero.data.updated_at, p_values: { title: hero.data.title, publication_status: "published", image_path: job.output_path, mobile_image_path: job.output_path } })).error, null);
          assert.ok((await cms().from("media_assets").select("path").eq("path", job.output_path).maybeSingle()).data, "Public media metadata is visible after publishing the hero.");
          const visitor = await browser.newContext();
          try {
            const publicPage = await visitor.newPage();
            const src = `/api/media/${job.output_path}`;
            for (const width of [320, 375, 390, 768, 1024, 1440, 1920]) {
              await publicPage.setViewportSize({ width, height: 900 });
              await publicPage.goto(frontend);
              assert.equal((await publicPage.request.get(frontend + src)).status(), 200, "Published hero media is available anonymously.");
              assert.equal(await publicPage.locator(`.hero-photo-frame img[src$="${src}"]:visible`).count(), 1, "The published hero renders one responsive media reference.");
              await publicPage.waitForFunction((url) => {
                const image = [...document.querySelectorAll(`.hero-photo-frame img[src$="${url}"]`)].find(item => getComputedStyle(item).display !== "none");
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
            await publicPage.getByRole("img", { name: /image unavailable/ }).first().waitFor();
            assert.equal(await publicPage.locator(`.hero-photo-frame img[src$="${src}"]`).count(), 0);
          } finally { await visitor.close(); }
          const changedHero = await fixtureAdmin.from("homepage_sections").select("*").eq("section_key", "hero").maybeSingle();
          assert.ok(changedHero.data);
          assert.equal((await fixtureAdmin.rpc("cms_save", { p_table: "homepage_sections", p_id: changedHero.data.id,
            p_expected: changedHero.data.updated_at, p_values: { title: changedHero.data.title, publication_status: "published", image_path: null, mobile_image_path: null } })).error, null);
          assert.equal((await page.request.get(`${frontend}/api/media/${job.output_path}`)).status(), 404);
          await db.collection("gallery").deleteMany({ media_path: job.output_path });
          assert.equal((await cms(token).rpc("cms_remove_media", { p_path: job.output_path })).error, null);
          await assert.rejects(() => cloudinary.api.resource(job.cloudinary_public_id, { type: "authenticated", resource_type: "image" }));
        } finally {
          const jobs = await db.collection("media_uploads").find({ title: { $in: testTitles }, owner_id: adminId, provider: "cloudinary" }).toArray();
          for (const job of jobs) {
            if (job.cloudinary_public_id === `reenusri/${adminId}/${job.id}`) {
              const cleanup = await cloudinary.uploader.destroy(job.cloudinary_public_id, { type: "authenticated", resource_type: "image", invalidate: true });
              assert.ok(["ok", "not found"].includes(cleanup.result), "Generated Cloudinary test media must be cleaned up.");
            }
          }
        }
      }
      if (process.env.CLOUDINARY_DELIVERY_TEST === "1") {
        const { loadEnvFile } = await import("node:process");
        loadEnvFile("../.env.local");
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
            await publicPage.waitForFunction((src) => { const image = document.querySelector(`img[src$="${src}"]`); return image instanceof HTMLImageElement && image.complete && image.naturalWidth > 0; }, `/api/media/${cloudPath}`);
          } finally { await anonymous.close(); }
          await db.collection("homepage_sections").updateOne({ section_key: "hero" }, { $set: { image_path: null } });
          await db.collection("gallery").updateOne({ id: galleryId }, { $set: { publication_status: "draft" } });
          assert.equal((await page.request.get(`${frontend}/api/media/${cloudPath}`)).status(), 404);
          assert.equal((await page.request.get(oldGrant)).status(), 404, "A previously issued grant must stop working after unpublishing.");
          await db.collection("gallery").updateOne({ id: galleryId }, { $set: { publication_status: "published" } });
          assert.equal((await page.request.get(`${frontend}/api/media/${cloudPath}`)).status(), 200);
          let rollbackServer: ReturnType<ReturnType<typeof createApplication>["listen"]> | undefined;
          try {
            // A fresh Express instance snapshots the normal GridFS configuration.
            // Existing Cloudinary records must still use their recorded provider.
            rollbackServer = createApplication(client!, db, { key, frontend }).listen(0, "127.0.0.1");
            await once(rollbackServer, "listening");
            const address = rollbackServer.address();
            assert.ok(address && typeof address !== "string");
            const rollback = new MongoCmsClient(token, { url: `http://127.0.0.1:${address.port}`, key });
            const rollbackStatus = await rollback.request("/cms/media/status");
            assert.equal((await rollbackStatus?.json())?.provider, "gridfs");
            const publicCloud = await new MongoCmsClient(undefined, { url: `http://127.0.0.1:${address.port}`, key }).storage.from("cms-media").createSignedUrl(cloudPath, 90);
            assert.ok(publicCloud.data);
            assert.equal((await fetch(publicCloud.data.signedUrl)).status, 200, "Published Cloudinary media survives GridFS rollback.");
            const existingGrid = await rollback.storage.from("cms-media").createSignedUrl(privatePath, 90);
            assert.ok(existingGrid.data);
            assert.equal((await fetch(existingGrid.data.signedUrl)).status, 200, "Existing GridFS media survives Cloudinary rollback.");
            const gridId = randomUUID();
            assert.equal((await rollback.rpc("cms_begin_media_upload", { p_id: gridId, p_title: "Rollback GridFS fixture", p_alt: "", p_mime: "image/png", p_size: 8, p_gallery: false })).error, null);
            assert.equal((await db.collection("media_uploads").findOne({ id: gridId }))?.provider, "gridfs");
          } finally {
            if (rollbackServer) await new Promise<void>((resolve, reject) => rollbackServer!.close(error => error ? reject(error) : resolve()));
          }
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
      assert.equal(session.secure, new URL(frontend).protocol === "https:");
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
      await page.getByLabel("Business description").fill("Browser-managed settings description");
      await page.getByRole("button", { name: "Save changes", exact: true }).click();
      await page.getByText("Changes saved.", { exact: true }).waitFor();
      assert.equal((await db.collection("site_settings").findOne({ id: settingsId }))?.business_description,
        "Browser-managed settings description", "The administrator settings editor persists public business copy.");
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
      for (const route of ["/services/fixture-service", "/courses/fixture-course", "/booking", "/contact"]) {
        await page.goto(frontend + route);
        assert.equal(await page.locator("html").evaluate(element => element.scrollWidth <= window.innerWidth), true, `${route} remains contained at desktop width.`);
      }
      await page.goto(frontend + "/services/fixture-bookable");
      const bookingLink = page.getByRole("link", { name: "Book Now", exact: true }).first();
      await bookingLink.waitFor();
      assert.match(await bookingLink.getAttribute("href") ?? "", /\/booking\?service=fixture-bookable$/,
        "A published bookable service carries its selection into the booking journey.");
      await bookingLink.click();
      const selectedService = page.getByRole("checkbox", { name: "Fixture bookable service", exact: true });
      await selectedService.waitFor();
      assert.equal(await selectedService.isChecked(), true, "The service is preselected from its public call to action.");
      await selectedService.uncheck();
      await page.getByRole("button", { name: "Continue", exact: true }).click();
      await page.getByText("Review the highlighted fields before continuing.", { exact: true }).waitFor();
      assert.equal(await page.locator("fieldset").first().getAttribute("aria-describedby"), "booking-services-error");
      await selectedService.check();
      await page.getByRole("button", { name: "Continue", exact: true }).click();
      await page.getByLabel("Event type").selectOption({ label: "Wedding" });
      await page.getByLabel("Event date").fill(new Date(Date.now() + 14 * 86400_000).toISOString().slice(0, 10));
      await page.getByLabel("City or area").fill("Fixture location");
      await page.getByLabel("Number of people").fill("1");
      await page.getByRole("button", { name: "Continue", exact: true }).click();
      await page.getByLabel("Full name").fill("Browser booking fixture");
      await page.getByLabel("Mobile number").fill("+12025550124");
      await page.getByRole("checkbox", { name: /I agree that the team may use my details/i }).check();
      await page.getByRole("button", { name: "Continue", exact: true }).click();
      await page.getByRole("heading", { name: "Review", exact: true }).waitFor();
      await page.getByRole("button", { name: "Submit booking request", exact: true }).click();
      await page.getByRole("heading", { name: "Booking request received", exact: true }).waitFor({ timeout: 30_000 });
      const bookingReference = (await page.locator("section[aria-labelledby='booking-success']").innerText()).match(/Reference\s+(RMB-[A-Z0-9-]+)/)?.[1] ?? "";
      assert.match(bookingReference, /^RMB-/);
      assert.ok(await db.collection("bookings").findOne({ booking_reference: bookingReference, customer_name: "Browser booking fixture" }),
        "The confirmed browser journey persists the generated booking fixture.");
      await page.goto(frontend + "/admin/bookings?q=" + encodeURIComponent(bookingReference));
      await page.locator("#cms-main").getByText(bookingReference, { exact: true }).waitFor();
      const browserBooking = await db.collection("bookings").findOne({ booking_reference: bookingReference });
      assert.ok(browserBooking);
      await page.goto(frontend + "/admin/bookings/" + browserBooking.id);
      await page.getByLabel("Private admin notes").fill("Browser-managed private note");
      await page.getByRole("button", { name: "Save booking", exact: true }).click();
      await page.getByText("Booking saved.", { exact: true }).waitFor();
      assert.equal((await db.collection("bookings").findOne({ id: browserBooking.id }))?.admin_notes, "Browser-managed private note");

      await page.goto(frontend + "/contact");
      const enquiryForm = page.locator("form").last();
      await enquiryForm.getByRole("button", { name: "Send enquiry", exact: true }).click();
      await page.getByRole("alert").first().waitFor();
      await page.getByLabel("Full name").fill("Browser enquiry fixture");
      await page.getByLabel("Mobile number").fill("+12025550125");
      await page.getByLabel("Message").fill("Generated browser enquiry for local verification.");
      await page.getByRole("checkbox", { name: /I agree that the team may use my details/i }).check();
      await page.getByRole("button", { name: "Send enquiry", exact: true }).click();
      await page.getByRole("heading", { name: "Enquiry received", exact: true }).waitFor({ timeout: 30_000 });
      const enquiryReference = (await page.locator("div[aria-live='polite']").filter({ has: page.getByRole("heading", { name: "Enquiry received", exact: true }) }).innerText()).match(/Reference\s+(ENQ-[A-Z0-9-]+)/)?.[1] ?? "";
      assert.match(enquiryReference, /^ENQ-/);
      assert.ok(await db.collection("enquiries").findOne({ reference: enquiryReference, customer_name: "Browser enquiry fixture" }),
        "The general enquiry form persists its generated fixture.");
      await page.goto(frontend + "/admin/enquiries?q=" + encodeURIComponent(enquiryReference));
      await page.locator("#cms-main").getByText(enquiryReference, { exact: true }).waitFor();
      const browserEnquiry = await db.collection("enquiries").findOne({ reference: enquiryReference });
      assert.ok(browserEnquiry);
      await page.goto(frontend + "/admin/enquiries/" + browserEnquiry.id + "/edit");
      await page.getByLabel("Enquiry status").selectOption("contacted");
      await page.getByLabel("Private admin notes").fill("Browser-managed enquiry note");
      await page.getByRole("button", { name: "Save changes", exact: true }).click();
      await page.getByText("Changes saved.", { exact: true }).waitFor();
      const savedEnquiry = await db.collection("enquiries").findOne({ id: browserEnquiry.id });
      assert.equal(savedEnquiry?.status, "contacted");
      assert.equal(savedEnquiry?.admin_notes, "Browser-managed enquiry note");
      await page.goto(frontend + "/admin");
      const collapse = page.getByRole("button", { name: "Collapse sidebar" });
      await collapse.click();
      await page.getByRole("button", { name: "Expand sidebar" }).waitFor();
      const collapsedNavigation = page.getByRole("navigation", { name: "CMS sections" });
      await collapsedNavigation.getByRole("link", { name: "Services", exact: true }).click();
      await page.waitForURL(frontend + "/admin/services");
      await page.getByRole("button", { name: "Expand sidebar" }).click();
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
    await stopProcess(app);
    await stopProcess(backendProcess);
  }
});
