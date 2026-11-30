import type { Db, Document, Filter, Sort } from "mongodb";
import { adminTables, CmsError, publicTables, published } from "./database";

export const rowProjection = { _id: 0 };
const identifier = /^[a-z][a-z0-9_]{0,75}$/;
export const mediaPathPattern = /^[a-f0-9-]{36}\/[a-f0-9-]{36}(?:-preview)?\.(?:jpg|png|webp|avif|mp4|webm)$/;

export const mediaReferences = [
  ["gallery", "media_path"], ["gallery", "thumbnail_path"], ["services", "cover_path"],
  ["artists", "profile_path"], ["categories", "image_path"], ["courses", "image_path"], ["testimonials", "image_path"],
  ["homepage_sections", "image_path"], ["site_settings", "logo_path"],
] as const;

export function escapeRegex(value: string) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export async function mediaIsPublic(db: Db, path: string) {
  if (!mediaPathPattern.test(path)) return false;
  const results = await Promise.all(mediaReferences.map(([table, field]) =>
    db.collection(table).findOne({
      [field]: path, ...(table === "site_settings" ? {} : published),
      ...(table === "testimonials" ? { is_approved: true } : {}),
    }, { projection: { _id: 1 } }),
  ));
  return results.some(Boolean);
}

async function publicConstraint(db: Db, table: string): Promise<Filter<Document>> {
  if (table === "site_settings" || table === "media_assets") return {};
  if (table === "testimonials") return { ...published, is_approved: true };
  if (table === "course_batches" || table === "course_modules" || table === "course_artists" || table === "course_topics") {
    const courses = await db.collection("courses").distinct("id", published);
    if (table === "course_topics") {
      const modules = await db.collection("course_modules").distinct("id", { ...published, course_id: { $in: courses } });
      return { module_id: { $in: modules } };
    }
    return { ...(table === "course_artists" ? {} : published), course_id: { $in: courses } };
  }
  if (table === "artist_services" || table === "service_packages") {
    const services = await db.collection("services").distinct("id", published);
    return { ...(table === "service_packages" ? published : {}), service_id: { $in: services } };
  }
  return published;
}

function sqlLike(value: string, insensitive: boolean) {
  if (value.length > 240) throw new CmsError("22023", "Search value is too long.");
  // Existing queries use a literal fragment wrapped by optional SQL wildcard characters.
  const prefix = value.startsWith("%");
  const suffix = value.endsWith("%") && !value.endsWith("\\%");
  const text = value.slice(prefix ? 1 : 0, suffix ? -1 : undefined).replace(/\\([\\%_])/g, "$1");
  return new RegExp((prefix ? "" : "^") + escapeRegex(text) + (suffix ? "" : "$"), insensitive ? "i" : "");
}

function filterFor(key: string, value: string): Filter<Document> {
  if (!identifier.test(key) || value.length > 50_000) throw new CmsError("22023", "Invalid filter.");
  const split = value.indexOf(".");
  const operator = value.slice(0, split);
  const raw = value.slice(split + 1);
  const item = raw === "true" ? true : raw === "false" ? false : raw;
  switch (operator) {
    case "eq": return { [key]: item };
    case "neq": return { [key]: { $ne: item } };
    case "gt": return { [key]: { $gt: item } };
    case "gte": return { [key]: { $gte: item } };
    case "lt": return { [key]: { $lt: item } };
    case "lte": return { [key]: { $lte: item } };
    case "is": if (raw === "null") return { [key]: null }; break;
    case "not": if (raw === "is.null") return { [key]: { $ne: null } }; break;
    case "like": return { [key]: sqlLike(raw, false) };
    case "ilike": return { [key]: sqlLike(raw, true) };
    case "in": {
      if (!raw.startsWith("(") || !raw.endsWith(")")) break;
      const list = raw.slice(1, -1).split(",").filter(Boolean).map(x => x.replace(/^"|"$/g, ""));
      return { [key]: { $in: list } };
    }
  }
  throw new CmsError("22023", "Unsupported filter.");
}

export async function readRecords(db: Db, table: string, params: URLSearchParams, actor: string | null, count: boolean, head: boolean) {
  if (!(actor ? adminTables : publicTables).some(entry => entry === table)) throw new CmsError("42501", "This collection is private.", 403);
  const constraints = actor ? (table === "notifications" ? { recipient_id: actor } : table === "media_assets" ? { lifecycle_status: { $ne: "deleted" } } : {}) : await publicConstraint(db, table);
  const filters = [...params.entries()].filter(([key]) => !["select", "order", "limit", "offset"].includes(key));
  if (filters.length > 16) throw new CmsError("22023", "Too many filters.");
  const selector = { $and: [constraints, ...filters.map(([key, value]) => filterFor(key, value))] };
  const offset = Math.max(0, Math.min(150_000, Number(params.get("offset")) || 0));
  const limit = Math.max(1, Math.min(1000, Number(params.get("limit")) || 1000));
  const selection = (params.get("select") ?? "*").split(",").map(x => x.trim());
  if (selection.some(key => key !== "*" && !identifier.test(key))) throw new CmsError("22023", "Invalid field selection.");
  const sort: Sort = (params.get("order") ?? "id.asc").split(",").map(item => {
    const [key, order] = item.split(".");
    if (!identifier.test(key) || !["asc", "desc"].includes(order)) throw new CmsError("22023", "Invalid sort.");
    return [key, order === "desc" ? -1 : 1] as const;
  });
  const collection = db.collection(table);
  const publicMedia = !actor && table === "media_assets";
  let records = head ? [] : await collection.find(selector, { projection: rowProjection }).sort(sort).skip(offset).limit(limit).toArray();
  if (publicMedia) {
    const visibility = await Promise.all(records.map(item => ["deletion_pending", "deletion_failed", "deleted"].includes(item.lifecycle_status) ? false : mediaIsPublic(db, item.path)));
    records = records.filter((_, index) => visibility[index]);
  }
  const data = selection.includes("*") ? records : records.map(item =>
    Object.fromEntries(selection.map(key => [key, item[key] ?? null])),
  );
  return { data, offset, total: count && !publicMedia ? await collection.countDocuments(selector) : null };
}
