# Cloudinary setup

The active CMS backend is Express with MongoDB. MongoDB stores media metadata and relationships. Cloudinary stores new image and video binaries once the three Cloudinary variables are configured.

## Configuration

Create an unsigned-free Cloudinary account environment and add these deployment secrets to both the Next.js and Express runtimes:

```text
NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME=
CLOUDINARY_API_KEY=
CLOUDINARY_API_SECRET=
```

The API key and API secret must never be included in browser code, screenshots, commits or `NEXT_PUBLIC_*` variables. The cloud name is intentionally public.

Cloudinary upload settings must allow signed uploads from the application origins. Do not create an unrestricted unsigned upload preset.

## Upload and delivery flow

1. An authenticated administrator starts an upload from **Admin → Media Library**.
2. Express validates the requested MIME type, size, session and upload purpose.
3. When Cloudinary is configured, Express creates a short-lived signed upload payload restricted to an application-owned `reenusri/<admin>/<upload-id>` public ID.
4. The browser uploads directly to Cloudinary. The browser never receives the API secret.
5. Express retrieves the asset from Cloudinary, verifies its public ID, resource type, format and byte limit, then writes metadata to MongoDB.
6. Content records store the local media path. The public `/api/media/*` route resolves Cloudinary’s verified secure delivery URL.

JPEG, PNG, WebP and AVIF images are limited to 10 MiB by default. MP4 and WebM videos are limited to 50 MiB. Configure `CMS_IMAGE_UPLOAD_MIB` and `CMS_VIDEO_UPLOAD_MIB` only within the account’s actual limits.

## Existing GridFS assets

Existing GridFS media is preserved. Until Cloudinary is configured, the current signed GridFS workflow remains active. No existing media is automatically copied or deleted. Plan a reviewed migration, verify public delivery and references, then remove obsolete assets manually.

## Permanent deletion

Permanent deletion first checks all MongoDB content references. Assets still used by a page, service, course or gallery item cannot be deleted. For Cloudinary media, Express calls `destroy` with `invalidate: true`, verifies success, then removes the metadata record and audit-trails the operation. A provider failure leaves the database metadata intact.

## Manual verification

After configuration, sign in locally and upload a small approved test image through `/admin/media`. Confirm the image renders through a public record, then remove the relationship and permanently delete the unused test asset. Do not test deletion with client assets.
