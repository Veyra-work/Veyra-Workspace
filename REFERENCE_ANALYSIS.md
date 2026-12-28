# VEYRA Prototype — Reference Analysis (`REFERENCE_ANALYSIS.md`)

**Target Inspected:** `https://veyra-prototype-sigma.vercel.app/`  
**Inspection Method:** Direct HTML, CSS bundle, JS bundle, inline SVG extraction + headless Google Chrome (SwiftShader WebGL) rendered screenshots at `1440×900`, `1440×3600`, and `390×844` (used because local Chrome remote-debugging port `DevToolsActivePort` was not enabled).  
**Constraint:** Read-only analysis. VEYRA Workspace will **NOT** modify, embed, or recreate the public prototype — it extends its design language into a new internal productivity environment.

---

## 1. Brand Presentation & Logo

- **Page Title:** `VEYRA — Where Experience Continues.`
- **Favicon (`icon.svg`):** Rounded square (`32×32`, `rx="6"`, fill `#0E1A20`) housing a geometric, two-stroke **V monogram** built from two angled chamfered polygons:
  - Left stroke: `points="5,6 10.2,6 16.9,26 13.7,26"` in **Champagne Gold `#C9A96B`**
  - Right stroke: `points="21.8,6 27,6 18.3,26 15.1,26"` in **Luminous Gold `#EBE0A0`**
- **Header Brand Mark:** Pairs the exact `V` monogram SVG (`viewBox="0 0 36 40"`, left wing `#C9A96B`, right wing `#EBE0A0`) with wide-tracked uppercase **`E Y R A`** rendered in **Jost** (`--font-wordmark`).
- **Critical Observation — Why "VEYRA" Must Never Read as "EYRA":**  
  Because the prototype renders the initial `V` purely as an `aria-hidden="true"` SVG monogram followed by literal text `E Y R A`, plain text extraction, screen scrapers, and copy-paste output literally read `EYRA`!  
  - **VEYRA Workspace Fix:** Always provide a complete semantic text node (e.g., `<span className="sr-only">V</span>EYRA` paired carefully or `aria-label="VEYRA"` on wrappers AND literal `VEYRA` in headings, emails, notifications, page titles, metadata, loading states, and sidebar expanded/collapsed text labels) and ensure the `V` mark never fails to load separately from `EYRA`.

---

## 2. Extracted Colour Palette & Surface System

Exact CSS custom properties observed in the prototype's stylesheet (`:root`):

| Token Name | Hex | Role in Prototype |
|---|---|---|
| `--color-ink-abyss` | `#071015` | Primary deep Sapphire Ink canvas background |
| `--color-ink` | `#0E1A20` | Theme colour (`<meta name="theme-color">`), dark text on ivory |
| `--color-ink-surface` | `#11222B` | Elevated structural dark surface |
| `--color-ink-elevated` | `#162C37` | Higher elevation dark glass backing |
| `--color-teal` | `#1F4A5A` | Mid sapphire-teal accent and rim base |
| `--color-teal-deep` | `#0F2935` | Deep teal shadow stop |
| `--color-teal-rim` | `#3E839B` | Cool teal optical rim reflection |
| `--color-gold` | `#C9A96B` | Primary Champagne Gold accent, CTA core, monogram left wing |
| `--color-gold-light` | `#EBE0A0` | Specular highlight gold, monogram right wing, active glints |
| `--color-gold-muted` | `#9F834E` | Subdued gold for secondary dividers/icons |
| `--color-ivory` | `#F4EFE3` | Primary Warm Ivory text on dark / chapter sheet background |
| `--color-ivory-muted` | `#D3CDC0` | Secondary readable body text on dark |
| `--color-ivory-paper` | `#FAF7F0` | Bright paper stop in ivory light mode |
| `--color-ivory-edge` | `#E6DEC9` | Subtle border stroke on ivory sheets |

