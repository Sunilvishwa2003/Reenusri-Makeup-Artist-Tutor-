"use client";

import { Fragment, useRef, useState, type ReactNode } from "react";
import { Button, ButtonLink } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { publicPages } from "@/lib/site";
import { serviceCategories } from "@/types/service";
import { ResilientImage } from "@/components/ui/resilient-image";
import { ServicesGrid } from "./services-grid";

interface ServiceFilterEntry {
  id: string;
  category: string;
  card: ReactNode;
}

type Category = { name: string; image?: { src: string; alt: string } };
const defaultCategories: readonly Category[] = serviceCategories.map(name => ({ name }));

export function ServiceFilters({ entries, categories = defaultCategories }: Readonly<{ entries: readonly ServiceFilterEntry[]; categories?: readonly Category[] }>) {
  const [selected, setSelected] = useState<string | null>(null);
  const allButton = useRef<HTMLButtonElement>(null);
  const all = selected === null || !categories.some(category => category.name === selected);
  const visible = all ? entries : entries.filter(({ category }) => category === selected);
  const count = visible.length;
  const hasImages = categories.some(category => category.image);

  return (
    <div>
      <div aria-label="Service categories" className="space-y-4" role="group">
          <Button
            aria-controls="service-filter-results"
            aria-pressed={all}
            onClick={() => setSelected(null)}
            ref={allButton}
            size="sm"
            variant={all ? "primary" : "outline"}
          >
            All Services
          </Button>
        <div className={hasImages ? "grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-4" : "flex flex-wrap gap-2"}>
          {categories.map(category => hasImages ? <button aria-controls="service-filter-results" aria-pressed={!all && category.name === selected}
            className="motion-card group relative aspect-[4/3] min-w-0 overflow-hidden rounded-2xl border border-[#eadbd2] bg-[#fff8f4] p-2 text-left text-[#351521] shadow-soft transition-shadow hover:shadow-lg focus-visible:outline-offset-4 aria-pressed:ring-2 aria-pressed:ring-action aria-pressed:ring-offset-2 sm:aspect-[5/4] sm:p-3"
            key={category.name} onClick={() => setSelected(category.name)} type="button">
            {category.image && <ResilientImage alt="" className="object-cover object-[center_28%] transition-transform duration-500 group-hover:scale-[1.03] motion-card-image" fill sizes="(min-width: 1024px) 24vw, (min-width: 640px) 32vw, 48vw" src={category.image.src} unoptimized />}
            <span aria-hidden="true" className="absolute inset-x-0 bottom-0 h-2/5 bg-linear-to-t from-[#351521]/75 via-[#351521]/25 to-transparent" />
            <span className="absolute inset-x-2 bottom-2 rounded-lg border border-white/60 bg-[#fff8f4]/95 px-2 py-2 font-display text-sm leading-tight text-[#351521] shadow-sm [overflow-wrap:anywhere] sm:inset-x-3 sm:bottom-3 sm:px-3 sm:text-lg lg:text-xl">{category.name}</span>
          </button> : <Button aria-controls="service-filter-results" aria-pressed={!all && category.name === selected}
            key={category.name} onClick={() => setSelected(category.name)} size="sm" variant={!all && category.name === selected ? "primary" : "outline"}>{category.name}</Button>)}
        </div>
      </div>
      <p className="mt-4 text-sm text-muted" role="status">{count} {count === 1 ? "service" : "services"}</p>
      <div className="mt-5" id="service-filter-results">
        {count > 0 ? (
          <ServicesGrid>{visible.map(({ card, id }) => <Fragment key={id}>{card}</Fragment>)}</ServicesGrid>
        ) : (
          <EmptyState
            action={all
              ? <ButtonLink href={publicPages.contact.href} size="sm" variant="outline">Contact Reenusri</ButtonLink>
              : <Button onClick={() => { setSelected(null); allButton.current?.focus(); }} size="sm" variant="outline">Reset filter</Button>}
            description={all ? "Service details will appear here once approved." : "Choose another category to browse available services."}
            title={all ? "Services coming soon" : "No services in this category"}
          />
        )}
      </div>
    </div>
  );
}
