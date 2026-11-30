import { ButtonLink } from "@/components/ui/button";
import { Container } from "@/components/ui/container";
import { SectionHeading } from "@/components/ui/section-heading";
import { getPortfolioPreview } from "@/lib/gallery/queries";
import { portfolioHref } from "@/lib/validation/gallery";
import { PortfolioGrid } from "./portfolio-grid";

export async function RelatedPortfolio({ kind, slug, headingId }: Readonly<{ kind: "service" | "artist"; slug: string; headingId: string }>) {
  const items = await getPortfolioPreview({ p_service: kind === "service" ? slug : undefined, p_artist: kind === "artist" ? slug : undefined, p_limit: 3 });
  if (!items.length) return null;
  return <section aria-labelledby={headingId} className="border-y border-line bg-secondary/20">
    <Container className="py-10 sm:py-14">
      <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
        <SectionHeading id={headingId} title="Related portfolio work" />
        <ButtonLink href={portfolioHref({ [kind]: slug, page: 1 })} size="sm" variant="outline">View in portfolio</ButtonLink>
      </div>
      <PortfolioGrid initial={{ items, hasMore: false, failed: false }} />
    </Container>
  </section>;
}
