import { randomUUID } from "node:crypto";
import type { Db, ClientSession, Document } from "mongodb";
import { z } from "zod";
import { cmsModules, getModuleFields, type CmsModule, type CmsRecord } from "@reenusri/shared/lib/cms/modules";
import { readCmsField } from "@reenusri/shared/lib/validation/cms";
import { syllabusSchema } from "@reenusri/shared/lib/validation/course";
import { audit, CmsError, published, record, settingsId, timestamp, versionAfter } from "./database";

const cmsPayload = z.object({
  p_table: z.string(), p_values: z.record(z.string(), z.unknown()), p_id: z.union([z.uuid(), z.literal(settingsId)]).optional(),
  p_expected: z.iso.datetime().optional(), p_artist_ids: z.array(z.uuid()).max(300).optional(),
  p_service_ids: z.array(z.uuid()).max(300).optional(), p_course_ids: z.array(z.uuid()).max(300).optional(),
  p_confirm_title: z.boolean().optional(), p_source_title: z.string().trim().max(200).optional(),
});
const modules: readonly CmsModule[] = Object.values(cmsModules);
const missing = () => new CmsError("23503", "The record or its reference is unavailable.");
const stale = () => new CmsError("40001", "The record changed. Reload it before saving again.", 409);

function formValue(values: Record<string, unknown>, key: string, value: unknown, form: FormData) {
  if (!(key in values) || value === undefined || value === null) return;
  if (Array.isArray(value)) {
    for (const item of value) {
      if (typeof item === "string") form.append(key, item);
    }
  } else if (typeof value === "string" || typeof value === "number" || value === true) {
    form.set(key, value === true ? "on" : String(value));
  }
}

async function replaceLinks(db: Db, session: ClientSession, table: string, field: string, id: string, related: string,
  targetTable: string, selected?: string[], primary?: unknown) {
  if (!selected) return;
  const ids = [...new Set(selected)];
  if (ids.length !== await db.collection(targetTable).countDocuments({ id: { $in: ids }, archived_at: null }, { session })) throw missing();
  if (primary && !ids.includes(String(primary))) throw new CmsError("23514", "Assign the selected primary instructor first.");
  await db.collection(table).deleteMany({ [field]: id }, { session });
  if (ids.length) await db.collection(table).insertMany(ids.map(value => ({
    [field]: id, [related]: value, ...(table === "course_artists" ? { is_primary: value === primary } : {}),
  })), { session });
}

