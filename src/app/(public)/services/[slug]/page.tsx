import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { InnerPageBanner } from "@/components/layout/inner-page-banner";
import { RelatedServices } from "@/components/sections/services/related-services";
import { ServiceBookingCTA } from "@/components/sections/services/service-booking-cta";
import { ServiceDetails } from "@/components/sections/services/service-details";
import { ServiceGallery } from "@/components/sections/services/service-gallery";
import { RelatedPortfolio } from "@/components/sections/portfolio/related-portfolio";
import { cmsEnabled } from "@/lib/supabase/config";
import { ServicePackages } from "@/components/sections/services/service-package-card";
import { ServicesFAQ } from "@/components/sections/services/services-faq";
import { getRelatedServices } from "@/lib/service-catalog";
import { getServiceBySlug, getVisibleServices } from "@/lib/services-content";
import { publicPages, siteName } from "@/lib/site";
import { getSiteOrigin } from "@/lib/site-origin";

interface ServicePageProps {
  params: Promise<{ slug: string }>;
}

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: ServicePageProps): Promise<Metadata> {
  const { slug } = await params;
  const service = await getServiceBySlug(slug);
  if (!service) notFound();

  const title = service.seoTitle || service.name;
  const description = service.seoDescription || service.shortDescription || "Makeup service details and booking information.";
  const origin = getSiteOrigin();
  const cover = service.isApproved && !service.coverImage?.isIllustrative ? service.coverImage : null;
  const url = origin ? new URL(`${publicPages.services.href}/${service.slug}`, origin) : undefined;

  return {
    title,
    description,
    ...(url && { alternates: { canonical: url } }),
    ...(!service.isApproved && { robots: { index: false, follow: false } }),
    ...(origin && cover && { twitter: { card: "summary_large_image" as const, title, description, images: [new URL(cover.src, origin).href] } }),
    openGraph: {
      title: `${title} | Reenusri`,
      description,
      siteName,
      type: "website",
      url,
      ...(origin && cover && {
        images: [{ url: new URL(cover.src, origin), alt: cover.alt, width: cover.width, height: cover.height }],
      }),
    },
  };
}

export default async function ServicePage({ params }: ServicePageProps) {
  const { slug } = await params;
  const service = await getServiceBySlug(slug);
  if (!service) notFound();
  const related = getRelatedServices(service, await getVisibleServices());

  return (
    <>
      <InnerPageBanner
        breadcrumbs={[
          { label: "Home", href: "/" },
          { label: publicPages.services.title, href: publicPages.services.href },
          { label: service.name },
        ]}
        description={service.shortDescription}
        title={service.name}
      />
      <ServiceDetails service={service} />
      {cmsEnabled() ? <RelatedPortfolio headingId="service-gallery-title" kind="service" slug={service.slug} /> : <ServiceGallery images={service.galleryImages} />}
      {service.isApproved && <ServicePackages bookable={service.isBookable !== false} packages={service.packages} slug={service.slug} />}
      <ServicesFAQ items={service.faqs} />
      <RelatedServices items={related} />
      <ServiceBookingCTA service={service} />
    </>
  );
}
