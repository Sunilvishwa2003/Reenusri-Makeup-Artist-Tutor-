export type GalleryMediaType = "image" | "video";

export interface PortfolioRow {
  id: string;
  slug: string;
  title: string;
  description: string | null;
  alt_text: string;
  media_type: GalleryMediaType;
  storage_path: string;
  thumbnail_path: string | null;
  width: number | null;
  height: number | null;
  thumb_width: number | null;
  thumb_height: number | null;
  category_title: string | null;
  service_title: string | null;
  service_slug: string | null;
  service_bookable: boolean;
  artist_title: string | null;
  artist_slug: string | null;
}

export interface PortfolioFilters {
  category?: string;
  q?: string;
  service?: string;
  artist?: string;
  page: number;
}

export interface PortfolioPageResult {
  items: PortfolioRow[];
  hasMore: boolean;
  failed: boolean;
}
