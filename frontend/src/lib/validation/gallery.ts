import { z } from "zod";
import type { PortfolioFilters } from "@reenusri/shared/types/gallery";

const slug = z.string().max(120).regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/);
export const portfolioPageSize = 12;
export const maxPortfolioPage = 1000;

export function parsePortfolioFilters(params: Record<string, unknown>): PortfolioFilters {
  const page = typeof params.page === "string" && /^\d{1,4}$/.test(params.page) ? Number(params.page) : 1;
  const q = z.string().trim().max(80).regex(/^[^\p{Cc}]*$/u).safeParse(params.q).data;
  return {
    category: slug.safeParse(params.category).data,
    q: q || undefined,
    service: slug.safeParse(params.service).data,
    artist: slug.safeParse(params.artist).data,
    page: Math.max(1, Math.min(maxPortfolioPage, page)),
  };
}

export function portfolioQuery(filters: PortfolioFilters) {
  const params = new URLSearchParams();
  if (filters.category) params.set("category", filters.category);
  if (filters.q) params.set("q", filters.q);
  if (filters.service) params.set("service", filters.service);
  if (filters.artist) params.set("artist", filters.artist);
  if (filters.page > 1) params.set("page", String(filters.page));
  return params.toString();
}

export function portfolioHref(filters: PortfolioFilters) {
  const query = portfolioQuery(filters);
  return query ? `/portfolio?${query}` : "/portfolio";
}
