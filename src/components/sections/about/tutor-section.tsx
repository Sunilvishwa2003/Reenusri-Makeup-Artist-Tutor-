import { CourseCard } from "@/components/business/course-card";
import { toCardContent } from "@/components/sections/home/card-content";
import { ButtonLink } from "@/components/ui/button";
import { Container } from "@/components/ui/container";
import { EditorialPhoto } from "@/components/ui/editorial-photo";
import { SectionHeading } from "@/components/ui/section-heading";
import { publicPages } from "@/lib/site";
import type { HomeItem } from "@/lib/validation/home-content";
import type { TutorProfile } from "@/types/about";

interface TutorSectionProps {
  profile: TutorProfile;
  courses: readonly HomeItem[];
}

export function TutorSection({ profile, courses }: Readonly<TutorSectionProps>) {
  return (
    <section aria-labelledby="tutor-title" className="border-b border-line bg-surface">
      <Container className="py-14 sm:py-20">
        <div className={`grid items-center gap-6 rounded-3xl bg-secondary/25 p-5 sm:p-8 lg:gap-12 lg:p-10 ${profile.photo ? "md:grid-cols-[minmax(0,1fr)_minmax(0,0.9fr)]" : ""}`}>
          <div className="min-w-0">
            <SectionHeading description={profile.introduction} id="tutor-title" title="Makeup training with Reenusri" />
            <div className="mt-6 flex flex-wrap gap-3">
              <ButtonLink href={publicPages.courses.href}>Explore Courses</ButtonLink>
              <ButtonLink href={publicPages.contact.href} variant="outline">Course Enquiry</ButtonLink>
            </div>
          </div>
          {profile.photo && <EditorialPhoto frameClassName="aspect-[4/3] rounded-2xl" photo={profile.photo} sizes="(min-width: 1280px) 505px, (min-width: 768px) 42vw, 100vw" />}
        </div>
        {courses.length ? (
          <ul aria-label="Course highlights" className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {courses.map((course) => <CourseCard as="li" key={course.id} {...toCardContent(course)} />)}
          </ul>
        ) : <p className="mt-6 leading-relaxed text-muted">Course highlights will appear here when available.</p>}
      </Container>
    </section>
  );
}
