export interface HomeHeroCopy {
  headline: string;
  description: string;
}

export type HomePhoto = SitePhoto;

export interface BrandStrength {
  id: string;
  icon: "brush" | "heart" | "graduation" | "sparkles";
  title: string;
  description: string;
  approved: boolean;
}
import type { SitePhoto } from "@reenusri/shared/types/site";

