import { ResilientImage } from "@/components/ui/resilient-image";
import { ArrowUpRight, Sparkles } from "lucide-react";
import { ButtonLink } from "@/components/ui/button";
import { Container } from "@/components/ui/container";
import { publicPages, siteName } from "@/lib/site";
import type { HomeHeroCopy, HomePhoto } from "@/types/home";

interface HeroSectionProps {
  copy: HomeHeroCopy;
  photo?: Pick<HomePhoto, "src" | "alt" | "caption">;
  mobilePhoto?: Pick<HomePhoto, "src" | "alt" | "caption">;
  businessName?: string;
  primaryLabel?: string;
  secondaryLabel?: string;
}

export function HeroSection({ copy, photo, mobilePhoto, businessName = siteName, primaryLabel = "Book Appointment", secondaryLabel = "Explore Services" }: Readonly<HeroSectionProps>) {
  const hasDistinctMobilePhoto = Boolean(mobilePhoto && (!photo || mobilePhoto.src !== photo.src));
  return (
    <section aria-labelledby="home-title" className="relative isolate overflow-hidden border-b border-line bg-linear-to-br from-background via-[#fbf2ee] to-secondary/30 before:absolute before:top-[-12rem] before:right-[-9rem] before:-z-10 before:size-[28rem] before:rounded-full before:bg-accent/15 before:blur-3xl">
      <Container className="grid items-center gap-10 py-12 sm:py-16 md:grid-cols-[minmax(0,0.94fr)_minmax(0,1.06fr)] lg:gap-16 lg:py-20 xl:py-24">
        <div className="min-w-0">
          <p className="motion-reveal mb-5 flex items-center gap-3 text-xs font-semibold tracking-[0.18em] text-action uppercase [overflow-wrap:anywhere]"><Sparkles aria-hidden="true" size={16} className="shrink-0" />{businessName}</p>
          <h1 className="motion-reveal motion-reveal-delay-1 max-w-2xl font-display text-[clamp(2.65rem,6vw,5.5rem)] leading-[1.06] tracking-[-0.045em] text-pretty text-inverse [overflow-wrap:anywhere]" id="home-title">
            {copy.headline}
          </h1>
          <p className="motion-reveal motion-reveal-delay-2 mt-5 max-w-[41ch] leading-relaxed text-muted [overflow-wrap:anywhere] sm:text-lg">{copy.description}</p>
          <div className="motion-reveal motion-reveal-delay-3 mt-7 flex flex-wrap gap-3">
            <ButtonLink href={publicPages.booking.href}>{primaryLabel}<ArrowUpRight aria-hidden="true" size={16} /></ButtonLink>
            <ButtonLink href={publicPages.services.href} variant="outline">{secondaryLabel}</ButtonLink>
          </div>
          <div className="motion-reveal motion-reveal-delay-3 mt-9 max-w-md border-l-2 border-accent pl-4">
            <p className="font-display text-xl leading-snug text-inverse">Every look begins with your story.</p>
            <p className="mt-1 text-sm leading-relaxed text-muted">Let’s create a look that feels like you, for the moments you’ll always remember.</p>
          </div>
        </div>
        <figure className="motion-hero-image mx-auto w-full min-w-0 max-w-xl md:max-w-none">
          <div className="hero-photo-frame relative aspect-[4/4.5] w-full overflow-hidden rounded-t-[36%] rounded-b-3xl border border-accent/30 bg-secondary shadow-soft ring-8 ring-surface/45 md:aspect-[5/5.2]">
            {mobilePhoto && hasDistinctMobilePhoto && <ResilientImage
              alt={mobilePhoto.alt}
              className={`hero-photo object-cover object-[center_36%]${photo ? " sm:hidden" : ""}`}
              fetchPriority="high"
              fill
              loading="eager"
              sizes="calc(100vw - 2rem)"
              src={mobilePhoto.src}
              unoptimized={mobilePhoto.src.startsWith("/api/media/")}
            />}
            {photo && <ResilientImage
              alt={photo.alt}
              className={`hero-photo object-cover object-[center_36%]${hasDistinctMobilePhoto ? " hidden sm:block" : ""}`}
              fetchPriority="high"
              fill
              loading="eager"
              sizes="(min-width: 1280px) 590px, (min-width: 768px) 49vw, (min-width: 640px) calc(100vw - 4rem), calc(100vw - 2rem)"
              src={photo.src}
              unoptimized={photo.src.startsWith("/api/media/")}
            />}
            <div aria-hidden="true" className="home-cosmetic home-cosmetic--compact absolute end-3 top-8 z-10 grid size-16 place-items-center rounded-2xl border border-white/70 bg-[#fff8f3]/90 shadow-xl backdrop-blur-sm sm:end-5 sm:size-20">
              <svg fill="none" viewBox="0 0 64 64" className="size-12 sm:size-14"><circle cx="32" cy="32" r="25" fill="#ead0cb" stroke="#884654" strokeWidth="2"/><circle cx="32" cy="32" r="18" fill="#f8eee9" stroke="#c6a15b" strokeWidth="2"/><path d="M25 35c5-11 10-11 15 0M27 39h10" stroke="#884654" strokeLinecap="round" strokeWidth="3"/><path d="m31 9 1 5m22 18h-5M10 32h5" stroke="#c6a15b" strokeLinecap="round" strokeWidth="2"/></svg>
            </div>
            <div aria-hidden="true" className="home-cosmetic home-cosmetic--brush absolute bottom-8 start-3 z-10 grid h-14 w-[4.5rem] place-items-center rounded-2xl border border-white/70 bg-white/90 shadow-xl backdrop-blur-sm sm:start-5 sm:h-16 sm:w-20">
              <svg fill="none" viewBox="0 0 96 48" className="h-9 w-16 sm:w-[4.5rem]"><path d="M19 25 69 13l5 10-51 13-4-11Z" fill="#c6a15b" stroke="#884654" strokeWidth="2"/><path d="m68 13 8-7 8-2-6 19-6 1" fill="#5c3541" stroke="#884654" strokeLinejoin="round" strokeWidth="2"/><path d="m21 25-8 2-4 4 11 5" fill="#ead0cb" stroke="#884654" strokeLinejoin="round" strokeWidth="2"/></svg>
            </div>
          </div>
          {(mobilePhoto?.caption ?? photo?.caption) && <figcaption className="mt-2 text-right text-sm text-muted">{mobilePhoto?.caption ?? photo?.caption}</figcaption>}
        </figure>
      </Container>
    </section>
  );
}
