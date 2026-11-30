export const heroFieldLimits = { headline: 96, description: 240 } as const;

export const homeSections = {
  services: { title: "Featured services", item: "service", name: "Service name", details: "Description", label: "Category or sample label" },
  portfolio: { title: "Portfolio preview", item: "portfolio item", name: "Look title", details: "Caption", label: "Category or illustration label" },
  courses: { title: "Course highlights", item: "course", name: "Course name", details: "Description", label: "Format or sample label" },
  testimonials: { title: "Client testimonials", item: "testimonial", name: "Display name", details: "Approved quote", label: "Client or student context" },
} as const;

export const homeSectionKeys = ["services", "portfolio", "courses", "testimonials"] as const;
export type HomeSection = (typeof homeSectionKeys)[number];
export const maxHomeItems = 12;
