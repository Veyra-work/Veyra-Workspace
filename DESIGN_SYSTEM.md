# VEYRA Workspace — Design System (`DESIGN_SYSTEM.md`)

**Stack Target:** Tailwind CSS v4 (`@import "tailwindcss";` + `@theme inline`) + customised shadcn/ui (React 19, `data-slot`, no legacy `forwardRef`) + CSS optical Liquid Glass layer + Lucide React icons.

---

## 1. Colour System

### 1.1 Brand & Surface Tokens

| Token | CSS Variable | Hex / Value | Usage | Contrast Check |
|---|---|---|---|---|
| **Sapphire Ink** | `--color-sapphire-ink` | `#071015` | App canvas base, login void, deep shadows | Base |
| **Obsidian Ink** | `--color-ink-obsidian` | `#0E1A20` | Meta theme-color, text on champagne-gold CTAs | vs `#C9A96B`: `~7.9:1` AAA |
| **Midnight Navy** | `--color-midnight-navy` | `#102A36` | Primary sidebar, nav anchor, shell background | Base L1 |
| **Deep Teal** | `--color-deep-teal` | `#133443` | Elevated panels, Kanban columns, card surfaces | Base L2 |
| **Teal Lift** | `--color-teal-lift` | `#194152` | Hover surfaces, active sidebar row, elevated cards | Base L3 |
| **Teal Rim** | `--color-teal-rim` | `#3E839B` | Optical glass edge reflection, active borders | Decorative |
| **Optical Cyan** | `--color-optical-cyan` | `#6EC0D8` | Subtle chromatic rim sheen, Tech motif accent | Decorative |
| **Champagne Gold** | `--color-champagne-gold` | `#C9A96B` | Primary brand accent, CTA fill, active indicators | vs `#071015`: `~7.8:1` AAA |
| **Luminous Gold** | `--color-gold-light` | `#EBE0A0` | Specular glints, right `V` wing, hover highlights | vs `#071015`: `~14.2:1` AAA |
| **Bronze Gold** | `--color-gold-muted` | `#9F834E` | Secondary accents, subtle active tracks, borders | vs `#071015`: `~5.1:1` AA |
| **Warm Ivory** | `--color-warm-ivory` | `#F4EFE3` | Primary foreground text, editorial headings | vs `#071015`: `~16.4:1` AAA; vs `#133443`: `~11.6:1` AAA |
| **Ivory Muted** | `--color-ivory-muted` | `#C8C2B4` | Secondary body copy, timestamps, labels | vs `#133443`: `~7.5:1` AAA |
| **Ivory Subtle** | `--color-ivory-subtle` | `#9AA2A3` | Tertiary hints, inactive icons, placeholders | vs `#102A36`: `~5.2:1` AA |

### 1.2 Accessible Semantic Status Tokens (Harmonised for Dark Navy/Teal)

| State | Foreground Hex | Background Tint | Border Tint | Usage |
|---|---|---|---|---|
| **Success / Done / Posted** | `#6ED3A7` | `rgba(38, 128, 92, 0.18)` | `rgba(110, 211, 167, 0.34)` | Completed tasks, submitted updates, `Posted` stage |
| **Info / In Progress / Script** | `#7CC9E6` | `rgba(31, 108, 140, 0.20)` | `rgba(124, 201, 230, 0.34)` | Active work, informational callouts, links |
| **Warning / Review / Approval** | `#F2C97D` | `rgba(186, 134, 42, 0.18)` | `rgba(242, 201, 125, 0.36)` | Due soon / due tomorrow, pending review, medium priority |
| **Overdue / High Danger** | `#F5928C` | `rgba(180, 58, 52, 0.20)` | `rgba(245, 146, 140, 0.38)` | Overdue tasks, destructive actions, failed delivery |
| **Blocked (Condition)** | `#FFAC6B` | `rgba(196, 82, 28, 0.22)` | `rgba(255, 172, 107, 0.44)` | Separate `BLOCKED` badge + left card rail (never same hue as overdue) |
| **Neutral / To Do / Idea** | `#C8C2B4` | `rgba(244, 239, 227, 0.08)` | `rgba(244, 239, 227, 0.16)` | Backlog, draft, low priority |

