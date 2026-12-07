import { ResilientImage } from "@/components/ui/resilient-image";
import type { SitePhoto } from "@reenusri/shared/types/site";

interface EditorialPhotoProps {
  photo: Pick<SitePhoto, "src" | "alt" | "caption">;
  sizes: string;
  frameClassName: string;
  className?: string;
  priority?: boolean;
}

export function EditorialPhoto({ photo, sizes, frameClassName, className, priority = false }: Readonly<EditorialPhotoProps>) {
  return (
    <figure className={`min-w-0 max-w-full ${className ?? ""}`}>
      <div className={`relative overflow-hidden bg-secondary/40 ${frameClassName}`}>
        <ResilientImage
          alt={photo.alt}
          className="object-cover object-center"
          fetchPriority={priority ? "high" : undefined}
          fill
          loading={priority ? "eager" : "lazy"}
          referrerPolicy="no-referrer"
          sizes={sizes}
          src={photo.src}
          unoptimized={!photo.src.startsWith("/") || photo.src.startsWith("/api/media/")}
        />
      </div>
      {photo.caption && <figcaption className="mt-2 text-sm text-muted">{photo.caption}</figcaption>}
    </figure>
  );
}
