import type { SitePhoto } from "@reenusri/shared/types/site";

export const serviceCategories = ["Bridal", "Occasion", "Styling"] as const;
export type ServiceCategory = (typeof serviceCategories)[number];

export interface ServiceImage extends Pick<SitePhoto, "src" | "alt" | "caption"> {
  width?: number;
  height?: number;
  isIllustrative?: boolean;
}

export interface ServicePrice {
  priceInr: number | null;
  priceType: "fixed" | "from" | "enquire";
}

export interface ServicePackage extends ServicePrice {
  id: string;
  name: string;
  description: string | null;
  inclusions: readonly string[];
  isApproved: boolean;
  durationMinutes?: number | null;
  coverImage?: ServiceImage | null;
}

export interface ServiceFaq {
  id: string;
  question: string;
  answer: string;
  isApproved: boolean;
}

export interface Service extends ServicePrice {
  id: string;
  slug: string;
  name: string;
  category: string;
  shortDescription: string;
  description: string | null;
  coverImage: ServiceImage | null;
  galleryImages: readonly ServiceImage[];
  inclusions: readonly string[];
  packages: readonly ServicePackage[];
  faqs: readonly ServiceFaq[];
  durationMinutes: number | null;
  isFeatured: boolean;
  isActive: boolean;
  isApproved: boolean;
  isBookable?: boolean;
  artists?: readonly { name: string; slug: string }[];
  displayOrder: number;
  seoTitle: string | null;
  seoDescription: string | null;
}

export interface FeaturedServiceDraft {
  id: string;
  name: string;
  details: string;
  label: string;
  image: string;
  imageAlt: string;
  category?: ServiceCategory;
}
