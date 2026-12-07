import { Eye, Target } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Container } from "@/components/ui/container";
import { SectionHeading } from "@/components/ui/section-heading";
import type { PurposeStatement } from "@/types/about";

const icons = { eye: Eye, target: Target };
const titles = { vision: "Vision", mission: "Mission" };

interface VisionMissionProps {
  statements: readonly PurposeStatement[];
  showDrafts?: boolean;
}

export function VisionMission({ statements, showDrafts = false }: Readonly<VisionMissionProps>) {
  const visible = statements.filter(({ approved }) => approved || showDrafts);
  if (!visible.length) return null;

  return (
    <section aria-labelledby="purpose-title" className="border-y border-line bg-secondary/20">
      <Container className="py-14 sm:py-20">
        <SectionHeading id="purpose-title" title="Vision and mission" />
        <ul className="mt-7 grid gap-4 sm:grid-cols-2">
          {visible.map(({ kind, text, icon, approved }) => {
            const Icon = icon ? icons[icon] : undefined;
            return (
              <Card as="li" className="p-6 sm:p-8" key={kind}>
                {Icon && <Icon aria-hidden="true" className="mb-3 text-action" size={24} />}
                <h3 className="font-display text-2xl text-inverse">{titles[kind]}</h3>
                <p className="mt-2 leading-relaxed text-muted">{text}</p>
                {!approved && <Badge className="mt-4">Awaiting client approval</Badge>}
              </Card>
            );
          })}
        </ul>
      </Container>
    </section>
  );
}
