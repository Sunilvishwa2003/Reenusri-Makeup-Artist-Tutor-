import type { PublicPage } from "@reenusri/shared/types/site";

export const siteName = "Reenusri Makeup Artist & Tutor";

export const publicPages = {
  about: {
    href: "/about",
    title: "About",
    description: "Reenusri’s artist and tutor profile is coming soon.",
  },
  services: {
    href: "/services",
    title: "Services",
    description: "Makeup service details and pricing are pending confirmation.",
  },
  portfolio: {
    href: "/portfolio",
    title: "Portfolio",
    description: "Approved portfolio images will be added here when available.",
  },
  courses: {
    href: "/courses",
    title: "Courses",
    description: "Makeup course formats, schedules and enrollment details are pending confirmation.",
  },
  testimonials: {
    href: "/testimonials",
    title: "Testimonials",
    description: "Client and student testimonials will appear here once approved for publication.",
  },
  contact: {
    href: "/contact",
    title: "Contact",
    description: "Contact details will be added once they are confirmed.",
  },
  booking: {
    href: "/booking",
    title: "Booking",
    description: "Booking is currently unavailable. Booking information will be added once confirmed.",
  },
} as const satisfies Record<string, PublicPage>;

export const siteNavigation = [
  { href: "/", title: "Home" },
  publicPages.about,
  publicPages.services,
  publicPages.portfolio,
  publicPages.courses,
  publicPages.testimonials,
  publicPages.booking,
  publicPages.contact,
] as const;
