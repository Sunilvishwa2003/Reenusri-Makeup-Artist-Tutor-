import Image from "next/image";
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
  photo: HomePhoto;
}

export function CoursesPreview({ items, photo }: Readonly<CoursesPreviewProps>) {
  return (
    <section aria-labelledby="courses-title" className="bg-surface" id="courses">
      <Container className="py-14 sm:py-20">
        <div className="grid items-center gap-6 overflow-hidden rounded-3xl bg-background md:grid-cols-2 md:gap-0">
          <div className="px-6 pt-8 pb-0 sm:px-9 md:py-10 lg:px-12">
            <SectionHeading description="Explore makeup training options for personal use or professional practice." id="courses-title" title="Makeup courses" />
            <ButtonLink className="mt-5" href={publicPages.courses.href}>Explore Courses</ButtonLink>
          </div>
          <div className="relative aspect-[16/10] h-full min-h-48 bg-secondary/40">
            <Image alt={photo.alt} className="object-cover" fill sizes="(min-width: 1280px) 590px, (min-width: 768px) 48vw, 100vw" src={photo.src} />
          </div>
        </div>
        {items.length ? (
          <ul className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {items.map((item) => (
              <CourseCard as="li" cta={{ href: publicPages.contact.href, label: "Enquire Now" }} key={item.id} {...toCardContent(item)} />
            ))}
          </ul>
        ) : <EmptyState className="mt-6" description={publicPages.courses.description} title="Course details coming soon" />}
      </Container>
    </section>
  );
}
