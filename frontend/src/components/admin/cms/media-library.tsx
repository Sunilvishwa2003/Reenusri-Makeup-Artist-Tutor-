"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { Select } from "@/components/ui/form-field";
import { removeCmsMedia, removeCmsMediaBulk } from "@/lib/cms/media-actions";
import { updateCmsMedia } from "@/lib/cms/media-actions";
import { cleanExpiredGalleryUploads } from "@/lib/gallery/upload-actions";
import type { CmsOption } from "@/lib/cms/admin-content";
import type { CmsFormResult } from "@/lib/cms/actions";

export function MediaRemoval({ options }: Readonly<{ options: readonly CmsOption[] }>) {
  const [result, remove, pending] = useActionState(removeCmsMedia, {});
  return <form action={remove} className="space-y-3">
    <Select disabled={!options.length} label="Library file" name="path" required>
      <option value="">{options.length ? "Choose a file" : "No media files available"}</option>
      {options.map(option => <option key={option.value} value={option.value}>{option.label}</option>)}
    </Select>
    <label className="flex min-h-11 items-center gap-3 text-sm"><input className="size-4 shrink-0 accent-action" disabled={!options.length} name="confirm" required type="checkbox" /> Permanently remove this file</label>
    {result.error && <p className="text-sm text-error" role="alert">{result.error}</p>}
    {result.message && <p className="text-sm text-text" role="status">{result.message}</p>}
    <Button disabled={pending || !options.length} size="sm" type="submit" variant="outline">{pending ? "Removing…" : "Remove file"}</Button>
  </form>;
}

export function MediaBulkRemoval({ options }: Readonly<{ options: readonly CmsOption[] }>) {
  const [result, remove, pending] = useActionState(removeCmsMediaBulk, {});
  return <form action={remove} className="space-y-3 border-t border-line pt-4">
    <fieldset disabled={!options.length || pending}>
      <legend className="text-sm font-semibold text-inverse">Bulk permanent deletion</legend>
      <p className="mt-1 text-sm text-muted">Select up to ten unused files. Each result is checked independently.</p>
      <div className="mt-2 max-h-48 space-y-1 overflow-y-auto rounded-lg border border-line p-2">
        {options.map(option => <label className="flex min-h-11 items-center gap-2 text-sm [overflow-wrap:anywhere]" key={option.value}>
          <input className="size-4 shrink-0 accent-action" name="paths" type="checkbox" value={option.value} /> {option.label}
        </label>)}
      </div>
    </fieldset>
    <label className="flex min-h-11 items-center gap-3 text-sm"><input className="size-4 shrink-0 accent-action" disabled={!options.length || pending} name="confirm" required type="checkbox" /> Confirm permanent deletion of selected files</label>
    {result.error && <p className="text-sm text-error" role="alert">{result.error}</p>}
    {result.message && <p className="text-sm text-text" role="status">{result.message}</p>}
    <Button disabled={pending || !options.length} size="sm" type="submit" variant="outline">{pending ? "Removing…" : "Remove selected files"}</Button>
  </form>;
}

export function ExpiredUploadCleanup() {
  const [result, clean, pending] = useActionState<CmsFormResult, FormData>(cleanExpiredGalleryUploads, {});
  return <form action={clean} className="space-y-2 border-t border-line pt-4">
    <Button disabled={pending} size="sm" type="submit" variant="outline">{pending ? "Clearing uploads…" : "Clear expired uploads"}</Button>
    {result.error && <p className="text-sm text-error" role="alert">{result.error}</p>}
    {result.message && <p className="text-sm text-text" role="status">{result.message}</p>}
  </form>;
}

export function MediaMetadataEditor({ path, title, alt }: Readonly<{ path: string; title: string; alt: string }>) {
  const [result, update, pending] = useActionState(updateCmsMedia, {});
  return <form action={update} className="mt-3 space-y-2 border-t border-line pt-3">
    <input name="path" type="hidden" value={path} />
    <label className="grid min-w-0 gap-1 text-sm font-medium">Title<input className="min-h-11 min-w-0 w-full rounded-md border border-control bg-background px-3" defaultValue={title} maxLength={160} name="title" required /></label>
    <label className="grid min-w-0 gap-1 text-sm font-medium">Alternative text<textarea className="min-h-20 min-w-0 w-full rounded-md border border-control bg-background px-3 py-2" defaultValue={alt} maxLength={240} name="alt_text" /></label>
    {result.error && <p className="text-sm text-error" role="alert">{result.error}</p>}
    {result.message && <p className="text-sm text-text" role="status">{result.message}</p>}
    <Button disabled={pending} size="sm" type="submit" variant="outline">{pending ? "Saving…" : "Save details"}</Button>
  </form>;
}