export async function saveContent(db: Db, session: ClientSession, actor: string, input: unknown) {
  const args = cmsPayload.parse(input);
  const definition = modules.find(item => item.table === args.p_table);
  if (!definition || definition.table === "bookings") throw missing();
  const table = db.collection<CmsRecord & Document>(definition.table);
  const existing = args.p_id ? await table.findOne({ id: args.p_id }, { session }) : null;
  if ((!existing && (args.p_id || definition.existingOnly)) || existing?.archived_at) throw missing();
  if (existing && existing.updated_at !== args.p_expected) throw stale();
  const submitted = Object.fromEntries(Object.entries(args.p_values));
  const form = new FormData();
  const fields = getModuleFields(definition, existing ?? undefined);
  for (const field of fields) {
    if (field.name.startsWith("_")) continue;
    const value = submitted[field.name];
    formValue(submitted, field.name, field.kind === "lines" && Array.isArray(value) ? value.join("\n") : value, form);
  }
  const changed: Document = {};
  for (const field of fields) {
    if (field.name.startsWith("_") || (!(field.name in submitted) && !field.required)) continue;
    const parsed = readCmsField(field, form);
    if (!parsed.success) throw new CmsError("23514", "Check the submitted record fields.");
    if (field.reference && parsed.data !== null) {
      const ids = Array.isArray(parsed.data) ? parsed.data : [parsed.data];
      const constraint = { id: { $in: ids }, archived_at: null, ...(field.categoryKind ? { kind: field.categoryKind } : {}) };
      if (ids.length !== await db.collection(field.reference).countDocuments(constraint, { session })) throw missing();
    }
    if ((field.kind === "image" || field.kind === "media") && parsed.data) {
      const found = await db.collection("media_assets").findOne({ path: parsed.data, lifecycle_status: { $nin: ["deletion_pending", "deletion_failed", "deleted"] } }, { session });
      if (!found || (field.kind === "image" && !String(found.mime_type).startsWith("image/"))) throw missing();
    }
    changed[field.name] = parsed.data;
  }
  const data = { ...existing, ...changed };
  const id = args.p_id ?? randomUUID();
  if (Object.hasOwn(changed, "price_type")) {
    if (changed.price_type === "enquire") changed.price_inr = null;
    else if (typeof changed.price_inr !== "number") throw new CmsError("23514", "Enter the approved price.");
  }
  if (definition.table === "gallery") {
    if (!data.slug) changed.slug = "look-" + id;
    const media = data.media_path ? await db.collection("media_assets").findOne({ path: data.media_path }, { session }) : null;
    changed.media_type = media && String(media.mime_type).startsWith("video/") ? "video" : "image";
    if (data.publication_status === "published" && (!media || !data.alt_text)) throw new CmsError("23514", "Add media and a description before publishing.");
    if (data.publication_status === "published" && changed.media_type === "video" && !data.thumbnail_path) {
      throw new CmsError("23514", "Choose a thumbnail before publishing a video.");
    }
  }
  if (definition.table === "testimonials" && data.publication_status === "published" && !data.is_approved) {
    throw new CmsError("23514", "Confirm testimonial publication approval.");
  }
  if (definition.table === "courses" && Boolean(data.duration_unit) !== Boolean(data.duration_value)) {
    throw new CmsError("23514", "Enter both a duration and its unit.");
  }
  if (definition.table === "course_batches") {
    if (existing && existing.course_id !== data.course_id) throw new CmsError("23514", "A saved batch cannot be moved to another course.");
    if (data.end_date && data.end_date < data.start_date) throw new CmsError("23514", "Choose valid batch dates.");
    const seats = await db.collection("course_admissions").countDocuments({ batch_id: id }, { session });
    if (data.capacity && data.capacity < seats) throw new CmsError("23514", "Capacity cannot be lower than confirmed admissions.");
  }
  if (definition.table === "enquiries" && existing?.course_id) throw new CmsError("23514", "Use the course admission workflow.");
  if (definition.table === "services") {
    const sources = db.collection("service_catalogue_sources");
    const saved = await sources.findOne({ service_id: id }, { session });
    if (data.publication_status === "published" && saved?.needs_title_review && !args.p_confirm_title) {
      throw new CmsError("23514", "Confirm the catalogue title before publishing.");
    }
    if (args.p_source_title || (saved && args.p_confirm_title)) {
      await sources.updateOne({ service_id: id }, {
        $set: { source_title: args.p_source_title ?? saved?.source_title ?? data.title,
          needs_title_review: args.p_confirm_title ? false : (saved?.needs_title_review ?? false) },
        $setOnInsert: { id: randomUUID(), catalogue_key: "manual-" + id },
      }, { session, upsert: true });
    }
  }
  if (existing) await table.updateOne({ id }, { $set: { ...changed, updated_at: versionAfter(existing.updated_at) } }, { session });
  else await table.insertOne(record({ id, display_order: 0, archived_at: null, publication_status: "draft", ...changed,
    ...(definition.table === "courses" ? { syllabus_revision: 0 } : {}) }), { session });

  if (definition.table === "services") await replaceLinks(db, session, "artist_services", "service_id", id, "artist_id", "artists", args.p_artist_ids);
  if (definition.table === "artists") {
    await replaceLinks(db, session, "artist_services", "artist_id", id, "service_id", "services", args.p_service_ids);
    await replaceLinks(db, session, "course_artists", "artist_id", id, "course_id", "courses", args.p_course_ids);
  }
  if (definition.table === "courses") {
    await replaceLinks(db, session, "course_artists", "course_id", id, "artist_id", "artists", args.p_artist_ids, submitted._primary_artist_id);
  }
  await audit(db, actor, definition.table, existing ? "updated" : "created", id, session);
  return id;
}

