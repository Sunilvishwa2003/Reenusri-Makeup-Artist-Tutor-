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
}

export function TestimonialsSection({ items }: Readonly<TestimonialsSectionProps>) {
  return (
    <section aria-labelledby="testimonials-title" className="border-y border-line bg-secondary/20" id="client-testimonials">
      <Container className="py-14 text-center sm:py-20">
        <Quote aria-hidden="true" className="mx-auto mb-4 text-primary" size={30} strokeWidth={1.4} />
        <SectionHeading align="center" id="testimonials-title" title="Client testimonials" />
        {items.length ? (
          <ul className="mt-7 grid gap-4 text-left md:grid-cols-2">
            {items.map((item) => (
              <TestimonialCard as="li" image={toCardContent(item).image} key={item.id} metadata={item.label} name={item.name} quote={item.details} rating={item.rating} />
            ))}
          </ul>
        ) : <p className="mx-auto mt-4 max-w-md text-muted">{publicPages.testimonials.description}</p>}
        <ButtonLink className="mt-4" href={publicPages.testimonials.href} size="sm" variant="link">View testimonials</ButtonLink>
      </Container>
    </section>
  );
}
