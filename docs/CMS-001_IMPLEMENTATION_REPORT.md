# CMS-001 — image and branding management

Status: **PARTIAL**

## Connected image fields

| Scope | MongoDB field | Admin route | Public use |
| --- | --- | --- | --- |
| Homepage desktop/mobile hero | `homepage_sections.image_path`, `mobile_image_path` | `/admin/homepage` | Responsive `HeroSection` |
| Homepage artist and academy | `homepage_sections.image_path` | `/admin/homepage` | CMS home sections; related artist/course media is reused |
| Service/category media | `services.cover_path`, `categories.image_path` | `/admin/services`, `/admin/categories` | Service cards/details and category-aware content |
| Package cover | `service_packages.cover_path` | `/admin/packages` | Service package cards |
| Artist portrait and associated work | `artists.profile_path`, `gallery.media_path` | `/admin/artists`, `/admin/gallery` | About profile and related portfolio |
| Course cover/banner/training media | `courses.image_path`, `banner_path`, `gallery.media_path` | `/admin/courses`, `/admin/gallery` | Course cards, detail banner, training gallery |
| Portfolio | `gallery.media_path`, `thumbnail_path` | `/admin/gallery`, `/admin/media` | Portfolio cards/video posters, display order |
| Testimonials | `testimonials.image_path` | `/admin/testimonials` | Approved testimonial cards |
| Branding/SEO | `site_settings.*_path` | `/admin/settings` | Header/mobile/footer logos, favicon, sharing metadata, fallback hero, page banners |

All fields use the existing uploader, selector, preview, alternative-text editor, save, replacement, and detach workflow. Replacement preserves the old asset. Detaching a field only removes its reference after save; permanent deletion is separate.

## Integrity

`src/lib/cms/media-references.ts` is the single list used by public authorization and deletion protection. Draft, archived, and site-settings references block permanent deletion. A MongoDB integration test verifies that assigned branding media is crawler-visible only while assigned and is deletion-protected until every branding field is cleared.

## Remaining limitations

- The current design has no hero carousel, so no unused carousel model was introduced.
- Biography, studio, certificate, and achievement imagery use the existing artist/course/gallery relationships rather than duplicate fields.
- The fallback image is applied to the CMS hero. Other optional media components retain their existing neutral no-image state rather than inventing content.
- Per-field end-to-end browser tests do not yet cover every route and every replacement/removal combination.
