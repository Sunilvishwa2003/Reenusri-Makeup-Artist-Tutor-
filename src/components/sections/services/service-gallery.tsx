import { CardMedia } from "@/components/business/content-card";
import { Container } from "@/components/ui/container";
import { SectionHeading } from "@/components/ui/section-heading";
import { servicePhotoCaption } from "@/lib/service-catalog";
import type { ServiceImage } from "@/types/service";

export function ServiceGallery({ images }: Readonly<{ images: readonly ServiceImage[] }>) {
  if (!images.length) return null;
  return (
    <section aria-labelledby="service-gallery-title" className="border-y border-line bg-secondary/20">
      <Container className="py-14 sm:py-20">
        <SectionHeading id="service-gallery-title" title="Related portfolio images" />
        <ul className="mt-7 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {images.map((image) => (
            <li key={image.src}>
              <figure className="group">
                <CardMedia className="aspect-[4/5] rounded-2xl" hover image={image} sizes="(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw" />
                {servicePhotoCaption(image) && <figcaption className="mt-2 text-sm text-muted">{servicePhotoCaption(image)}</figcaption>}
              </figure>
            </li>
          ))}
        </ul>
      </Container>
    </section>
  );
}
