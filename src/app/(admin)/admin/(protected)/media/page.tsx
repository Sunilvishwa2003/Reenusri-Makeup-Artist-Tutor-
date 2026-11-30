import Image from "next/image";
import { CmsHeading } from "@/components/admin/cms/page-heading";
import { MediaMetadataEditor, MediaRemoval } from "@/components/admin/cms/media-library";
import { MediaStorageStatus } from "@/components/admin/cms/media-storage-status";
import { MediaUpload } from "@/components/admin/cms/media-uploader";
import { EmptyState } from "@/components/ui/empty-state";
import { getGalleryUploadLimits } from "@/lib/gallery/upload-limits";
import { requireCmsAdmin } from "@/lib/cms/admin";
import { mongoMediaStatus } from "@/lib/mongo-cms";
import { mongoSelected } from "@/lib/deployment-env";

export default async function MediaLibraryPage() {
  const { db } = await requireCmsAdmin();
  const status = mongoSelected() ? await mongoMediaStatus() : null;
  const { data, error } = await db.from("media_assets").select("id,path,title,alt_text,mime_type,size_bytes,width,height,created_at,provider,lifecycle_status").order("created_at", { ascending: false }).limit(300);
  const assets = data ?? [];
  const options = assets.map(asset => ({ value: asset.path, label: `${asset.title}${asset.lifecycle_status === "deletion_failed" ? " (retry deletion)" : asset.lifecycle_status === "deletion_pending" ? " (deletion pending)" : ""}`, mime: asset.mime_type }));
  return <>
    <CmsHeading title="Media Library" />
    <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_22rem]">
      <section className="min-w-0 space-y-4">
        <div className="rounded-xl border border-line bg-surface p-4"><h2 className="font-display text-2xl text-inverse">Upload media</h2><p className="mt-1 text-sm text-muted">Use only approved files. Image uploads support JPEG, PNG, WebP and AVIF. Videos support MP4 and WebM.</p>
          {mongoSelected() && <MediaStorageStatus status={status} />}
          <div className="mt-4"><MediaUpload disabled={mongoSelected() && !status?.uploadsAvailable} disabledMessage={status?.message} limits={getGalleryUploadLimits()} /></div></div>
        {error ? <EmptyState title="Media unavailable" description="Refresh the page before trying again." /> : !assets.length ? <EmptyState title="No media yet" description="Upload an approved image or video to create the media library." /> :
          <ul className="grid min-w-0 gap-4 sm:grid-cols-2 2xl:grid-cols-3">{assets.map(asset => <li className="min-w-0 rounded-xl border border-line bg-surface p-3 [overflow-wrap:anywhere]" key={asset.id}>
            {asset.lifecycle_status === "deletion_pending" || asset.lifecycle_status === "deletion_failed" ? <div className="flex aspect-video items-center justify-center rounded-lg bg-background p-4 text-center text-sm text-muted">Preview unavailable while deletion is pending or needs a retry.</div>
              : asset.mime_type.startsWith("video/") ? <video className="aspect-video w-full rounded-lg bg-inverse object-contain" controls preload="metadata" src={`/api/admin/media/${asset.path}`} />
              : <Image alt={asset.alt_text || asset.title} className="aspect-video h-auto w-full max-w-full rounded-lg bg-background object-contain" height={240} sizes="(min-width: 1536px) 25vw, (min-width: 640px) 45vw, 100vw" src={`/api/admin/media/${asset.path}`} unoptimized width={320} />}
            <h2 className="mt-3 font-semibold text-inverse">{asset.title}</h2><p className="mt-1 text-sm text-muted">{asset.alt_text || "No alternative text"}</p>
            <p className="mt-2 text-xs text-muted">{asset.mime_type} · {Math.ceil(asset.size_bytes / 1024)} KB{asset.width && asset.height ? ` · ${asset.width}×${asset.height}` : ""}</p>
            <p className="mt-1 text-xs text-muted">Storage: {asset.provider === "cloudinary" ? "Cloudinary" : "GridFS"} · {asset.lifecycle_status === "deletion_failed" ? "Deletion failed — retry available" : asset.lifecycle_status === "deletion_pending" ? "Deletion pending" : "Active"}</p>
            <MediaMetadataEditor alt={asset.alt_text} path={asset.path} title={asset.title} />
          </li>)}</ul>}
      </section>
      <aside className="h-fit rounded-xl border border-line bg-surface p-4"><h2 className="font-display text-2xl text-inverse">Permanent deletion</h2><p className="mt-1 text-sm text-muted">Permanent deletion is available only when the media is no longer assigned to content.</p><div className="mt-4"><MediaRemoval options={options} /></div></aside>
    </div>
  </>;
}
