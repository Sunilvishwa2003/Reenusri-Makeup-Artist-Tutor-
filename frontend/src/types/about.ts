import type { SitePhoto } from "@reenusri/shared/types/site";

export interface ArtistProfile {
  name: string;
  professionalTitle: string;
  biography?: string;
  introduction?: string;
  biographyApproved: boolean;
  portrait?: SitePhoto;
  portraitApproved: boolean;
}

export interface CareerMilestone {
  id: string;
  dateLabel: string;
  dateTime?: string;
  title: string;
  description: string;
  photo?: SitePhoto;
  approved: boolean;
}

export interface PurposeStatement {
  kind: "vision" | "mission";
  text: string;
  icon?: "eye" | "target";
  approved: boolean;
}

export interface ExpertiseCategory {
  id: string;
  title: string;
  icon: "brush" | "heart" | "sparkles" | "camera" | "scissors" | "layers" | "training";
  approved: boolean;
}

export interface Credential {
  id: string;
  title: string;
  certificate?: string;
  organization: string;
  year?: number;
  photo?: SitePhoto;
  verified: boolean;
}

export interface TutorProfile {
  introduction: string;
  photo?: SitePhoto;
}

export interface StudioGalleryItem {
  id: string;
  title: string;
  category: "Studio" | "Makeup preparation" | "Training session" | "Professional work";
  description?: string;
  photo: SitePhoto;
  approved: boolean;
}

export interface AboutContent {
  bannerDescription: string;
  metaDescription: string;
  artist: ArtistProfile;
  journey: readonly CareerMilestone[];
  purpose: readonly PurposeStatement[];
  expertise: readonly ExpertiseCategory[];
  credentials: readonly Credential[];
  tutor: TutorProfile;
  gallery: readonly StudioGalleryItem[];
  booking: { headline: string; description: string };
}
