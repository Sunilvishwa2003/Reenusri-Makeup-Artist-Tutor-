import { z } from "zod";
import { courseLevels, trainingModes } from "@reenusri/shared/types/course";

export const courseSlug = z.string().min(1).max(120).regex(/^[a-z0-9]+(-[a-z0-9]+)*$/);
const trainingModeSchema = z.enum(Object.keys(trainingModes) as (keyof typeof trainingModes)[]);

export function parseCourseFilters(params: Record<string, unknown>) {
  const page = typeof params.page === "string" && /^\d{1,4}$/.test(params.page) ? Number(params.page) : 1;
  const q = z.string().trim().max(80).regex(/^[^\p{Cc}]*$/u).safeParse(params.q).data;
  return {
    q: q || undefined,
    level: z.enum(Object.keys(courseLevels) as (keyof typeof courseLevels)[]).safeParse(params.level).data,
    mode: trainingModeSchema.safeParse(params.mode).data,
    page: Math.min(200, Math.max(1, page)),
  };
}

export type CourseFilters = ReturnType<typeof parseCourseFilters>;

export function coursesHref(filters: CourseFilters) {
  const params = new URLSearchParams();
  if (filters.q) params.set("q", filters.q);
  if (filters.level) params.set("level", filters.level);
  if (filters.mode) params.set("mode", filters.mode);
  if (filters.page > 1) params.set("page", String(filters.page));
  return params.size ? `/courses?${params}` : "/courses";
}

export function courseEnquiryHref(slug: string, batch?: string) {
  const params = new URLSearchParams({ type: "course", course: slug });
  if (batch) params.set("batch", batch);
  return `/contact?${params}`;
}

export const courseEnquirySchema = z.object({
  request: z.uuid(),
  course: courseSlug,
  name: z.string().trim().min(1, "Enter your full name.").max(100).regex(/^[^\p{Cc}]*$/u),
  phone: z.string().trim().max(30).transform(value => value.replace(/[\s()-]/g, "")).pipe(
    z.string().regex(/^\+?[1-9]\d{7,14}$/, "Enter a valid mobile number.")),
  email: z.union([z.email().max(254), z.literal("")]),
  batch: z.union([z.uuid(), z.literal("")]),
  mode: z.union([trainingModeSchema, z.literal("")]),
  experience: z.string().trim().max(1000),
  message: z.string().trim().max(2000),
  consent: z.literal("on", { error: "Confirm that we may use your details to respond to your enquiry." }),
  website: z.literal(""),
});

const topic = z.object({ id: z.uuid().optional(), title: z.string().trim().min(1).max(400), description: z.string().trim().max(1000) });
const syllabusModule = z.object({
  id: z.uuid().optional(), title: z.string().trim().min(1).max(160), description: z.string().trim().max(2000),
  publication_status: z.enum(["draft", "published"]), topics: z.array(topic).max(50),
});
export const syllabusSchema = z.array(syllabusModule).max(30);
