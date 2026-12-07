import { serviceCategories, type FeaturedServiceDraft, type Service } from "@/types/service";

export const servicesPageContent = {
  title: "Makeup and Styling Services",
  description: "Explore makeup and styling services for your next occasion.",
};

export const provisionalServiceDefaults = {
  description: null,
  coverImage: null,
  galleryImages: [],
  inclusions: [],
  packages: [],
  faqs: [],
  durationMinutes: null,
  priceInr: null,
  priceType: "enquire",
  isFeatured: true,
  isActive: true,
  isApproved: false,
  seoTitle: null,
  seoDescription: null,
} as const;

export const serviceCatalog: readonly Service[] = [
  {
    ...provisionalServiceDefaults,
    id: "bridal",
    slug: "bridal-makeup",
    name: "Bridal Makeup",
    category: "Bridal",
    shortDescription: "Wedding-day makeup to complement your bridal styling.",
    coverImage: {
      src: "/images/home-bridal.webp",
      alt: "Illustrative bridal model in a burgundy and gold sari with jasmine in her hair",
      width: 1120,
      height: 1400,
      isIllustrative: true,
    },
    displayOrder: 1,
  },
  {
    ...provisionalServiceDefaults,
    id: "engagement",
    slug: "engagement-makeup",
    name: "Engagement Makeup",
    category: "Occasion",
    shortDescription: "Makeup for engagement celebrations and portraits.",
    coverImage: {
      src: "/images/bridal-style-study.webp",
      alt: "Illustrative model wearing bronze eye makeup and a rose silk veil",
      isIllustrative: true,
    },
    displayOrder: 2,
  },
  {
    ...provisionalServiceDefaults,
    id: "reception",
    slug: "reception-makeup",
    name: "Reception Makeup",
    category: "Occasion",
    shortDescription: "Makeup for your reception, from soft finishes to more defined evening looks.",
    displayOrder: 3,
  },
  {
    ...provisionalServiceDefaults,
    id: "party",
    slug: "party-makeup",
    name: "Party Makeup",
    category: "Occasion",
    shortDescription: "Occasion makeup for parties and celebrations.",
    coverImage: {
      src: "/images/home-editorial.webp",
      alt: "Illustrative model in plum silk with rose-brown eye makeup",
      isIllustrative: true,
    },
    displayOrder: 4,
  },
  {
    ...provisionalServiceDefaults,
    id: "saree",
    slug: "saree-draping",
    name: "Saree Draping",
    category: "Styling",
    shortDescription: "Saree draping to complement your outfit and occasion.",
    displayOrder: 5,
  },
  {
    ...provisionalServiceDefaults,
    id: "hair",
    slug: "hairstyling",
    name: "Hairstyling",
    category: "Styling",
    shortDescription: "Hairstyling to complement your makeup and overall look.",
    displayOrder: 6,
  },
];

export function toFeaturedServiceDraft(service: Service): FeaturedServiceDraft {
  return {
    id: service.id,
    name: service.name,
    details: service.shortDescription,
    label: service.isApproved ? "" : "Provisional service",
    image: service.coverImage?.src ?? "",
    imageAlt: service.coverImage?.alt ?? "",
    category: serviceCategories.find(category => category === service.category),
  };
}
