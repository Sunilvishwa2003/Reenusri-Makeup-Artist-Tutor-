import { ArtistIntroduction } from "@/components/sections/about/artist-introduction";
import { TutorSection } from "@/components/sections/about/tutor-section";
import { BehindTheScenes } from "@/components/sections/about/behind-the-scenes";
import { Container } from "@/components/ui/container";
import { EmptyState } from "@/components/ui/empty-state";
import { getCmsArtists, getCmsAssets, getCmsCourses, publicHttpsLink, publicImage, toCmsCourseCard } from "@/lib/cms/public-content";
import { getPortfolioPreview } from "@/lib/gallery/queries";
import { cmsMediaHref } from "@/lib/cms/cloudinary-media-response";
import { RelatedPortfolio } from "@/components/sections/portfolio/related-portfolio";

export async function CmsAbout() {
  const [artists, courses, gallery] = await Promise.all([
    getCmsArtists(), getCmsCourses(), getPortfolioPreview({ p_category: "gallery-behind-the-scenes", p_images: true, p_limit: 6 }),
  ]);
  const assets = await getCmsAssets([...artists.map(item => item.profile_path), ...courses.slice(0, 3).map(item => item.image_path)]
    .filter((path): path is string => Boolean(path)));
  const behind = gallery.map(item => ({ id: item.id, title: item.title, category: "Studio" as const,
    photo: { src: cmsMediaHref(item.thumbnail_path ?? item.storage_path), alt: item.alt_text }, description: item.description ?? undefined, approved: true }));

  return <>
    {!artists.length ? <Container className="py-12"><EmptyState title="Artist profile coming soon" description="Published profiles will appear here." /></Container> : artists.map(artist => {
      const credentials = [
        ["Specializations", artist.specializations ?? []], ["Certifications", artist.certifications ?? []], ["Achievements", artist.achievements ?? []],
      ] as const;
      const social = [
        ["Instagram", publicHttpsLink(artist.instagram_url)], ["Facebook", publicHttpsLink(artist.facebook_url)], ["YouTube", publicHttpsLink(artist.youtube_url)],
      ] as const;
      return <div id={`artist-${artist.slug}`} key={artist.id}>
        <ArtistIntroduction bookingHref={"/booking?" + new URLSearchParams({ artist: artist.slug })} headingId={`artist-name-${artist.slug}`} profile={{
          name: artist.title, professionalTitle: artist.professional_title ?? "", biography: artist.biography ?? undefined,
          introduction: artist.experience ?? "", biographyApproved: true, portraitApproved: Boolean(artist.profile_path),
          portrait: publicImage(artist.profile_path, assets, artist.title),
        }} />
        {credentials.some(([, items]) => items.length) && <Container className="grid gap-4 pb-10 sm:grid-cols-3">
          {credentials.filter(([, items]) => items.length).map(([label, items]) => <section aria-label={label} className="rounded-xl border border-line bg-surface p-4 [overflow-wrap:anywhere]" key={label}>
            <h3 className="font-display text-xl text-inverse">{label}</h3>
            <ul className="mt-2 list-disc ps-5 text-muted">{items.map((item, index) => <li key={index}>{item}</li>)}</ul>
          </section>)}
        </Container>}
        {social.some(([, href]) => href) && <Container className="pb-8">
          <ul aria-label={`${artist.title} social media`} className="flex flex-wrap gap-4">{social.map(([label, href]) => href && <li key={label}><a className="inline-flex min-h-11 items-center text-action underline" href={href}>{label}</a></li>)}</ul>
        </Container>}
        <RelatedPortfolio headingId={`artist-gallery-${artist.slug}`} kind="artist" slug={artist.slug} />
      </div>;
    })}
    {courses.length > 0 && <TutorSection courses={courses.slice(0, 3).map(course => toCmsCourseCard(course, assets))} profile={{ introduction: "Explore published makeup training." }} />}
    <BehindTheScenes items={behind} />
  </>;
}
