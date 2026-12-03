/**
 * Every persisted CMS media path must be registered here.  The same list is
 * used for public delivery checks and permanent-deletion protection so a
 * draft, archived, or branding reference cannot accidentally orphan media.
 */
export const mediaReferences = [
  ["gallery", "media_path"],
  ["gallery", "thumbnail_path"],
  ["services", "cover_path"],
  ["service_packages", "cover_path"],
  ["artists", "profile_path"],
  ["categories", "image_path"],
  ["courses", "image_path"],
  ["courses", "banner_path"],
  ["testimonials", "image_path"],
  ["homepage_sections", "image_path"],
  ["homepage_sections", "mobile_image_path"],
  ["site_settings", "logo_path"],
  ["site_settings", "mobile_logo_path"],
  ["site_settings", "footer_logo_path"],
  ["site_settings", "favicon_path"],
  ["site_settings", "social_image_path"],
  ["site_settings", "fallback_image_path"],
  ["site_settings", "about_banner_path"],
  ["site_settings", "booking_banner_path"],
  ["site_settings", "contact_banner_path"],
] as const;

export type MediaReference = (typeof mediaReferences)[number];
