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
import { getFeaturedServices } from "@/lib/services-content";
import { siteName } from "@/lib/site";
import { getSiteOrigin } from "@/lib/site-origin";
import { CmsHome } from "@/components/sections/cms/public-home";
import { getCmsAssets, getCmsHome, getCmsSettings, publicImage } from "@/lib/cms/public-content";
import { cmsEnabled } from "@/lib/cms/config";

export async function generateMetadata(): Promise<Metadata> {
  const { seo, heroPhoto } = homepageConfig;
  const origin = getSiteOrigin();
  if (cmsEnabled()) {
    const [settings, sections] = await Promise.all([getCmsSettings(), getCmsHome()]);
    const title = settings?.seo_title ?? seo.title;
    const description = settings?.seo_description ?? seo.description;
    const hero = sections.find(section => section.section_key === "hero");
    const assets = await getCmsAssets(hero?.image_path ? [hero.image_path] : []);
    const photo = publicImage(hero?.image_path, assets, title);
    return { title, description, ...(origin && { alternates: { canonical: new URL("/", origin) } }),
      ...(origin && photo && { twitter: { card: "summary_large_image" as const, title, description, images: [new URL(photo.src, origin).href] } }), openGraph: {
      title, description, siteName: settings?.business_name ?? siteName, type: "website",
      ...(origin && { url: new URL("/", origin) }),
      ...(origin && photo && { images: [{ url: new URL(photo.src, origin), alt: photo.alt }] }),
    } };
  }

  return {
    title: seo.title,
    description: seo.description,
    ...(origin && { alternates: { canonical: new URL("/", origin) } }),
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
  if (cmsEnabled()) return <CmsHome />;
  const home = await getHomeContent();
  const { content } = home;

  return (
    <div className="home-3d">
      <HeroSection copy={content.hero} photo={homepageConfig.heroPhoto} />
      <AboutPreview {...homepageConfig.about} />
      <FeaturedServices items={getFeaturedServices(home)} />
      <PortfolioPreview items={content.portfolio.filter(item => item.label !== "Illustrative style study")} />
      <CoursesPreview items={content.courses.filter(item => item.label !== "Provisional course")} photo={homepageConfig.trainingPhoto} />
      <WhyChooseUs strengths={homepageConfig.strengths} />
      <TestimonialsSection items={content.testimonials} />
      <BookingCTA {...homepageConfig.booking} />
    </div>
  );
}
