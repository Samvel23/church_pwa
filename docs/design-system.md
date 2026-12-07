# Design system

The shared Sass entry point is `@use "@/styles" as *;`. It forwards tokens, formulas, mixins, and the reset mixin. Use semantic CSS variables in components; keep raw palette values in `_tokens.scss`. The global stylesheet defines the light and dark themes and applies the reset.

## Spacing and type

Spacing uses a four-pixel base (`$base: 0.25rem`): `space(n) = n × $base`, limited to the following steps. The 44px interactive minimum is a dedicated control threshold (`$base × 11`), not an additional spacing step.

| Step | 1 | 2 | 3 | 4 | 6 | 8 | 12 | 16 | 24 |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| Pixels | 4 | 8 | 12 | 16 | 24 | 32 | 48 | 64 | 96 |

Type steps run from -2 through +5. At 360px the body base is 17px with a 1.125 ratio; at 1280px it is 18px with a 1.2 ratio. `fluid(min, max)` interpolates linearly over that viewport range and clamps the result. Negative-step endpoints are sorted before clamping so CSS receives a valid ascending range.

| Step | -2 | -1 | 0 | +1 | +2 | +3 | +4 | +5 |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| Fluid range (px) | 12.50–13.43 | 15.00–15.11 | 17–18 | 19.13–21.60 | 21.52–25.92 | 24.21–31.10 | 27.23–37.32 | 30.63–44.79 |

`text-step(n)` applies the fluid size and grid-snapped leading. `lh(size)` rounds `size × 1.4` up to the next four-pixel increment (body: 17–18/28). Positive type steps use 1.2 leading, also snapped to the grid. Prose is limited to 60ch, and `tabular-nums` is available for aligned dates, times, and counts.

## Color and accessibility

The warm-neutral ramp and forest-green accent are defined in `_tokens.scss`. The muted green accent is calm and distinct from common SaaS purple/blue accents. Components should use `--surface`, `--surface-raised`, `--text`, `--text-muted`, `--border`, `--border-strong`, `--accent`, `--accent-contrast`, `--danger`, `--success`, `--warning`, `--info`, and `--focus-ring`. Light and dark values follow `prefers-color-scheme`; semantic status must include a label or other non-color cue. Legacy `--color-*` and radius aliases remain temporarily so existing modules continue to render during migration.

| Token | Light | Dark |
|---|---|---|
| `--surface` / `--surface-raised` | `#f5f4ef` / `#fcfbf8` | `#191f1b` / `#2a332d` |
| `--text` / `--text-muted` | `#2a332d` / `#5c675f` | `#fcfbf8` / `#bec4bb` |
| `--border` / `--border-strong` | `#d6d9d1` / same | `#414b44` / same |
| `--accent` / `--accent-contrast` | `#315b4b` / `#fcfbf8` | `#9bb9a7` / `#191f1b` |
| `--danger` / `--success` | `#a3332d` / `#2f684b` | `#f0a29b` / `#9bc9a8` |
| `--warning` / `--info` | `#785400` / `#466778` | `#e5c27b` / `#9fc2d0` |
| `--focus-ring` | Accent | Accent |

Contrast ratios below use WCAG relative luminance and are rounded to two decimals. All text colors shown exceed 4.5:1 on their theme surface; accent and accent text exceed 3:1 for UI and large text.

| Theme | Pair | Contrast |
|---|---|---:|
| Light | Text / surface | 11.85:1 |
| Light | Muted text / surface | 5.36:1 |
| Light | Accent / surface | 6.99:1 |
| Light | Accent contrast / accent | 7.44:1 |
| Light | Danger / surface | 6.21:1 |
| Light | Success / surface | 5.95:1 |
| Light | Warning / surface | 6.22:1 |
| Light | Info / surface | 5.49:1 |
| Dark | Text / surface | 16.19:1 |
| Dark | Muted text / surface | 9.42:1 |
| Dark | Accent / surface | 7.89:1 |
| Dark | Accent contrast / accent | 7.89:1 |
| Dark | Danger / surface | 8.26:1 |
| Dark | Success / surface | 9.03:1 |
| Dark | Warning / surface | 9.84:1 |
| Dark | Info / surface | 8.86:1 |

