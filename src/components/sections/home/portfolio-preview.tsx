import { PortfolioCard } from "@/components/business/portfolio-card";
import { ButtonLink } from "@/components/ui/button";
import { Container } from "@/components/ui/container";
import { EmptyState } from "@/components/ui/empty-state";
import { SectionHeading } from "@/components/ui/section-heading";
import { publicPages } from "@/lib/site";
import type { HomeItem } from "@/lib/validation/home-content";
import { toCardContent } from "./card-content";

interface PortfolioPreviewProps {
  items: readonly HomeItem[];
  title?: string;
  description?: string;
  actionLabel?: string;
}

export function PortfolioPreview({ items, title = "Portfolio preview", description, actionLabel = "View Full Portfolio" }: Readonly<PortfolioPreviewProps>) {
  const columns = items.length > 2 ? "sm:grid-cols-2 lg:grid-cols-3" : items.length === 2 ? "mx-auto max-w-4xl sm:grid-cols-2" : "mx-auto max-w-md";
  return (
    <section aria-labelledby="portfolio-title" className="border-y border-line bg-secondary/35" id="portfolio-preview">
      <Container className="py-14 sm:py-20">
        <SectionHeading align="center" className="editorial-reveal" description={description} id="portfolio-title" title={title} />
        {items.length ? (
          <ul className={`motion-stagger mt-8 grid gap-4 sm:gap-6 ${columns}`}>
            {items.map((item) => (
              <PortfolioCard
                as="li"
                key={item.id}
                sizes={items.length > 2 ? "(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw" : "(min-width: 960px) 440px, (min-width: 640px) 48vw, 100vw"}
                {...toCardContent(item)}
              />
            ))}
          </ul>
        ) : <EmptyState className="mt-6" description={publicPages.portfolio.description} title="Portfolio coming soon" />}
        <div className="mt-7 text-center">
          <ButtonLink href={publicPages.portfolio.href} variant="outline">{actionLabel}</ButtonLink>
        </div>
      </Container>
    </section>
  );
}
