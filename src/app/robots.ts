import type { MetadataRoute } from "next";
import { restrictIndexing } from "@/lib/deployment-env";
import { getSiteOrigin } from "@/lib/site-origin";

export default function robots(): MetadataRoute.Robots {
  if (restrictIndexing()) return { rules: { userAgent: "*", disallow: "/" } };
  const origin = getSiteOrigin();
  return {
    rules: { userAgent: "*", allow: "/", disallow: ["/admin", "/api/", "/component-preview"] },
    sitemap: origin ? origin + "/sitemap.xml" : undefined,
  };
}