*(Note: VEYRA Workspace will integrate the prompt's explicit foundation additions **Midnight Navy `#102A36`** and **Deep Teal `#133443`** as core sidebar and workspace surface anchors alongside `#071015`, `#C9A96B`, and `#F4EFE3`.)*

### Primary CTA Treatment (`.veyra-cta-gold`)
- Brushed-gold angled linear gradient: `160deg, #E2CA90 → #C9A96B (54%) → #B59250`
- Dark ink foreground `#091319` for crisp WCAG AAA contrast
- Inner top specular edge (`inset 0 1px #FFFCEEAD`), bottom bronze depth (`inset 0 -1px #694C1A4D`), soft gold ambient glow (`0 14px 36px -14px #C9A96B70`)
- Hover diagonal shimmer sweep (`::after` translating `-125% → +125%` using `--ease-convergence`)
- Tactile press scale `0.972`

---

## 3. Typography Observed

Four Google webfonts preloaded via `next/font` WOFF2:

| CSS Variable | Font Family | Role |
|---|---|---|
| `--font-display` | **Cormorant Garamond** (`Cormorant` fallback) | Editorial serif display headlines (`"Your experience isn't done yet."`, chapter titles) |
| `--font-ui` | **Manrope** | Primary UI controls, nav items, buttons, badges |
| `--font-sans` | **Inter** | Body copy, dense prose, forms, tabular utility text |
| `--font-wordmark` | **Jost** | Geometric uppercase `VEYRA` wordmark and micro labels |

Visual observations from `1440×900` render:
- Tight negative tracking & high contrast thick/thin serifs in Cormorant Garamond create the unmistakable luxury editorial feel.
- Navigation links (`VISION`, `PEOPLE`, `JOURNEY`, `CARD`, `MY CARD`) are uppercase, small, wide-tracked, uncluttered, with generous horizontal breathing room.
- Primary eyebrow (`THE CONVERGENCE OF EXPERIENCE`) pairs gold uppercase tracked text with a subtle glass capsule pill (`WAITLIST PROTOTYPE`).

---

## 4. Liquid Glass Engine Architecture

The prototype goes far beyond flat `backdrop-filter: blur()`. Its optical layer system (`veyra-glass-shell`) consists of:

1. **Refraction Backdrop (`.veyra-lg-refract-backdrop`):**  
   Global hidden inline SVG filter `#veyra-glass-refract` applying `<feImage href="/assets/glass/squircle_normal_128.png">` into `<feDisplacementMap scale="10" xChannelSelector="R" yChannelSelector="G">` combined with `blur(16px) saturate(145%)`.  
   - **Smart Browser/Perf Gating:** Enabled only when `window.innerWidth >= 768`, `!prefers-reduced-transparency`, non-low-tier device, Chromium-engine (`Chrome|Chromium|Edg|OPR`), and `CSS.supports("backdrop-filter", "url(#veyra-glass-refract)")`. Gracefully degrades to crisp frosted blur on Safari/Firefox/mobile.
2. **Prismatic Rim (`.veyra-lg-prism-rim`):**  
   `1px` gradient border masked using `mask-composite: exclude` (`-webkit-mask-composite: xor`), shifting diagonally across warm cream (`#FFFCEE70`), pale gold (`#EBE0A02E`), teal (`#3E839B24`), cyan glint (`#6EC0D84D`), and champagne (`#C9A96B47`).
3. **Top Optical Lip (`.veyra-lg-top-lip`):**  
   `1px` top-edge specular gradient spanning `left: 10% → right: 10%` (`#FFFDF58F` → `#EBE0A06B`).
4. **Pointer-Tracking Specular Hotspot (`.veyra-glass-specular`):**  
   Updates `--mx`, `--my`, and `--spec-op` on `pointerType === 'mouse'` move events to paint a soft `240px` radial gold/cyan highlight across hovered glass panels.
5. **Semantic Presets:**
   - `nav`: Deepest opaque-tinted bar (`blur(36px) saturate(165%)`, `#09171FFB → #050D13FD`, inset cream top + cyan bottom lip)
   - `selector`: Translucent floating container (`blur(18px) saturate(148%)`)
   - `control`: Interactive pill/button (`blur(16px) saturate(140%)`, border `#F4EFE333`)
   - `vessel`: Content card shell (`blur(20px) saturate(128%)`, `#1029348F → #09151CB3`)
   - `modal`: Elevated dialog (`blur(24px) saturate(130%)`, `#0D1F28D6 → #071117E6`)
   - Plus `*-ivory` adaptive light-sheet counterparts for contrast safety.
6. **Accessibility Fallbacks:**
   - `@media (prefers-reduced-transparency: reduce)`: removes all `backdrop-filter` and switches shells to high-opacity solid `#0A151BF7` (or `#F4EFE3FA` on ivory).
   - `@media (prefers-reduced-motion: reduce)`: forces `scroll-behavior: auto` and `0.01ms` animation/transition durations.
7. **Adaptive Nav Height:** Shrinks smoothly from `68–76px` at top to `52–56px` once scrolled (`scrollY > 36`), using dark/ivory surface awareness (`veyra:surface-change` event).

---

## 5. 3D Sculptures, Materials, Lighting & Fallback Strategy

From inspection of the live bundle, credits modal, and rendered screenshots:

- **Lazy Loading & Zero-Block Paint:** `CanvasLoader` dynamically imports `VeyraCanvas` (`ssr: false`) inside `requestIdleCallback` (with `200ms`/`900ms` timeouts) so HTML, typography, and controls paint immediately. On `/admin` and `/privacy`, the background 3D canvas is completely disabled to prioritize productivity — a key lesson we directly elevate in VEYRA Workspace by keeping WebGL **compact and task-first**, never behind dense tables/forms.
- **Immediate Vector Fallback:** While WebGL loads (or if unavailable), a layered SVG illustration using gold (`#CFAF6E → #E4C684 → #F6ECC2 → #8E6C30`) and sapphire-glass (`#BCE8F6 → #0F485C → #F4E7BC`) ribbon gradients crossfades smoothly (`opacity-100 → opacity-0`, `500ms`) once `onWebglReady` fires.
- **Licensed 3D Assets Used by Prototype (Credit Modal):**
  - *Quantum Knot* — CG Lads (CC BY 4.0) — deduplicated into instanced geometry & re-materialised
  - *Torus Knot* — Riejoncer (CC BY 4.0) — lightweight mobile/mid-tier fallback
  - Studio HDRIs — Poly Haven (CC0): *Ferndale Studio 09* (Dimitrios Savva & Jarod Guest) & *Studio Small 09* (Sergej Majboroda), adaptive 1K desktop / `512×256` mobile
  - PBR Metal Maps — ambientCG (CC0): *Metal034* & *Metal048B*, micro-roughness & normal maps (`512×512` WebP)
- **Visual Scrims:** Soft directional scrims (`.veyra-scrim-left`, `.veyra-scrim-band`, `.veyra-scrim-bottom`) protect foreground text contrast wherever copy overlaps the 3D scene.
- **Motion Controls:** Exposed minimal bottom-left `Pause` / `Skip` glass pills during the intro cinematic — a thoughtful accessibility touch worth retaining (as Pause/Quality toggle) on the Login 3D stage.
- **Observed Trade-Off / Improvement Opportunity:** In software WebGL (SwiftShader) headless capture at `1440×900`, the hero sculpture appeared only as faint descending ribbons during the slow initial crossfade window because the full convergence animation ran gradually. **Lesson for VEYRA Workspace:** Ensure Login & Dashboard 3D sculptures reach an impressive, composed resting frame quickly (`<= 1.2s`) and look unmistakably sculptural immediately on frame 1 (even when paused or using the SVG fallback).

---

## 6. Motion Curves Observed

| Token | Value | Use |
|---|---|---|
| `--ease-architectural` | `cubic-bezier(0.22, 1, 0.36, 1)` | Primary UI layout, shadows, border highlights, buttons |
| `--ease-convergence` | `cubic-bezier(0.16, 1, 0.3, 1)` | Signature slow-settle gold sheen sweeps, emblem/scene reveals |
| `--ease-liquid` | `cubic-bezier(0.32, 0.72, 0, 1)` | Liquid Glass surface transitions, active nav pills, press springs |

---

## 7. Responsive & Structural Observations

- **Desktop (`1440×900`):** Calm, spacious editorial composition. Nav stays crisp single-row. Generous dark negative space frames text on the left and sculptural geometry on the right. Subtle gold scrollbar accent on the right edge.
- **Mobile (`390×844` headless capture note):** The headless capture cropped right-edge text (`Claim ca...`, `WAITLIST PRO...`, `Your experience isn't don...`). Whether caused by headless viewport emulation differences or tight horizontal header padding, **VEYRA Workspace MUST enforce strict `overflow-x: clip`, responsive fluid wrapping, `min-w-0` flex constraints, and verified real-breakpoint tests starting at `320px`.**
- **Vertical Narrative Cadence:** Prototype alternates deep Sapphire Ink (`#071015`) chapters with a Warm Ivory editorial chapter (`#F4EFE3`), then returns to dark ink for the Founding Card studio and footer. In **VEYRA Workspace**, a **consistently dark Midnight Navy / Deep Teal / Sapphire Ink operational environment** avoids harsh light/dark jarring flashes during rapid tab switching, reserving Warm Ivory (`#F4EFE3`) for crisp typography, subtle high-contrast editorial highlights, and printable/exportable views.

---

## 8. Key Design Principles Carried Forward vs. Adapted

| Carry Forward | Adapt for Internal Productivity |
|---|---|
| Exact VEYRA colour DNA, fonts (`Cormorant Garamond`, `Manrope`, `Inter`, `Jost`), and easing curves | Tighter information density, tabular numerals (`tabular-nums`), compact spacing scale for daily task management |
| Layered optical Liquid Glass (`prism-rim`, `top-lip`, pointer specular, gated SVG refraction) | Solid/higher-opacity dark teal surfaces (`#102A36` / `#133443`) for dense data tables, forms, Kanban columns, and calendars |
| Official two-polygon `V` gold monogram | Fix accessibility so `VEYRA` always reads intact as complete wordmark |
| Real gold & sapphire PBR 3D art with instant SVG fallback + lazy mount | Restrict 3D to purposeful high-impact anchors (Login hero stage, compact Dashboard convergence header, interactive Teams 3D constellation) — zero 3D behind text-heavy CRUD surfaces |
| Pause / Skip / Quality tier awareness & reduced-transparency support | User-selectable 3D quality (`Auto` / `High` / `Reduced` / `Off`) persisted in Settings |
