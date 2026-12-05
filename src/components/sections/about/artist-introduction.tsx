import { Badge } from "@/components/ui/badge";
import { ButtonLink } from "@/components/ui/button";
import { Container } from "@/components/ui/container";
import { EditorialPhoto } from "@/components/ui/editorial-photo";
import { SectionHeading } from "@/components/ui/section-heading";
import { publicPages } from "@/lib/site";
import type { ArtistProfile } from "@/types/about";
import type { SitePhoto } from "@/types/site";

interface ArtistIntroductionProps {
  profile: Omit<ArtistProfile, "portrait"> & { portrait?: Pick<SitePhoto, "src" | "alt" | "caption"> };
  headingId?: string;
  bookingHref?: string;
}

export function ArtistIntroduction({ profile, headingId = "artist-name", bookingHref = publicPages.booking.href }: Readonly<ArtistIntroductionProps>) {
  const { name, professionalTitle, biography, introduction, biographyApproved, portrait } = profile;
  return (
    <section aria-labelledby={headingId} className="relative isolate overflow-hidden bg-linear-to-br from-[#fff8f3] via-white to-[#f2dfd8]">
      <Container className={`grid items-center gap-8 py-12 sm:py-16 lg:gap-16 ${portrait ? "md:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]" : ""}`}>
        {portrait && (
          <div className="about-art relative mx-auto w-full max-w-md [perspective:1200px]">
            <div aria-hidden="true" className="about-art__halo absolute inset-[8%] rounded-full bg-[#d7a5a0]/35 blur-2xl" />
            <div className="about-art__frame relative rounded-[2rem] border border-white/80 bg-white/60 p-3 shadow-[0_30px_70px_-35px_rgba(75,35,48,.55)]">
              <EditorialPhoto className="w-full" frameClassName="aspect-[4/4.5] rounded-[1.5rem]" photo={portrait} priority sizes="(min-width: 1100px) 448px, (min-width: 768px) 42vw, (min-width: 520px) 448px, calc(100vw - 2rem)" />
              <div aria-hidden="true" className="absolute -end-4 top-10 grid size-14 place-items-center rounded-2xl border border-white/80 bg-[#fff8f3]/90 text-xl shadow-lg sm:-end-7 sm:size-16">✦</div>
              <div aria-hidden="true" className="absolute -start-4 bottom-10 h-12 w-24 rounded-2xl border border-white/80 bg-white/80 shadow-lg sm:-start-7 sm:h-14 sm:w-28" />
            </div>
          </div>
        )}
        <div className="min-w-0 [overflow-wrap:anywhere]">
          <SectionHeading eyebrow={professionalTitle || undefined} id={headingId} title={name} />
          {(biography || introduction) && (
            <div className="mt-5 max-w-lg space-y-4 leading-relaxed text-muted sm:text-lg">
              {biography && <p>{biography}</p>}
              {introduction && <p>{introduction}</p>}
            </div>
          )}
          {!biographyApproved && <Badge className="mt-4" tone="rose">Biography pending approval</Badge>}
          <div className="mt-6">
            <ButtonLink href={bookingHref}>Book Appointment</ButtonLink>
          </div>
        </div>
      </Container>
    </section>
  );
}
