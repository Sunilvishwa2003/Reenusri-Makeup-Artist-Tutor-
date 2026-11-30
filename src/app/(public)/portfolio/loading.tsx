import { InnerPageBanner } from "@/components/layout/inner-page-banner";
import { Container } from "@/components/ui/container";
import { Skeleton } from "@/components/ui/skeleton";

export default function PortfolioLoading() {
  return <>
    <InnerPageBanner breadcrumbs={[{ label: "Home", href: "/" }, { label: "Portfolio" }]} title="Portfolio" />
    <Container className="grid gap-5 py-12 sm:grid-cols-2 lg:grid-cols-3" width="wide">
      <p className="sr-only" role="status">Loading portfolio</p>
      {[1, 2, 3].map(item => <Skeleton className="aspect-[4/5]" key={item} />)}
    </Container>
  </>;
}
