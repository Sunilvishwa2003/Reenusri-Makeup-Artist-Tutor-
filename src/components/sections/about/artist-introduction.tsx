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
              <div aria-hidden="true" className="about-art__compact absolute -end-5 top-8 grid size-16 place-items-center rounded-2xl border border-white/80 bg-[#fff8f3]/95 shadow-xl sm:-end-8 sm:size-20">
                <svg fill="none" viewBox="0 0 64 64" className="size-12 sm:size-14"><circle cx="32" cy="32" r="25" fill="#ead0cb" stroke="#884654" strokeWidth="2"/><circle cx="32" cy="32" r="18" fill="#f8eee9" stroke="#c6a15b" strokeWidth="2"/><path d="M25 35c5-11 10-11 15 0M27 39h10" stroke="#884654" strokeLinecap="round" strokeWidth="3"/><path d="m31 9 1 5m22 18h-5M10 32h5" stroke="#c6a15b" strokeLinecap="round" strokeWidth="2"/></svg>
              </div>
              <div aria-hidden="true" className="about-art__brush absolute -start-5 bottom-14 grid h-16 w-20 place-items-center rounded-2xl border border-white/80 bg-white/90 shadow-xl sm:-start-8 sm:h-[4.5rem] sm:w-24">
                <svg fill="none" viewBox="0 0 96 48" className="h-10 w-[4.5rem] sm:w-20"><path d="M19 25 69 13l5 10-51 13-4-11Z" fill="#c6a15b" stroke="#884654" strokeWidth="2"/><path d="m68 13 8-7 8-2-6 19-6 1" fill="#5c3541" stroke="#884654" strokeLinejoin="round" strokeWidth="2"/><path d="m21 25-8 2-4 4 11 5" fill="#ead0cb" stroke="#884654" strokeLinejoin="round" strokeWidth="2"/></svg>
              </div>
              <div aria-hidden="true" className="about-art__lipstick absolute -end-4 bottom-8 grid h-[4.5rem] w-14 place-items-center rounded-2xl border border-white/80 bg-white/90 shadow-xl sm:-end-7 sm:h-20 sm:w-16">
                <svg fill="none" viewBox="0 0 40 64" className="h-12 w-8 sm:h-14"><path d="M15 8h10v20H15z" fill="#b76e79" stroke="#884654" strokeWidth="2"/><path d="m15 8 3-5h7v5" fill="#d99b9e" stroke="#884654" strokeLinejoin="round" strokeWidth="2"/><rect x="11" y="28" width="18" height="27" rx="3" fill="#c6a15b" stroke="#884654" strokeWidth="2"/><path d="M9 55h22v5H9z" fill="#884654" stroke="#884654" strokeWidth="2"/></svg>
              </div>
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
