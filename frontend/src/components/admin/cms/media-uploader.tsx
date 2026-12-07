"use client";

import Image from "next/image";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { UploadCloud } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/form-field";
import { mediaExtensions, readMediaBudget, type MediaLimits } from "@reenusri/shared/lib/cms/media-policy";
import { beginGalleryUpload, cancelGalleryUpload, finishGalleryUpload } from "@/lib/gallery/upload-actions";

type Status = "ready" | "starting" | "uploading" | "checking" | "done" | "error" | "cancelled";
type Entry = {
  id: number; file: File; preview?: string; status: Status; progress: number; error?: string; ticket?: string;
};

function uploadFile(target: { url: string; fields?: Record<string, string> }, file: File, onProgress: (percentage: number) => void, request: XMLHttpRequest) {
  return new Promise<void>((resolve, reject) => {
    request.open(target.fields ? "POST" : "PUT", target.url);
    if (!target.fields) {
      request.setRequestHeader("Content-Type", file.type);
      request.setRequestHeader("Cache-Control", "max-age=0");
    }
    request.upload.onprogress = event => {
      if (event.lengthComputable) onProgress(Math.round(event.loaded / event.total * 100));
    };
    request.onload = () => request.status >= 200 && request.status < 300 ? resolve() : reject(new Error("Storage rejected the upload."));
    request.onerror = () => reject(new Error("The upload connection was interrupted."));
    request.onabort = () => reject(new DOMException("Upload cancelled.", "AbortError"));
    request.timeout = 5 * 60_000;
    request.ontimeout = () => reject(new Error("The upload timed out."));
    if (target.fields) {
      const body = new FormData();
      for (const [name, value] of Object.entries(target.fields)) body.append(name, value);
      body.append("file", file);
      request.send(body);
    } else request.send(file);
  });
}

const statusText: Record<Status, string> = {
  ready: "Ready", starting: "Preparing upload…", uploading: "Uploading…", checking: "Checking media…",
  done: "Saved", error: "Upload failed", cancelled: "Cancelled",
};

