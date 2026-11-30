# Portfolio and gallery

DEV-007 extends the existing CMS. The public portfolio is at `/portfolio`. Administrators manage gallery records at `/admin/gallery` and categories at `/admin/categories`.

## Model and public queries

The migration `20261127000300_portfolio_gallery.sql` keeps the gallery table and existing category, service and artist keys. It backfills stable look slugs and derives `media_type` from the registered file. The existing `media_path` is the storage path. Optional `thumbnail_path` references an image in the same registry. Dimensions, verified MIME type and byte size live in `media_assets`. Existing files without dimensions use a reserved frame and retain their proportions.

The migration adds 13 provisional gallery groups, retaining existing seeded category IDs and administrator edits. Rename, reorder, unpublish or archive categories from the CMS. Public filters use published database categories. `/portfolio?category=glass-skin` resolves the original gallery category slug. The category links use the saved slugs.

`portfolio_items` filters the published rows inside PostgreSQL by category, title, published related service, or linked artist. Results are ordered by display order and ID. The gallery fetches 12 records at a time and appends further pages with **Load more looks**. The URL supports `category`, `q`, `service`, `artist`, and `page`. A standard page link also works without the JavaScript append interaction.

The lightbox uses a native modal dialog with keyboard controls and focus restoration. Videos load their media when opened. Published films have an image poster, native controls, and a playback retry. Existing films that were already published before the migration may show the play placeholder until a poster is assigned.

## Upload and publication

| File | Formats | Default input limit |
| --- | --- | --- |
| Still image | JPEG, PNG, WebP | 10 MiB |
| Video | MP4, WebM | 50 MiB |

Set `CMS_IMAGE_UPLOAD_MIB` and `CMS_VIDEO_UPLOAD_MIB` to lower limits when the project or host requires them. The uploader accepts up to ten queued files by selection or drag and drop and processes them one at a time. It shows individual progress, errors, image previews, and retry controls. You can cancel a transfer while it is uploading. Validation and registration run after the transfer.

1. In **Gallery**, select files and confirm you have permission to use them. **Upload as gallery drafts** creates one draft record per valid file.
2. Edit each item to give it a descriptive title and alt text or video label. Assign a category, service or artist as needed. For video, upload or select an approved still image as its thumbnail before publishing.
3. Use **Display order** to position the item. Set **Feature on the homepage** for selected photographs. Save as **Published** when approved.
4. To replace the file, upload a new one to the library and select it in **Image or video**. Review the thumbnail, description and associations before saving.
5. Change the status to **Draft** to unpublish. Archive keeps the record for later restoration as a draft. Permanent deletion requires confirmation. Remove unused files separately from **Manage media files**. A file shared by another record must be detached from every reference before it can be removed.

Still uploads are decoded, converted to WebP, stripped of original metadata and resized to fit within 2,000 pixels on the longest side. Larger gallery photographs also receive an 800 px grid preview. Keep the approved originals in the client's archive. Video bytes are preserved after server-side container and track validation. Codec playback depends on the browser. Supply browser-compatible films and include captions where spoken content needs them.

## Storage and consistency

Both `cms-media-incoming` and `cms-media` are private Supabase Storage buckets. The browser receives one authorized signed upload URL for a reserved path in the incoming bucket. It sends bytes directly to Storage. The application verifies the completed object before placing it in the media bucket. No privileged storage credential is sent to the browser.

Only active administrators can reserve and finalize an upload. The journal binds each ticket to its owner, and a lease prevents concurrent finalization. The registry and gallery draft are committed atomically. Uncertain and interrupted transfers remain in the journal. Use **Manage media files → Clear expired uploads** to remove expired staged files and uncommitted copies owned by the current administrator. If an administrator has left, a Storage operator can reconcile their expired journal entries.

Public file access requires a published referencing record and is provided through short-lived signed links. After unpublishing, new links are denied unless another public record uses the same asset. A link already issued can remain valid for up to 90 seconds. Incoming objects are never served to the public.

## Website integrations

- Published service pages and artist profiles show up to three related looks and link to the full filtered portfolio. The lightbox links to available service and artist pages. Bookable services use the stored service slug in the booking query.
- The homepage uses its existing portfolio cards. It reads published photographs in display order and shows up to six by default. Set **Number of portfolio photos** on the portfolio homepage section to choose between one and twelve. Explicit homepage picks determine eligibility. The gallery order still determines their sequence.
- The shared CMS save workflow revalidates the portfolio, homepage, About and service pages. The development assets previously shown in the legacy portfolio preview are excluded from portfolio content.

## Verification and rollout

Run the project lint, TypeScript and production build checks. `supabase/tests/DEV007.sql` is a rollback-only database test for an isolated, migrated environment. [Testing](TESTING.md)

Lint, TypeScript and the production build passed. Embedded PostgreSQL verified the DEV-006 and DEV-007 tests, including backfill, visibility, protected deletion and expired-job reconciliation. Chrome verified 320, 375, 390, 768, 1024 and 1440 px against an isolated production build with simulated Supabase endpoints. It covered filters, paging, keyboard and mobile lightbox behavior, batch uploads, file rejection, cancellation, storage failure and retry, WebM playback, publishing, replacement, reordering and updates on the homepage, service and artist pages. Server-side checks verified both MP4 and WebM video inspection.

The hosted Supabase project and original client-owned portfolio photographs, poster images and videos are pending. Catalogue screenshots remain reference material. Confirm actual Storage limits, signed upload and playback on staging before publishing.
