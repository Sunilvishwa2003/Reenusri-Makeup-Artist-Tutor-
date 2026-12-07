import { ResilientImage } from "@/components/ui/resilient-image";
import { ImageIcon, Play } from "lucide-react";
import type { PortfolioRow } from "@reenusri/shared/types/gallery";

export const portfolioMediaHref = (path: string) => `/api/media/${path}`;

export function PortfolioPreviewImage({ item }: Readonly<{ item: PortfolioRow }>) {
  const isVideo = item.media_type === "video";
  const src = item.thumbnail_path ?? (isVideo ? null : item.storage_path);
  const width = item.thumbnail_path ? item.thumb_width : item.width;
  const height = item.thumbnail_path ? item.thumb_height : item.height;
  return <span className="relative block w-full overflow-hidden rounded-[inherit] bg-secondary/25" style={{ aspectRatio: width && height ? `${width} / ${height}` : "4 / 5" }}>
    {src ? <ResilientImage alt={isVideo ? "" : item.alt_text} className="object-contain motion-safe:transition-transform motion-safe:duration-300 motion-safe:group-hover:scale-[1.025]"
      fill loading="lazy" referrerPolicy="no-referrer" sizes="(min-width: 1280px) 27vw, (min-width: 1024px) 32vw, (min-width: 640px) 48vw, 96vw"
      src={portfolioMediaHref(src)} unoptimized /> :
      <span className="absolute inset-0 grid place-items-center bg-linear-to-br from-secondary/80 to-background" aria-hidden="true"><ImageIcon className="text-muted" size={36} strokeWidth={1.3} /></span>}
    {isVideo && <span className="absolute inset-0 grid place-items-center" aria-hidden="true"><span className="grid size-14 place-items-center rounded-full bg-inverse text-white shadow-md"><Play className="ms-0.5" fill="currentColor" size={22} /></span></span>}
  </span>;
}
