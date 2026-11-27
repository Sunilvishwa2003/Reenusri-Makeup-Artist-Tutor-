import Image from "next/image";
import { ButtonLink } from "@/components/ui/button";
import { Container } from "@/components/ui/container";
import { publicPages, siteName } from "@/lib/site";
import type { HomeHeroCopy, HomePhoto } from "@/types/home";

interface HeroSectionProps {
  copy: HomeHeroCopy;
  photo: HomePhoto;
}

export function HeroSection({ copy, photo }: Readonly<HeroSectionProps>) {
  return (
    <section aria-labelledby="home-title" className="border-b border-line bg-secondary/20">
      <Container className="grid items-center gap-9 py-10 sm:py-14 md:grid-cols-[minmax(0,0.94fr)_minmax(0,1.06fr)] lg:gap-16">
        <div className="min-w-0">
          <p className="mb-5 text-sm font-semibold tracking-wider text-action uppercase">{siteName}</p>
          <h1 className="max-w-2xl font-display text-[clamp(2.65rem,6vw,5.5rem)] leading-[1.06] tracking-[-0.045em] text-pretty text-inverse [overflow-wrap:anywhere]" id="home-title">
            {copy.headline}
          </h1>
          <p className="mt-5 max-w-[41ch] leading-relaxed text-muted [overflow-wrap:anywhere] sm:text-lg">{copy.description}</p>
          <div className="mt-7 flex flex-wrap gap-3">
            <ButtonLink href={publicPages.booking.href}>Book Appointment</ButtonLink>
            <ButtonLink href={publicPages.services.href} variant="outline">Explore Services</ButtonLink>
          </div>
        </div>
        <figure className="min-w-0">
          <div className="relative aspect-[4/4.5] overflow-hidden rounded-t-[36%] rounded-b-3xl bg-secondary md:aspect-[5/5.2]">
            <Image
              alt={photo.alt}
              className="object-cover object-[center_36%]"
              fetchPriority="high"
              fill
              loading="eager"
              sizes="(min-width: 1280px) 590px, (min-width: 768px) 49vw, (min-width: 640px) calc(100vw - 4rem), calc(100vw - 2rem)"
              src={photo.src}
            />
          </div>
          {photo.caption && <figcaption className="mt-2 text-right text-sm text-muted">{photo.caption}</figcaption>}
        </figure>
      </Container>
    </section>
  );
}
