import type { Metadata } from "next";
import { PlaceholderPage } from "@/components/ui/placeholder-page";
import { publicPages } from "@/lib/site";

const page = publicPages.portfolio;

export const metadata: Metadata = {
  title: page.title,
  description: page.description,
};

export default function PortfolioPage() {
  return <PlaceholderPage {...page} />;
}
