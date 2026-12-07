import { MessageCircle } from "lucide-react";
import { TestimonialCard } from "@/components/business/testimonial-card";
import { getWhatsAppHref } from "@/components/layout/whatsapp-contact";
import { PortfolioGrid } from "@/components/sections/portfolio/portfolio-grid";
import { Badge } from "@/components/ui/badge";
import { ButtonLink } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Container } from "@/components/ui/container";
import { EditorialPhoto } from "@/components/ui/editorial-photo";
import { SectionHeading } from "@/components/ui/section-heading";
import { batchDateLabel, modeLabel } from "@/lib/courses/display";
import type { PublicCourse, getCourseInstructors, getCourseReviews } from "@/lib/courses/queries";
import { courseEnquiryHref } from "@reenusri/shared/lib/validation/course";
import { batchStatuses, type CourseModule, type PublicBatch } from "@reenusri/shared/types/course";
import type { PortfolioRow } from "@reenusri/shared/types/gallery";

export function UpcomingBatches({ batches, showCourse = false }: Readonly<{ batches: readonly PublicBatch[]; showCourse?: boolean }>) {
  if (!batches.length) return null;
  return <section aria-labelledby="upcoming-batches" className="border-y border-line bg-secondary/20">
    <Container className="py-12 sm:py-16">
      <SectionHeading id="upcoming-batches" title="Upcoming batches" />
      <ul className="mt-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {batches.map(batch => <Card as="li" className="min-w-0 p-5 [overflow-wrap:anywhere]" key={batch.id}>
          <Badge tone={batch.can_enquire ? "rose" : "neutral"}>{batchStatuses[batch.admission_status]}</Badge>
          <h3 className="mt-2 font-display text-2xl text-inverse">{batch.title}</h3>
          {showCourse && <ButtonLink className="-ml-3" href={`/courses/${batch.course_slug}`} size="sm" variant="ghost">{batch.course_title}</ButtonLink>}
          <dl className="mt-2 grid gap-2 text-sm">
            <div><dt className="sr-only">Dates</dt><dd className="font-medium">{batchDateLabel(batch)}</dd></div>
            {batch.training_mode && <div><dt className="sr-only">Training mode</dt><dd>{modeLabel(batch.training_mode)}</dd></div>}
            {batch.training_location && <div><dt className="sr-only">Location</dt><dd>{batch.training_location}</dd></div>}
            {batch.schedule && <div><dt className="sr-only">Schedule</dt><dd className="whitespace-pre-line text-muted">{batch.schedule}</dd></div>}
            {batch.available_seats !== null && <div><dt className="sr-only">Availability</dt><dd>{batch.available_seats === 0 ? "No seats left" : `${batch.available_seats} ${batch.available_seats === 1 ? "seat" : "seats"} available`}</dd></div>}
          </dl>
          {batch.can_enquire && <ButtonLink className="mt-4" href={courseEnquiryHref(batch.course_slug, batch.id)} size="sm">Enquire about this batch</ButtonLink>}
        </Card>)}
      </ul>
    </Container>
  </section>;
}

export function CourseSyllabus({ modules }: Readonly<{ modules: readonly CourseModule[] }>) {
  if (!modules.length) return null;
  return <section aria-labelledby="course-syllabus" className="bg-surface">
    <Container className="py-12 sm:py-16">
      <SectionHeading id="course-syllabus" title="Course syllabus" />
      <div className="mt-6 grid gap-3">
        {modules.map((module, index) => <details className="course-accordion rounded-xl border border-line bg-background px-4 sm:px-5" key={module.id ?? index}>
          <summary className="min-h-12 cursor-pointer py-3 font-semibold text-inverse [overflow-wrap:anywhere]">Module {index + 1} · {module.title}</summary>
          <div className="space-y-3 pb-4 text-muted [overflow-wrap:anywhere]">
            {module.description && <p className="whitespace-pre-line">{module.description}</p>}
            {module.topics.length > 0 && <ol className="list-disc space-y-2 ps-5">
              {module.topics.map((topic, topicIndex) => <li key={topic.id ?? topicIndex}>
                <strong className="font-medium text-text">{topic.title}</strong>
                {topic.description && <p className="whitespace-pre-line">{topic.description}</p>}
              </li>)}
            </ol>}
          </div>
        </details>)}
      </div>
    </Container>
  </section>;
}

