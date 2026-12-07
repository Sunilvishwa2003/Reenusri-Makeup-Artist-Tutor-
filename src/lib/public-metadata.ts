import type { Metadata } from "next";
import { getSiteOrigin } from "./site-origin";

export function publicMetadata(path: string, title: string, description: string): Metadata {
  const origin = getSiteOrigin();
  const url = origin ? new URL(path, origin).href : undefined;
  return {
    title,
    description,
    alternates: url ? { canonical: url } : undefined,
    openGraph: { type: "website", title, description, url },
  };
}
