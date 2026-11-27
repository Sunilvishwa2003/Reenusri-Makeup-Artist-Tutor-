import Image from "next/image";
import type { SitePhoto } from "@/types/site";

interface EditorialPhotoProps {
  photo: SitePhoto;
  sizes: string;
  frameClassName: string;
  className?: string;
  priority?: boolean;
}

export function EditorialPhoto({ photo, sizes, frameClassName, className, priority = false }: Readonly<EditorialPhotoProps>) {
  return (
    <figure className={className}>
      <div className={`relative overflow-hidden bg-secondary/40 ${frameClassName}`}>
        <Image
          alt={photo.alt}
          className="object-cover object-center"
          fetchPriority={priority ? "high" : undefined}
          fill
          loading={priority ? "eager" : "lazy"}
          referrerPolicy="no-referrer"
          sizes={sizes}
          src={photo.src}
          unoptimized={!photo.src.startsWith("/")}
        />
      </div>
      {photo.caption && <figcaption className="mt-2 text-sm text-muted">{photo.caption}</figcaption>}
    </figure>
  );
}
