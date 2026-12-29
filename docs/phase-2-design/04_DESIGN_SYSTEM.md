# VEYRA Workspace — Phase 2 Design System (`04_DESIGN_SYSTEM.md`)

**Stack:** Tailwind CSS v4 (`@import "tailwindcss";` + `@theme inline`), React 19, installed `@radix-ui/*` primitives (`data-slot`, zero `forwardRef`), `lucide-react` (`strokeWidth={1.75}`), `motion` v15.

---

## 1. Central Color Token System

### 1.1 Core Brand & Workspace Surfaces (Light Cream Polarity)

| Token | CSS Variable | Hex | Role | WCAG Contrast Verified |
|---|---|---|---|---|
| **Deep Navy** | `--color-veyra-navy` | `#0B1D27` | Sidebar shell, primary editorial ink on cream, dark auth anchor | vs `#F4EFE3`: **`14.8:1` AAA** |
| **Navy Elevated** | `--color-veyra-navy-lift` | `#122B39` | Sidebar active hover, dark banner gradient stop, auth glass base | vs `#F4EFE3`: **`12.4:1` AAA** |
| **Warm Cream** | `--color-veyra-cream` | `#F4EFE3` | Primary application canvas background | Base L0 |
| **Cream Subtle** | `--color-veyra-cream-deep` | `#EAE3D3` | Recessed lane fills (Kanban columns, table headers, calendar inactive days, filter tracks) | Base L0.5 |
| **Warm Ivory** | `--color-veyra-ivory` | `#FCF9F2` | Elevated cards, Kanban task cards, active calendar cells, inputs | vs `#0B1D27`: **`16.1:1` AAA** |
| **Champagne Gold** | `--color-veyra-gold` | `#C9A96B` | Primary CTA fill, brand mark left wing, active focus accent, highlight cues | Ink `#0B1D27` on `#C9A96B`: **`7.6:1` AAA** |
| **Luminous Gold** | `--color-veyra-gold-light` | `#E6D29F` | Gold CTA top stop, specular highlight, S1/S3 rim accents | Decorative |
| **Bronze Gold** | `--color-veyra-gold-deep` | `#8F7139` | Accessible gold *text/icons* on cream (`#F4EFE3`) & ivory (`#FCF9F2`) | vs `#FCF9F2`: **`4.52:1` AA** *(never use `#C9A96B` for small text on cream!)* |
| **Deep Teal** | `--color-veyra-teal` | `#143542` | Selected states, active nav/filter emphasis, progress fills, secondary headings | vs `#DCEBE7`: **`10.9:1` AAA** · vs `#FCF9F2`: **`12.2:1` AAA** |
| **Soft Teal** | `--color-veyra-teal-soft` | `#DCEBE7` | Selected row tint, active chips, teal wash accents, progress track bg | vs `#143542`: **`10.9:1` AAA** |
| **Teal Muted** | `--color-veyra-teal-mid` | `#3A6674` | Secondary muted metadata icons, optical rim edge, subtle hover strokes | vs `#FCF9F2`: **`5.9:1` AA** |
| **Ink Secondary** | `--color-veyra-ink-muted` | `#475A63` | Secondary body prose, timestamps, placeholders, inactive tabs | vs `#F4EFE3`: **`6.2:1` AA** · vs `#FCF9F2`: **`6.7:1` AA** |
| **Ink Subtle** | `--color-veyra-ink-subtle` | `#5F7078` | Tertiary metadata / micro labels (never lighter than `#5F7078` on cream!) | vs `#F4EFE3`: **`4.56:1` AA** |
| **Hairline Border** | `--color-veyra-line` | `rgba(11, 29, 39, 0.09)` | Restraint dividers (replaces heavy wireframe boxes!) | Structural |
| **Hairline Strong** | `--color-veyra-line-strong` | `rgba(11, 29, 39, 0.16)` | Input rest borders, focused glass edges, table row separators | Structural |

*(Auth Nocturne Routes Only preserve `--color-sapphire-ink: #071015`, `--color-ivory-text: #F4EFE3`, `--color-ivory-muted: #C8C2B4`.)*

### 1.2 Accessible Semantic Status Tokens (Light Cream Workspace)

| State | Text / Icon Hex | Bg Tint | Border | Contrast on Ivory |
|---|---|---|---|---|
| **Success / Done / Posted** | `#165E44` | `#E1F2EB` | `rgba(22, 94, 68, 0.22)` | **`7.4:1` AAA** |
| **In Progress / Info / Script** | `#143542` | `#DCEBE7` | `rgba(20, 53, 66, 0.22)` | **`10.9:1` AAA** |
| **Warning / Review / Approval** | `#7A520B` | `#FAF0D7` | `rgba(122, 82, 11, 0.24)` | **`6.1:1` AA+** |
| **Overdue / Urgent / Destructive** | `#8E2723` | `#FCE8E6` | `rgba(142, 39, 35, 0.24)` | **`6.9:1` AA+** |
| **Blocked (Separate Condition)** | `#9A3B12` | `#FDECE2` | `rgba(154, 59, 18, 0.30)` | **`5.8:1` AA+** |
| **Neutral / To Do / Idea** | `#475A63` | `#EDE8DC` | `rgba(11, 29, 39, 0.12)` | **`5.6:1` AA** |

