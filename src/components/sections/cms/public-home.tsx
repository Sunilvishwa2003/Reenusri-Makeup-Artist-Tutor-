import { BookingCTA } from "@/components/sections/booking-cta";
import { AboutPreview } from "@/components/sections/home/about-preview";
import { CoursesPreview } from "@/components/sections/home/courses-preview";
import { FeaturedServices } from "@/components/sections/home/featured-services";
import { HeroSection } from "@/components/sections/home/hero-section";
import { PortfolioPreview } from "@/components/sections/home/portfolio-preview";
import { TestimonialsSection } from "@/components/sections/home/testimonials-section";
import { WhyChooseUs } from "@/components/sections/home/why-choose-us";
import { Container } from "@/components/ui/container";
import { EmptyState } from "@/components/ui/empty-state";
import { defaultHeroCopy, homepageConfig } from "@/data/homepage";
import {
  getCmsArtists, getCmsAssets, getCmsHome, getCmsSettings,
  getCmsTestimonials, pickFeatured, publicImage, toCmsTestimonialCard,
} from "@/lib/cms/public-content";
import { getCmsServices } from "@/lib/cms/public-services";
import { getFeaturedCourses, getUpcomingBatches } from "@/lib/courses/queries";
import { PublishedCourseGrid } from "@/components/sections/courses/course-grid";
import { getPortfolioPreview } from "@/lib/gallery/queries";
import { cmsMediaHref } from "@/lib/cms/cloudinary-media-response";
import { publicPages, siteName } from "@/lib/site";
import type { Rows } from "@/types/database";

async function HomeSection({ section }: Readonly<{ section: Rows["homepage_sections"] }>) {
  const { heading, description, primary_cta, secondary_cta, featured_ids, image_path, mobile_image_path } = section;
  const copy = { title: heading ?? undefined, description: description ?? undefined, actionLabel: primary_cta ?? undefined };

  switch (section.section_key) {
    case "hero": {
      const settings = await getCmsSettings();
      const assets = await getCmsAssets([image_path, mobile_image_path, settings?.fallback_image_path].filter((path): path is string => Boolean(path)));
      const fallback = publicImage(settings?.fallback_image_path, assets, "Website image");
      return <HeroSection businessName={settings?.business_name} copy={{
        headline: heading ?? defaultHeroCopy.headline, description: description ?? defaultHeroCopy.description,
      }} mobilePhoto={publicImage(mobile_image_path, assets, heading ?? siteName) ?? publicImage(image_path, assets, heading ?? siteName) ?? fallback}
        photo={publicImage(image_path, assets, heading ?? siteName) ?? fallback} primaryLabel={primary_cta ?? undefined} secondaryLabel={secondary_cta ?? undefined} />;
    }
    case "artist": {
      const artists = await getCmsArtists();
      const primary = pickFeatured(artists, featured_ids, artist => artist.is_featured || artist.slug === "reenusri", 1)[0];
      const assets = await getCmsAssets([image_path, primary?.profile_path].filter((path): path is string => Boolean(path)));
      return primary || heading || description ? <AboutPreview
        actionLabel={primary_cta ?? undefined}
        introduction={description ?? primary?.biography ?? ""}
        isProvisional={false}
        name={primary?.title ?? "Reenusri"}
        photo={publicImage(image_path, assets, primary?.title ?? siteName) ?? publicImage(primary?.profile_path, assets, primary?.title ?? siteName)}
        title={heading ?? undefined}
      /> : null;
    }
    case "services":
      return <FeaturedServices {...copy} items={pickFeatured(await getCmsServices(), featured_ids, service => service.isFeatured)} />;
    case "portfolio": {
      const rows = await getPortfolioPreview({ p_images: true, p_ids: featured_ids.length ? featured_ids : undefined,
        p_featured: !featured_ids.length, p_limit: section.portfolio_limit ?? 6 });
      return <PortfolioPreview {...copy} items={rows.map(item => ({
        id: item.id, name: item.title, label: item.category_title ?? "", details: item.description ?? "",
        image: cmsMediaHref(item.thumbnail_path ?? item.storage_path), imageAlt: item.alt_text,
      }))} />;
    }
    case "courses": {
      const [selected, assets] = await Promise.all([getFeaturedCourses(featured_ids), getCmsAssets(image_path ? [image_path] : [])]);
      const batches = await getUpcomingBatches(selected.map(course => course.id), 1, selected.length);
      return <CoursesPreview {...copy}
        courseCards={selected.length ? <PublishedCourseGrid batches={batches} courses={selected} /> : undefined}
        items={[]}
        photo={publicImage(image_path, assets, heading ?? "Makeup training")}
      />;
    }
    case "testimonials": {
      const reviews = await getCmsTestimonials();
      const selected = pickFeatured(reviews, featured_ids, item => item.is_featured);
      const assets = await getCmsAssets(selected.map(item => item.image_path).filter((path): path is string => Boolean(path)));
      return <TestimonialsSection {...copy} items={selected.map(item => toCmsTestimonialCard(item, assets))} />;
    }
    case "booking":
      return <BookingCTA
        bookingAction={primary_cta ? { href: publicPages.booking.href, label: primary_cta } : undefined}
        description={description ?? homepageConfig.booking.description}
        headline={heading ?? homepageConfig.booking.headline}
        secondaryAction={secondary_cta ? { href: publicPages.contact.href, label: secondary_cta } : undefined}
      />;
    case "strengths":
      return <WhyChooseUs description={description ?? undefined} strengths={[]} title={heading ?? undefined} />;
    default:
      return null;
  }
}

export async function CmsHome() {
  const sections = await getCmsHome();
  if (!sections.length) return <Container className="py-16">
    <h1 className="mb-6 font-display text-4xl text-inverse">{(await getCmsSettings())?.business_name ?? siteName}</h1>
    <EmptyState title="Website content coming soon" description="Published content will appear here." />
  </Container>;
  return <div className="home-3d">
    {!sections.some(section => section.section_key === "hero") && <h1 className="sr-only">{(await getCmsSettings())?.business_name ?? siteName}</h1>}
    {sections.map(section => <HomeSection key={section.id} section={section} />)}
  </div>;
}
