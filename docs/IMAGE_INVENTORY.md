# Image inventory

All CMS-managed image fields use the shared Media Library. Upload or edit a file at `/admin/media`, select it in the relevant editor, and save. **Remove from this section** clears only that record relationship. Permanent deletion is blocked while any relationship exists.

| Public route | Component or record | Media field | Admin route | Status |
| --- | --- | --- | --- | --- |
| `/` | Hero, artist, services, portfolio, courses, testimonials, booking sections | `homepage_sections.image_path` | `/admin/homepage` | Managed shared media field |
| `/about` | Artist portrait and related gallery work | `artists.profile_path`, `gallery.media_path` | `/admin/artists`, `/admin/gallery` | Managed |
| `/services`, `/services/[slug]` | Service card and detail cover | `services.cover_path` | `/admin/services` | Managed |
| `/services/[slug]` | Service associated work | `gallery.media_path` | `/admin/gallery` | Managed |
| `/courses`, `/courses/[slug]` | Course cover and training work | `courses.image_path`, `gallery.media_path` | `/admin/courses`, `/admin/gallery` | Managed |
| `/portfolio` | Portfolio images and video | `gallery.media_path`, `gallery.thumbnail_path` | `/admin/gallery`, `/admin/media` | Managed |
| `/testimonials` | Optional approved portrait | `testimonials.image_path` | `/admin/testimonials` | Managed |
| All public pages | Logo and social-sharing fallback | `site_settings.logo_path` | `/admin/settings` | Managed |

Decorative Lucide icons, fonts and code-only layout treatments are immutable technical assets and do not need Media Library controls. There are no CSS `background-image` assets in the active public component set. Legacy static illustrative placeholders remain identifiable and are not represented as client work.

## Sprint 002 additions

| Public route | Component or record | Media field | Admin route | Status |
| --- | --- | --- | --- | --- |
| `/` | Responsive hero | `homepage_sections.mobile_image_path` | `/admin/homepage` | Managed; used below the `sm` breakpoint |
| `/services/[slug]` | Package card | `service_packages.cover_path` | `/admin/packages` | Managed |
| `/courses/[slug]` | Course page banner | `courses.banner_path` | `/admin/courses` | Managed; falls back to course image |
| `/about` | Page banner | `site_settings.about_banner_path` | `/admin/settings` | Managed |
| `/booking` | Page banner | `site_settings.booking_banner_path` | `/admin/settings` | Managed |
| `/contact` | Page banner | `site_settings.contact_banner_path` | `/admin/settings` | Managed |
| All public pages | Mobile/footer logos, favicon, sharing/default fallback | `site_settings.mobile_logo_path`, `footer_logo_path`, `favicon_path`, `social_image_path`, `fallback_image_path` | `/admin/settings` | Managed |

The centralized media-reference list includes every row in both tables. It controls public authorization and prevents permanent deletion while the image is used by published, draft, archived, or site-settings content.
