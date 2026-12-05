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
    <section aria-labelledby={headingId} className="bg-surface">
      <Container className={`grid items-center gap-6 py-8 sm:py-10 lg:gap-12 ${portrait ? "md:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]" : ""}`}>
        {portrait && (
          <EditorialPhoto
            className="mx-auto w-full max-w-md [perspective:1200px] [transform:rotateY(-3deg)_rotateX(1deg)] drop-shadow-xl"
            frameClassName="aspect-[4/4.5] rounded-tl-[4rem] rounded-br-[4rem] sm:rounded-tl-[5rem] sm:rounded-br-[5rem]"
            photo={portrait}
            priority
            sizes="(min-width: 1100px) 448px, (min-width: 768px) 42vw, (min-width: 520px) 448px, calc(100vw - 2rem)"
          />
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