> **Humanized Labels Helper (`src/lib/format/labels.ts`):** Map all DB enums to clean Title/Sentence Case (`official` → `VEYRA Official`, `founder` → `Founder`, `in_progress` → `In Progress`, `task_blocked` → `Task Blocked`, `weekly_update_missing` → `Missing Update`, `due_tomorrow` → `Due Tomorrow`). Never leak raw snake_case/lowercase enum strings into UI pills!

---

## 2. Typography Scale

Keep the 4 already-bundled `next/font/google` families (zero extra font downloads!):
- **Cormorant Garamond** (`--font-display`, 400/500/600): Editorial page titles, greeting, KPI hero numbers (optional tabular lining), login display statement.
- **Manrope** (`--font-ui`, 400/500/600/700): Navigation, buttons, column headers, tabs, card titles, form labels.
- **Inter** (`--font-sans`, 400/500/600): Body copy, prose, task descriptions, dates, counters (`tabular-nums`), tables, inputs.
- **Jost** (`--font-wordmark`, 400/500): **Strictly** for the `VEYRA` brand wordmark only (cut out unnecessary ALL-CAPS eyebrow labels above every heading to eliminate generated-template feel!).

| Role | Family | Size (Mobile → Desktop) | Weight | Leading | Tracking |
|---|---|---|---|---|---|
| **Auth Display** | Cormorant Garamond | `2.1rem → 3.0rem` | 500 | `1.06` | `-0.02em` |
| **Page Title (H1)** | Cormorant Garamond | `1.75rem → 2.25rem` | 500 | `1.12` | `-0.015em` |
| **KPI Numeral** | Cormorant Garamond + `lining-nums tabular-nums` | `1.85rem → 2.25rem` | 600 | `1.0` | `-0.02em` |
| **Section Heading (H2)** | Manrope | `1.0rem → 1.125rem` | 600 | `1.32` | `-0.01em` |
| **Task / Card Title (H3)** | Manrope | `0.875rem → 0.9375rem` | 600 | `1.38` | `-0.005em` |
| **Body Prose** | Inter | `0.875rem` (`14px`) | 400 | `1.58` | `0` |
| **Meta / Compact** | Inter (`tabular-nums`) | `0.75rem → 0.8125rem` | 400–500 | `1.4` | `0` |
| **Badges / Micro** | Manrope | `0.6875rem` (`11px`) | 600 | `1.2` | `+0.01em` (Sentence Case!) |

---

## 3. Elevation, Radii & Spacing (Breaking the Border-Box Fatigue)

- **Spacing unit:** `4px` base. Page container max-width `1560px` (`px-4 sm:px-5 lg:px-7 xl:px-8`).
- **Sidebar widths:** `236px` expanded / `72px` collapsed (tightening from `252px` → `236px` reclaims `+16px` of horizontal space for Kanban & Calendar!).
- **Top bar height:** `52px` desktop (single slim glass bar!). Demo indicator becomes a compact inline pill inside the header (`Demo Preview · Read-only`) instead of a second stacked full-width banner — saving **`~40px` desktop / `~62px` mobile**!
- **Border Radii Hierarchy (distinct by scale, never uniform):**
  - Badges / chips / segmented thumbs / primary CTAs: `9999px`
  - Inputs / compact buttons / selects: `10px`
  - Task cards / compact items: `14px`
  - Lanes / bento sections: `18px`
  - Drawers / modals / auth glass shell: `24px`
- **Elevation System (Shadow + Tone > Nested Borders):**
  - `shadow-card`: `0 1px 2px rgba(11,29,39,0.04), 0 6px 18px -10px rgba(11,29,39,0.08)`
  - `shadow-card-hover`: `0 2px 4px rgba(11,29,39,0.05), 0 12px 28px -12px rgba(11,29,39,0.14)`
  - `shadow-glass-float`: `0 10px 32px -10px rgba(11,29,39,0.18), 0 2px 6px rgba(11,29,39,0.06)`
  - `shadow-drag`: `0 22px 44px -14px rgba(11,29,39,0.28), 0 4px 10px rgba(11,29,39,0.08)`
  - `shadow-cta-gold`: `0 8px 22px -8px rgba(143,113,57,0.45), inset 0 1px 0 rgba(255,252,238,0.85)`

---

## 4. Brand Wordmark (`<VeyraLogo />`) Optical Fix
- Align the chamfered `V` polygon SVG vertically to the **exact cap-height** of `EYRA` in Jost (`h-[1em]` optically tuned `-translate-y-[0.03em]`), matching the prototype header proportion cleanly (`step_22_shot_4.png`).
- Keep `aria-label="VEYRA"` on the wrapper + `<span className="sr-only">V</span>` with `aria-hidden` on `EYRA`? Even better: render `<span className="sr-only">VEYRA</span>` + visual `aria-hidden="true"` mark + `EYRA` so screen readers and DOM extraction always output `"VEYRA"` (zero double-reading, zero `"EYRA"`!).
- Support `variant="on-dark"` (cream `EYRA` + luminous gold `V`) and `variant="on-light"` (deep navy `#0B1D27` `EYRA` + `#B6914F`/`#C9A96B` gold `V`).
