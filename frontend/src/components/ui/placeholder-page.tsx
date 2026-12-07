import { Breadcrumb } from "@/components/ui/breadcrumb";
import { ButtonLink } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Container } from "@/components/ui/container";
import { SectionHeading } from "@/components/ui/section-heading";
import type { PublicPage } from "@reenusri/shared/types/site";

export function PlaceholderPage({ title, description }: Readonly<PublicPage>) {
  return (
    <Container className="space-y-5 py-8 sm:py-16">
      <Breadcrumb items={[{ label: "Home", href: "/" }, { label: title }]} />
      <Card className="px-6 py-10 sm:px-12 sm:py-16">
        <SectionHeading as="h1" description={description} title={title} />
        <ButtonLink className="mt-5" href="/" size="sm" variant="link">Back to home</ButtonLink>
      </Card>
    </Container>
  );
}
