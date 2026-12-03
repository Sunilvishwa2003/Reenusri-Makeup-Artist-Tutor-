# Media management

See [Media reconciliation guide](MEDIA_RECONCILIATION_GUIDE.md) for the bounded dry-run and explicitly confirmed cleanup workflow.

## Administrator workflow

1. Open **Admin → Media Library**.
2. Drag files into the upload area or select files from a desktop or mobile device.
3. Confirm rights to use the content, add meaningful alternative text and upload.
4. Open the service, artist, course, gallery, testimonial, homepage or website-settings editor.
5. Select the media asset, preview it and save the record.

The uploader supports upload progress, cancellation, retries, local previews, images and videos. It accepts JPEG, PNG, WebP, AVIF, MP4 and WebM only.

## Replacing and removing

To replace a field image, upload or choose the new asset, select it in the field and save. The previous asset remains in the library, so a failed replacement never loses the current image.

**Remove from this section** clears the selected field only after the record is saved. It does not delete a shared asset.

**Permanent deletion** is separate. It requires confirmation and is rejected if the asset is referenced by a service, course, gallery item, page section, artist, category, testimonial or website setting. For Cloudinary assets, the provider deletion uses CDN invalidation and metadata is retained when Cloudinary reports a failure.

## Media metadata

Each library card allows an administrator to edit title and alternative text. Use descriptive alternative text that explains the visible image. Leave it concise for decorative content or do not attach decorative content to meaningful image fields.

## Status and limitations

Cloudinary activation requires the deployment secrets described in [Cloudinary setup](CLOUDINARY_SETUP.md). Until then, existing GridFS uploads and delivery remain available. The current library preserves all existing media and never bulk-migrates or deletes client assets.

## Deletion recovery (MongoDB)

Permanent deletion requires an administrator and explicit confirmation. The backend checks its registered content fields, including draft and archived records, then reserves the asset before removing it from GridFS or Cloudinary. Pending and failed assets cannot be selected for new content. A failed deletion remains visible for retry; a pending operation can be retried after five minutes. Successful deletion retains a metadata tombstone for audit and repeat requests. A retry after an interrupted operation treats a confirmed provider `not found` response as already deleted. Do not manually delete provider assets during recovery.

Reference tracking covers the explicit fields listed in the integration report; it does not discover arbitrary nested fields. No Cloudinary orphan cleanup or automatic reconciliation worker is provided. Cloudinary uploads remain disabled in the normal configuration, so uploading a replacement to Cloudinary is not currently available outside the guarded isolated test mode. Clearing a supported optional image field removes only that relationship after saving, leaving the asset in the library.

## Sprint 002 media library controls

The library now supports text search, GridFS/Cloudinary provider filtering, lifecycle filtering, image dimensions, file size, alternative text, and a count of direct CMS references. Administrators can select up to ten files for bulk deletion. Each selected file uses the same reference check, transactional reservation, provider confirmation, and retryable lifecycle as a single deletion; the UI reports partial failures rather than claiming that every file was removed.

The direct-reference registry now covers mobile hero, course banner, package cover, mobile/footer logos, favicon, default sharing/fallback images, and the About/Booking/Contact banners in addition to the existing fields. It represents all current persisted image paths; arbitrary unmodelled nested data is not accepted as a media reference.
