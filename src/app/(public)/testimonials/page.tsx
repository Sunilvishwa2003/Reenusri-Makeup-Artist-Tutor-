import type { Metadata } from "next";
import { PlaceholderPage } from "@/components/ui/placeholder-page";
import { publicPages } from "@/lib/site";

const page = publicPages.testimonials;

export const metadata: Metadata = {
  title: page.title,
  description: page.description,
};

export default function TestimonialsPage() {
  return <PlaceholderPage {...page} />;
}
