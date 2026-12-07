import type { HomeContent } from "@/lib/validation/home-content";
import type { BrandStrength, HomeHeroCopy, HomePhoto } from "@/types/home";
import { serviceCatalog, toFeaturedServiceDraft } from "@/data/services";

export const defaultHeroCopy: HomeHeroCopy = {
  headline: "Makeup for moments that matter",
  description: "Explore bridal and occasion makeup, or take the next step in learning makeup artistry.",
};

interface HomepageConfig {
  heroPhoto: HomePhoto;
  about: {
    name: string;
    introduction: string;
    photo: HomePhoto;
    isProvisional: boolean;
  };
  trainingPhoto: HomePhoto;
  strengths: readonly BrandStrength[];
  booking: { headline: string; description: string };
  seo: { title: string; description: string };
}

export const homepageConfig: HomepageConfig = {
  heroPhoto: {
    src: "/images/home-bridal.webp",
    alt: "Illustrative bridal model in a burgundy and gold sari with jasmine in her hair",
    width: 1120,
    height: 1400,
  },
  about: {
    name: "Reenusri",
    introduction: "Reenusri is a makeup artist and tutor. Explore the makeup services and training she plans to share here.",
    isProvisional: true,
    photo: {
      src: "/images/artist-portrait-placeholder.webp",
      alt: "Illustrative portrait of a makeup artist standing beside a workstation",
      width: 800,
      height: 1000,
      caption: "Artist portrait placeholder",
    },
  },
  trainingPhoto: {
    src: "/images/makeup-still-life.webp",
    alt: "Makeup brushes, a compact and lipstick arranged on fabric",
    width: 1448,
    height: 1086,
  },
  strengths: [],
  booking: {
    headline: "Let’s plan your look",
    description: "Getting ready for a wedding or celebration? Find booking information for your occasion.",
  },
  seo: {
    title: "Bridal Makeup & Makeup Training",
    description: "Explore Reenusri’s bridal and occasion makeup, portfolio previews, makeup training options, and booking information.",
  },
};

export const defaultHomeContent: HomeContent = {
  hero: defaultHeroCopy,
  services: serviceCatalog.filter(({ isFeatured }) => isFeatured).map(toFeaturedServiceDraft),
  portfolio: [],
  courses: [],
  testimonials: [],
};
