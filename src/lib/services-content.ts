import { cache } from "react";
import { serviceCatalog } from "@/data/services";
import { getHomeContent } from "@/lib/home-content";
import { resolveServiceCatalog } from "@/lib/service-catalog";
import type { StoredHomeContent } from "@/lib/validation/home-content";
import { cmsEnabled } from "@/lib/supabase/config";
import { getCmsServiceBySlug, getCmsServices } from "@/lib/cms/public-services";

function catalog(home?: StoredHomeContent) {
  return resolveServiceCatalog(serviceCatalog, {
    featuredDrafts: home && home.revision !== "initial" ? home.content.services : undefined,
    showDrafts: process.env.NODE_ENV === "development",
  });
}

export function getFeaturedServices(home: StoredHomeContent) {
  return catalog(home).featured;
}

export const getVisibleServices = cache(async () => {
  if (cmsEnabled()) return getCmsServices();
  const home = process.env.NODE_ENV === "development" ? await getHomeContent() : undefined;
  return catalog(home).visible;
});

export const getServiceBySlug = cache(async (slug: string) => {
  if (cmsEnabled()) return getCmsServiceBySlug(slug);
  return (await getVisibleServices()).find((service) => service.slug === slug);
});
