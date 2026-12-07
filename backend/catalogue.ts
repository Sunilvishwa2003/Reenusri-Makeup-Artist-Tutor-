import type { Db, Document, Filter } from "mongodb";
import { z } from "zod";
import { bookingToday } from "@reenusri/shared/lib/bookings/time";
import { published, settingsId } from "./database";
import { escapeRegex } from "./queries";

export async function portfolio(db: Db, raw: unknown) {
  const slug = z.string().max(120);
  const a = z.object({ p_category: slug.optional(), p_search: z.string().max(100).optional(), p_service: slug.optional(),
    p_artist: slug.optional(), p_offset: z.number().int().min(0).max(24000).default(0), p_limit: z.number().int().min(1).max(100).default(12),
    p_featured: z.boolean().optional(), p_images: z.boolean().optional(), p_ids: z.array(z.uuid()).max(1000).optional(),
    p_training: z.boolean().optional(), p_service_id: z.uuid().optional(), p_artist_id: z.uuid().optional(),
  }).parse(raw);
  const [categories, services, artists] = await Promise.all([
    db.collection("categories").find({ ...published, kind: "gallery" }).toArray(),
    db.collection("services").find(published).project({ id: 1, title: 1, slug: 1, is_bookable: 1 }).toArray(),
    db.collection("artists").find(published).project({ id: 1, title: 1, slug: 1 }).toArray(),
  ]);
  const category = a.p_category ? categories.find(item => item.slug === a.p_category) : null;
  const service = a.p_service ? services.find(item => item.slug === a.p_service) : null;
  const artist = a.p_artist ? artists.find(item => item.slug === a.p_artist) : null;
  if ((a.p_category && !category) || (a.p_service && !service) || (a.p_artist && !artist)) return [];
  const filter = {
    ...published, media_path: { $type: "string" }, ...(category ? { category_id: category.id } : {}),
    ...(service || a.p_service_id ? { service_id: service?.id ?? a.p_service_id } : {}),
    ...(artist || a.p_artist_id ? { artist_id: artist?.id ?? a.p_artist_id } : {}),
    ...(a.p_ids ? { id: { $in: a.p_ids } } : {}),
    ...(a.p_featured ? { is_featured: true } : {}), ...(a.p_images ? { media_type: "image" } : {}),
  };
  const clauses: Filter<Document>[] = [filter];
  const trainingIds = categories.filter(item => item.slug.endsWith("makeup-training")).map(item => item.id);
  if (a.p_training) clauses.push({ $or: [{ course_id: { $type: "string" } }, { category_id: { $in: trainingIds } }] });
  if (a.p_search) {
    const search = new RegExp(escapeRegex(a.p_search), "i");
    clauses.push({ $or: [{ title: search }, { description: search }, { alt_text: search },
      { service_id: { $in: services.filter(item => search.test(item.title)).map(item => item.id) } },
      { artist_id: { $in: artists.filter(item => search.test(item.title)).map(item => item.id) } },
    ] });
  }
  const entries = await db.collection("gallery").find({ $and: clauses }).sort({ display_order: 1, id: 1 }).skip(a.p_offset).limit(a.p_limit).toArray();
  const paths = entries.flatMap(item => [item.media_path, item.thumbnail_path].filter(Boolean));
  const assets = await db.collection("media_assets").find({ path: { $in: paths } }).toArray();
  const byPath = new Map(assets.map(asset => [asset.path, asset]));
  return entries.filter(item => byPath.has(item.media_path)).map(item => {
    const image = byPath.get(item.media_path);
    const thumb = byPath.get(item.thumbnail_path);
    const relatedService = services.find(service => service.id === item.service_id);
    const relatedArtist = artists.find(artist => artist.id === item.artist_id);
    return { id: item.id, slug: item.slug, title: item.title, description: item.description ?? null, alt_text: item.alt_text ?? item.title,
      media_type: item.media_type, storage_path: item.media_path, thumbnail_path: thumb ? item.thumbnail_path : null,
      width: image?.width ?? null, height: image?.height ?? null, thumb_width: thumb?.width ?? null, thumb_height: thumb?.height ?? null,
      category_title: categories.find(category => category.id === item.category_id)?.title ?? null,
      service_title: relatedService?.title ?? null, service_slug: relatedService?.slug ?? null, service_bookable: relatedService?.is_bookable === true,
      artist_title: relatedArtist?.title ?? null, artist_slug: relatedArtist?.slug ?? null };
  });
}

export async function courseBatches(db: Db, input: unknown) {
  const a = z.object({ p_courses: z.array(z.uuid()).max(1000).optional(), p_each: z.number().int().min(1).max(100).default(3),
    p_limit: z.number().int().min(1).max(1000).default(36) }).parse(input);
  const settings = await db.collection("site_settings").findOne({ id: settingsId });
  const today = bookingToday(settings?.booking_timezone ?? "Asia/Kolkata");
  const courses = await db.collection("courses").find({ ...published, ...(a.p_courses ? { id: { $in: a.p_courses } } : {}) }).toArray();
  const byId = new Map(courses.map(course => [course.id, course]));
  const batches = await db.collection("course_batches").find({ ...published, course_id: { $in: [...byId.keys()] },
    admission_status: { $in: ["upcoming", "open", "closed"] }, $or: [{ start_date: { $gte: today } }, { end_date: { $gte: today } }],
  }).sort({ start_date: 1, id: 1 }).limit(1000).toArray();
  const seen = new Map<string, number>();
  const selected = batches.filter(item => {
    const count = seen.get(item.course_id) ?? 0;
    seen.set(item.course_id, count + 1);
    return count < a.p_each;
  }).slice(0, a.p_limit);
  return Promise.all(selected.map(async item => {
    const course = byId.get(item.course_id)!;
    const occupied = await db.collection("course_admissions").countDocuments({ batch_id: item.id });
    const seats = item.capacity == null ? null : Math.max(0, item.capacity - occupied);
    return { id: item.id, course_id: item.course_id, course_title: course.title, course_slug: course.slug, title: item.title,
      start_date: item.start_date, end_date: item.end_date ?? null, schedule: item.schedule ?? null,
      training_mode: item.training_mode ?? course.training_mode ?? null, training_location: item.training_location ?? null,
      admission_status: item.admission_status, available_seats: seats,
      can_enquire: course.accepts_enquiries === true && item.admission_status === "open" && (seats === null || seats > 0) };
  }));
}
