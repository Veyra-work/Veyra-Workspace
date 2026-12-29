# VEYRA Workspace — Phase 2 Acceptance Criteria (`13_ACCEPTANCE_CRITERIA.md`)

Phase 2 is complete **only** when every criterion below passes with actual captured evidence:

---

## Visual & Design System
- [ ] Primary workspace & `/demo/*` render on **Warm Cream `#F4EFE3`** with **Deep Navy `#0B1D27`** sidebar, **Champagne Gold `#C9A96B`** CTAs, and **Deep/Soft Teal `#143542` / `#DCEBE7`** active states.
- [ ] `/login`, `/forgot-password`, and `/invite/[token]` retain the dark **Cinematic Nocturne** identity and fit cleanly inside **`1280×720`** with **zero vertical scrolling**.
- [ ] `<VeyraLogo />` aligns `V` optically to `EYRA` cap-height and always yields `"VEYRA"` in DOM/AT.
- [ ] Optical Liquid Glass appears selectively on floating chrome, active pills, toolbars, popovers, dialogs, drawers, mobile nav, and auth shell — zero heavy wireframe nesting (max 1 hairline level inside cards), zero distorted text.
- [ ] **Zero raw lowercase enum strings** (`official`, `task blocked`) and **zero internal filenames** (`3D_ASSET_MANIFEST.md`) in UI copy.

## 3D Scenes
- [ ] S1 renders tapered champagne-gold V-ribbons + bright sapphire knot, zero top clipping at `1280×720`, clean `gsap.context()` disposal, interactive parallax when paused.
- [ ] S2 compact navy anchor reflects real `completionRatio` + `blockedCount` with adjacent plain-text readout and zero overlap behind mobile text.
- [ ] S3 renders 3 clearly distinct luminous sculptures with synchronized clickable **HTML department labels**, single shared material pool (`4× → 1×`), `IntersectionObserver` pausing, and Grid View with matching dynamic subtitle.
- [ ] All 3 scenes degrade cleanly to static luxury SVG fallbacks when WebGL is unavailable or `prefers-reduced-motion: reduce`.

## Page Functionality & Fixes
- [ ] Kanban Board displays all **4 columns cleanly at `1280px` and `1440px` with zero horizontal clipping**, non-truncated assignee labels, working drag-and-drop **without snap-back**, keyboard/menu status alternatives, and cleared Create Task modal state (`TD-19`).
- [ ] Content Calendar renders a **true 7-column Month grid + Week + List** with `< Today >` navigation and `Asia/Kolkata` dates (`TD-17`) on **both** real `/content` and `/demo/content`.
- [ ] Weekly Updates renders **zero literal `\n` characters** (`UI-04`), no read-only resize handles, and functional `?week=` picker (`UI-18`).
- [ ] Dashboard displays **Upcoming Meetings**, **Announcements**, **Department Progress**, and derived `/demo` KPIs (`TD-23`) above/near the fold at `1440×900`.
- [ ] Notifications sync cleanly on refresh (`UI-18`); Settings uses Radix tabs, curated timezone `<select>` (`UI-19`), and Radix confirm dialogs for destructive actions.

## Responsive, Accessibility & Performance
- [ ] Verified across all 10 viewports (`320`, `360`, `390`, `414`, `768`, `1024`, `1280×720`, `1440×900`, `1440×700`, `1920`) with `0px` accidental horizontal overflow and `>= 44×44px` mobile touch targets.
- [ ] WCAG AA contrast passed (`>= 4.5:1` body/subtle text, `#8F7139` floor for gold text on cream).
- [ ] `0` JS console errors; `0` WebGL canvases on operational routes.
- [ ] Honest before/after bundle & timing measurements recorded (no fabricated Galaxy S22 / Iris Xe FPS!).

## Security & Regression Preservation
- [ ] `npm run typecheck` (`0`), `npm run lint` (`0`), `npm run test` (**42/42** passed), `npm run build` (`0`).
- [ ] Re-run live staging `tests/integration/live-rls-verify.mjs` (**36/36** passed, zero leftover test rows).
- [ ] Zero changes to migrations `0001`–`0005`, `proxy.ts`, RLS, Storage security, or demo isolation.
- [ ] **Target visual quality:** honest evidence-backed review aiming for **9.7 / 10** (never inflated).
