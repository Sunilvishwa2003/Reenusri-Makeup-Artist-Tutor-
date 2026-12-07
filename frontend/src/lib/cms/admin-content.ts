import "server-only";
import type { Rows } from "@reenusri/shared/types/database";
import type { MongoCmsClient } from "@/lib/mongo-cms";
import type { CmsField, CmsModule, CmsRecord } from "@reenusri/shared/lib/cms/modules";
import { uuid } from "@reenusri/shared/lib/validation/cms";
import { courseLevels } from "@reenusri/shared/types/course";
import { enquiryTypes } from "@reenusri/shared/types/booking";

type DB = MongoCmsClient;
export type AdminSearch = Record<string, string | string[] | undefined>;
export interface CmsOption { value: string; label: string; mime?: string }

export const cmsPageSize = 15;

export function searchParam(search: AdminSearch, key: string) {
  const value = search[key];
  return typeof value === "string" ? value : "";
}

export async function listCmsRecords(db: DB, module: CmsModule, search: AdminSearch) {
  const keyword = searchParam(search, "q").trim().slice(0, 100);
  const status = searchParam(search, "status");
  const sort = searchParam(search, "sort");
  const rawType = searchParam(search, "type");
  const mediaType = module.table === "gallery" && (rawType === "image" || rawType === "video") ? rawType : "";
  const rawLevel = searchParam(search, "level");
  const level = module.table === "courses" && Object.hasOwn(courseLevels, rawLevel) ? rawLevel : "";
  const course = ["course_batches", "enquiries"].includes(module.table) ? uuid.safeParse(searchParam(search, "course")).data ?? "" : "";
  const batch = module.table === "enquiries" ? uuid.safeParse(searchParam(search, "batch")).data ?? "" : "";
  const rawEnquiryType = searchParam(search, "enquiry_type");
  const enquiryType = module.table === "enquiries" && Object.hasOwn(enquiryTypes, rawEnquiryType) ? rawEnquiryType : "";
  const service = module.table === "enquiries" ? uuid.safeParse(searchParam(search, "service")).data ?? "" : "";
  const selected = uuid.safeParse(searchParam(search, "category"));
  const page = Math.max(1, Math.min(10000, Number.parseInt(searchParam(search, "page"), 10) || 1));
  let query = db.from(module.table).select("*", { count: "exact" });
  const name = module.customerQueue ? "customer_name" : "title";
  if (keyword) {
    const field = module.table === "enquiries" && /^(COURSE|ENQ)-/i.test(keyword) ? "reference"
      : module.table === "enquiries" && /^\+?\d+$/.test(keyword) ? "customer_phone" : name;
    query = query.ilike(field, "%" + keyword.replace(/[\\%_]/g, "\\$&") + "%");
  }
  if (module.categoryFilter && selected.success) query = query.filter("category_id", "eq", selected.data);
  if (mediaType) query = query.filter("media_type", "eq", mediaType);
  if (level) query = query.filter("level", "eq", level);
  if (course) query = query.filter("course_id", "eq", course);
  if (batch) query = query.filter("batch_id", "eq", batch);
  if (enquiryType) query = query.filter("enquiry_type", "eq", enquiryType);
  if (service) query = query.filter("service_id", "eq", service);

  if (module.publishable) {
    query = status === "archived" ? query.not("archived_at", "is", null) : query.is("archived_at", null);
    if (status === "draft" || status === "published") query = query.filter("publication_status", "eq", status);
  } else if (module.customerQueue && module.fields[0].options?.some(option => option.value === status)) {
    query = query.filter("status", "eq", status);
  }

  if (sort === "name") query = query.order(name);
  else if (sort === "recent" || module.customerQueue) query = query.order("created_at", { ascending: false });
  else query = query.order("display_order");
  const result = await query.order("id").range((page - 1) * cmsPageSize, page * cmsPageSize - 1);
  return {
    rows: (result.data ?? []) as unknown as CmsRecord[], count: result.count ?? 0, error: Boolean(result.error),
    page, keyword, status, sort, mediaType, level, course, batch, enquiryType, service, category: selected.success ? selected.data : "",
  };
}

