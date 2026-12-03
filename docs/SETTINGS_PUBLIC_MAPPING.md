# Website settings to public mapping

All settings remain in the single `site_settings` document.

| Administrator field | MongoDB field | Public placement |
| --- | --- | --- |
| Business name/description | `business_name`, `business_description` | header, footer, metadata |
| Desktop/mobile/footer logos | logo fields | corresponding public shell logo slots |
| Favicon/social image | favicon/social image fields | metadata icon, Open Graph/Twitter |
| Fallback/page banners | fallback/about/booking/contact image fields | public CMS imagery |
| Contact/social/SEO fields | respective settings fields | contact page, WhatsApp action, metadata |

Image values must reference valid image assets. Delivery remains controlled and referenced branding media cannot be permanently deleted.
