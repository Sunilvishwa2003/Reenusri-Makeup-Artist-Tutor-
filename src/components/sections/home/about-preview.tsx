import { ResilientImage } from "@/components/ui/resilient-image";
import { Badge } from "@/components/ui/badge";
import { ButtonLink } from "@/components/ui/button";
import { Container } from "@/components/ui/container";
import { SectionHeading } from "@/components/ui/section-heading";
import { publicPages } from "@/lib/site";
import type { HomePhoto } from "@/types/home";

interface AboutPreviewProps {
  name: string;
  introduction: string;
  photo?: Pick<HomePhoto, "src" | "alt" | "caption">;
  isProvisional: boolean;
  title?: string;
  actionLabel?: string;
}

export function AboutPreview({ name, introduction, photo, isProvisional, title = `Meet ${name}`, actionLabel = "Know More" }: Readonly<AboutPreviewProps>) {
  return (
    <section aria-labelledby="about-home" className="border-b border-line bg-surface">
      <Container className={`grid items-center gap-8 py-14 sm:py-20 ${photo ? "md:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)] lg:gap-16" : ""}`} width="standard">
        <div className="motion-reveal min-w-0 md:order-2">
          <SectionHeading description={introduction || undefined} id="about-home" title={title} />
          {isProvisional && <Badge className="mt-4" tone="neutral">Biography pending approval</Badge>}
          <div className="mt-6">
            <ButtonLink href={publicPages.about.href} variant="outline">{actionLabel}</ButtonLink>
          </div>
        </div>
        {photo && <figure className="motion-reveal motion-reveal-delay-1 mx-auto w-full max-w-sm">
          <div className="relative aspect-[4/4.5] overflow-hidden rounded-tl-[4rem] rounded-br-[4rem] bg-secondary/40">
            <ResilientImage
              alt={photo.alt}
              className="object-cover object-[center_36%]"
              fill
              sizes="(min-width: 640px) 384px, calc(100vw - 2rem)"
              src={photo.src}
              unoptimized={photo.src.startsWith("/api/media/")}
            />
          </div>
          {photo.caption && <figcaption className="mt-2 text-sm text-muted">{photo.caption}</figcaption>}
        </figure>}
      </Container>
    </section>
  );
}
