import { Breadcrumb, type BreadcrumbItem } from "@/components/ui/breadcrumb";
import { Container } from "@/components/ui/container";
import { SectionHeading } from "@/components/ui/section-heading";

interface InnerPageBannerProps {
  title: string;
  description?: string;
  breadcrumbs: readonly BreadcrumbItem[];
}

export function InnerPageBanner({ title, description, breadcrumbs }: Readonly<InnerPageBannerProps>) {
  return (
    <section aria-labelledby="page-title" className="border-b border-line bg-linear-to-br from-secondary/40 to-background">
      <Container className="pt-4 pb-10 sm:pt-5 sm:pb-14">
        <Breadcrumb items={breadcrumbs} />
        <SectionHeading align="center" as="h1" className="mt-4 sm:mt-5" description={description} id="page-title" title={title} />
      </Container>
    </section>
  );
}
