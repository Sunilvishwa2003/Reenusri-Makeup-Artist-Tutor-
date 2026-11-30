import type { ReactNode } from "react";
import { InnerPageBanner } from "@/components/layout/inner-page-banner";
import { Container } from "@/components/ui/container";
import type { PublicPage } from "@/types/site";

export function CmsPublicListing({ page, children }: Readonly<{ page: PublicPage; children: ReactNode }>) {
  return <>
    <InnerPageBanner breadcrumbs={[{ label: "Home", href: "/" }, { label: page.title }]} description={page.description} title={page.title} />
    <Container className="py-12 sm:py-16">{children}</Container>
  </>;
}

export const publicCardGrid = "grid gap-4 sm:grid-cols-2 lg:grid-cols-3";
