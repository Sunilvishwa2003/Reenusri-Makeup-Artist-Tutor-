# Reenusri design direction

## SPRINT-UI-003 accessibility refinement

Functional primary/outline controls, rose badges and service pricing now use deeper functional colours where small text needed stronger contrast. CMS category labels over photography use an opaque dark label surface. Optional CMS arrays are normalized at the public-service boundary.

## SPRINT-UI-002 incremental mapping

The Luxury Bridal Editorial direction now also applies to shared editorial-card interaction, CMS-backed inner-page banners, form-feedback states, native syllabus accordions and an icon-only-but-labelled collapsed CMS sidebar. These additions reuse existing tokens and CMS data; no content fields or animation dependency were added.

Stitch is **NOT APPLICABLE** for SPRINT-UI-002 by project-owner direction and was not invoked. The historical Stitch discovery note later in this document remains an accurate SPRINT-UI-001 record.

This document describes the implemented SPRINT-UI-001 design foundation. It separates verified external research from local design decisions and does not imply client approval of interim copy or imagery.

## Selected creative direction

**Luxury Bridal Editorial** is the selected direction. Warm ivory, burgundy, blush and restrained champagne gold complement the existing brand, keep booking visually prominent and allow approved bridal imagery to lead. The existing Playfair Display/Poppins pairing supports an editorial public experience while remaining readable in forms and administration.

Two alternatives were considered:

- **Modern Beauty Atelier** offered useful restraint and photographic clarity, but was less distinctive for a bridal-focused brand.
- **Royal Indian Bridal** offered rich burgundy and antique-gold cues, but using that intensity throughout the site and management interface would reduce visual calm and readability.

The selected direction is a local implementation decision informed by verified MotionSites references. It is not a Stitch-generated design; Stitch required authentication and produced no project, screen, preview or export.

## Brand principles

- **Photography first:** approved bridal, artist and academy imagery should carry the emotional weight.
- **Editorial restraint:** large serif headings, generous whitespace and a limited palette replace ornamental clutter.
- **Clear conversion:** Book Appointment remains the primary business action; services, portfolio and academy actions remain secondary.
- **Trust through accuracy:** CMS publication rules and client-approved claims take precedence over decorative completeness.
- **Operational clarity:** the administrator interface favors legibility, predictable navigation and efficient data entry over cinematic motion.
- **Inclusive by default:** semantic structure, visible focus, keyboard operation, reduced motion and resilient wrapping are baseline requirements.

## Color system

Tokens are centralized in `src/app/globals.css`.

| Role | Token value | Usage |
| --- | --- | --- |
| Background | `#FFF8F3` | Main ivory page background |
| Surface | `#FFFFFF` | Cards, forms and navigation surfaces |
| Primary rose | `#B76E79` | Brand decoration; not the default small-text color |
| Secondary blush | `#E8C4C4` | Soft section backgrounds and selected states |
| Champagne accent | `#C6A15B` | Restrained decorative detail; not body text |
| Text | `#292323` | Body copy |
| Deep burgundy | `#321521` | Display headings and inverse surfaces |
| Action | `#884654` | Links, buttons and functional emphasis |
| Action hover | `#723743` | Interactive hover/active state |
| Muted | `#655458` | Supporting text |
| Border | `#EBD9D6` | Dividers and card outlines |
| Control | `#A17179` | Form-control detail |
| Focus | `#834153` | Visible focus indicator |
| Error | `#9C263F` | Validation and error feedback |

Node REPL calculations verified these representative contrast pairs: action on white `6.88:1`, text on ivory `14.70:1`, muted on ivory `6.74:1`, and white on burgundy `16.60:1`. These calculations do not validate text layered over photography; image overlays require contextual testing.

Success and warning states continue to use the existing centralized functional tokens. New one-off success or warning colors should not be introduced in page components.

## Typography

- `font-display`: self-hosted Playfair Display for page titles, section headings and selective editorial statements.
- `font-sans`: self-hosted Poppins for body copy, labels, controls, navigation and administration.
- Use one meaningful `h1` per page and preserve sequential headings.
- Use responsive `clamp()` sizing for large hero text and Tailwind responsive sizes elsewhere.
- Keep body copy at a comfortable line height and generally below 65–70 characters per line.
- Allow natural wrapping and `[overflow-wrap:anywhere]` for CMS-managed names, filenames and headings.
- Buttons and form labels use the sans family with medium or semibold weight; they should not use decorative display type.

## Layout and spacing

- Shared `Container` widths and mobile-first horizontal gutters define page alignment.
- Tailwind's 4px spacing scale is the baseline; repeated section spacing should use shared component patterns rather than arbitrary margins.
- Public sections use generous vertical rhythm, alternating ivory/white/blush surfaces and restrained borders.
- Cards use rounded corners, subtle borders and soft shadows; admin cards use quieter surfaces and denser spacing.
- Responsive breakpoints follow Tailwind defaults used by the project: `sm` 640px, `md` 768px, `lg` 1024px, `xl` 1280px and `2xl` 1536px.
- Verification targets additionally include 320, 375, 390, 768, 1024, 1440 and 1920px.
- Sticky navigation must not obscure anchor targets; global scroll padding accounts for the public header.

## Component specifications

