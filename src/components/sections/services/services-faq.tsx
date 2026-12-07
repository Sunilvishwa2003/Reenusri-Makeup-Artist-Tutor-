import { ChevronDown } from "lucide-react";
import { Container } from "@/components/ui/container";
import { SectionHeading } from "@/components/ui/section-heading";
import type { ServiceFaq } from "@/types/service";

export function ServicesFAQ({ items }: Readonly<{ items: readonly ServiceFaq[] }>) {
  const approved = items.filter(({ isApproved, question, answer }) => isApproved && question.trim() && answer.trim());
  if (!approved.length) return null;
  return (
    <section aria-labelledby="service-faq-title" className="border-y border-line bg-background">
      <Container className="py-14 sm:py-20" width="narrow">
        <SectionHeading id="service-faq-title" title="Frequently asked questions" />
        <div className="mt-7 space-y-3">
          {approved.map(({ id, question, answer }) => (
            <details className="group rounded-2xl border border-line bg-surface" key={id} name="service-faq">
              <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-3 rounded-2xl px-4 py-3 font-semibold text-text marker:hidden hover:text-action [overflow-wrap:anywhere] sm:px-6 [&::-webkit-details-marker]:hidden">
                <span>{question}</span>
                <ChevronDown aria-hidden="true" className="shrink-0 text-action group-open:rotate-180 motion-safe:transition-transform" size={19} />
              </summary>
              <p className="px-4 pt-1 pb-4 leading-relaxed text-muted [overflow-wrap:anywhere] sm:px-6">{answer}</p>
            </details>
          ))}
        </div>
      </Container>
    </section>
  );
}