On raised surfaces, the lowest measured semantic foreground contrast is 5.70:1 in light mode and 6.14:1 in dark mode.

## Typography, layout, and interaction

IBM Plex Sans is loaded through `next/font` in weights 400, 500, and 600. Its open, legible forms suit frequent mobile scanning. Noto Sans Armenian is loaded at the same weights with Armenian and Latin subsets so Armenian text has complete, consistent glyph coverage. Next.js self-hosts both fonts; system UI fonts remain the fallback.

The layout container uses a 72rem maximum and gutters of `space(4)` on mobile and `space(6)` from the 48rem breakpoint. Breakpoints are 30rem, 48rem, and 64rem, mobile-first. Responsive grids use auto-fit columns with an 18rem minimum. Radii are based on the spacing scale, with a full-radius token for pills. Borders use a one-pixel token; the only shadow token is reserved for popovers and menus.

Controls share `control-box`, which derives their block size from padding, line-height, and two borders and enforces a 44px minimum. Text inputs, selects, and textareas have a 1rem font floor to prevent iOS zoom. Icon sizes use 16px, 20px, and 24px scale steps. `focus-ring` keeps a visible two-pixel accent outline. Safe-area, visually-hidden, stack, cluster, truncation, and hover-only helpers are available. Motion is limited to color, background-color, border-color, opacity, and transform at 120ms or 200ms, only when reduced motion is not requested.

Keep the interface quiet: no gradients, glass, backdrop blur, glow, colored shadows, purple/indigo default accents, emoji or symbol icons, or hover lift/scale. Hover treatment is for hover-capable devices only. Avoid `!important`, inline styling, and global utility classes.

Stylelint enforces no raw `px` units, hex colors, `!important`, or nesting deeper than two levels. Raw palette hex values are allowed only in `_tokens.scss`; component modules are intentionally outside the foundation-only lint command until they are restyled.

## Language and usability rules

The interface supports Eastern Armenian (`hy-AM`) and English (`en-GB`) without changing URLs. The language cookie is the source of truth after a choice; otherwise the app uses `Accept-Language` and defaults to English. Keep user-facing copy short, plain, sentence case, and consistently polite in Armenian. Armenian text uses the Armenian font fallback, snapped generous line-height, normal letter spacing, and no uppercase or italics. Use `formatDate`, `formatDateTime`, and `formatCount` from `src/i18n/format.ts`; dates use Intl's day-first, 24-hour, Monday-first format and plural rules use `Intl.PluralRules`. The formatter supplies Armenian month and weekday names from the reviewed dictionary so server and browser output stays identical even when the runtime lacks Armenian ICU date data.

Keep related controls at least `space(4)` apart, groups `space(8)` apart, and page sections `space(12)` to `space(16)` apart. Do not place touch targets closer than `space(2)`. Controls are at least 44px tall and primary actions at least 48px. Give each screen or section one clear primary action; keep secondary actions quiet and destructive actions distinct. Do not use icon-only controls. Every action needs visible loading and result feedback, using `role="status"` for routine updates and `role="alert"` for errors.

Use the skip link and semantic landmarks, one `h1` per screen, visible focus, and a label for every input. Text must wrap rather than clip; user-provided names and content must remain readable. Preserve browser zoom and support reflow at 320px and 200% zoom without horizontal scrolling or lost content. Respect reduced motion, safe-area insets, dynamic viewport sizing, and keyboard focus visibility. Verify mobile widths 320, 360, 390, and 430px, tablet widths 768 and 1024px, and desktop at 1280px in both languages.
