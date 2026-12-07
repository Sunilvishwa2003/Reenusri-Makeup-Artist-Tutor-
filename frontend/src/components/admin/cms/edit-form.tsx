"use client";

import Image from "next/image";
import Link from "next/link";
import { startTransition, useActionState, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input, Select, Textarea } from "@/components/ui/form-field";
import { saveCmsRecord, transitionCmsRecord } from "@/lib/cms/actions";
import type { CmsOption } from "@/lib/cms/admin-content";
import type { CmsField } from "@reenusri/shared/lib/cms/modules";
import type { Rows } from "@reenusri/shared/types/database";
import { courseFormGroups } from "@reenusri/shared/lib/cms/modules";
import { useUnsavedGuard } from "./use-unsaved-guard";

type ControlProps = { field: CmsField; value: unknown; options: readonly CmsOption[]; error?: string };

function MediaControl({ field, value, options, error }: ControlProps) {
  const [selected, setSelected] = useState(typeof value === "string" ? value : "");
  const asset = options.find(option => option.value === selected);
  const src = asset && `/api/admin/media/${asset.value}`;
  return <div className="space-y-3">
    <Select error={error} label={field.label} name={field.name} onChange={event => setSelected(event.target.value)} value={selected}>
      <option value="">Choose a media file</option>
      {options.map(option => <option key={option.value} value={option.value}>{option.label}</option>)}
    </Select>
    {src && <div className="space-y-2">
      {asset.mime?.startsWith("video/")
        ? <video aria-label={asset.label} className="max-h-44 w-full max-w-52 rounded-lg bg-inverse" controls preload="metadata" src={src} />
        : <Image alt={`Preview of ${asset.label}`} className="h-36 w-full max-w-52 rounded-lg bg-background object-contain" height={144} src={src} unoptimized width={208} />}
      <div className="flex flex-wrap gap-2 text-sm"><a className="inline-flex min-h-11 items-center text-action underline" href={src} rel="noreferrer" target="_blank">Preview</a>
        <button className="inline-flex min-h-11 items-center text-action underline" onClick={() => setSelected("")} type="button">Remove from this section</button></div>
    </div>}
    <p className="text-sm text-muted"><Link className="text-action underline" href="/admin/media">Upload, replace or edit media in the Media Library</Link>. Select the uploaded file above, then save this record.</p>
  </div>;
}

function FieldControl({ field, value, options, error }: ControlProps) {
  const { label, description, name, required, kind, max, min } = field;
  const props = { label, description, name, required, error };
  const scalar = typeof value === "string" || typeof value === "number" ? value : "";
  if (kind === "toggle") return <div className="grid gap-1">
    <label className="flex min-h-11 items-start gap-3 rounded-lg border border-line bg-background px-3 py-3 text-sm font-medium">
      <input className="mt-0.5 size-4 shrink-0 accent-action" defaultChecked={value === true} name={name} type="checkbox" />
      {label}
    </label>
    {error && <p className="text-sm text-error" role="alert">{error}</p>}
  </div>;
  if (kind === "multiple") {
    const values = Array.isArray(value) ? value.map(String) : [];
    return <fieldset className="min-w-0">
      <legend className="mb-2 text-sm font-semibold text-text">{label}</legend>
      <div className="max-h-44 space-y-1 overflow-y-auto rounded-lg border border-line px-3 py-2">
        {options.length ? options.map(option => <label className="flex min-h-11 items-center gap-3 text-sm break-words" key={option.value}><input className="size-4 shrink-0 accent-action" defaultChecked={values.includes(option.value)} name={name} type="checkbox" value={option.value} />{option.label}</label>)
          : <p className="py-2 text-sm text-muted">No records available.</p>}
        {values.filter(id => !options.some(option => option.value === id)).map(id => <input key={id} name={name} type="hidden" value={id} />)}
      </div>
      {error && <p className="mt-2 text-sm text-error" role="alert">{error}</p>}
      {name === "featured_ids" && <p className="mt-2 text-sm text-muted">Leave empty to use this module’s featured records.</p>}
    </fieldset>;
  }
  if (kind === "image" || kind === "media") return <MediaControl {...{ field, value, options, error }} />;
  if (kind === "reference" || kind === "choice") return (
    <Select {...props} defaultValue={scalar || (kind === "choice" && required ? options[0]?.value : "")}>
      {(kind === "reference" || !required) && <option value="">Choose an option</option>}
      {kind === "reference" && scalar && !options.some(option => option.value === scalar) && <option value={scalar}>Current selection</option>}
      {options.map(option => <option key={option.value} value={option.value}>{option.label}</option>)}
    </Select>
  );
  if (kind === "paragraph" || kind === "lines") return <Textarea {...props} defaultValue={Array.isArray(value) ? value.join("\n") : scalar} maxLength={max ?? (kind === "lines" ? 32100 : undefined)} rows={4} />;
  const numeric = kind === "integer" || kind === "money";
  return <Input {...props} defaultValue={scalar} max={numeric ? max : undefined} maxLength={numeric ? undefined : max} min={min} step={kind === "money" ? "0.01" : numeric ? "1" : undefined} type={numeric ? "number" : kind === "email" || kind === "url" || kind === "date" ? kind : kind === "phone" ? "tel" : "text"} />;
}

