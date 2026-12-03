import type { Metadata } from "next";
import { connection } from "next/server";
import { InnerPageBanner } from "@/components/layout/inner-page-banner";
import { AchievementsSection } from "@/components/sections/about/achievements-section";
import { ArtistIntroduction } from "@/components/sections/about/artist-introduction";
import { BehindTheScenes } from "@/components/sections/about/behind-the-scenes";
import { ExpertiseSection } from "@/components/sections/about/expertise-section";
import { ProfessionalJourney } from "@/components/sections/about/professional-journey";
import { TutorSection } from "@/components/sections/about/tutor-section";
import { VisionMission } from "@/components/sections/about/vision-mission";
import { BookingCTA } from "@/components/sections/booking-cta";
import { aboutContent } from "@/data/about";
import { getHomeContent } from "@/lib/home-content";
import { publicPages, siteName } from "@/lib/site";
import { getSiteOrigin } from "@/lib/site-origin";
import { CmsAbout } from "@/components/sections/cms/public-about";
import { getCmsArtists, getCmsImage, getCmsSettings } from "@/lib/cms/public-content";
import { cmsEnabled } from "@/lib/cms/config";

const pageTitle = `About | ${siteName}`;

export async function generateMetadata(): Promise<Metadata> {
  const { metaDescription, artist } = aboutContent;
  const origin = getSiteOrigin();
  const portrait = artist.portraitApproved ? artist.portrait : undefined;
  if (cmsEnabled()) {
    const [settings, artists] = await Promise.all([getCmsSettings(), getCmsArtists()]);
    const first = artists.find(item => item.slug === "reenusri") ?? artists[0];
    const name = settings?.business_name ?? siteName;
    const title = `About | ${name}`;
    const description = first?.biography?.slice(0, 320) || metaDescription;
    return { title: { absolute: title }, description,
      ...(origin && { alternates: { canonical: new URL(publicPages.about.href, origin) } }), openGraph: {
      title, description, siteName: name, type: "website",
      ...(origin && { url: new URL(publicPages.about.href, origin) }),
    } };
  }

  return {
    title: { absolute: pageTitle },
    description: metaDescription,
    ...(origin && { alternates: { canonical: new URL(publicPages.about.href, origin) } }),
    openGraph: {
      title: pageTitle,
      description: metaDescription,
      siteName,
      type: "website",
      ...(origin && { url: new URL(publicPages.about.href, origin) }),
      ...(origin && portrait && {
        images: [{
          url: new URL(portrait.src, origin),
          width: portrait.width,
          height: portrait.height,
          alt: portrait.alt,
        }],
      }),
    },
  };
}

export default async function AboutPage() {
  await connection();
  const configured = cmsEnabled();
  const courses = configured ? [] : (await getHomeContent()).content.courses.filter(item => item.label !== "Provisional course");
  const settings = configured ? await getCmsSettings() : null;
  const banner = settings?.about_banner_path ? await getCmsImage(settings.about_banner_path, "About Reenusri") : undefined;

  return (
    <>
      <InnerPageBanner
        breadcrumbs={[{ label: "Home", href: "/" }, { label: publicPages.about.title }]}
        description={aboutContent.bannerDescription}
        photo={banner}
        title="About Me"
      />
      {configured ? <CmsAbout /> : <>
      <ArtistIntroduction profile={aboutContent.artist} />
      <ProfessionalJourney milestones={aboutContent.journey} />
      <VisionMission showDrafts={process.env.NODE_ENV === "development"} statements={aboutContent.purpose} />
      <ExpertiseSection categories={aboutContent.expertise} />
      <AchievementsSection credentials={aboutContent.credentials} />
      <TutorSection courses={courses.slice(0, 3)} profile={aboutContent.tutor} />
      <BehindTheScenes items={aboutContent.gallery} />
      </>}
      <BookingCTA {...aboutContent.booking} secondaryAction={{ href: publicPages.courses.href, label: "Explore Courses" }} />
    </>
  );
}
