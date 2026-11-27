import type { HomeContent } from "@/lib/validation/home-content";
import type { BrandStrength, HomeHeroCopy, HomePhoto } from "@/types/home";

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
    caption: "Illustrative bridal image",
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
  services: [
    { id: "bridal", name: "Bridal Makeup", label: "Provisional service", details: "Wedding-day makeup to complement your bridal styling.", image: "", imageAlt: "" },
    { id: "engagement", name: "Engagement Makeup", label: "Provisional service", details: "Makeup for engagement celebrations and portraits.", image: "", imageAlt: "" },
    { id: "reception", name: "Reception Makeup", label: "Provisional service", details: "Makeup for your reception, from soft finishes to more defined evening looks.", image: "", imageAlt: "" },
    { id: "party", name: "Party Makeup", label: "Provisional service", details: "Occasion makeup for parties and celebrations.", image: "", imageAlt: "" },
    { id: "saree", name: "Saree Draping", label: "Provisional service", details: "Saree draping to complement your outfit and occasion.", image: "", imageAlt: "" },
    { id: "hair", name: "Hairstyling", label: "Provisional service", details: "Hairstyling to complement your makeup and overall look.", image: "", imageAlt: "" },
  ],
  portfolio: [
    { id: "rose-veil", name: "The rose veil", label: "Illustrative style study", details: "Bronze eye makeup and a muted rose lip, framed by embroidered silk.", image: "/images/bridal-style-study.webp", imageAlt: "Illustrative portrait of a model wearing bronze eye makeup and a rose silk veil" },
    { id: "plum-evening", name: "Evening in plum", label: "Illustrative style study", details: "Softly defined eyes and a berry lip with plum silk.", image: "/images/home-editorial.webp", imageAlt: "Illustrative portrait of a model in plum silk with rose-brown eye makeup" },
  ],
  courses: [
    { id: "beginner", name: "Beginner Makeup Course", label: "Provisional course", details: "An introductory option for learners who are new to makeup.", image: "", imageAlt: "" },
    { id: "professional", name: "Professional Makeup Course", label: "Provisional course", details: "A training option for learners interested in professional makeup artistry.", image: "", imageAlt: "" },
    { id: "self-makeup", name: "Self-Makeup Workshop", label: "Provisional course", details: "A workshop option for learners who want to feel more comfortable doing their own makeup.", image: "", imageAlt: "" },
  ],
  testimonials: [],
};
