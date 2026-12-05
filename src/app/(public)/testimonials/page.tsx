import { connection } from "next/server";
import { publicMetadata } from "@/lib/public-metadata";
import { PlaceholderPage } from "@/components/ui/placeholder-page";
import { publicPages } from "@/lib/site";
import { cmsEnabled } from "@/lib/cms/config";
import { TestimonialCard } from "@/components/business/testimonial-card";
import { CmsPublicListing } from "@/components/sections/cms/listing-page";
import { toCardContent } from "@/components/sections/home/card-content";
import { EmptyState } from "@/components/ui/empty-state";
import { getCmsAssets, getCmsTestimonials, toCmsTestimonialCard } from "@/lib/cms/public-content";

const page = publicPages.testimonials;

export const metadata = publicMetadata("/testimonials", page.title, page.description);

export default async function TestimonialsPage() {
  await connection();
  if (!cmsEnabled()) return <PlaceholderPage {...page} />;
  const items = await getCmsTestimonials();
  const assets = await getCmsAssets(items.map(item => item.image_path).filter((path): path is string => Boolean(path)));
  return <CmsPublicListing page={page}>
    {items.length ? <ul className="grid gap-4 lg:grid-cols-2">{items.map(item => {
      const card = toCmsTestimonialCard(item, assets);
      return <TestimonialCard as="li" image={toCardContent(card).image} key={card.id} metadata={card.label} name={card.name} quote={card.details} rating={card.rating} />;
    })}</ul> : <EmptyState title="Testimonials coming soon" description="Approved reviews will appear here." />}
  </CmsPublicListing>;
}
