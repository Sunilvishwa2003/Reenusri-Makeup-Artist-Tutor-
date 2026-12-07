import { PortfolioCard } from "@/components/business/portfolio-card";
import { Container } from "@/components/ui/container";
import { SectionHeading } from "@/components/ui/section-heading";
import type { StudioGalleryItem } from "@/types/about";
import type { SitePhoto } from "@reenusri/shared/types/site";

interface BehindTheScenesProps {
  items: readonly (Omit<StudioGalleryItem, "photo"> & { photo: Pick<SitePhoto, "src" | "alt" | "caption"> })[];
}

export function BehindTheScenes({ items }: Readonly<BehindTheScenesProps>) {
  const approved = items.filter((item) => item.approved);
  if (!approved.length) return null;

  return (
    <section aria-labelledby="studio-gallery-title" className="bg-background">
      <Container className="py-14 sm:py-20">
        <SectionHeading id="studio-gallery-title" title="Behind the scenes" />
        <ul className="mt-7 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {approved.map(({ id, title, category, description, photo }) => (
            <PortfolioCard as="li" description={description ?? photo.caption} image={photo} key={id} metadata={category} title={title} />
          ))}
        </ul>
      </Container>
    </section>
  );
}
