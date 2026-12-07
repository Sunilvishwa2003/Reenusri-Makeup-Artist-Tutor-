import { Brush, Camera, GraduationCap, Heart, Layers, Scissors, Sparkles } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Container } from "@/components/ui/container";
import { SectionHeading } from "@/components/ui/section-heading";
import type { ExpertiseCategory } from "@/types/about";

const icons = { brush: Brush, camera: Camera, heart: Heart, layers: Layers, scissors: Scissors, sparkles: Sparkles, training: GraduationCap };

interface ExpertiseSectionProps {
  categories: readonly ExpertiseCategory[];
}

export function ExpertiseSection({ categories }: Readonly<ExpertiseSectionProps>) {
  if (!categories.length) return null;

  const allProvisional = categories.every(({ approved }) => !approved);
  return (
    <section aria-labelledby="expertise-title" className="border-y border-line bg-background">
      <Container className="py-14 sm:py-20">
        <SectionHeading
          description={allProvisional ? "These categories are provisional and subject to client approval." : undefined}
          id="expertise-title"
          title="Professional expertise"
        />
        <ul className="mt-7 grid gap-3 sm:grid-cols-2 sm:gap-4 lg:grid-cols-4">
          {categories.map(({ id, title, icon, approved }) => {
            const Icon = icons[icon];
            return (
              <Card as="li" className="p-4 sm:p-5" key={id}>
                <div className="flex items-center gap-3">
                  <span aria-hidden="true" className="grid size-10 shrink-0 place-items-center rounded-full bg-secondary/45 text-action">
                    <Icon size={19} strokeWidth={1.65} />
                  </span>
                  <h3 className="min-w-0 font-display text-xl leading-tight text-inverse">{title}</h3>
                </div>
                {!allProvisional && !approved && <Badge className="mt-3">Pending approval</Badge>}
              </Card>
            );
          })}
        </ul>
      </Container>
    </section>
  );
}