export function MediaUpload({ gallery = false, limits, disabled = false, disabledMessage }: Readonly<{ gallery?: boolean; limits: MediaLimits; disabled?: boolean; disabledMessage?: string }>) {
  const router = useRouter();
  const [entries, setEntries] = useState<Entry[]>([]);
  const [alt, setAlt] = useState("");
  const [hasPermission, setPermission] = useState(false);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const running = useRef(false);
  const nextId = useRef(0);
  const active = useRef<XMLHttpRequest | null>(null);
  const urls = useRef(new Set<string>());
  const mounted = useRef(true);

  useEffect(() => {
    const previews = urls.current;
    mounted.current = true;
    return () => {
      mounted.current = false;
      active.current?.abort();
      for (const url of previews) URL.revokeObjectURL(url);
      previews.clear();
    };
  }, []);

  function enqueue(files: FileList | null) {
    if (!files?.length || running.current || disabled) return;
    const remaining = 10 - entries.length;
    const selected = Array.from(files).slice(0, remaining);
    setNotice(files.length > remaining ? "The queue holds up to 10 files. Remove completed entries to add more." : "");
    const added = selected.map((file): Entry => {
      const budget = readMediaBudget(file.type, limits);
      const error = !budget ? "Unsupported file type." : file.size === 0 || file.size > budget ? "File is empty or exceeds the upload limit." : undefined;
      const preview = !error && file.type.startsWith("image/") ? URL.createObjectURL(file) : undefined;
      if (preview) urls.current.add(preview);
      return { id: nextId.current++, file, preview, status: error ? "error" : "ready", progress: 0, error };
    });
    setEntries(previous => [...previous, ...added]);
  }

  function update(id: number, changes: Partial<Entry>) {
    if (mounted.current) setEntries(previous => previous.map(entry => entry.id === id ? { ...entry, ...changes } : entry));
  }

  function remove(entry: Entry) {
    if (entry.preview) {
      URL.revokeObjectURL(entry.preview);
      urls.current.delete(entry.preview);
    }
    if (entry.ticket) void cancelGalleryUpload(entry.ticket).catch(() => undefined);
    setEntries(previous => previous.filter(item => item.id !== entry.id));
  }

  async function start(queue: readonly Entry[]) {
    if (running.current || disabled || !queue.length || !hasPermission) return;
    running.current = true;
    setBusy(true);
    try {
      for (const entry of queue) {
        if (!mounted.current) break;
        let ticket = entry.ticket;
        let transferred = Boolean(ticket);
        update(entry.id, { status: ticket ? "checking" : "starting", error: undefined, progress: 0 });
        try {
          if (!ticket) {
            const signed = await beginGalleryUpload({ name: entry.file.name, size: entry.file.size, mime: entry.file.type, alt, gallery, hasPermission });
            if ("error" in signed) {
              update(entry.id, { status: "error", error: signed.error });
              continue;
            }
            ticket = signed.id;
            if (!mounted.current) {
              await cancelGalleryUpload(ticket);
              break;
            }
            const request = new XMLHttpRequest();
            active.current = request;
            update(entry.id, { status: "uploading" });
            await uploadFile(signed, entry.file, progress => update(entry.id, { progress }), request);
            transferred = true;
            active.current = null;
          }
          update(entry.id, { status: "checking", progress: 100 });
          const result = await finishGalleryUpload(ticket);
          if (!result.ok) {
            update(entry.id, { status: "error", error: result.error, ticket: result.retrySame ? ticket : undefined });
          } else {
            update(entry.id, { status: "done", ticket: undefined });
            router.refresh();
          }
        } catch (error) {
          const cancelled = error instanceof DOMException && error.name === "AbortError";
          if (ticket && !transferred) await cancelGalleryUpload(ticket).catch(() => undefined);
          update(entry.id, { status: cancelled ? "cancelled" : "error",
            error: cancelled ? undefined : error instanceof Error && active.current ? error.message : "The upload could not be completed. Try again.",
            ticket: transferred ? ticket : undefined });
        } finally {
          active.current = null;
        }
      }
    } finally {
      running.current = false;
      if (mounted.current) setBusy(false);
    }
  }

  const ready = entries.filter(entry => entry.status === "ready");
  return <div className="space-y-4">
    <div className="rounded-xl border border-dashed border-control bg-background p-4" onDragOver={event => { event.preventDefault(); }}
      onDrop={event => { event.preventDefault(); enqueue(event.dataTransfer.files); }}>
      <UploadCloud aria-hidden="true" className="mb-2 text-action" size={22} />
      <Input accept={Object.keys(mediaExtensions).join(",")} description={`Drop files here or choose up to 10. JPEG, PNG and WebP up to ${limits.image} MiB. MP4 and WebM up to ${limits.video} MiB.`}
        disabled={busy || disabled} label="Choose media files" multiple onChange={event => { enqueue(event.target.files); event.target.value = ""; }} type="file" />
    </div>
    <Input disabled={busy || disabled} label="Shared media description (optional)" maxLength={240} onChange={event => setAlt(event.target.value)} value={alt} />
    <label className="flex min-h-11 items-center gap-3 text-sm">
      <input checked={hasPermission} className="size-4 shrink-0 accent-action" disabled={busy || disabled} onChange={event => setPermission(event.target.checked)} type="checkbox" />
      I have permission to use these files
    </label>
    {disabled && <p className="text-sm text-error" role="status">{disabledMessage ?? "Uploads are unavailable. Contact the administrator."}</p>}
    {notice && <p className="text-sm text-error" role="status">{notice}</p>}
    {entries.length > 0 && <ul aria-label="Files in upload queue" className="space-y-2">
      {entries.map(entry => {
        const budget = readMediaBudget(entry.file.type, limits);
        const retry = (entry.status === "error" || entry.status === "cancelled") && entry.file.size > 0 && entry.file.size <= budget;
        return <li className="flex flex-wrap items-start gap-3 rounded-lg border border-line bg-surface p-3" key={entry.id}>
          {entry.preview && <Image alt="" className="size-14 shrink-0 rounded-md object-contain" height={56} src={entry.preview} unoptimized width={56} />}
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold [overflow-wrap:anywhere]">{entry.file.name}</p>
            <p className="mt-1 text-sm text-muted" role="status">{statusText[entry.status]}</p>
            {entry.status === "uploading" && <progress aria-label={`Upload progress for ${entry.file.name}`} className="mt-2 w-full accent-action" max={100} value={entry.progress} />}
            {entry.error && <p className="mt-1 text-sm text-error" role="alert">{entry.error}</p>}
          </div>
          <div className="flex flex-wrap gap-1">
            {entry.status === "uploading" && <Button onClick={() => active.current?.abort()} size="sm" variant="outline">Cancel upload</Button>}
            {retry && <Button disabled={busy || disabled || !hasPermission} onClick={() => void start([entry])} size="sm" variant="outline">Retry</Button>}
            <Button aria-label={`Remove ${entry.file.name} from queue`} disabled={busy || disabled} onClick={() => remove(entry)} size="sm" variant="ghost">Remove</Button>
          </div>
        </li>;
      })}
    </ul>}
    <Button disabled={disabled || busy || !ready.length || !hasPermission} onClick={() => void start(ready)} size="sm">{gallery ? "Upload as gallery drafts" : "Upload to media library"}</Button>
  </div>;
}
