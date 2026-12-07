import { Container } from "@/components/ui/container";
import { EditorialPhoto } from "@/components/ui/editorial-photo";
import { SectionHeading } from "@/components/ui/section-heading";
import type { CareerMilestone } from "@/types/about";

interface ProfessionalJourneyProps {
  milestones: readonly CareerMilestone[];
}

export function ProfessionalJourney({ milestones }: Readonly<ProfessionalJourneyProps>) {
  const published = milestones.filter(({ approved }) => approved);
  if (!published.length) return null;

  return (
    <section aria-labelledby="journey-title" className="border-y border-line bg-background">
      <Container className="py-14 sm:py-20" width="narrow">
        <SectionHeading id="journey-title" title="Professional journey" />
        <ol className="mt-8 ms-1.5 border-s border-control">
          {published.map(({ id, dateLabel, dateTime, title, description, photo }) => (
            <li className="relative ps-5 pb-8 last:pb-0 [overflow-wrap:anywhere] sm:ps-8" key={id}>
              <span aria-hidden="true" className="absolute -start-[0.375rem] top-1.5 size-3 rounded-full border-2 border-background bg-action" />
              {dateTime ? (
                <time className="text-sm font-semibold text-action" dateTime={dateTime}>{dateLabel}</time>
              ) : <p className="text-sm font-semibold text-action">{dateLabel}</p>}
              <h3 className="mt-1 font-display text-2xl leading-tight text-inverse">{title}</h3>
              <p className="mt-2 max-w-xl leading-relaxed text-muted">{description}</p>
              {photo && (
                <EditorialPhoto className="mt-4 w-full max-w-sm" frameClassName="aspect-[4/3] rounded-xl" photo={photo} sizes="(min-width: 520px) 384px, calc(100vw - 4rem)" />
              )}
            </li>
          ))}
        </ol>
      </Container>
    </section>
  );
}
