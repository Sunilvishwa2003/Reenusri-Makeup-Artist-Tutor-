import { getPortfolioPage } from "@/lib/gallery/queries";
import { parsePortfolioFilters } from "@/lib/validation/gallery";

export async function GET(request: Request) {
  const query = new URL(request.url).searchParams;
  const result = await getPortfolioPage(parsePortfolioFilters(Object.fromEntries(query)));
  return Response.json(result, { status: result.failed ? 503 : 200, headers: { "Cache-Control": "no-store" } });
}
