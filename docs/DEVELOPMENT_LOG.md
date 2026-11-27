# Development log

## 2026-11-27 · DEV-001 · Project initialization

- Started from an empty workspace and initialized the Git repository on `main`.
- Added the public site shell, eight public routes, theme tokens and accessible responsive navigation. The homepage image is a generated still life used for illustration.
- Set up strict TypeScript, ESLint, npm scripts, a lockfile and blank environment placeholders for future Supabase configuration.
- Reserved admin, API, validation and utilities directories for later development.
- Called the installed tool entry points directly in npm scripts to support the ampersand in the Windows workspace path.

### Verification

- `npm ci` installed from the lockfile and reported zero known vulnerabilities.
- `npm run lint`, `npm run typecheck` and `npm run build` passed. The production build prerendered all eight public routes.
- The production server returned HTTP 200 for every public page, the favicon and the homepage image. The reserved `/admin` and `/api` paths returned HTTP 404.
- Chrome rendered the homepage in desktop and 440 px mobile layouts. The mobile menu opened and closed after navigating to Courses.
- Git ignored `.env`, `.env.local` and `.env.production.local` and included `.env.example` in its untracked files.

### Development hydration warning

Grammarly added attributes to `<body>` before React hydrated the page. The root layout now suppresses hydration warnings on that element in development. The home and booking routes served clean HTML with the development flag applied to the body. Lint, type checks and the production build passed.

### Homepage illustration

The built-in image tool generated [makeup-still-life.webp](../public/images/makeup-still-life.webp) using this prompt.

> Photorealistic editorial still life for a makeup artist and tutor website hero. Landscape 4:3 composition, close overhead crop. On warm ivory plaster with muted blush silk, arrange an open unbranded rose-gold compact with warm blush powder, two elegant makeup brushes and a soft rose lipstick. Gentle warm daylight from the upper left, natural shadows and tactile textures, restrained ivory, dusty pink and warm bronze palette. Keep main objects near the center with space at all edges for responsive crops. No people, hands, lettering, logos, or watermark.

## Homepage redesign and editor

- Built the homepage banner, artist introduction, featured services, portfolio preview, course highlights, testimonials and booking call to action.
- Added a password-protected editor at `/admin/home`. It saves and reorders the four editable lists, validates content, and rejects stale revisions when another tab has already published.
- The production build and an isolated production-mode smoke test passed. The smoke test verified sign-in, validation, public updates to all four sections, ordering, stale edit rejection and storage after a restart. Lint and TypeScript passed.

The built-in image tool created these illustrations for the homepage.

- [Banner portrait](../public/images/home-editorial.webp)

  > Create a photorealistic luxury makeup editorial image for the right half of a website banner. Single imaginary South Asian adult model, three-quarter profile facing slightly left, luminous realistic skin texture, understated rose-brown eye makeup and berry lip, low sleek bun, small sculptural antique gold earring, off-shoulder deep plum silk garment. A dark aubergine studio backdrop with warm side lighting, softly modeled shadows and a quiet high-fashion beauty campaign mood. Portrait 4:5 framing, hair and face within the center-right safe area, substantial headroom, graceful visible shoulders, crisp eyes, natural proportions. This is an illustrative model and must not resemble a named individual. No text, logos, watermark, frames or collage.

- [Bridal style study](../public/images/bridal-style-study.webp)

  > Single realistic editorial beauty photograph for a makeup artist portfolio preview, vertical 4:5. A fictional South Asian wedding model in tight close portrait with warm understated bridal makeup, soft bronze eyes, naturally textured skin and a deep rose lip, a muted rose silk veil draped around her head with a thin antique gold embroidered edge. Her serene gaze is slightly off-camera. Golden window light from one side, soft beige background, elegant natural camera look, minimal jewelry, understated composition. No text, logos, watermark or collage.

## DEV-002 · Design system and reusable components

- Verified the existing Next.js 16.4.6 and Tailwind CSS 4.3.5 foundation before editing. Added the six brand tokens, functional colour tokens, and self-hosted Playfair Display and Poppins through `next/font/local`.
- Added shared controls, layout primitives, navigation and content cards. Used them in the current homepage, placeholder pages and homepage editor while preserving routes and publishing behavior.
- Added a visible desktop and mobile booking shortcut and an optional WhatsApp contact button. The contact button stays hidden without a configured public number.
- Checked the public homepage, navigation destinations and component preview in Chrome at 320, 375, 768, 1024 and 1440 px. All passed the horizontal-overflow, keyboard navigation, focus restoration, form validation, responsive image and reduced-motion checks.
- Lint, `tsc --noEmit` and the production build passed. Used Git Bash as npm’s script shell for the TypeScript invocation because the Windows command shim fails in the ampersand-containing workspace path.
- Confirmed production returns HTTP 404 for `/component-preview`. The production editor smoke test passed sign-in, validation, publication to all four sections, ordering and persistence after restart.

## DEV-003 · Homepage

