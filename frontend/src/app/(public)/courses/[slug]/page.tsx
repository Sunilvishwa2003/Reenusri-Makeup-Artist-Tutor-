import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { InnerPageBanner } from "@/components/layout/inner-page-banner";
import { CourseEnquiryCTA, CourseInstructors, CourseSyllabus, StudentGallery, StudentReviews, UpcomingBatches } from "@/components/sections/courses/academy-sections";
import { PublishedCourseGrid } from "@/components/sections/courses/course-grid";
import { ServicesFAQ } from "@/components/sections/services/services-faq";
import { ButtonLink } from "@/components/ui/button";
import { Container } from "@/components/ui/container";
import { EditorialPhoto } from "@/components/ui/editorial-photo";
import { SectionHeading } from "@/components/ui/section-heading";
import { getCmsImage, getCmsSettings } from "@/lib/cms/public-content";
import { courseDurationLabel, courseFeeLabel, courseLevelLabel, modeLabel } from "@/lib/courses/display";
import { getCourseFaqs, getCourseInstructors, getCourseReviews, getCourseSyllabus, getPublicCourse, getRelatedCourses, getUpcomingBatches } from "@/lib/courses/queries";
import { getPortfolioPreview } from "@/lib/gallery/queries";
import { siteName } from "@/lib/site";
import { getSiteOrigin } from "@/lib/site-origin";
import { courseEnquiryHref } from "@reenusri/shared/lib/validation/course";

type Props = { params: Promise<{ slug: string }> };
export const dynamic = "force-dynamic";

async function requirePublicCourse(slug: string) {
  const course = await getPublicCourse(slug);
  if (!course) notFound();
  return course;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const slug = (await params).slug;
  const [course, settings] = await Promise.all([requirePublicCourse(slug), getCmsSettings()]);
  const title = course.seo_title || course.title;
  const description = course.seo_description || course.short_description || "Explore course details and admission enquiry information.";
  const origin = getSiteOrigin();
  const image = origin && course.image_path ? await getCmsImage(course.image_path, course.title) : undefined;
  return { title, description,
    ...(origin && { alternates: { canonical: new URL(`/courses/${course.slug}`, origin) } }),
    ...(origin && image && { twitter: { card: "summary_large_image" as const, title, description, images: [new URL(image.src, origin).href] } }),
    openGraph: { title, description, siteName: settings?.business_name ?? siteName, type: "website",
      ...(origin && { url: new URL(`/courses/${course.slug}`, origin) }),
      ...(origin && image && { images: [{ url: new URL(image.src, origin), alt: image.alt }] }),
    },
  };
}

export default async function CourseDetailPage({ params }: Props) {
  const course = await requirePublicCourse((await params).slug);
  const [image, banner, batches, syllabus, instructors, gallery, reviews, faqs, related, settings] = await Promise.all([
    course.image_path ? getCmsImage(course.image_path, course.title) : undefined,
    (course.banner_path ?? course.image_path) ? getCmsImage(course.banner_path ?? course.image_path!, course.title) : undefined,
    getUpcomingBatches([course.id], 12, 12),
    getCourseSyllabus(course),
    getCourseInstructors(course.id),
    getPortfolioPreview({ p_course: course.slug, p_images: true, p_limit: 6 }),
    getCourseReviews(course.id),
    getCourseFaqs(course.id),
    getRelatedCourses(course),
    getCmsSettings(),
  ]);
  const relatedBatches = await getUpcomingBatches(related.map(item => item.id), 1, 3);
  const details = [
    ["Level", courseLevelLabel(course.level)], ["Training mode", modeLabel(course.training_mode)],
    ["Duration", courseDurationLabel(course)], ["Fee", courseFeeLabel(course)],
    ["Eligibility", course.eligibility], ["Certification details", course.certification],
  ].filter(([, value]) => Boolean(value));

  return <>
    <InnerPageBanner breadcrumbs={[{ label: "Home", href: "/" }, { label: "Courses", href: "/courses" }, { label: course.title }]}
      description={course.short_description ?? undefined} photo={banner} title={course.title} />
    <Container className={`grid gap-8 py-12 sm:py-16 ${image ? "md:grid-cols-2" : ""}`}>
      {image && <EditorialPhoto frameClassName="aspect-[4/3] rounded-2xl" photo={image} priority sizes="(min-width: 768px) 46vw, calc(100vw - 2rem)" />}
      <section aria-labelledby="course-overview" className="min-w-0 [overflow-wrap:anywhere]">
        <SectionHeading id="course-overview" title="Course overview" />
        {course.description && <p className="mt-4 whitespace-pre-line text-muted">{course.description}</p>}
        <dl className="mt-4 grid gap-4 rounded-xl border border-line bg-surface p-4 sm:grid-cols-2">
          {details.map(([label, value]) => <div key={label}><dt className="font-semibold">{label}</dt>
            <dd className="mt-1 whitespace-pre-line text-muted">{value}</dd></div>)}
        </dl>
        {course.accepts_enquiries && <ButtonLink className="mt-5" href={courseEnquiryHref(course.slug)}>Enquire about this course</ButtonLink>}
        {[[ "Learning outcomes", course.learning_outcomes ], [ "Course requirements", course.requirements ]].map(([title, entries]) =>
          Array.isArray(entries) && entries.length > 0 && <div className="mt-6" key={String(title)}>
            <h3 className="font-display text-2xl text-inverse">{title}</h3>
            <ul className="mt-2 list-disc space-y-1 ps-5 text-muted">{entries.map((item, index) => <li key={index}>{item}</li>)}</ul>
          </div>)}
      </section>
    </Container>
    <CourseSyllabus modules={syllabus} />
    <CourseInstructors instructors={instructors} />
    <UpcomingBatches batches={batches} />
    <StudentGallery items={gallery} />
    <StudentReviews reviews={reviews} />
    <ServicesFAQ items={faqs} />
    {related.length > 0 && <section aria-labelledby="related-courses">
      <Container className="py-12 sm:py-16">
        <SectionHeading className="mb-6" id="related-courses" title="Related courses" />
        <PublishedCourseGrid batches={relatedBatches} courses={related} />
      </Container>
    </section>}
    <CourseEnquiryCTA course={course} whatsapp={settings?.whatsapp} />
  </>;
}
