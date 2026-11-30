"use client";

import { Fragment, useRef, useState, type ReactNode } from "react";
import { Button, ButtonLink } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { publicPages } from "@/lib/site";
import { serviceCategories } from "@/types/service";
import { ServicesGrid } from "./services-grid";

interface ServiceFilterEntry {
  id: string;
  category: string;
  card: ReactNode;
}

export function ServiceFilters({ entries, categories = serviceCategories }: Readonly<{ entries: readonly ServiceFilterEntry[]; categories?: readonly string[] }>) {
  const [selected, setSelected] = useState<string | null>(null);
  const allButton = useRef<HTMLButtonElement>(null);
  const all = selected === null || !categories.includes(selected);
  const visible = all ? entries : entries.filter(({ category }) => category === selected);
  const count = visible.length;

  return (
    <div>
      <div aria-label="Service categories" className="flex flex-wrap gap-2" role="group">
        {[null, ...categories].map((category) => (
          <Button
            aria-controls="service-filter-results"
            aria-pressed={category === null ? all : !all && category === selected}
            key={category === null ? "all" : `category-${category}`}
            onClick={() => setSelected(category)}
            ref={category === null ? allButton : undefined}
            size="sm"
            variant={(category === null ? all : !all && category === selected) ? "primary" : "outline"}
          >
            {category ?? "All Services"}
          </Button>
        ))}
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