- Built the split bridal hero, artist introduction, six featured service categories, portfolio preview, three course categories, approval-gated strengths, testimonials, and booking CTA as separate Server Components. The public layout still supplies the shared header, footer and optional floating WhatsApp action.
- Moved the starter content, SEO copy and image references to `src/data/homepage.ts`. The existing editor at `/admin/home` publishes the hero headline and description plus the existing service, portfolio, course, and testimonial lists. Testimonials accept an optional approved photo and rating. Saved records from before this task receive the default hero copy while retaining their lists.
- To replace the hero or artist photo, add the approved image under `public/images/` and update its source, dimensions, alt text, and caption in `src/data/homepage.ts`. Remove the placeholder caption and update the biography approval flag when that content is cleared. For approved service, portfolio, course, and testimonial photos, use the editor to set a local image path or public HTTPS image URL and alt text.
- Pending client content includes the artist biography and portrait, bridal and portfolio photographs cleared for publication, confirmed services and courses, approved brand strengths, reviews and ratings, booking details, and the public WhatsApp number. Unapproved strengths are hidden, and the testimonial section shows neutral copy when its list is empty.
- The booking, service, portfolio, course, and enquiry actions use the existing routes. Those pages continue to show their current information. Set `SITE_URL` to the approved HTTPS origin to include the absolute Open Graph image and URL. Set `NEXT_PUBLIC_WHATSAPP_NUMBER` before building to enable both WhatsApp actions.
- Chrome verified the production homepage at 320, 375, 390, 768, 1024, and 1440 px. Checks included hero placement, gallery ratios, overlap, overflow, image loading, valid route destinations, touch targets, reduced motion, landmarks, active navigation and keyboard focus restoration. Lint, TypeScript, and the production build passed. An isolated editor test verified legacy data, the new fields, Open Graph URLs, ordering, publication, and persistence after restart.

### Lighthouse production audit

Lighthouse 13.6.0 measured the local production build after the accessible wordmark and resource-priority fixes. The bridal hero loads eagerly with high fetch priority, and the self-hosted fonts load on demand.

| Profile | Performance | Accessibility | Best practices | SEO | LCP | CLS |
| --- | --- | --- | --- | --- | --- | --- |
| Mobile | 95 | 100 | 100 | 100 | 2.74 s | 0 |
| Desktop | 100 | 100 | 100 | 100 | 0.65 s | 0.00016 |

These are local lab measurements. Field performance is pending deployment.

The built-in image tool created these local placeholders for DEV-003.

- [Bridal hero](../public/images/home-bridal.webp)

  > Photorealistic editorial South Indian bridal beauty photograph for an elegant makeup artist website, vertical 4:5 with a little breathing room around the head and shoulders for a responsive crop. A fictional adult South Asian bridal model with naturally textured skin, softly defined copper eyes, a muted rose lip and understated bridal styling. She wears a rich burgundy and antique gold silk sari, small traditional gold jewellery and a neat low bun with a subtle jasmine detail. Three-quarter view, gaze slightly down and to the left, against a warm rose-tinted plaster studio wall with a faint shadow. Soft diffused daylight from the left. Rich maroon, rose, old gold and warm ivory palette. Distinct elegant editorial photography, respectful cultural details. No text, logos, watermark, other people, graphic overlays or collage.

- [Artist portrait placeholder](../public/images/artist-portrait-placeholder.webp)

  > Photorealistic editorial portrait of a fictional adult South Asian makeup artist for a clearly marked placeholder on a luxury beauty website, vertical 4:5. Calm confident posture, relaxed subtle smile, natural skin and makeup, dark hair tied loosely back, simple rose-beige blouse. Mid-torso portrait, standing beside a modest makeup workstation with soft-blurred brushes and a warm window in the background. Gentle natural daylight, unretouched-looking skin, muted ivory and warm taupe studio palette, quiet and welcoming. Do not imitate any named or identifiable person. No branding, text, logos, watermark or graphic overlays.

## DEV-004 · About page

- Replaced the About placeholder with an inner-page banner and breadcrumbs, artist introduction, provisional expertise, tutor profile and course highlights, and a shared booking and courses CTA. The About route has its own title, description, and Open Graph metadata. It continues to use the shared site header, footer, and optional WhatsApp contact.
- Added reusable professional journey, vision and mission, credentials, and behind-the-scenes sections. The timeline, credentials, and gallery require approved entries. Draft purpose statements are labeled in development and omitted in production. The development-only component preview demonstrates the optional section layouts.
- Edit `src/data/about.ts` for the profile, purpose statements, expertise categories, credentials, and gallery. The timeline follows the order of its configured entries. The tutor section uses the first three published course highlights from the existing homepage editor.
- For new approved photos, add the file under `public/images/` and update the source, dimensions, alt text, and caption in the About content. The current artist and makeup-tool images are existing illustrations. Replace the artist portrait placeholder and set `portraitApproved` only after approval. The Open Graph portrait also requires the approved HTTPS origin in `SITE_URL`.
- Client content still pending includes the biography, personal introduction, profile and studio photography, career dates, vision and mission, confirmed expertise, and verified credentials. Booking, course, and enquiry actions open the existing public information routes. An approved `NEXT_PUBLIC_WHATSAPP_NUMBER` enables both WhatsApp actions.
- Chrome passed checks at 320, 375, 390, 768, 1024, and 1440 px for overflow, profile stacking, timeline alignment, image loading, heading and breadcrumb semantics, keyboard navigation, CTA targets, approval gates, and reduced motion. Lint, TypeScript, and the production build passed. The homepage editor regression test also verified course updates on About and persistence after restart.
- Isolated configuration checks verified that both About WhatsApp links appear with a valid setting and stay hidden with an invalid one.
- Local Lighthouse 13.6.0 scores were 87 mobile and 100 desktop for performance, and 100 for accessibility, best practices, and SEO on both profiles. LCP was 3.03 s mobile and 0.71 s desktop. CLS was 0 mobile and 0.00054 desktop.
