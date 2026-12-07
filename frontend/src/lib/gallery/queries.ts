import "server-only";
import { getCmsCategories, getCmsPublicDb } from "@/lib/cms/public-content";
import { maxPortfolioPage, portfolioPageSize } from "@/lib/validation/gallery";
import type { PortfolioFilters, PortfolioPageResult } from "@reenusri/shared/types/gallery";
import type { Database } from "@reenusri/shared/types/database";

export type PortfolioArgs = Database["public"]["Functions"]["portfolio_items"]["Args"];

async function queryPortfolio(args: PortfolioArgs) {
  const db = await getCmsPublicDb();
  if (!db) return { items: [], failed: false };
  const { data, error } = await db.rpc("portfolio_items", args);
  return { items: data ?? [], failed: Boolean(error) };
}

export async function getPortfolioPage(filters: PortfolioFilters): Promise<PortfolioPageResult> {
  const categories = filters.category ? await getCmsCategories("gallery") : [];
  const category = categories.find(item => item.slug === filters.category)
    ?? categories.find(item => item.slug === `gallery-${filters.category}`);
  const { items, failed } = await queryPortfolio({
    p_category: category?.slug ?? filters.category,
    p_search: filters.q,
    p_service: filters.service,
    p_artist: filters.artist,
    p_offset: (filters.page - 1) * portfolioPageSize,
    p_limit: portfolioPageSize + 1,
  });
  return { items: items.slice(0, portfolioPageSize), hasMore: items.length > portfolioPageSize && filters.page < maxPortfolioPage, failed };
}

export async function getPortfolioPreview(args: PortfolioArgs) {
  return (await queryPortfolio(args)).items;
}
