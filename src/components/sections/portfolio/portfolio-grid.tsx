"use client";

import { useEffect, useRef, useState } from "react";
import { ButtonLink } from "@/components/ui/button";
import type { PortfolioFilters, PortfolioPageResult } from "@/types/gallery";
import { portfolioHref, portfolioQuery } from "@/lib/validation/gallery";
import { PortfolioLightbox } from "./portfolio-lightbox";
import { PortfolioPreviewImage } from "./portfolio-media";

export function PortfolioGrid({ initial, filters, headingLevel = "h3" }: Readonly<{
  initial: PortfolioPageResult;
  filters?: PortfolioFilters;
  headingLevel?: "h3" | "h4";
}>) {
  const [items, setItems] = useState(initial.items);
  const [page, setPage] = useState(filters?.page ?? 1);
  const [hasMore, setHasMore] = useState(initial.hasMore);
  const [pending, setPending] = useState(false);
  const [failed, setFailed] = useState(false);
  const [opened, setOpened] = useState<{ index: number; trigger: HTMLButtonElement } | null>(null);
  const controller = useRef<AbortController | null>(null);
  const focusNewLook = useRef<string | null>(null);
  const Title = headingLevel;
  const next = filters ? { ...filters, page: page + 1 } : null;

  useEffect(() => () => controller.current?.abort(), []);
  useEffect(() => {
    if (!focusNewLook.current) return;
    document.getElementById(`look-${focusNewLook.current}`)?.querySelector("button")?.focus();
    focusNewLook.current = null;
  }, [items]);

  async function loadMore(nextFilters: PortfolioFilters, keyboard: boolean) {
    if (controller.current) return;
    const signal = new AbortController();
    controller.current = signal;
    setPending(true);
    setFailed(false);
    try {
      const response = await fetch(`/api/portfolio?${portfolioQuery(nextFilters)}`, { signal: signal.signal });
      if (!response.ok) throw new Error("Portfolio unavailable");
      const result: PortfolioPageResult = await response.json();
      const seen = new Set(items.map(item => item.id));
      const added = result.items.filter(item => !seen.has(item.id));
      if (keyboard) focusNewLook.current = added[0]?.slug ?? null;
      setItems(previous => [...previous, ...added]);
      setHasMore(result.hasMore);
      setPage(nextFilters.page);
    } catch {
      if (!signal.signal.aborted) setFailed(true);
    } finally {
      controller.current = null;
      if (!signal.signal.aborted) setPending(false);
    }
  }

  return <>
    {filters && <p aria-live="polite" className="mb-4 text-sm text-muted" role="status">{items.length} {items.length === 1 ? "look" : "looks"} shown</p>}
    <ul aria-busy={pending} className="motion-stagger grid grid-cols-2 items-start gap-x-3 gap-y-6 sm:gap-x-5 sm:gap-y-8 lg:grid-cols-3">
      {items.map((item, index) => <li className="min-w-0" id={`look-${item.slug}`} key={item.id}>
        <button aria-haspopup="dialog" aria-label={`Open ${item.media_type} preview for ${item.title}`} className="motion-card group block w-full overflow-hidden rounded-xl border border-line bg-surface text-start"
          onClick={event => setOpened({ index, trigger: event.currentTarget })} type="button">
          <PortfolioPreviewImage item={item} />
        </button>
        <div className="mt-3">
          {(item.category_title || item.media_type === "video") && <p className="mb-1 text-sm font-medium text-action">{[item.category_title, item.media_type === "video" && "Video"].filter(Boolean).join(" · ")}</p>}
          <Title className="font-display text-2xl text-inverse [overflow-wrap:anywhere]">{item.title}</Title>
        </div>
      </li>)}
    </ul>
    {next && hasMore && <div className="mt-8 text-center">
      <ButtonLink aria-busy={pending} aria-disabled={pending} href={portfolioHref(next)} onClick={event => {
        if (!event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey) {
          event.preventDefault();
          void loadMore(next, event.detail === 0);
        }
      }} prefetch={false} variant="outline">{pending ? "Loading looks…" : "Load more looks"}</ButtonLink>
      {failed && <p className="mt-3 text-sm text-error" role="alert">More looks could not be loaded. Try again.</p>}
    </div>}
    {opened && items[opened.index] && <PortfolioLightbox index={opened.index} items={items} onClose={() => setOpened(null)}
      onStep={step => setOpened(current => current && { ...current, index: (current.index + step + items.length) % items.length })} trigger={opened.trigger} />}
  </>;
}
