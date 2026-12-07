import { Award } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Container } from "@/components/ui/container";
import { EditorialPhoto } from "@/components/ui/editorial-photo";
import { SectionHeading } from "@/components/ui/section-heading";
import type { Credential } from "@/types/about";

interface AchievementsSectionProps {
  credentials: readonly Credential[];
}

export function AchievementsSection({ credentials }: Readonly<AchievementsSectionProps>) {
  const verified = credentials.filter((credential) => credential.verified);
  if (!verified.length) return null;

  return (
    <section aria-labelledby="credentials-title" className="bg-surface">
      <Container className="py-14 sm:py-20">
        <SectionHeading id="credentials-title" title="Achievements and certifications" />
        <ul className="mt-7 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {verified.map(({ id, title, certificate, organization, year, photo }) => (
            <Card as="li" className="p-6" key={id}>
              <Award aria-hidden="true" className="mb-3 text-action" size={24} />
              <h3 className="font-display text-2xl leading-tight text-inverse">{title}</h3>
              <dl className="mt-3 grid gap-3 text-sm leading-relaxed text-muted">
                {certificate && <div><dt className="font-semibold text-text">Certificate</dt><dd>{certificate}</dd></div>}
                <div><dt className="font-semibold text-text">Issued by</dt><dd>{organization}</dd></div>
                {year !== undefined && <div><dt className="font-semibold text-text">Year</dt><dd><time dateTime={String(year)}>{year}</time></dd></div>}
              </dl>
              {photo && (
                <EditorialPhoto className="mt-4" frameClassName="aspect-[4/3] rounded-lg" photo={photo} sizes="(min-width: 1024px) 30vw, (min-width: 640px) 45vw, 100vw" />
              )}
            </Card>
          ))}
        </ul>
      </Container>
    </section>
  );
}
