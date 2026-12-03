import type { Metadata } from "next";
import { connection } from "next/server";
import { InnerPageBanner } from "@/components/layout/inner-page-banner";
import { ServiceFilters } from "@/components/sections/services/service-filters";
import { ServiceListingCard } from "@/components/sections/services/service-listing-card";
import { Container } from "@/components/ui/container";
import { SectionHeading } from "@/components/ui/section-heading";
import { servicesPageContent } from "@/data/services";
import { getCmsAssets, getCmsCategories, publicImage } from "@/lib/cms/public-content";
import { cmsEnabled } from "@/lib/cms/config";
import { getVisibleServices } from "@/lib/services-content";
import { publicPages, siteName } from "@/lib/site";
import { getSiteOrigin } from "@/lib/site-origin";

export function generateMetadata(): Metadata {
  const { title, description } = servicesPageContent;
  const origin = getSiteOrigin();
  return {
    title,
    description,
    ...(origin && { alternates: { canonical: new URL(publicPages.services.href, origin) } }),
    openGraph: {
      title: `${title} | Reenusri`,
      description,
      siteName,
      type: "website",
      ...(origin && { url: new URL(publicPages.services.href, origin) }),
    },
  };
}

export default async function ServicesPage() {
  await connection();
  const [services, categories] = await Promise.all([
    getVisibleServices(),
    cmsEnabled() ? getCmsCategories("service") : undefined,
  ]);
  const categoryAssets = await getCmsAssets((categories ?? []).flatMap(category => category.image_path ? [category.image_path] : []));

  return (
    <>
      <InnerPageBanner
        breadcrumbs={[{ label: "Home", href: "/" }, { label: publicPages.services.title }]}
        description={servicesPageContent.description}
        title="Our Services"
      />
      <section aria-labelledby="service-categories-title">
        <Container className="py-12 sm:py-16">
          <SectionHeading className="mb-6" id="service-categories-title" title="Browse by category" />
          <ServiceFilters categories={categories?.map(category => ({ name: category.title, image: publicImage(category.image_path, categoryAssets, category.title) }))} entries={services.map((service, index) => ({
            id: service.id,
            category: service.category,
            card: <ServiceListingCard imagePriority={index === 0} reserveMedia service={service} />,
          }))} />
        </Container>
      </section>
    </>
  );
}
