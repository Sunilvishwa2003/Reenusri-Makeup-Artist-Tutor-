import { CourseCard } from "@/components/business/course-card";
import { getCmsImage } from "@/lib/cms/public-content";
import { batchDateLabel, courseDurationLabel, courseFeeLabel, courseLevelLabel, modeLabel } from "@/lib/courses/display";
import type { PublicCourse } from "@/lib/courses/queries";
import { courseEnquiryHref } from "@reenusri/shared/lib/validation/course";
import type { PublicBatch } from "@reenusri/shared/types/course";

async function PublishedCourseCard({ course, batch, eagerImage }: Readonly<{ course: PublicCourse; batch?: PublicBatch; eagerImage: boolean }>) {
  const image = course.image_path ? await getCmsImage(course.image_path, course.title) : undefined;
  return <CourseCard as="li" batch={batch ? `${batch.title} · ${batchDateLabel(batch)}` : undefined}
    cta={{ href: `/courses/${course.slug}`, label: "View course" }} description={course.short_description ?? undefined}
    duration={courseDurationLabel(course)} eagerImage={eagerImage} fee={courseFeeLabel(course)} image={image} metadata={courseLevelLabel(course.level)}
    mode={modeLabel(course.training_mode)} secondaryCta={course.accepts_enquiries ? { href: courseEnquiryHref(course.slug), label: "Enquire now" } : undefined}
    title={course.title} />;
}

export function PublishedCourseGrid({ courses, batches, eagerImage = false }: Readonly<{ courses: readonly PublicCourse[]; batches: readonly PublicBatch[]; eagerImage?: boolean }>) {
  const firstImage = eagerImage ? courses.find(item => item.image_path)?.id : undefined;
  return <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
    {courses.map(course => <PublishedCourseCard batch={batches.find(batch => batch.course_id === course.id)} course={course} eagerImage={course.id === firstImage} key={course.id} />)}
  </ul>;
}
