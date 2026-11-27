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

const pageTitle = `About | ${siteName}`;

export function generateMetadata(): Metadata {
  const { metaDescription, artist } = aboutContent;
  const origin = getSiteOrigin();
  const portrait = artist.portraitApproved ? artist.portrait : undefined;

  return {
    title: { absolute: pageTitle },
    description: metaDescription,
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
  const { content: { courses } } = await getHomeContent();

  return (
    <>
      <InnerPageBanner
        breadcrumbs={[{ label: "Home", href: "/" }, { label: publicPages.about.title }]}
        description={aboutContent.bannerDescription}
        title="About Me"
      />
      <ArtistIntroduction profile={aboutContent.artist} />
      <ProfessionalJourney milestones={aboutContent.journey} />
      <VisionMission showDrafts={process.env.NODE_ENV === "development"} statements={aboutContent.purpose} />
      <ExpertiseSection categories={aboutContent.expertise} />
      <AchievementsSection credentials={aboutContent.credentials} />
      <TutorSection courses={courses.slice(0, 3)} profile={aboutContent.tutor} />
      <BehindTheScenes items={aboutContent.gallery} />
      <BookingCTA {...aboutContent.booking} secondaryAction={{ href: publicPages.courses.href, label: "Explore Courses" }} />
    </>
  );
}
