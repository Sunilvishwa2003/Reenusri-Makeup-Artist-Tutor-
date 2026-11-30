"use client";

import { ArrowDown, ArrowUp, Plus, Trash2 } from "lucide-react";
import { useActionState, useState } from "react";
import { publishHome } from "@/app/(admin)/admin/home/actions";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { Input, Select, Textarea } from "@/components/ui/form-field";
import {
  heroFieldLimits, homeSectionKeys, homeSections, maxHomeItems, type HomeSection,
} from "@/lib/home-editor-fields";
import type { HomeItem, StoredHomeContent } from "@/lib/validation/home-content";
import { serviceCategories } from "@/types/service";

const sections = ["hero", ...homeSectionKeys] as const;
const sectionHeadingId = "editor-section";

interface ItemListEditorProps {
  section: HomeSection;
  items: HomeItem[];
  onChange: (items: HomeItem[]) => void;
}

function ItemListEditor({ section, items, onChange }: Readonly<ItemListEditorProps>) {
  const settings = homeSections[section];

  function updateItem(id: string, patch: Partial<Omit<HomeItem, "id">>) {
    onChange(items.map((item) => item.id === id ? { ...item, ...patch } : item));
  }

  function moveItem(index: number, shift: -1 | 1) {
    const target = index + shift;
    if (target < 0 || target >= items.length) return;
    const next = [...items];
    [next[index], next[target]] = [next[target], next[index]];
    onChange(next);
  }

  return (
    <section aria-labelledby={sectionHeadingId} className="grid gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="font-display text-3xl text-inverse" id={sectionHeadingId}>{settings.title}</h2>
        <Button
          disabled={items.length >= maxHomeItems}
          onClick={() => onChange([...items, { id: crypto.randomUUID(), name: "", details: "", label: "", image: "", imageAlt: "" }])}
          size="sm"
          variant="outline"
        >
          <Plus aria-hidden="true" size={16} /> Add {settings.item}
        </Button>
      </div>
      {section === "services" && (
        <p className="max-w-2xl text-sm leading-relaxed text-muted">
          Service edits are visible in development. The public homepage uses approved catalog copy and the featured order selected here.
        </p>
      )}
      {items.length === 0 && <EmptyState title="This section has no items yet." />}
      {items.map((item, index) => (
        <fieldset className="grid min-w-0 gap-4 rounded-2xl border border-line bg-surface p-5 sm:p-6" key={item.id}>
          <legend className="px-2 font-semibold text-inverse">Item {index + 1}</legend>
          <div className="flex flex-wrap justify-end gap-2">
            <Button aria-label={`Move item ${index + 1} up`} disabled={index === 0} onClick={() => moveItem(index, -1)} size="icon" variant="outline"><ArrowUp aria-hidden="true" size={16} /></Button>
            <Button aria-label={`Move item ${index + 1} down`} disabled={index === items.length - 1} onClick={() => moveItem(index, 1)} size="icon" variant="outline"><ArrowDown aria-hidden="true" size={16} /></Button>
            <Button aria-label={`Remove item ${index + 1}`} onClick={() => onChange(items.filter(({ id }) => id !== item.id))} size="sm" variant="outline"><Trash2 aria-hidden="true" size={16} /> Remove</Button>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <Input label={settings.name} maxLength={100} onChange={(event) => updateItem(item.id, { name: event.target.value })} required value={item.name} />
            {section === "services" ? (
              <Select
                label="Service category"
                onChange={(event) => updateItem(item.id, { category: serviceCategories.find((category) => category === event.target.value) })}
                value={item.category ?? ""}
              >
                <option value="">Use catalog or draft default</option>
                {serviceCategories.map((category) => <option key={category} value={category}>{category}</option>)}
              </Select>
            ) : <Input label={settings.label} maxLength={80} onChange={(event) => updateItem(item.id, { label: event.target.value })} value={item.label} />}
          </div>
          <Textarea label={settings.details} maxLength={600} onChange={(event) => updateItem(item.id, { details: event.target.value })} required={section === "testimonials"} rows={3} value={item.details} />
          <div className="grid gap-4 sm:grid-cols-2">
            <Input label="Image URL or /images/ path" maxLength={600} onChange={(event) => updateItem(item.id, { image: event.target.value })} required={section === "portfolio"} value={item.image} />
            <Input label="Image description" maxLength={180} onChange={(event) => updateItem(item.id, { imageAlt: event.target.value })} required={Boolean(item.image)} value={item.imageAlt} />
          </div>
          {section === "testimonials" && (
            <Select
              label="Customer rating (optional)"
              onChange={(event) => updateItem(item.id, { rating: event.target.value ? Number(event.target.value) : undefined })}
              value={item.rating ?? ""}
            >
              <option value="">No rating supplied</option>
              {[1, 2, 3, 4, 5].map((rating) => <option key={rating} value={rating}>{rating} out of 5</option>)}
            </Select>
          )}
        </fieldset>
      ))}
    </section>
  );
}

export function HomeEditor({ initial }: Readonly<{ initial: StoredHomeContent }>) {
  const [section, setSection] = useState<"hero" | HomeSection>("services");
  const [content, setContent] = useState(initial.content);
  const [result, action, pending] = useActionState(publishHome, { message: "" });

  return (
    <form action={action} className="mt-6">
      <p className="max-w-2xl leading-relaxed text-muted">
        Edit the hero copy and the four content lists. Publishing applies these changes to the public homepage.
      </p>
      <input name="homepage" type="hidden" value={JSON.stringify({ revision: result.revision ?? initial.revision, content })} />
      <fieldset className="grid min-w-0 gap-6 disabled:opacity-70" disabled={pending}>
        <legend className="sr-only">Homepage content</legend>
        <div aria-label="Homepage sections" className="mt-6 flex flex-wrap gap-2" role="group">
          {sections.map((key) => (
            <Button
              aria-pressed={key === section}
              key={key}
              onClick={() => setSection(key)}
              size="sm"
              variant={key === section ? "primary" : "outline"}
            >
              {key === "hero" ? "Hero banner" : homeSections[key].title}
            </Button>
          ))}
        </div>
        {section === "hero" ? (
          <section aria-labelledby={sectionHeadingId} className="grid gap-4 rounded-2xl border border-line bg-surface p-5 sm:p-6">
            <h2 className="font-display text-3xl text-inverse" id={sectionHeadingId}>Hero banner</h2>
            <Input
              label="Homepage headline"
              maxLength={heroFieldLimits.headline}
              onChange={(event) => setContent({ ...content, hero: { ...content.hero, headline: event.target.value } })}
              required
              value={content.hero.headline}
            />
            <Textarea
              label="Supporting description"
              maxLength={heroFieldLimits.description}
              onChange={(event) => setContent({ ...content, hero: { ...content.hero, description: event.target.value } })}
              required
              rows={3}
              value={content.hero.description}
            />
          </section>
        ) : (
          <ItemListEditor items={content[section]} onChange={(items) => setContent({ ...content, [section]: items })} section={section} />
        )}
        <div className="sticky bottom-0 flex flex-wrap items-center gap-3 border-t border-line bg-background py-4">
          <Button type="submit">{pending ? "Publishing…" : "Publish changes"}</Button>
          <p className={`text-sm ${result.failed ? "font-semibold text-error" : "text-muted"}`} role={result.failed ? "alert" : "status"}>{result.message}</p>
        </div>
      </fieldset>
    </form>
  );
}
