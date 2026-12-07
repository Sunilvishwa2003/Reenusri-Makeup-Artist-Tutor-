import "server-only";
import { cache } from "react";
import { getCmsImage, getCmsPublicDb } from "@/lib/cms/public-content";
import { coursesHref, courseSlug, type CourseFilters } from "@reenusri/shared/lib/validation/course";
import type { CourseModule, PublicBatch } from "@reenusri/shared/types/course";
import type { Rows } from "@reenusri/shared/types/database";

const pageSize = 12;
export type PublicCourse = Rows["courses"];
type DB = NonNullable<Awaited<ReturnType<typeof getCmsPublicDb>>>;

function activeCourses(db: DB) {
  return db.from("courses").select("*").eq("publication_status", "published").is("archived_at", null);
}

export async function getCourseDirectory(filters: CourseFilters) {
  const db = await getCmsPublicDb();
  if (!db) return { data: [], error: false, next: undefined, previous: undefined };
  let query = activeCourses(db);
  if (filters.level) query = query.eq("level", filters.level);
  if (filters.mode) query = query.eq("training_mode", filters.mode);
  if (filters.q) {
    const search = filters.q.replace(/[\\%_]/g, "\\$&");
    query = query.ilike("title", `%${search}%`);
  }
  const offset = (filters.page - 1) * pageSize;
  const { data, error } = await query.order("display_order").order("id").range(offset, offset + pageSize);
  return {
    data: (data ?? []).slice(0, pageSize),
    error: Boolean(error),
    next: data && data.length > pageSize && filters.page < 200 ? coursesHref({ ...filters, page: filters.page + 1 }) : undefined,
    previous: filters.page > 1 ? coursesHref({ ...filters, page: filters.page - 1 }) : undefined,
  };
}

export async function getFeaturedCourses(picks: readonly string[] = [], limit = 6) {
  const db = await getCmsPublicDb();
  if (!db) return [];
  let query = activeCourses(db);
  query = picks.length ? query.in("id", [...picks]) : query.eq("is_featured", true);
  return (await query.order("display_order").order("id").limit(limit)).data ?? [];
}

export const getPublicCourse = cache(async (slug: string) => {
  if (!courseSlug.safeParse(slug).success) return null;
  const db = await getCmsPublicDb();
  return db ? (await activeCourses(db).eq("slug", slug).maybeSingle()).data : null;
});

export async function getEnquiryCourses() {
  const db = await getCmsPublicDb();
  return db ? (await db.from("courses").select("id,slug,title").eq("publication_status", "published").is("archived_at", null)
    .eq("accepts_enquiries", true).order("display_order").order("title")).data ?? [] : [];
}

export async function getUpcomingBatches(ids?: readonly string[], each = 3, limit = 24): Promise<PublicBatch[]> {
  const db = await getCmsPublicDb();
  if (!db || (ids && !ids.length)) return [];
  const { data } = await db.rpc("public_course_batches", { p_courses: ids ? [...ids] : undefined, p_each: each, p_limit: limit });
  return data ?? [];
}

export async function selectCourseSyllabus(db: DB, courseId: string, published = false): Promise<{ modules: CourseModule[]; error: boolean }> {
  let query = db.from("course_modules").select("*").eq("course_id", courseId);
  if (published) query = query.eq("publication_status", "published");
  const { data: modules, error: moduleError } = await query.order("display_order").order("id");
  if (!modules?.length) return { modules: [], error: Boolean(moduleError) };
  const ids = modules.map(item => item.id);
  const topicQuery = () => db.from("course_topics").select("*").in("module_id", ids).order("display_order").order("id");
  const first = await topicQuery().range(0, 999);
  const second = first.data?.length === 1000 ? await topicQuery().range(1000, 1999) : null;
  if (first.error || second?.error) return { modules: [], error: true };
  const topics = [...first.data ?? [], ...second?.data ?? []];
  return { error: false, modules: modules.map(module => ({
    id: module.id,
    title: module.title,
    description: module.description ?? "",
    publication_status: module.publication_status,
    topics: topics.filter(topic => topic.module_id === module.id).map(topic => ({
      id: topic.id, title: topic.title, description: topic.description ?? "",
    })),
  })) };
}

export async function getCourseSyllabus(course: PublicCourse): Promise<CourseModule[]> {
  const db = await getCmsPublicDb();
  return db ? (await selectCourseSyllabus(db, course.id, true)).modules : [];
}

export async function getCourseInstructors(courseId?: string) {
  const db = await getCmsPublicDb();
  if (!db) return [];
  let query = db.from("course_artists").select("artist_id,is_primary");
  if (courseId) query = query.eq("course_id", courseId);
  const assignments = (await query.order("is_primary", { ascending: false }).order("artist_id").limit(courseId ? 100 : 50)).data ?? [];
  const ids = [...new Set(assignments.map(assignment => assignment.artist_id))];
  if (!ids.length) return [];
  const artists = (await db.from("artists").select("id,slug,title,professional_title,profile_path,biography,experience,specializations")
    .in("id", ids).eq("publication_status", "published").is("archived_at", null).order("display_order").order("id")).data ?? [];
  const primary = new Set(assignments.filter(item => item.is_primary).map(item => item.artist_id));
  const ordered = [...artists].sort((first, second) => Number(primary.has(second.id)) - Number(primary.has(first.id)));
  return Promise.all(ordered.slice(0, courseId ? 100 : 3).map(async artist => ({
    ...artist, primary: Boolean(courseId && primary.has(artist.id)),
    image: artist.profile_path ? await getCmsImage(artist.profile_path, artist.title) : undefined,
  })));
}

export async function getCourseReviews(courseId?: string) {
  const db = await getCmsPublicDb();
  if (!db) return [];
  let query = db.from("testimonials").select("id,title,quote,rating,image_path,context")
    .eq("is_approved", true).eq("publication_status", "published").is("archived_at", null);
  query = courseId ? query.eq("course_id", courseId) : query.not("course_id", "is", null);
  const { data } = await query.order("display_order").order("id").limit(6);
  return Promise.all((data ?? []).map(async review => ({
    ...review,
    image: review.image_path ? await getCmsImage(review.image_path, review.title) : undefined,
  })));
}

export async function getCourseFaqs(courseId?: string) {
  const db = await getCmsPublicDb();
  if (!db) return [];
  let query = db.from("faqs").select("id,title,answer").eq("publication_status", "published").is("archived_at", null);
  query = courseId ? query.eq("course_id", courseId) : query.eq("is_academy", true).is("course_id", null);
  const { data } = await query.order("display_order").order("id").limit(20);
  return (data ?? []).map(item => ({ id: item.id, question: item.title, answer: item.answer, isApproved: true }));
}

export async function getRelatedCourses(course: PublicCourse) {
  const db = await getCmsPublicDb();
  if (!db) return [];
  const query = () => activeCourses(db).neq("id", course.id).order("display_order").order("id");
  const relevant = course.level ? (await query().eq("level", course.level).limit(3)).data ?? [] : [];
  if (relevant.length === 3) return relevant;
  let more = query();
  for (const item of relevant) more = more.neq("id", item.id);
  return [...relevant, ...(await more.limit(3 - relevant.length)).data ?? []];
}