export async function getCmsRecord(db: DB, module: CmsModule, id: string) {
  const { data, error } = await db.from(module.table).select("*").eq("id", id).maybeSingle();
  return { record: data as unknown as CmsRecord | null, error: Boolean(error) };
}

export async function categoryOptions(db: DB, kind: "service" | "gallery") {
  const result = await db.from("categories").select("id, title, archived_at").eq("kind", kind).order("title");
  return { options: (result.data ?? []).map(({ id, title, archived_at }) => ({ value: id, label: archived_at ? `${title} (archived)` : title })), error: Boolean(result.error) };
}

async function fieldOptions(db: DB, field: CmsField, current: unknown, record?: CmsRecord) {
  if (field.kind === "image" || field.kind === "media") {
    let query = db.from("media_assets").select("path, title, mime_type, lifecycle_status");
    if (field.kind === "image") query = query.like("mime_type", "image/%");
    const result = await query.order("created_at", { ascending: false }).limit(300);
    const options = (result.data ?? []).filter(row => !["deletion_pending", "deletion_failed", "deleted"].includes(row.lifecycle_status ?? "active"))
      .map(row => ({ value: row.path, label: row.title, mime: row.mime_type }));
    if (typeof current === "string" && !options.some(option => option.value === current)) {
      const existing = await db.from("media_assets").select("path,title,mime_type").eq("path", current).maybeSingle();
      if (existing.data) options.push({ value: existing.data.path, label: existing.data.title, mime: existing.data.mime_type });
      if (existing.error) return { options, error: true };
    }
    return { options, error: Boolean(result.error) };
  }
  if (field.categoryKind) return categoryOptions(db, field.categoryKind);
  if (field.reference) {
    let query = db.from(field.reference).select("id,title,archived_at");
    if (field.reference === "course_batches" && typeof record?.course_id === "string") query = query.filter("course_id", "eq", record.course_id);
    const result = await query.order("title").limit(1000);
    return { options: (result.data ?? []).map(({ id, title, archived_at }) => ({ value: id, label: archived_at ? `${title} (archived)` : title })), error: Boolean(result.error) };
  }
  return { options: field.options ?? [], error: false };
}

export async function loadCmsForm(db: DB, module: CmsModule, fields: readonly CmsField[], record?: CmsRecord) {
  const id = record?.id;
  const [options, source, artistServices, courseArtists, gallery] = await Promise.all([
    Promise.all(fields.map(async field => [field.name, await fieldOptions(db, field, record?.[field.name], record)] as const)),
    id && module.table === "services" ? db.from("service_catalogue_sources").select("*").eq("service_id", id).maybeSingle() : null,
    id && (module.table === "services" || module.table === "artists")
      ? db.from("artist_services").select("artist_id,service_id").eq(module.table === "services" ? "service_id" : "artist_id", id) : null,
    id && (module.table === "courses" || module.table === "artists")
      ? db.from("course_artists").select("artist_id,course_id,is_primary").eq(module.table === "courses" ? "course_id" : "artist_id", id) : null,
    id && (module.table === "services" || module.table === "artists")
      ? db.from("gallery").select("id,title").eq(module.table === "services" ? "service_id" : "artist_id", id).is("archived_at", null).order("display_order") : null,
  ]);
  const values: Record<string, unknown> = { ...record };
  if (module.table === "services") values._artist_ids = artistServices?.data?.map(row => row.artist_id) ?? [];
  if (module.table === "artists") {
    values._service_ids = artistServices?.data?.map(row => row.service_id) ?? [];
    values._course_ids = courseArtists?.data?.map(row => row.course_id) ?? [];
  }
  if (module.table === "courses") {
    values._artist_ids = courseArtists?.data?.map(row => row.artist_id) ?? [];
    values._primary_artist_id = courseArtists?.data?.find(row => row.is_primary)?.artist_id;
  }
  return {
    values,
    options: Object.fromEntries(options.map(([name, result]) => [name, result.options])) as Record<string, readonly CmsOption[]>,
    source: source?.data as Rows["service_catalogue_sources"] | null | undefined,
    gallery: gallery?.data ?? [],
    error: options.some(([, result]) => result.error) || Boolean(source?.error || artistServices?.error || courseArtists?.error || gallery?.error),
  };
}