### 1.3 Priority Tokens
- **Low:** `#9AA2A3` (single bar icon)
- **Medium:** `#7CC9E6` (two bars icon)
- **High:** `#F2C97D` (three bars icon)
- **Urgent:** `#F5928C` (filled flame/alert-triangle icon + subtle border tint)

---

## 2. Typography Scale

Loaded via `next/font/google` (`display: 'swap'`, subset `latin`):
- **Cormorant Garamond** (`400`, `500`, `600`) → `--font-display`
- **Manrope** (`400`, `500`, `600`, `700`) → `--font-ui`
- **Inter** (`400`, `500`, `600`) → `--font-sans`
- **Jost** (`400`, `500`) → `--font-wordmark`

| Style Role | Font | Size (Mobile → Desktop) | Weight | Line Height | Tracking |
|---|---|---|---|---|---|
| **Login Display** | Cormorant Garamond | `2.5rem → 3.75rem` | 400–500 | `1.04` | `-0.02em` |
| **Page Editorial Title** | Cormorant Garamond | `1.875rem → 2.5rem` | 500 | `1.10` | `-0.015em` |
| **KPI Hero Number** | Cormorant Garamond / Inter tabular | `1.875rem → 2.25rem` | 500 | `1.0` | `-0.02em` |
| **Section Heading (H2)** | Manrope | `1.125rem → 1.25rem` | 600 | `1.30` | `-0.01em` |
| **Card / Task Title (H3)** | Manrope | `0.9375rem` (`15px`) | 600 | `1.38` | `-0.005em` |
| **Body / Descriptions** | Inter | `0.875rem` (`14px`) | 400 | `1.60` | `0` |
| **Compact Table / Meta** | Inter | `0.8125rem` (`13px`) | 400–500 | `1.45` | `0` |
| **Micro Label / Eyebrow** | Jost / Manrope | `0.6875rem` (`11px`) | 500 | `1.20` | `+0.16em` (uppercase) |
| **Brand Wordmark** | Jost | Scale-locked to `V` mark | 400 | `1.0` | `+0.34em` |

**Minimum readable font size:** `11px` only for uppercase pill eyebrows/badges; `12px–14px` for all body/metadata/form text. Numeric counters, deadlines, and tables always use `tabular-nums`.

---

## 3. Spacing, Radii, Elevation & Breakpoints

- **Grid Unit:** `4px` base (`spacing: 0.25rem`).
- **Sidebar Widths:** `248px` expanded, `72px` collapsed (desktop `>= 1024px`).
- **Top Bar Height:** `56px` desktop/tablet, `52px` mobile.
- **Mobile Bottom Bar:** `64px` + `env(safe-area-inset-bottom)`.
- **Border Radii:**
  - Inputs / buttons: `10px` (compact) or `9999px` (primary CTA & filter pills)
  - Kanban cards / list rows: `14px`
  - Vessels / panels / columns: `20px`
  - Modals / inspector / auth shell: `26px–28px`
- **Breakpoints Audited:** `320px`, `360px`, `390px`, `414px`, `768px`, `1024px`, `1366px`, `1440px`, `1920px`.
  - `< 640px`: Single-column stacks, Kanban defaults to List View (Board horizontally scrollable option available), bottom nav + drawer.
  - `640px–1023px`: 2-column grids, inspector becomes full-height responsive sheet, bottom nav / slide drawer.
  - `>= 1024px`: Collapsible navy sidebar, 4-column Kanban (`min-w-[260px]` per lane), split Calendar + preview drawer, side-by-side Login 3D stage.
  - `>= 1440px`: Max workspace content container `1600px` centered inside canvas so ultra-wide (`1920px`) stays balanced.

---

## 4. Liquid Glass Layer System

Every glass component extends a unified `<LiquidGlass>` primitive (`src/components/ui/liquid-glass.tsx`) with five architectural presets:

