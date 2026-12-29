# VEYRA Workspace — Authentic Liquid Glass Engine (`05_LIQUID_GLASS_ENGINE.md`)

**Core Philosophy:** **Restraint creates illusion.** Liquid Glass only reads as optical glass when it floats *over* tonal variation (warm cream over navy, glass pill over a scrolled Kanban header, glass modal over dimmed workspace, glass bottom bar over scrolling cards). Applying heavy blur to 40 static cards looks muddy and hurts Intel Iris Xe / Galaxy S22 battery life.

---

## 1. Material Separation: Glass vs. Solid Architectural Surfaces

| Surface Role | Material Type | Why |
|---|---|---|
| **Floating Header Bar, Mobile Bottom Nav, Active Segmented Pill, Floating Toolbars, Dialogs, Popovers, Inspector Drawer, Command Palette, Auth Card Shell** | **Optical Liquid Glass (`<LiquidGlass />`)** | Moves across/above rich content where translucency, specular rim, and subtle refraction feel physically alive. |
| **Kanban Columns, Table Headers, Calendar Inactive Cells, Filter Tracks** | **Tinted Cream Plane (`#EAE3D3` / `#ECE6D8`)** | Calm low-contrast recessed ground — **zero blur**, **zero border clutter**. |
| **Task Cards, Dashboard Lists, Form Bodies, Weekly Updates Writing Panes, Meetings Notes** | **Crisp Warm Ivory Plane (`#FCF9F2`)** | High opacity (`100%`) guarantees razor-sharp typography, AAA contrast, and 60fps scrolling/dragging. |

---

## 2. Six Optical Layers (CSS-First, Zero Heavy CPU Displacement)

Built cleanly inside `src/components/ui/liquid-glass.tsx` + `src/app/globals.css`:

1. **Tinted Optical Fill:** Dual-stop translucent gradient tuned to polarity:
   - *Light (`ivory-glass`, default workspace):* `linear-gradient(155deg, rgba(252,249,242,0.84), rgba(244,239,227,0.68))`
   - *Dark (`navy-glass`, sidebar/auth/dark banners):* `linear-gradient(160deg, rgba(16,42,54,0.86), rgba(9,25,34,0.92))`
   - *Teal Pill (`teal-glass`, selected controls/indicators):* `linear-gradient(155deg, rgba(220,235,231,0.86), rgba(20,53,66,0.12))`
2. **Backdrop Blur & Saturation (GPU-Composited):**
   - `nav` / `mobile-bar`: `blur(20px) saturate(145%)`
   - `modal` / `drawer`: `blur(22px) saturate(135%)`
   - `control` / `toolbar` / `pill`: `blur(14px) saturate(140%)`
   - *(Strictly capped at `22px` — lower than the prototype's `36px` — to keep 60fps on Intel Iris Xe & Galaxy S22!)*
3. **Directional Specular Top Lip (`.veyra-lg-top-lip`):**  
   `1px` horizontal highlight spanning `8% → 92%` across the top curve simulating overhead daylight hitting chamfered glass thickness (`rgba(255,253,248,0.92)` on light, `rgba(255,252,238,0.52)` on dark).
4. **Edge Refraction / Prismatic Rim (`.veyra-lg-prism-rim`):**  
   `1px` masked gradient border (`mask-composite: exclude`) carrying ultra-restrained warm champagne (`rgba(201,169,107,0.34)`), crisp cream specular (`rgba(255,253,248,0.88)`), and cool optical teal/cerulean edge dispersion (`rgba(62,131,155,0.22)`). Never garish rainbow borders!
5. **Optical Inner Thickness Shadow:**  
   `inset 0 1px 1px rgba(255,253,248,0.65), inset 0 -1px 1px rgba(11,29,39,0.08)` giving subtle convex bevel depth without distorting content inside!
6. **Pointer-Tracking Specular Reflection (`.veyra-glass-specular`):**  
   On `pointerType === 'mouse'` devices only (via CSS vars `--mx`, `--my` — **zero React re-renders**), paints a soft `200px` directional sheen (`<= 0.14` opacity on light, `<= 0.16` on dark) exclusively on interactive glass controls & modal frames.

### Subtle Optional Contour Refraction (`refract` prop — Opt-In Only)
- Reuses our existing **4 KB static** `public/glass/veyra_squircle_normal_128.png` + inline `#veyra-glass-refract` SVG filter on an **empty backdrop `aria-hidden` layer behind content** (so **text, icons, and inputs are NEVER displaced or blurred**!).
- Strictly tuned `scale="6"` (down from `10` for crisp subtle optical elegance — zero funhouse warping).
- Strictly gated to: **Chromium UA + `width >= 1024px` + `!prefers-reduced-transparency` + `!prefers-reduced-motion` + `CSS.supports('backdrop-filter', 'url(#veyra-glass-refract)')`**, and limited to **at most 2 visible elements per viewport** (e.g., Auth card frame, floating active modal/toolbar).

---

## 3. Presets Summary (`LiquidGlassPreset`)

| Preset | Polarity | Blur | Refraction Eligible? | Shadow | Used On |
|---|---|---|---|---|---|
| `nav-light` | Light Ivory | `20px` | No (full-width) | Subtle bottom drop | Sticky top header, mobile floating bottom bar |
| `sidebar-dark` | Deep Navy | `18px` | No | Right hairline | Desktop collapsible sidebar |
| `control-light` | Light Ivory | `14px` | Opt-in (`<=2`) | Soft pill lift | Floating Kanban/Calendar toolbar, segmented control track, popovers |
| `pill-active` | Teal / Champagne | `10px` | No | Crisp lifted thumb | Active `layoutId` segmented thumb & active glass tab |
| `modal-light` | Light Ivory (`92%` tint) | `22px` | Opt-in (`<=1`) | Deep float shadow | Dialogs, Task Inspector drawer, Command Palette |
| `modal-dark` | Sapphire Navy (`88%` tint) | `22px` | Opt-in (`<=1`) | Deep studio shadow | `/login`, `/forgot-password`, `/invite/[token]` auth shell |

---

## 4. Fallbacks & Accessibility Guarantees
- **`prefers-reduced-transparency: reduce`:** Drops `backdrop-filter` and `#veyra-glass-refract` completely; renders opaque `#FCF9F2` (workspace) / `#0B1D27` (sidebar/auth) with crisp `1px` `--color-veyra-line-strong` border.
- **Safari / Firefox / Mobile:** Gracefully renders crisp `blur + specular top lip + prismatic rim` without SVG `feDisplacementMap`.
- **Dynamic media-query reactivity (fixes `TD-22`):** Hook listeners update live when user toggles Reduced Transparency or Reduced Motion in OS settings without requiring reload.
