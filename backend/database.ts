import { randomUUID } from "node:crypto";
import { MongoClient, type Db, type ClientSession, type Document } from "mongodb";
import { siteSettingsId } from "@reenusri/shared/lib/cms/constants";

export class CmsError extends Error {
  constructor(readonly code: string, message: string, readonly status = 400) {
    super(message);
  }
}

export const settingsId = siteSettingsId;
export const notificationSettingsId = "00000000-0000-0000-0000-000000000002";
export const publicTables = [
  "categories", "artists", "services", "courses", "course_batches", "course_modules", "course_topics",
  "testimonials", "faqs", "gallery", "service_packages", "homepage_sections", "site_settings", "artist_services", "course_artists", "media_assets",
] as const;
export const adminTables = [
  ...publicTables, "admin_profiles", "service_catalogue_sources", "bookings", "enquiries", "booking_services",
  "booking_status_history", "artist_availability", "artist_blocked_dates", "media_uploads", "audit_logs",
  "notifications", "notification_settings", "notification_templates", "notification_outbox", "notification_consents", "course_admissions",
] as const;
export const published = { publication_status: "published", archived_at: null };
export const timestamp = () => new Date().toISOString();
export const record = <T extends Document>(fields: T) => ({ id: randomUUID(), created_at: timestamp(), updated_at: timestamp(), ...fields });
export const versionAfter = (previous: string) => new Date(Math.max(Date.now(), Date.parse(previous) + 1)).toISOString();

export function databaseConfig(env: Record<string, string | undefined> = process.env) {
  const uri = env.MONGODB_URI?.trim();
  const name = env.MONGODB_DATABASE?.trim();
  if (!uri || !name || !/^reenusri_[a-z0-9_]+$/.test(name)) throw new Error("Set MONGODB_URI and a Reenusri database name.");
  const stage = env.MONGO_STAGE ?? "local";
  const live = env.MONGODB_PRODUCTION_DATABASE ?? "reenusri_production";
  if (!["local", "preview", "staging", "production"].includes(stage) || (stage === "production") !== (name === live)) {
    throw new Error("MongoDB database name must match the approved deployment environment.");
  }
  return { uri, name, stage };
}

export async function connectDatabase(env: Record<string, string | undefined> = process.env) {
  const { uri, name } = databaseConfig(env);
  const client = new MongoClient(uri, { serverSelectionTimeoutMS: 5_000 });
  try {
    await client.connect();
    const db = client.db(name);
    const topology = await db.command({ hello: 1 });
    if (!topology.setName && topology.msg !== "isdbgrid") {
      throw new Error("Use a MongoDB replica set or Atlas to preserve atomic CMS and booking writes.");
    }
    return { client, db };
  } catch (error) {
    await client.close();
    throw error;
  }
}

export async function initializeDatabase(db: Db) {
  await Promise.all([
    ...adminTables.map(table => db.collection(table).createIndex({ id: 1 }, { unique: true, sparse: true })),
    ...["services", "artists", "courses", "gallery"].map(table => db.collection(table).createIndex({ slug: 1 }, { unique: true, sparse: true })),
    db.collection("categories").createIndex({ kind: 1, slug: 1 }, { unique: true }),
    db.collection("media_assets").createIndex({ path: 1 }, { unique: true }),
    db.collection("admin_credentials").createIndex({ email: 1 }, { unique: true }),
    db.collection("cms_write_guard").createIndex({ key: 1 }, { unique: true }),
    db.collection("homepage_sections").createIndex({ section_key: 1 }, { unique: true }),
    db.collection("admin_sessions").createIndex({ expires: 1 }, { expireAfterSeconds: 0 }),
    db.collection("password_reset_tokens").createIndex({ token_hash: 1 }, { unique: true }),
    db.collection("password_reset_tokens").createIndex({ expires_at: 1 }, { expireAfterSeconds: 0 }),
    db.collection("password_reset_tokens").createIndex({ admin_id: 1, consumed_at: 1 }),
    db.collection("media_grants").createIndex({ expires: 1 }, { expireAfterSeconds: 0 }),
    db.collection("cms_files.files").createIndex({ filename: 1 }, { unique: true }),
    db.collection("rate_limits").createIndex({ expires: 1 }, { expireAfterSeconds: 0 }),
    db.collection("bookings").createIndex({ assigned_artist_id: 1, status: 1, scheduled_start_at: 1 }),
    db.collection("bookings").createIndex({ booking_reference: 1 }, { unique: true }),
    db.collection("enquiries").createIndex({ reference: 1 }, { unique: true }),
    db.collection("notifications").createIndex({ recipient_id: 1, dedupe_key: 1 }, { unique: true }),
    db.collection("notification_outbox").createIndex({ idempotency_key: 1 }, { unique: true }),
    db.collection("notification_outbox").createIndex({ status: 1, available_at: 1 }),
    db.collection("notification_outbox").createIndex({ lease_until: 1 }),
    db.collection("artist_services").createIndex({ artist_id: 1, service_id: 1 }, { unique: true }),
    db.collection("course_artists").createIndex({ course_id: 1, artist_id: 1 }, { unique: true }),
  ]);
  await db.collection("cms_write_guard").updateOne({ key: "cms" }, { $setOnInsert: { revision: 0 } }, { upsert: true });
  await db.collection("site_settings").updateOne({ id: settingsId }, { $setOnInsert: record({
    id: settingsId, business_name: "Reenusri Makeup Artist & Tutor", booking_timezone: "Asia/Kolkata",
    business_description: null,
    booking_minimum_notice_hours: 0, booking_event_types: ["Wedding", "Engagement", "Reception", "Party", "Photoshoot", "Other"],
  }) }, { upsert: true });
  await db.collection("notification_settings").updateOne({ id: notificationSettingsId }, { $setOnInsert: record({
    id: notificationSettingsId, email_enabled: false, whatsapp_enabled: false, provider_checks: {},
    in_app_enabled: true, disabled_events: [], admin_recipients: [], preferred_language: "en", retention_days: 90,
  }) }, { upsert: true });
  const sections = ["hero", "artist", "services", "portfolio", "courses", "testimonials", "strengths", "booking"];
  for (const [position, section_key] of sections.entries()) {
    await db.collection("homepage_sections").updateOne({ section_key }, { $setOnInsert: record({
      section_key, title: section_key.charAt(0).toUpperCase() + section_key.slice(1), display_order: position * 10,
      publication_status: "published", archived_at: null, featured_ids: [],
    }) }, { upsert: true });
  }
}

export async function writeAtomically<T>(client: MongoClient, db: Db, work: (session: ClientSession) => Promise<T>) {
  return client.withSession(session => session.withTransaction(async () => {
    // Conflicting schedules and related records must observe the most recent committed write.
    await db.collection("cms_write_guard").updateOne({ key: "cms" }, { $inc: { revision: 1 } }, { session });
    return work(session);
  }));
}

export async function audit(db: Db, actor: string, entity: string, operation: string, entity_id: string, session: ClientSession) {
  await db.collection("audit_logs").insertOne(record({ actor_id: actor, entity, operation, entity_id }), { session });
}
