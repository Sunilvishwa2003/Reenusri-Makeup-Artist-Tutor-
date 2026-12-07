import { Brush, GraduationCap, Heart, Sparkles } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Container } from "@/components/ui/container";
import { SectionHeading } from "@/components/ui/section-heading";
import type { BrandStrength } from "@/types/home";

const strengthIcons = { brush: Brush, heart: Heart, graduation: GraduationCap, sparkles: Sparkles };

interface WhyChooseUsProps {
  strengths: readonly BrandStrength[];
  title?: string;
  description?: string;
}

export function WhyChooseUs({ strengths, title, description }: Readonly<WhyChooseUsProps>) {
  const approved = strengths.filter(({ approved }) => approved);
  if (!approved.length && !title && !description) return null;

  return (
    <section aria-labelledby="strengths-title" className="border-y border-line bg-background">
      <Container className="py-14 sm:py-20">
        <SectionHeading align="center" description={description} id="strengths-title" title={title ?? "Why choose us"} />
        {approved.length > 0 && <ul className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {approved.map(({ id, icon, title, description }) => {
            const Icon = strengthIcons[icon];
            return (
              <Card as="li" className="p-6" key={id}>
                <Icon aria-hidden="true" className="mb-4 text-action" size={24} />
                <h3 className="font-display text-2xl text-inverse">{title}</h3>
                <p className="mt-2 text-muted">{description}</p>
              </Card>
            );
          })}
        </ul>}
      </Container>
    </section>
  );
}
