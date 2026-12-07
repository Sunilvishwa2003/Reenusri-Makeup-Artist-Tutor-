# Reenusri design system

DEV-002 defines the public site and homepage editor’s shared visual language. Use the development-only component gallery at `/component-preview` to compare variants, keyboard behavior, and empty states. Production returns HTTP 404 for this route.

## Colour

The tokens are defined in `frontend/src/app/globals.css` using Tailwind CSS 4 theme variables.

| Token | Hex | Use |
| --- | --- | --- |
| `background` | `#FFF8F3` | Warm canvas and text on dark surfaces |
| `primary` | `#B76E79` | Rose brand accents and decorative icons |
| `secondary` | `#E8C4C4` | Blush surfaces, selected treatments, and light focus rings on plum |
| `accent` | `#C6A15B` | Gold highlights and badge backgrounds |
| `text` | `#292323` | Default body text |
| `surface` | `#FFFFFF` | Cards, fields, and navigation |
| `action` / `action-hover` | `#884654` / `#723743` | Text links and primary button backgrounds |
| `muted` | `#655458` | Descriptions, metadata, hints, and placeholders |
| `line` / `control` | `#EBD9D6` / `#A17179` | Decorative dividers and interactive borders |
| `focus` / `error` | `#834153` / `#9C263F` | Focus rings and validation feedback |
| `inverse` | `#321521` | Deep plum for editorial headings and dark sections |
| `whatsapp` / `whatsapp-hover` | `#216849` / `#19523A` | Optional WhatsApp contact control |

Use functional tokens for small text, interactive borders, and actions. Reserve the brand rose and gold for accents or surfaces paired with dark text. Apply `on-inverse` to dark sections to switch the focus ring to the blush token.

## Typography

- Use `font-display` for headings. Playfair Display includes upright and italic faces with weights 400 through 900.
- Use `font-sans` for body text, labels, links, and controls. Poppins includes weights 400, 500, 600, and 700. Start body text at 16 px and use at least 14 px for regular secondary labels.
- Next.js self-hosts the Latin WOFF2 assets in `frontend/src/app/fonts/` using `next/font/local` and `display: swap`. The font licenses are included alongside the files.
- Use one page-level `h1`, then follow the content hierarchy. Use `SectionHeading` for consistent sizing and spacing.

## Spacing and responsive layout

Use Tailwind’s 4 px spacing unit. Use 8–12 px for closely related elements, 16–24 px between controls and cards, and 24–32 px for regular card insets. Use `py-14 sm:py-20` for editorial sections. Use `Container` for page gutters of 16 px at base, 32 px at `sm`, 40 px at `lg`, and 48 px at `xl`.

| Breakpoint | Minimum width | Typical use |
| --- | --- | --- |
| Base | Mobile first | Single-column layouts and collapsed navigation |
| `sm` | 640 px | Paired controls and card grids |
| `md` | 768 px | Editorial splits where content fits |
| `lg` | 1024 px | Desktop navigation and three-column content |
| `xl` | 1280 px | Wider gutters and more navigation spacing |
| `2xl` | 1536 px | Wide layouts when explicitly selected |

Check 320, 375, 768, 1024, and 1440 px. Use `min-w-0`, wrapped labels, and responsive image sizes so real content can reflow at small widths.

## Component usage

| Component | Use |
| --- | --- |
| `Button` and `ButtonLink` | Use buttons for actions and links for navigation. Variants are `primary`, `secondary`, `outline`, `ghost`, `link`, `inverse`, and `inverse-outline`. Sizes are `sm`, `md`, `lg`, and `icon`. Set `type="submit"` when needed and label icon-only buttons. |
| `Container` | Apply standard gutters and choose `narrow`, `standard`, or `wide` content width. |
| `SectionHeading` | Provide a title, the appropriate heading level, and an optional description. Use its `id` to label a section. |
| `Badge` | Use neutral, rose, or gold for meaningful categories, metadata, or sample labels. |
| `Input`, `Textarea`, and `Select` | Pass a visible `label`, native control props, and optional `description` or `error`. Labels, hint IDs, error IDs, and invalid state are wired automatically. |
| `Card` | Choose a surface or soft treatment. Use `as="li"` inside lists and `as="article"` for standalone items. |
| `Skeleton` | Select block, text, or circle. Place it within a labelled loading region and announce loading separately when appropriate. |
| `EmptyState` | Provide a concise title and optional details, a decorative icon, or a relevant action. |
| `Breadcrumb` | Provide ordered items with linked ancestors and a current page label. |
| `ServiceCard`, `PortfolioCard`, and `CourseCard` | Supply approved content and optional images, metadata, and links. Use `layout="row"` for compact courses. |
| `TestimonialCard` | Use approved quotes and attributions. The component renders a blockquote and can include optional context, image, and link. |

## Accessibility and UI conventions

- Target WCAG 2.2 AA. Maintain at least 4.5:1 contrast for normal text and 3:1 for large text, focus indicators, and control outlines where the boundary conveys state.
- Keep interactive targets at least 44 px where the component owns the target. Keep the skip link first, retain visible focus, and use native controls and buttons.
- Give meaningful images concise alternative text and decorative images empty alternative text. Provide Next Image with a stable aspect ratio and a realistic `sizes` value.
- Preserve `aria-current` for active navigation. The mobile menu opens with a button, supports Escape, and restores focus to the button. Keep the booking shortcut visible beside the menu.
- Apply animated transitions and skeleton pulses through `motion-safe`. Keep content and controls usable when animation is reduced.
- Use Server Components by default. Add a Client Component for interaction and keep data updates and validation on the server.
- Set `NEXT_PUBLIC_WHATSAPP_NUMBER` to an approved international number containing only digits, optionally prefixed with `+`. Configure it before a production build, or restart the dev server after changing it. The contact control stays hidden without a valid number.