export function CourseInstructors({ instructors }: Readonly<{ instructors: Awaited<ReturnType<typeof getCourseInstructors>> }>) {
  if (!instructors.length) return null;
  return <section aria-labelledby="course-instructors">
    <Container className="py-12 sm:py-16">
      <SectionHeading id="course-instructors" title={instructors.length === 1 ? "Meet the instructor" : "Meet the instructors"} />
      <ul className="mt-6 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {instructors.map(artist => <Card as="li" className="min-w-0 space-y-3 p-5 [overflow-wrap:anywhere]" key={artist.id}>
          {artist.image && <EditorialPhoto frameClassName="aspect-[4/3] rounded-xl" photo={artist.image} sizes="(min-width:1280px) 32vw,(min-width:768px) 48vw,95vw" />}
          {artist.primary && <Badge>Primary instructor</Badge>}
          <h3 className="font-display text-2xl text-inverse">{artist.title}</h3>
          {artist.professional_title && <p className="text-sm font-semibold">{artist.professional_title}</p>}
          {artist.biography && <p className="whitespace-pre-line text-muted">{artist.biography}</p>}
          {artist.experience && <p className="whitespace-pre-line text-muted">{artist.experience}</p>}
          {artist.specializations?.length > 0 && <ul aria-label="Specializations" className="flex flex-wrap gap-2">
            {artist.specializations.map((item, index) => <li key={index}><Badge tone="neutral">{item}</Badge></li>)}
          </ul>}
          <ButtonLink href={`/about#artist-${artist.slug}`} size="sm" variant="outline">View artist profile</ButtonLink>
        </Card>)}
      </ul>
    </Container>
  </section>;
}

export function StudentReviews({ reviews }: Readonly<{ reviews: Awaited<ReturnType<typeof getCourseReviews>> }>) {
  if (!reviews.length) return null;
  return <section aria-labelledby="student-reviews" className="bg-surface">
    <Container className="py-12 sm:py-16">
      <SectionHeading id="student-reviews" title="Student testimonials" />
      <ul className="mt-6 grid gap-4 lg:grid-cols-2">
        {reviews.map(item => <TestimonialCard as="li" image={item.image} key={item.id} metadata={item.context ?? undefined} name={item.title}
          quote={item.quote} rating={item.rating ?? undefined} />)}
      </ul>
    </Container>
  </section>;
}

export function StudentGallery({ items }: Readonly<{ items: readonly PortfolioRow[] }>) {
  if (!items.length) return null;
  return <section aria-labelledby="student-gallery" className="border-y border-line bg-secondary/20">
    <Container className="py-12 sm:py-16">
      <SectionHeading className="mb-6" id="student-gallery" title="From our training gallery" />
      <PortfolioGrid initial={{ items: [...items], hasMore: false, failed: false }} />
    </Container>
  </section>;
}

export function CourseEnquiryCTA({ course, whatsapp }: Readonly<{ course?: PublicCourse; whatsapp?: string | null }>) {
  if (course && !course.accepts_enquiries) return null;
  const msg = course ? `Hi, I am interested in your ${course.title}. Please share the course details, fees and upcoming batch information.`
    : "Hi, I am interested in makeup training. Please share the course details, fees and upcoming batch information.";
  const whatsappHref = getWhatsAppHref(msg, whatsapp ?? null);
  return <section aria-labelledby="course-enquiry-cta" className="on-inverse bg-inverse">
    <Container className="flex flex-wrap items-center justify-between gap-5 py-12 sm:py-16">
      <SectionHeading description="Ask about training, fees and upcoming batches." id="course-enquiry-cta" title="Enquire about admission" tone="inverse" />
      <div className="flex flex-wrap gap-2">
        <ButtonLink href={course ? courseEnquiryHref(course.slug) : "/contact?type=course"} variant="inverse">Send an enquiry</ButtonLink>
        {whatsappHref && <ButtonLink href={whatsappHref} rel="noopener noreferrer" target="_blank" variant="inverse-outline">
          <MessageCircle aria-hidden="true" size={18} /> Enquire on WhatsApp
        </ButtonLink>}
      </div>
    </Container>
  </section>;
}