export async function transitionContent(db: Db, session: ClientSession, actor: string, input: unknown) {
  const args = z.object({ p_id: z.uuid(), p_table: z.string(), p_expected: z.iso.datetime(), p_action: z.enum(["archive", "restore", "delete"]) }).parse(input);
  const definition = modules.find(item => item.table === args.p_table);
  if (!definition?.publishable || definition.existingOnly || definition.canArchive === false) throw missing();
  const table = db.collection(definition.table);
  const item = await table.findOne({ id: args.p_id }, { session });
  if (!item || item.updated_at !== args.p_expected) throw stale();
  if (args.p_action === "delete") {
    if (!item.archived_at) throw new CmsError("23514", "Archive the record before removing it.");
    for (const model of modules) {
      for (const field of model.fields.filter(field => field.kind === "reference" && field.reference === args.p_table)) {
        if (await db.collection(model.table).findOne({ [field.name]: item.id }, { session })) throw missing();
      }
    }
    const relationships: Record<string, [string, string][]> = {
      services: [["artist_services", "service_id"], ["booking_services", "service_id"], ["enquiries", "service_id"]],
      artists: [["artist_services", "artist_id"], ["course_artists", "artist_id"], ["bookings", "assigned_artist_id"],
        ["bookings", "preferred_artist_id"], ["artist_availability", "artist_id"], ["artist_blocked_dates", "artist_id"]],
      courses: [["course_artists", "course_id"], ["course_modules", "course_id"], ["enquiries", "course_id"]],
    };
    for (const [collection, field] of relationships[args.p_table] ?? []) {
      if (await db.collection(collection).findOne({ [field]: item.id }, { session })) throw missing();
    }
    await table.deleteOne({ id: item.id }, { session });
    if (args.p_table === "services") await db.collection("service_catalogue_sources").deleteOne({ service_id: item.id }, { session });
  } else {
    await table.updateOne({ id: item.id }, { $set: {
      publication_status: "draft", archived_at: args.p_action === "archive" ? (item.archived_at ?? timestamp()) : null,
      updated_at: versionAfter(item.updated_at),
    } }, { session });
  }
  await audit(db, actor, definition.table, args.p_action, item.id, session);
  return null;
}

export async function updateMediaRecord(db: Db, session: ClientSession, actor: string, input: unknown) {
  const args = z.object({ p_path: z.string().regex(/^[0-9a-f-]{36}\/[0-9a-f-]{36}\.(jpg|png|webp|avif|mp4|webm)$/),
    p_title: z.string().trim().min(1).max(160), p_alt: z.string().trim().max(240) }).parse(input);
  const media = await db.collection("media_assets").findOne({ path: args.p_path }, { session });
  if (!media) throw missing();
  await db.collection("media_assets").updateOne({ path: args.p_path }, { $set: { title: args.p_title, alt_text: args.p_alt, updated_at: timestamp() } }, { session });
  await audit(db, actor, "media_assets", "updated", args.p_path, session);
  return null;
}

export async function saveSyllabus(db: Db, session: ClientSession, actor: string, input: unknown) {
  const args = z.object({ p_course: z.uuid(), p_expected: z.number().int().nonnegative(), p_modules: syllabusSchema }).parse(input);
  const course = await db.collection("courses").findOne({ id: args.p_course, archived_at: null }, { session });
  if (!course || args.p_expected !== (course.syllabus_revision ?? 0)) throw stale();
  const modules = db.collection("course_modules");
  const topics = db.collection("course_topics");
  const old = await modules.distinct("id", { course_id: course.id }, { session });
  await topics.deleteMany({ module_id: { $in: old } }, { session });
  await modules.deleteMany({ course_id: course.id }, { session });
  for (const [order, module] of args.p_modules.entries()) {
    const id = randomUUID();
    await modules.insertOne(record({ id, course_id: course.id, title: module.title, description: module.description,
      publication_status: module.publication_status, display_order: order }), { session });
    if (module.topics.length) await topics.insertMany(module.topics.map((topic, index) => record({
      module_id: id, title: topic.title, description: topic.description, display_order: index,
    })), { session });
  }
  await db.collection("courses").updateOne({ id: course.id }, { $set: {
    syllabus_revision: args.p_expected + 1, updated_at: versionAfter(course.updated_at),
  } }, { session });
  await audit(db, actor, "course_modules", "updated", course.id, session);
  return args.p_expected + 1;
}

export async function publishedCategories(db: Db, kind: string) {
  return db.collection("categories").find({ ...published, kind }).toArray();
}
