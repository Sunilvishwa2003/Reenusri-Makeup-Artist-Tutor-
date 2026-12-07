import { Brush, Images, Sparkles } from "lucide-react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { CourseCard } from "@/components/business/course-card";
import { PortfolioCard } from "@/components/business/portfolio-card";
import { ServiceCard } from "@/components/business/service-card";
import { TestimonialCard } from "@/components/business/testimonial-card";
import { AchievementsSection } from "@/components/sections/about/achievements-section";
import { BehindTheScenes } from "@/components/sections/about/behind-the-scenes";
import { ProfessionalJourney } from "@/components/sections/about/professional-journey";
import { Badge } from "@/components/ui/badge";
import { Breadcrumb } from "@/components/ui/breadcrumb";
import { Button, ButtonLink } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Container } from "@/components/ui/container";
import { EmptyState } from "@/components/ui/empty-state";
import { Input, Select, Textarea } from "@/components/ui/form-field";
import { SectionHeading } from "@/components/ui/section-heading";
import { Skeleton } from "@/components/ui/skeleton";
import { homepageConfig } from "@/data/homepage";

export const metadata: Metadata = {
  title: "Component preview",
  robots: { index: false, follow: false },
};

const swatches = [
  { name: "Background", value: "#FFF8F3", background: "bg-background" },
  { name: "Primary", value: "#B76E79", background: "bg-primary" },
  { name: "Secondary", value: "#E8C4C4", background: "bg-secondary" },
  { name: "Accent", value: "#C6A15B", background: "bg-accent" },
  { name: "Text", value: "#292323", background: "bg-text" },
  { name: "Surface", value: "#FFFFFF", background: "bg-surface" },
];

const layoutPhoto = { ...homepageConfig.trainingPhoto, caption: "Illustrative image used for layout testing." };

export default function ComponentPreview() {
  if (process.env.NODE_ENV !== "development") notFound();

  return (
    <Container className="space-y-12 pt-8 pb-16 sm:space-y-16">
      <div className="space-y-5">
        <Breadcrumb items={[{ label: "Home", href: "/" }, { label: "Component preview" }]} />
        <SectionHeading as="h1" description="Development examples of colours, controls, and website components." title="Component preview" />
      </div>

      <section aria-labelledby="palette" className="space-y-5">
        <SectionHeading id="palette" title="Palette" />
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
          {swatches.map(({ name, value, background }) => (
            <Card as="li" key={name}>
              <div aria-hidden="true" className={`h-16 border-b border-line ${background}`} />
              <div className="px-3 py-3 text-sm"><p className="font-semibold">{name}</p><p className="text-muted">{value}</p></div>
            </Card>
          ))}
        </ul>
      </section>

      <section aria-labelledby="actions" className="space-y-5">
        <SectionHeading id="actions" title="Actions and badges" />
        <Card className="space-y-5 p-5 sm:p-7">
          <div className="flex flex-wrap items-center gap-3">
            <Button size="lg">Primary</Button>
            <Button variant="secondary">Secondary</Button>
            <Button size="sm" variant="outline">Outline</Button>
            <Button variant="ghost">Ghost</Button>
            <ButtonLink href="#forms" variant="link">Link button</ButtonLink>
            <Button aria-label="Decorative example" size="icon" variant="outline"><Sparkles aria-hidden="true" size={17} /></Button>
            <Button disabled>Disabled</Button>
          </div>
          <div className="on-inverse flex flex-wrap gap-3 rounded-xl bg-inverse p-4">
            <Button variant="inverse">Inverse</Button>
            <Button variant="inverse-outline">Inverse outline</Button>
          </div>
          <div className="flex flex-wrap gap-2">
            <Badge>Rose label</Badge><Badge tone="gold">Gold label</Badge><Badge tone="neutral">Neutral label</Badge>
          </div>
        </Card>
      </section>

      <section aria-labelledby="forms" className="space-y-5">
        <SectionHeading id="forms" title="Form fields" />
        <Card className="grid gap-5 p-5 sm:grid-cols-2 sm:p-7">
          <Input description="A hint for the visitor." label="Name" placeholder="Your name" />
          <Input defaultValue="example" error="Enter an email address in a valid format." label="Email" type="email" />
          <Select defaultValue="" label="Topic">
            <option disabled value="">Choose a topic</option>
            <option value="services">Makeup services</option>
            <option value="courses">Makeup training</option>
          </Select>
          <Input disabled label="Disabled field" placeholder="Unavailable" />
          <Textarea fieldClassName="sm:col-span-2" label="Message" placeholder="Write a message" rows={3} />
        </Card>
      </section>

      <section aria-labelledby="cards" className="space-y-5">
        <SectionHeading id="cards" title="Business cards" />
        <div className="grid gap-4 sm:grid-cols-2">
          <ServiceCard cta={{ href: "/services", label: "Browse services" }} description="Optional description for a service card." icon={<Brush size={25} />} metadata="Preview example" title="Makeup service" />
          <PortfolioCard aspect="landscape" cta={{ href: "/portfolio", label: "View portfolio" }} image={{ src: "/images/bridal-style-study.webp", alt: "Illustrative model with bronze eye makeup and a rose silk veil" }} metadata="Illustrative image" title="Portfolio image" />
          <CourseCard cta={{ href: "/courses", label: "Browse courses" }} description="Optional description for a course card." metadata="Preview example" title="Training course" />
          <TestimonialCard metadata="Component example" name="Sample attribution" quote="This example demonstrates quote and attribution styling." />
        </div>
      </section>

      <section aria-labelledby="states" className="space-y-5">
        <SectionHeading id="states" title="Loading and empty states" />
        <div className="grid gap-4 md:grid-cols-2">
          <Card aria-label="Loading placeholder example" className="grid gap-3 p-6" role="group">
            <Skeleton shape="circle" />
            <Skeleton className="max-w-40" shape="text" />
            <Skeleton />
          </Card>
          <EmptyState description="Optional guidance appears here when content is unavailable." icon={<Images size={26} />} title="No items to display" />
        </div>
      </section>
      <ProfessionalJourney milestones={[
        { id: "shown-date", dateLabel: "Date placeholder", title: "Milestone title placeholder", description: "Development example of a timeline entry with text.", approved: true },
        { id: "shown-photo", dateLabel: "Date placeholder", title: "Milestone photo layout", description: "Development example of a timeline entry with an optional photograph.", photo: layoutPhoto, approved: true },
        { id: "hidden-date", dateLabel: "Date placeholder", title: "Unapproved timeline fixture", description: "This fixture verifies that unapproved entries are withheld.", approved: false },
      ]} />
      <AchievementsSection credentials={[
        { id: "shown-credential", title: "Credential layout example", certificate: "Certificate name placeholder", organization: "Issuing organization placeholder", verified: true },
        { id: "hidden-credential", title: "Unverified credential fixture", organization: "Organization placeholder", verified: false },
      ]} />
      <BehindTheScenes items={[
        { id: "shown-photo", title: "Gallery layout example", category: "Makeup preparation", photo: layoutPhoto, approved: true },
        { id: "hidden-photo", title: "Unapproved gallery fixture", category: "Studio", photo: layoutPhoto, approved: false },
      ]} />
    </Container>
  );
}
