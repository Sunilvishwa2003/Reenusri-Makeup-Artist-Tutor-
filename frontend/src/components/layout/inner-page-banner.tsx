import { Breadcrumb, type BreadcrumbItem } from "@/components/ui/breadcrumb";
import { Container } from "@/components/ui/container";
import { SectionHeading } from "@/components/ui/section-heading";
import { ResilientImage } from "@/components/ui/resilient-image";

interface InnerPageBannerProps {
  title: string;
  description?: string;
  breadcrumbs: readonly BreadcrumbItem[];
  photo?: { src: string; alt: string };
}

export function InnerPageBanner({ title, description, breadcrumbs, photo }: Readonly<InnerPageBannerProps>) {
  return (
    <section aria-labelledby="page-title" className="relative isolate overflow-hidden border-b border-line bg-linear-to-br from-secondary/45 via-background to-accent/10">
      {photo && <div aria-hidden="true" className="absolute inset-0 -z-10 opacity-25">
        <ResilientImage alt="" className="motion-banner-image object-cover" fill sizes="100vw" src={photo.src} unoptimized={photo.src.startsWith("/api/media/")} />
      </div>}
      <div aria-hidden="true" className="absolute -end-24 top-1/2 -z-10 size-72 -translate-y-1/2 rounded-full bg-accent/10 blur-3xl" />
      <Container className="relative pt-4 pb-10 sm:pt-5 sm:pb-14">
        <Breadcrumb items={breadcrumbs} />
        <SectionHeading align="center" as="h1" className="motion-reveal mt-4 sm:mt-5" description={description} id="page-title" title={title} />
      </Container>
    </section>
  );
}
