import { Quote } from "lucide-react";
import { TestimonialCard } from "@/components/business/testimonial-card";
import { ButtonLink } from "@/components/ui/button";
import { Container } from "@/components/ui/container";
import { SectionHeading } from "@/components/ui/section-heading";
import { publicPages } from "@/lib/site";
import type { HomeItem } from "@/lib/validation/home-content";
import { toCardContent } from "./card-content";

interface TestimonialsSectionProps {
  items: readonly HomeItem[];
  title?: string;
  description?: string;
  actionLabel?: string;
}

export function TestimonialsSection({ items, title = "Client testimonials", description, actionLabel = "View testimonials" }: Readonly<TestimonialsSectionProps>) {
  return (
    <section aria-labelledby="testimonials-title" className="border-y border-line bg-secondary/20" id="client-testimonials">
      <Container className="py-14 text-center sm:py-20">
        <Quote aria-hidden="true" className="mx-auto mb-4 text-primary" size={30} strokeWidth={1.4} />
        <SectionHeading align="center" description={description} id="testimonials-title" title={title} />
        {items.length ? (
          <ul className="motion-stagger mt-7 grid gap-4 text-left md:grid-cols-2">
            {items.map((item) => (
              <TestimonialCard as="li" image={toCardContent(item).image} key={item.id} metadata={item.label} name={item.name} quote={item.details} rating={item.rating} />
            ))}
          </ul>
        ) : <p className="mx-auto mt-4 max-w-md text-muted">{publicPages.testimonials.description}</p>}
        <ButtonLink className="mt-4" href={publicPages.testimonials.href} size="sm" variant="link">{actionLabel}</ButtonLink>
      </Container>
    </section>
  );
}
