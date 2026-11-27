import { z } from "zod";
import { defaultHeroCopy } from "@/data/homepage";

export const heroFieldLimits = { headline: 96, description: 240 } as const;

const heroCopySchema = z.object({
  headline: z.string().trim().min(1, "Enter the homepage headline.").max(heroFieldLimits.headline),
  description: z.string().trim().min(1, "Enter the supporting description.").max(heroFieldLimits.description),
});

const imageSource = z.string().trim().max(600).refine((source) => {
  if (!source || /^\/images\/(?:[a-z0-9_-]+\/)*[a-z0-9_.-]+\.(?:avif|jpe?g|png|webp)$/i.test(source)) {
    return true;
  }
  const url = URL.parse(source);
  return /^https:\/\//i.test(source) && url?.protocol === "https:" && !url.username && !url.password;
}, "Use an HTTPS image URL or a file in /images/.");

export const homeSections = {
  services: { title: "Featured services", item: "service", name: "Service name", details: "Description", label: "Category or sample label" },
  portfolio: { title: "Portfolio preview", item: "portfolio item", name: "Look title", details: "Caption", label: "Category or illustration label" },
  courses: { title: "Course highlights", item: "course", name: "Course name", details: "Description", label: "Format or sample label" },
  testimonials: { title: "Client testimonials", item: "testimonial", name: "Display name", details: "Approved quote", label: "Client or student context" },
} as const;

export const homeSectionKeys = ["services", "portfolio", "courses", "testimonials"] as const;
export type HomeSection = (typeof homeSectionKeys)[number];
export const maxHomeItems = 12;

const homeItemSchema = z.object({
  id: z.string().min(1).max(60),
  name: z.string().trim().min(1, "Enter a name.").max(100),
  details: z.string().trim().max(600),
  label: z.string().trim().max(80),
  image: imageSource,
  imageAlt: z.string().trim().max(180),
});

function requireImageDescription(item: { image: string; imageAlt: string }, context: z.RefinementCtx) {
  if (item.image && !item.imageAlt) {
    context.addIssue({ code: "custom", path: ["imageAlt"], message: "Describe the image for visitors using assistive technology." });
  }
}

const itemWithImage = homeItemSchema.superRefine(requireImageDescription);
const testimonial = homeItemSchema.extend({
  details: z.string().trim().min(1, "Enter the approved quote.").max(600),
  rating: z.number().int().min(1).max(5).optional(),
}).superRefine(requireImageDescription);

export const homeContentSchema = z.object({
  hero: heroCopySchema.default(defaultHeroCopy),
  services: itemWithImage.array().max(maxHomeItems),
  portfolio: itemWithImage.refine((item) => Boolean(item.image), {
    path: ["image"], message: "Add an image for this portfolio item.",
  }).array().max(maxHomeItems),
  courses: itemWithImage.array().max(maxHomeItems),
  testimonials: testimonial.array().max(maxHomeItems),
}).superRefine((content, context) => {
  for (const section of homeSectionKeys) {
    const items = content[section];
    if (new Set(items.map(({ id }) => id)).size !== items.length) {
      context.addIssue({ code: "custom", path: [section], message: "The section contains duplicate items." });
    }
  }
});

export const storedHomeContentSchema = z.object({
  revision: z.string().min(1).max(60),
  content: homeContentSchema,
});

export type HomeItem = z.infer<typeof testimonial>;
export type HomeContent = z.infer<typeof homeContentSchema>;
export type StoredHomeContent = z.infer<typeof storedHomeContentSchema>;
