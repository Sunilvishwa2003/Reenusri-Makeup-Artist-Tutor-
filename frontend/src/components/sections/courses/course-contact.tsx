import { randomUUID } from "node:crypto";
import { CourseEnquiryForm } from "./course-enquiry-form";
import { EmptyState } from "@/components/ui/empty-state";
import { SectionHeading } from "@/components/ui/section-heading";
import { getEnquiryCourses, getUpcomingBatches } from "@/lib/courses/queries";
import { courseSlug } from "@reenusri/shared/lib/validation/course";
import { uuid } from "@reenusri/shared/lib/validation/cms";

export async function CourseContact({ course, batch }: Readonly<{ course?: string; batch?: string }>) {
  const courses = await getEnquiryCourses();
  if (!courses.length) return <EmptyState title="Course enquiries are currently unavailable"
    description="Training admissions will open when course details are published." />;
  const slug = courseSlug.safeParse(course).data;
  const selected = courses.find(item => item.slug === slug);
  const id = uuid.safeParse(batch).data;
  const [batches, selectedBatches] = await Promise.all([
    getUpcomingBatches(courses.map(item => item.id), 12, 150),
    selected ? getUpcomingBatches([selected.id], 30, 30) : [],
  ]);
  const unique = new Map([...batches, ...selectedBatches].map(item => [item.id, item]));
  const batchSelection = id && unique.get(id)?.course_slug === selected?.slug && unique.get(id)?.can_enquire ? id : undefined;
  return <section aria-labelledby="course-contact-heading" className="mb-8 max-w-3xl">
    <SectionHeading className="mb-5" id="course-contact-heading" title="Course admission enquiry" />
    {course && !selected && <p className="mb-4 text-sm text-muted" role="status">The selected course is unavailable. Choose an available course below.</p>}
    {batch && !batchSelection && <p className="mb-4 text-sm text-muted" role="status">The selected batch is unavailable. You can still ask about this course.</p>}
    <CourseEnquiryForm batch={batchSelection} batches={[...unique.values()]} course={selected?.slug} courses={courses} request={randomUUID()} />
  </section>;
}