| Preset | Background Gradient | Blur & Saturation | Rim & Lip | Usage |
|---|---|---|---|---|
| `sidebar` | `168deg, #102A36F0 → #091B23F5` | `blur(28px) saturate(145%)` | Right hairline `#3E839B3D` + top gold lip | Collapsible navy sidebar |
| `nav` | `168deg, #0D222CE6 → #08151CEC` | `blur(32px) saturate(155%)` | Prismatic rim + bottom hairline | Sticky top header & mobile bottom bar |
| `vessel` | `162deg, #133443C4 → #0B1F29D6` | `blur(18px) saturate(128%)` | `prism-rim` + `top-lip` + subtle pointer sheen | Dashboard cards, Kanban columns, team panels |
| `control` | `165deg, #163C4CA6 → #0D242EBF` | `blur(14px) saturate(135%)` | `#F4EFE328` border + top inner sheen | Pills, dropdown triggers, floating toolbars |
| `modal` | `165deg, #102A36EB → #08171EF2` | `blur(24px) saturate(132%)` | Crisp `prism-rim` + `top-lip` + deep elevation shadow | Auth shell, task inspector, dialogs, notifications, command palette |

### Optical Sub-Layers
1. **Optional Refraction (`refract` prop, decorative shells only — `nav`, `modal` outer frame, Login auth frame):** Uses hidden inline `<filter id="veyra-glass-refract">` with a locally generated original squircle normal map (`public/glass/veyra_squircle_normal_128.png`) and `feDisplacementMap`. Strictly gated to Chromium + `width >= 768px` + `!prefers-reduced-transparency` + quality tier `!= 'off'`.
2. **Prismatic Rim (`.veyra-prism-rim`):** `1px` masked gradient border (`mask-composite: exclude`) transitioning `#FFFCEE59 → #EBE0A024 → #3E839B28 → #6EC0D842 → #C9A96B3D`.
3. **Top Optical Lip (`.veyra-top-lip`):** `1px` top highlight spanning `10% → 90%`.
4. **Pointer Specular (`.veyra-specular`):** Smooth `220px` radial highlight tracking mouse (`--mx`, `--my`) at low opacity (`<= 0.16`) so text contrast never dips.
5. **High-Contrast Mode & Reduced Transparency:** `@media (prefers-reduced-transparency: reduce)` disables all blur/refraction and locks surfaces to opaque `#0E232D` / `#133443`.

---

## 5. Official Brand Lockup Component (`<VeyraLogo />`)

- Uses the two-polygon gold chamfered `V` monogram (`#C9A96B` + `#EBE0A0`, `viewBox="0 0 36 40"`).
- **Accessibility Guarantee:** Renders `<span className="inline-flex items-center" aria-label="VEYRA">` containing the `aria-hidden` `V` SVG tightly optically spaced against `EYRA` (with `<span className="sr-only">V</span>` so screen readers and text selection ALWAYS yield `"VEYRA"`, never `"EYRA"`!).
- Compact collapsed sidebar mode renders the standalone `V` mark inside a subtle circular gold-rimmed tile with `aria-label="VEYRA"` and tooltip `"VEYRA Workspace"`.

---

## 6. Core Component Standards (Customised shadcn/ui)

- **Buttons:**
  - `primary`: `.veyra-cta-gold` (gradient `#E2CA90 → #C9A96B → #B59250`, text `#091319`, subtle shimmer hover)
  - `secondary`: Liquid Glass `control` pill with Warm Ivory text
  - `ghost`: transparent, hover `#F4EFE314`
  - `destructive`: muted ruby surface/border `#F5928C`
  - Minimum height: `40px` desktop (`44px` on touch/mobile via `@media (pointer: coarse)` / responsive class).
- **Form Inputs / Selects / Textareas:** Solid-feeling recessed sapphire fill (`#09171ECC`), crisp `1px` border `#F4EFE324`, gold focus ring (`0 0 0 2px #C9A96B66`), clear inline Zod error messages in `#F5928C` with `aria-invalid` + `aria-describedby`.
- **Tables & Lists:** Row hover lift `#1941524D`, sticky translucent header, horizontal scroll wrapper inside `overflow-x-auto` OR responsive card-stack conversion `< 768px`.
- **Badges:** Capsule pills with dot/icon + label (never color-only communication for accessibility).
- **Focus States:** Global `:focus-visible` ring `2px solid #C9A96B` with `2px` offset.
- **Empty States:** Subtle monogram waterline icon + Cormorant headline + 1-line guidance + role-appropriate CTA.