- **Buttons and links:** minimum 44px touch target for primary controls, clear hover/active/focus/disabled states and descriptive labels. Primary action uses the darker action token for contrast.
- **Cards:** use shared borders, radii and shadows; image cards reserve media aspect ratio to limit layout shift.
- **Section headings:** Playfair Display, controlled line length and optional eyebrow/description; decorative reveal must never be required to read the content.
- **Forms:** visible labels, shared inputs/selects/textareas, inline validation and screen-reader-friendly status/error messages. Placeholder text does not replace a label.
- **Badges/status:** combine text with color; color alone must not communicate status.
- **Tables and lists:** retain semantic structure, resilient wrapping and mobile alternatives where the existing component supplies them.
- **Dialogs/lightboxes:** preserve Escape handling, focus management and meaningful accessible names.
- **Empty states:** explain why content is absent and provide only a supported next action.
- **Loading states:** use the existing targeted skeleton components where data transitions justify them. A route-group-wide public loading boundary is intentionally absent because it caused streamed not-found responses to return HTTP 200.
- **Error states:** public errors use a retryable boundary with generic safe copy; the branded 404 gives a direct path home and preserves a real HTTP 404 response.

## Image treatment

- Use `next/image` or the existing resilient image component with stable aspect ratios and responsive `sizes`.
- Keep protected GridFS/Cloudinary media on the existing controlled `/api/media/...` delivery path; never substitute a provider URL that bypasses publication checks.
- Use CMS-provided alternative text for meaningful images and empty alternatives for purely decorative category imagery where the adjacent button label provides the name.
- Hero imagery uses an editorial arch/frame, conservative crop and distinct mobile/desktop sources only when the CMS records differ.
- Service category images use an image panel, readable dark gradient and native button semantics.
- Avoid unapproved client media, duplicated image fields and unnecessary full-resolution downloads.

## Public website patterns

- The split homepage hero uses the dynamic CMS headline, description and approved desktop/mobile media with visible booking and services actions.
- Published service categories may render as responsive image filters; categories without an image retain the existing solid-control presentation.
- Portfolio and gallery presentation must preserve existing publication, filtering, lightbox and keyboard rules.
- About, course, testimonial, booking and contact content continues to originate from the existing CMS and validated workflows.
- Footer settings take precedence; the client-supplied studio address is the fallback when CMS address data is absent.
- No price, testimonial, qualification, award, experience claim or social URL is invented to fill an empty state.

## Administrator patterns

- Use quiet white surfaces on ivory, clear page headings and an always-visible active navigation state.
- Overview cards show existing real counts and link to supported modules; no fabricated statistic is introduced.
- Existing authentication, authorization, confirmation, upload, reference-protection and reconciliation controls remain authoritative.
- Media filenames and identifiers must wrap inside cards; image previews retain stable dimensions.
- Admin motion is limited to short state/menu/dialog transitions that do not delay data entry.
- Unsupported backend actions must not receive decorative placeholder buttons.

## Motion system

Motion uses native CSS transitions/keyframes and CSS view timelines where supported; no animation package was added. Hero/text entrances, short staggered card entrances, image hover scale, mobile-menu entrance and lightbox entrance use transform/opacity. Continuous hero breathing and floating decoration were removed. Parallax and global page transitions were not implemented. See `docs/MOTION_DESIGN_SYSTEM.md` for the requested-versus-implemented matrix.

All decorative animation is inside `prefers-reduced-motion: no-preference`. Reduced-motion users receive normal scrolling and immediate content visibility. Motion must not delay the hero image request, primary heading, booking action or functional feedback.

## Accessibility requirements

- Target WCAG 2.2 AA, while treating automated checks as supporting evidence rather than certification.
- Preserve semantic landmarks, heading order, native controls and meaningful accessible names.
- Maintain visible focus and keyboard access, including Escape and focus restoration for menus/dialogs.
- Keep primary touch targets at least 44px where practical.
- Never rely on color, hover or animation alone to communicate state.
- Keep CMS content and long identifiers readable without horizontal overflow.
- Validate image alternatives, layered-image contrast and real assistive-technology behavior with approved production content before release.

## Verified research and previews

MotionSites research retrieved `beauty-categories`, `beauty-studio` and `fashion-lookbook` prompts plus the design references `luxury-editorial-ecommerce-design`, `nouver`, `perfume-studio`, `maren-hero`, `pink-rider` and `luxury-focus`. `beauty-categories` most directly informed the responsive image-panel category filters and restrained hover scale. No MotionSites code, image or video was imported.

Stitch `list_projects` returned `Authentication required`. Therefore:

- Stitch project ID: **not available**
- Stitch screen IDs: **not available**
- Stitch preview/export: **not available**
- Local implementation remains based on the existing design system and verified MotionSites research.

The generated screenshots under `.npm-cache/ui-001/` contain isolated fixture data and are test artifacts, not client design approvals or Stitch previews.

## Implementation mapping

| Foundation / pattern | Primary implementation |
| --- | --- |
| Tokens, motion and responsive behavior | `src/app/globals.css` |
| Fonts and root metadata | `src/app/layout.tsx` |
| Public navigation and footer | `src/components/layout/public-header.tsx`, `public-footer.tsx` |
| Editorial homepage hero | `src/components/sections/home/hero-section.tsx` |
| Published category imagery and filtering | `src/app/(public)/services/page.tsx`, `src/components/sections/services/service-filters.tsx` |
| Portfolio lightbox entrance | `src/components/sections/portfolio/portfolio-lightbox.tsx` |
| Branded not-found/error states | `src/app/not-found.tsx`, `src/app/(public)/error.tsx` |
| Admin overview navigation | `src/app/(admin)/admin/(protected)/page.tsx` |
| Admin page heading hierarchy | `src/components/admin/cms/page-heading.tsx` |

Tool evidence, exact limitations and test scope are recorded in `docs/MCP_CAPABILITY_REPORT.md`, `docs/UI_UX_IMPLEMENTATION_TRACKER.md` and `docs/UI_UX_TEST_REPORT.md`.