export function CmsEditForm({ moduleKey, id, version, fields, values, options, source, archived }: Readonly<{
  moduleKey: string; id: string | null; version: string | null; fields: readonly CmsField[]; values: Record<string, unknown>;
  options: Record<string, readonly CmsOption[]>; source?: Rows["service_catalogue_sources"] | null; archived?: boolean;
}>) {
  const [result, save, pending] = useActionState(saveCmsRecord.bind(null, moduleKey, id, version), {});
  const [dirty, setDirty] = useState(false);
  const editor = useRef<HTMLFormElement>(null);
  useUnsavedGuard(dirty && (moduleKey === "courses" || moduleKey === "course-batches"), editor);
  const imported = Boolean(source?.catalogue_key);
  function control(field: CmsField) {
    return <div className={field.kind === "paragraph" || field.kind === "lines" || field.kind === "multiple" ? "min-w-0 sm:col-span-2" : "min-w-0"} key={field.name}>
      <FieldControl error={result.fields?.[field.name]} field={archived && field.name === "publication_status" ? { ...field, options: field.options?.filter(option => option.value === "draft") } : field}
        options={archived && field.name === "publication_status" ? (options[field.name] ?? []).filter(option => option.value === "draft") : options[field.name] ?? []} value={values[field.name]} />
    </div>;
  }
  return <form action={save} className="grid gap-5 rounded-xl border border-line bg-surface p-4 sm:grid-cols-2 sm:p-6" ref={editor}
    onChange={() => setDirty(true)} onSubmit={event => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    startTransition(() => save(form));
  }}>
    {moduleKey === "services" && <div className="space-y-3 sm:col-span-2">
      {imported && <p className="text-sm text-muted">Catalogue screenshot {source?.screenshot_number} · entry {source?.screenshot_position}</p>}
      <Input defaultValue={source?.source_title} error={result.fields?.source_title} label="Original catalogue title" maxLength={200} name={imported ? undefined : "source_title"} readOnly={imported} />
      {source?.needs_title_review && <label className="flex min-h-11 items-center gap-3 rounded-lg bg-background px-3 py-2 text-sm"><input className="size-4 shrink-0 accent-action" name="confirm_title" type="checkbox" /> Confirm the complete display title with the client</label>}
    </div>}
    {moduleKey === "courses" ? courseFormGroups.map(group => <fieldset className="min-w-0 rounded-lg border border-line p-3 sm:col-span-2 sm:p-5" id={group.id} key={group.id}>
      <legend className="px-2 font-display text-xl text-inverse">{group.title}</legend>
      <div className="grid gap-4 sm:grid-cols-2">{fields.filter(field => group.names.includes(field.name)).map(control)}</div>
    </fieldset>) : fields.map(control)}
    <div className="space-y-3 sm:col-span-2">
      {result.error && <p className="text-sm text-error" role="alert">{result.error}</p>}
      <Button disabled={pending} type="submit">{pending ? "Saving…" : "Save changes"}</Button>
    </div>
  </form>;
}

export function TransitionForm({ moduleKey, id, version, operation }: Readonly<{ moduleKey: string; id: string; version: string; operation: "archive" | "restore" | "delete" }>) {
  const [result, submit, pending] = useActionState(transitionCmsRecord.bind(null, moduleKey, id, version, operation), {});
  const label = { archive: "Archive", restore: "Restore as draft", delete: "Delete permanently" }[operation];
  return <form action={submit} className="space-y-2">
    {operation === "delete" && <label className="flex min-h-11 items-center gap-3 text-sm"><input className="size-4 shrink-0 accent-action" name="confirm" required type="checkbox" /> Confirm permanent deletion</label>}
    <Button disabled={pending} size="sm" type="submit" variant="outline">{pending ? "Working…" : label}</Button>
    {result.error && <p className="text-sm text-error" role="alert">{result.error}</p>}
  </form>;
}
