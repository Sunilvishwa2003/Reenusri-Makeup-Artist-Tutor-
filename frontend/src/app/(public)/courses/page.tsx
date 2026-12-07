import type { Metadata } from "next";
import { InnerPageBanner } from "@/components/layout/inner-page-banner";
import { CourseEnquiryCTA, CourseInstructors, StudentGallery, StudentReviews, UpcomingBatches } from "@/components/sections/courses/academy-sections";
import { CourseFilters } from "@/components/sections/courses/course-filters";
import { PublishedCourseGrid } from "@/components/sections/courses/course-grid";
import { ServicesFAQ } from "@/components/sections/services/services-faq";
import { ButtonLink } from "@/components/ui/button";
import { Container } from "@/components/ui/container";
import { EmptyState } from "@/components/ui/empty-state";
import { SectionHeading } from "@/components/ui/section-heading";
import { getCmsSettings } from "@/lib/cms/public-content";
import { getCourseDirectory, getCourseFaqs, getCourseInstructors, getCourseReviews, getFeaturedCourses, getUpcomingBatches } from "@/lib/courses/queries";
import { getPortfolioPreview } from "@/lib/gallery/queries";
import { siteName } from "@/lib/site";
import { getSiteOrigin } from "@/lib/site-origin";
import { parseCourseFilters } from "@reenusri/shared/lib/validation/course";

const description = "Explore makeup training, published course details and upcoming batches. Enquire about admission online.";

export async function generateMetadata(): Promise<Metadata> {
  const settings = await getCmsSettings();
  const title = settings?.academy_heading ?? "Makeup Academy";
  const origin = getSiteOrigin();
  return { title, description,
    ...(origin && { alternates: { canonical: new URL("/courses", origin) } }),
    openGraph: { title, description, type: "website", siteName: settings?.business_name ?? siteName,
      ...(origin && { url: new URL("/courses", origin) }) },
  };
}

export default async function CoursesPage({ searchParams }: Readonly<{ searchParams: Promise<Record<string, string | string[] | undefined>> }>) {
  const filters = parseCourseFilters(await searchParams);
  const filtering = Boolean(filters.q || filters.level || filters.mode || filters.page > 1);
  const [settings, featured, listing, upcoming, instructors, gallery, reviews, faqs] = await Promise.all([
    getCmsSettings(), filtering ? [] : getFeaturedCourses(), getCourseDirectory(filters),
    getUpcomingBatches(undefined, 3, 12), getCourseInstructors(), getPortfolioPreview({ p_training: true, p_images: true, p_limit: 3 }),
    getCourseReviews(), getCourseFaqs(),
  ]);
  const ids = [...new Set([...featured, ...listing.data].map(item => item.id))];
  const firstBatches = await getUpcomingBatches(ids, 1, ids.length);

  return <>
    <InnerPageBanner breadcrumbs={[{ label: "Home", href: "/" }, { label: "Courses" }]} description={description}
      title={settings?.academy_heading ?? "Makeup academy"} />
    {settings?.academy_intro && <section aria-labelledby="academy-intro" className="bg-surface">
      <Container className="py-12 sm:py-16" width="narrow">
        <SectionHeading id="academy-intro" title="About the academy" />
        <p className="mt-4 whitespace-pre-line text-muted [overflow-wrap:anywhere]">{settings.academy_intro}</p>
      </Container>
    </section>}
    <Container className="space-y-12 py-12 sm:py-16">
      {featured.length > 0 && <section aria-labelledby="featured-courses">
        <SectionHeading className="mb-6" id="featured-courses" title="Featured courses" />
        <PublishedCourseGrid batches={firstBatches} courses={featured} eagerImage />
      </section>}
      <section aria-labelledby="course-directory">
        <SectionHeading className="mb-6" id="course-directory" title="Explore courses" />
        <CourseFilters filters={filters} />
        {listing.error ? <EmptyState title="Courses unavailable" description="The course list could not be loaded. Try again." /> :
          listing.data.length ? <PublishedCourseGrid batches={firstBatches} courses={listing.data} eagerImage={!featured.length} /> :
          <EmptyState title={filtering ? "No matching courses" : "Courses coming soon"}
            description={filtering ? "Try a different title, course level or training mode." : "Approved courses and training details will appear here."}
            action={filtering ? <ButtonLink href="/courses" variant="outline">Show all courses</ButtonLink> : undefined} />}
        {(listing.next || listing.previous) && <nav aria-label="Course pages" className="mt-6 flex flex-wrap gap-3">
          {listing.previous && <ButtonLink href={listing.previous} size="sm" variant="outline">Previous courses</ButtonLink>}
          {listing.next && <ButtonLink href={listing.next} size="sm" variant="outline">Next courses</ButtonLink>}
        </nav>}
      </section>
    </Container>
    <UpcomingBatches batches={upcoming} showCourse />
    <CourseInstructors instructors={instructors} />
    <StudentGallery items={gallery} />
    <StudentReviews reviews={reviews} />
    <ServicesFAQ items={faqs} />
    <CourseEnquiryCTA whatsapp={settings?.whatsapp} />
  </>;
}
