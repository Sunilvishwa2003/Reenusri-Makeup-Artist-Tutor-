import type { MetadataRoute } from "next";
import { connection } from "next/server";
import { getCmsPublicDb } from "@/lib/cms/public-content";
import { restrictIndexing } from "@/lib/deployment-env";
import { getSiteOrigin } from "@/lib/site-origin";
import { publishedSitePolicies } from "@/lib/site-policies";
import { getVisibleServices } from "@/lib/services-content";
import { cmsEnabled } from "@/lib/supabase/config";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  await connection();
  const origin = getSiteOrigin();
  if (!origin || restrictIndexing()) return [];

  const paths = ["/", "/about", "/services", "/portfolio", "/courses", "/testimonials", "/booking", "/contact"];
  paths.push(...publishedSitePolicies().map(policy => policy.href));
  const db = await getCmsPublicDb();
  if (db) {
    const [services, courses] = await Promise.all([
      db.from("services").select("slug").eq("publication_status", "published").is("archived_at", null),
      db.from("courses").select("slug").eq("publication_status", "published").is("archived_at", null),
    ]);
    for (const { slug } of services.data ?? []) paths.push("/services/" + encodeURIComponent(slug));
    for (const { slug } of courses.data ?? []) paths.push("/courses/" + encodeURIComponent(slug));
  } else if (!cmsEnabled()) {
    for (const { slug, isApproved } of await getVisibleServices()) {
      if (isApproved) paths.push("/services/" + encodeURIComponent(slug));
    }
  }
  return paths.map(path => ({ url: new URL(path, origin).href }));
}
