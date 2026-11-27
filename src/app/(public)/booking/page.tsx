import type { Metadata } from "next";
import { PlaceholderPage } from "@/components/ui/placeholder-page";
import { publicPages } from "@/lib/site";

const page = publicPages.booking;

export const metadata: Metadata = {
  title: page.title,
  description: page.description,
};

export default function BookingPage() {
  return <PlaceholderPage {...page} />;
}
