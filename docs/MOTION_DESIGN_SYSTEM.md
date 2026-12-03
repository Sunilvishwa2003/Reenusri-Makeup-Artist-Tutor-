# Motion design system

## SPRINT-UI-003 review

The CSS-only motion strategy remains intentionally unchanged: no scroll hijacking, parallax or global route transition was added. Reduced-motion behavior and immediate functional content visibility were retained.

## SPRINT-UI-002 additions

- `motion-card` and `motion-card-image` now unify service, package, course, portfolio and testimonial card hover treatment.
- `motion-banner-image` gives CMS-backed inner-page photography a single opacity/transform entrance without delaying image loading.
- `form-feedback` adds a short entrance to existing booking and enquiry status messages while preserving live-region behavior.
- `course-accordion` adds feedback to native syllabus details and remains usable with animation disabled.
- The desktop CMS sidebar only animates width; its collapsed mode remains keyboard-accessible through labelled icon links.

Node REPL verified active transition values from 220ms to 900ms. These additions animate only where reduced motion is not requested.

SPRINT-UI-001 uses the smallest appropriate motion stack: native CSS transitions, keyframes and progressive CSS view timelines. No animation dependency was added. Motion supports hierarchy and feedback; it must not delay content, navigation or administrator work.

## Implemented primitives

| Primitive | Timing / behavior | Current use |
| --- | --- | --- |
| `motion-reveal` | 700ms rise/fade using `cubic-bezier(.2,.75,.25,1)` | Hero text and actions |
| `motion-reveal-delay-*` | 100–300ms visual sequencing | Hero supporting content |
| `motion-hero-image` | 900ms scale/rise entrance, 120ms delay | Editorial hero frame; image request remains eager |
| `motion-stagger` | 650ms child rise/fade, 80ms increments | Existing card/list entrances where the class is present |
| `editorial-reveal` | View-timeline rise/fade, entry 0–35% | Selected homepage section headings in supporting browsers |
| `motion-card` | 300ms transform/shadow/border transition | Cards and image category buttons |
| `motion-card-image` | 700ms restrained image scale | Image cards and category imagery |
| `motion-menu-enter` | 220ms rise/fade | Mobile menu and portfolio lightbox entrance |

Unsupported CSS view-timeline browsers show normal content because the reveal rule is inside `@supports`. Continuous hero breathing and decorative floating movement were removed.

## Requested-versus-implemented matrix

| Requested motion | Status | Evidence / limitation |
| --- | --- | --- |
| A. Hero entrance | IMPLEMENTED | `motion-reveal` and `motion-hero-image`; content and media fetch are not gated by JavaScript |
| B. Editorial text reveal | IMPLEMENTED | Hero sequencing and selected homepage headings |
| C. Scroll-triggered section reveal | PARTIAL | Progressive CSS view timeline on selected headings only; no site-wide observer |
| D. Staggered card entrances | PARTIAL | Shared primitive and existing uses; not added to every list or administrator table |
| E. Subtle image parallax | NOT STARTED | Deliberately omitted to avoid unnecessary paint/motion cost without representative approved imagery |
| F. Smooth hover transitions | IMPLEMENTED | Card lift, image scale, existing button/link transitions; pointer hover is not required for operation |
| G. Button micro-interactions | PARTIAL | Existing color/transition states retained; no new press/spring system |
| H. Mobile navigation animation | IMPLEMENTED | Short `motion-menu-enter`; Escape and focus restoration retained |
| I. Gallery filter transitions | PARTIAL | Existing filter functionality retained; no new animated reflow system |
| J. Lightbox animation | IMPLEMENTED | Short entrance transition; existing keyboard navigation remains authoritative |
| K. Lightweight page transitions | NOT STARTED | No global page transition was introduced |
| L. Loading skeletons | PARTIAL | Existing targeted skeletons retained; global public loading boundary intentionally removed to preserve HTTP 404 status |
| M. Form success/error feedback | PARTIAL | Existing functional status/error feedback retained; no new decorative motion layer |
| N. Administrator dialogs/state transitions | PARTIAL | Existing state transitions retained; no broad admin animation redesign |

## Accessibility and performance rules

- Decorative animation runs only under `prefers-reduced-motion: no-preference`.
- Reduced motion restores immediate content and normal (non-smooth) scrolling.
- Animate transform and opacity where practical; do not repeatedly animate layout properties.
- Do not use scroll hijacking, flashing effects or animation-dependent controls.
- Do not delay the primary heading, Book Appointment action, form feedback or image network request.
- Continuous motion requires a pause mechanism; no continuous motion is currently introduced.
- Keyboard order and focus behavior remain independent of visual animation.
- Protected media continues through the controlled media handlers; animation classes never expose provider URLs.

## Validation scope

The browser fixture verified that `motion-reveal` computes to `animation-name: none` when reduced motion is emulated. It also verified mobile-menu Escape/focus restoration. The suite did not measure animation frame rate, every transition, parallax (not implemented), real-device GPU behavior or assistive-technology announcements. Those remain pre-release manual checks with representative client content.
