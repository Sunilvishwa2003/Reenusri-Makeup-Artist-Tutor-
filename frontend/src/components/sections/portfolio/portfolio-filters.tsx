import Link from "next/link";
import { Search } from "lucide-react";
import { Button, ButtonLink } from "@/components/ui/button";
import { Input } from "@/components/ui/form-field";
import { portfolioHref } from "@/lib/validation/gallery";
import type { PortfolioFilters as Filters } from "@reenusri/shared/types/gallery";

interface Props {
  filters: Filters;
  categories: readonly { slug: string; title: string }[];
}

export function PortfolioFilters({ filters, categories }: Readonly<Props>) {
  const current = categories.find(item => item.slug === filters.category)
    ?? categories.find(item => item.slug === `gallery-${filters.category}`);
  const options = [{ title: "All Looks", slug: undefined }, ...categories];
  const filtering = filters.q || filters.category || filters.service || filters.artist || filters.page > 1;
  return <div className="mb-8 grid gap-5 rounded-2xl border border-line bg-surface px-4 py-5 sm:px-6">
    <form action="/portfolio" className="flex flex-wrap items-end gap-3" role="search">
      <Input defaultValue={filters.q ?? ""} fieldClassName="w-full max-w-xl sm:flex-1" label="Search looks" maxLength={80} name="q" placeholder="Look title or makeup service" type="search" />
      {filters.category && <input name="category" type="hidden" value={filters.category} />}
      {filters.service && <input name="service" type="hidden" value={filters.service} />}
      {filters.artist && <input name="artist" type="hidden" value={filters.artist} />}
      <Button size="sm" type="submit"><Search aria-hidden="true" size={17} /> Search</Button>
      {filtering && <ButtonLink href="/portfolio" prefetch={false} size="sm" variant="ghost">Reset filters</ButtonLink>}
    </form>
    {categories.length > 0 && <nav aria-label="Portfolio categories" className="flex flex-wrap gap-2">
      {options.map(({ title, slug }) => {
        const active = slug ? current?.slug === slug : !filters.category;
        return <Link aria-current={active ? "true" : undefined} className={`inline-flex min-h-11 items-center rounded-full border px-3 py-2 text-sm font-semibold [overflow-wrap:anywhere] ${active ? "border-action bg-action text-white" : "border-control text-action hover:bg-secondary/35"}`}
          href={portfolioHref({ ...filters, page: 1, category: slug })} key={slug ?? "all"} prefetch={false}>{title}</Link>;
      })}
    </nav>}
  </div>;
}
