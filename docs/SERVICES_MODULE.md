# Services module

When Supabase is configured, the DEV-006 CMS becomes the service source. Manage listings in `/admin/services` and featured selections in `/admin/homepage`. The static workflow below applies with Supabase variables unset. See the [CMS setup](SUPABASE_SETUP.md) and [catalogue import](CLIENT_SERVICE_CATALOGUE.md).

DEV-005 adds the makeup and styling directory and individual service pages. The production catalog shows active, client-approved records. Development shows active drafts with a provisional label and prevents indexing of draft detail pages.

## Service records

The TypeScript model is in `src/types/service.ts`. The catalog is in `src/data/services.ts` and the shared visibility and selection rules are in `src/lib/service-catalog.ts`.

| Fields | Meaning |
| --- | --- |
| `id`, `slug`, `name` | Stable internal ID, unique URL segment, and public display label |
| `category`, `shortDescription`, `description` | One category, a card summary, and an optional detail description |
| `coverImage`, `galleryImages` | Optional cover and associated images with descriptive alt text and optional dimensions or caption |
| `inclusions`, `durationMinutes` | Approved inclusions and optional duration in minutes |
| `priceInr`, `priceType` | Nullable amount in INR and a `fixed`, `from`, or `enquire` presentation |
| `packages`, `faqs` | Optional collections with an approval flag on each entry |
| `isFeatured`, `isActive`, `isApproved`, `displayOrder` | Homepage default placement, availability in the catalog, approval, and listing order |
| `seoTitle`, `seoDescription` | Optional SEO overrides with a name and summary fallback |

Use `null` for unavailable scalar fields and empty arrays for missing collections. Leave `priceInr` unset until pricing is approved. The UI shows **Enquire for pricing** when it has no approved positive amount. Pricing and duration from service drafts stay hidden.

| Category | Provisional services |
| --- | --- |
| Bridal | Bridal Makeup |
| Occasion | Engagement Makeup, Reception Makeup, Party Makeup |
| Styling | Saree Draping, Hairstyling |

## Routes and components

- `/services` uses the shared `InnerPageBanner`, server-rendered cards, and a small `ServiceFilters` Client Component for category selection, result counts, and reset.
- `/services/[slug]` uses `ServiceDetails`, optional gallery, packages and FAQ sections, approved related services, and the shared booking CTA. It resolves active approved paths per request. Unknown slugs and unavailable production records return 404.
- `ServiceListingCard` adapts the catalog model to `ServiceCard` for the directory, homepage, and related services. The related list prioritizes the current category and omits the current service.
- Image cards and galleries reserve their space with aspect ratios. The detail cover loads eagerly. Gallery photos load lazily, and illustrative media is labeled.

## Add or update a service

1. Edit `src/data/services.ts`. Keep existing IDs and slugs stable, choose a category, and use a unique lowercase hyphenated slug for a new service.
2. Add approved media under `public/images/` with its alt text. Set `isIllustrative` for placeholder media and clear it when an approved photo replaces the placeholder. Set `SITE_URL` to the approved HTTPS origin for absolute Open Graph URLs and approved share images.
3. Enter confirmed descriptions, inclusions, prices and durations only after approval. Set each package or FAQ's `isApproved` once its copy is confirmed.
4. Set `isActive` and `isApproved` on the catalog record to publish it. Rebuild the production site after updating the catalog.
5. Use the existing homepage editor to select and reorder featured services. After the first saved edit, that selection takes precedence over catalog defaults. Saved editor copy and new entries remain development drafts until their approved content is added to the catalog. Removing an item from the featured list leaves its directory record available.

## Booking and WhatsApp

Every service booking link uses `getServiceBookingHref(slug)` from `src/lib/booking-query.ts`. The booking route preselects a published bookable service from the `service` parameter, as in `/booking?service=bridal-makeup`. Submitted requests enter the admin booking queue. See the [booking workflow](BOOKING_MODULE.md).

The detail page uses `getWhatsAppHref(message)` for a URL-encoded service enquiry. Set `NEXT_PUBLIC_WHATSAPP_NUMBER` to the approved public number before building. The action stays hidden when the setting is missing or invalid.

## Future Supabase integration

Replace the catalog read layer with a server-side adapter that returns the existing `Service` interface. Keep a unique slug, stable IDs for featured references, explicit approval and activity fields, deterministic ordering, and nullable prices and durations. Store image paths and per-entry approval for packages and FAQs. Enforce public visibility in the data-access policy and invalidate listing, detail, and featured content when approved records change.

## Verification

- Chrome verified listing and detail layouts at 320, 375, 390, 768, 1024, and 1440 px. The grid uses one column below 640 px, two from 640 px, and three from 1024 px. Cards and detail sections stayed within the viewport. Images loaded with their expected ratios, and booking links met the 44 px touch target.
- All four filters updated the count and results in place. Keyboard checks covered filter selection, empty-category reset and focus restoration, and opening and closing FAQ entries.
- All six draft slugs resolved in development and had `noindex` metadata. An unknown slug returned 404. Production omitted all six drafts, returned 404 for their detail URLs, and showed the empty catalog state.
- An isolated production build verified active approved pages, inactive and unapproved 404 responses, approved prices, duration, inclusions, gallery, package and FAQ rendering, related-service order, and an encoded service-specific WhatsApp link. Development checks verified missing image and price fallbacks and the correct booking query on all six draft cards and detail pages. Following a booking CTA kept the selected slug on `/booking`.
- The homepage editor regression test verified sign-in, legacy content loading, saved service category, production draft visibility, home and About updates, stale revision handling, and persistence after restart.
- Lint, TypeScript and the production build passed.

## Client content pending

Confirm the six provisional offerings, descriptions, cover and portfolio photos, inclusions, prices, durations, package details, and FAQ answers. The public directory shows an empty state until a service is approved. Booking still opens the current information page.
