import type { Metadata } from "next";
import { connection } from "next/server";
import { AboutPreview } from "@/components/sections/home/about-preview";
import { BookingCTA } from "@/components/sections/booking-cta";
import { CoursesPreview } from "@/components/sections/home/courses-preview";
import { FeaturedServices } from "@/components/sections/home/featured-services";
import { HeroSection } from "@/components/sections/home/hero-section";
import { PortfolioPreview } from "@/components/sections/home/portfolio-preview";
import { TestimonialsSection } from "@/components/sections/home/testimonials-section";
import { WhyChooseUs } from "@/components/sections/home/why-choose-us";
import { homepageConfig } from "@/data/homepage";
import { getHomeContent } from "@/lib/home-content";
import { siteName } from "@/lib/site";
import { getSiteOrigin } from "@/lib/site-origin";

export function generateMetadata(): Metadata {
  const { seo, heroPhoto } = homepageConfig;
  const origin = getSiteOrigin();

  return {
    title: seo.title,
    description: seo.description,
    openGraph: {
      type: "website",
      title: `${seo.title} | Reenusri`,
      description: seo.description,
      siteName,
      ...(origin ? {
        url: new URL("/", origin),
        images: [{
          url: new URL(heroPhoto.src, origin),
          width: heroPhoto.width,
          height: heroPhoto.height,
          alt: heroPhoto.alt,
        }],
      } : {}),
    },
  };
}

export default async function HomePage() {
  await connection();
  const { content } = await getHomeContent();

  return (
    <>
      <HeroSection copy={content.hero} photo={homepageConfig.heroPhoto} />
      <AboutPreview {...homepageConfig.about} />
      <FeaturedServices items={content.services} />
      <PortfolioPreview items={content.portfolio} />
      <CoursesPreview items={content.courses} photo={homepageConfig.trainingPhoto} />
      <WhyChooseUs strengths={homepageConfig.strengths} />
      <TestimonialsSection items={content.testimonials} />
      <BookingCTA {...homepageConfig.booking} />
    </>
  );
}
