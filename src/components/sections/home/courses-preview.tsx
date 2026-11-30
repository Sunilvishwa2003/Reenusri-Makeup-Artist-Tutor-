import { ResilientImage } from "@/components/ui/resilient-image";
import type { ReactNode } from "react";
import { CourseCard } from "@/components/business/course-card";
import { ButtonLink } from "@/components/ui/button";
import { Container } from "@/components/ui/container";
import { EmptyState } from "@/components/ui/empty-state";
import { SectionHeading } from "@/components/ui/section-heading";
import { publicPages } from "@/lib/site";
import type { HomeItem } from "@/lib/validation/home-content";
import type { HomePhoto } from "@/types/home";
import { toCardContent } from "./card-content";

interface CoursesPreviewProps {
  items: readonly HomeItem[];
  courseCards?: ReactNode;
  photo?: Pick<HomePhoto, "src" | "alt" | "caption">;
  title?: string;
  description?: string;
  actionLabel?: string;
  courseLinks?: Record<string, string>;
}

export function CoursesPreview({ items, courseCards, photo, title = "Makeup courses", description = "Explore makeup training options for personal use or professional practice.", actionLabel = "Explore Courses", courseLinks }: Readonly<CoursesPreviewProps>) {
  return (
    <section aria-labelledby="courses-title" className="bg-surface" id="courses">
      <Container className="py-14 sm:py-20">
        <div className={`motion-reveal grid items-center gap-6 overflow-hidden rounded-3xl bg-background ${photo ? "md:grid-cols-2 md:gap-0" : ""}`}>
          <div className={`px-6 pt-8 sm:px-9 md:py-10 lg:px-12 ${photo ? "pb-0" : "pb-8"}`}>
            <SectionHeading description={description} id="courses-title" title={title} />
            <ButtonLink className="mt-5" href={publicPages.courses.href}>{actionLabel}</ButtonLink>
          </div>
          {photo && <div className="relative aspect-[16/10] h-full min-h-48 bg-secondary/40">
            <ResilientImage alt={photo.alt} className="object-cover" fill sizes="(min-width: 1280px) 590px, (min-width: 768px) 48vw, 100vw" src={photo.src} unoptimized={photo.src.startsWith("/api/media/")} />
          </div>}
        </div>
        {courseCards ? <div className="mt-6">{courseCards}</div> : items.length ? (
          <ul className="motion-stagger mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {items.map((item) => (
              <CourseCard as="li" cta={courseLinks?.[item.id] ? { href: courseLinks[item.id], label: "View course" } : { href: publicPages.contact.href, label: "Enquire Now" }} key={item.id} {...toCardContent(item)} />
            ))}
          </ul>
        ) : <EmptyState className="mt-6" description={publicPages.courses.description} title="Course details coming soon" />}
      </Container>
    </section>
  );
}
