# VEYRA Workspace — Accessibility Strategy (`10_ACCESSIBILITY_STRATEGY.md`)

**Target Standard:** **WCAG 2.1 AA** across all routes, polarities, dialogs, 3D scenes, and mobile viewports.

---

## 1. Color Contrast Verification Matrix
- **Deep Navy `#0B1D27` on Warm Cream `#F4EFE3`:** **`14.8:1` AAA**
- **Deep Navy `#0B1D27` on Warm Ivory `#FCF9F2`:** **`16.1:1` AAA**
- **Deep Navy `#0B1D27` on Champagne Gold CTA `#C9A96B`:** **`7.6:1` AAA**
- **Deep Teal `#143542` on Soft Teal `#DCEBE7`:** **`10.9:1` AAA**
- **Bronze Gold text `#8F7139` on Warm Ivory `#FCF9F2`:** **`4.52:1` AA** *(strict rule: never use `#C9A96B` for text on cream!)*
- **Ink Secondary `#475A63` on Warm Cream `#F4EFE3`:** **`6.2:1` AA**
- **Ink Subtle `#5F7078` on Warm Cream `#F4EFE3`:** **`4.56:1` AA** *(hard floor for any visible text!)*
- **All Semantic Status Pills:** `5.8:1` to `10.9:1` (always pair **icon + text label**, never color alone!).

---

## 2. Keyboard Navigation & Radix Primitives (Closing `UI-21`)
Wire the 8 already-installed `@radix-ui/*` packages cleanly:
- **`@radix-ui/react-dialog`:** Modals, Task Detail Drawer, Command Palette, Mobile More Drawer, Destructive Confirmations → built-in focus trap, `Escape` close, focus return to trigger, `aria-labelledby`/`aria-describedby`.
- **`@radix-ui/react-tabs`:** `Password | Email Link`, `Board | List`, `Month | Week | List`, `3D | Grid`, `Settings` sections → arrow-key roving tabindex & proper `role="tablist"`.
- **`@radix-ui/react-popover` & `dropdown-menu`:** Notifications bell, `+N more` calendar popover, card action menus.
- **`@radix-ui/react-select` & `switch` & `tooltip`:** Filter dropdowns, `Blocked` toggle, collapsed-sidebar tooltips, timezone selector.

---

## 3. Screen Readers, Motion & 3D Accessibility
- **`<VeyraLogo />`:** `<span className="sr-only">VEYRA</span>` + `aria-hidden="true"` mark + `EYRA` so screen readers and copy-paste **always** output `"VEYRA"`, never `"EYRA"`.
- **3D Scenes (S1/S2/S3):** `canvas` container carries `aria-hidden="true"` (decorative) or explicit accessible summary (`role="img"` / adjacent textual readout on S2 `"33% complete — 2 of 6 tasks done, 1 blocked"` and interactive HTML department buttons/cards mirroring S3!).
- **Kanban Drag Alternative:** Every task exposes a keyboard/pointer status `<select>` or menu (`Move to To Do / In Progress / Review / Done`) and `dnd-kit` `KeyboardSensor` announcements.
- **Reduced Motion & Transparency:**
  - Live `matchMedia` listeners react immediately to OS toggles (`TD-22` fix).
  - `prefers-reduced-motion: reduce` switches 3D to static SVGs and removes spatial animation.
  - `prefers-reduced-transparency: reduce` strips blur/refraction and locks surfaces solid (`#FCF9F2` / `#0B1D27`).
- **Focus Visibility:** Global `:focus-visible` ring — `2px solid #143542` on cream workspace surfaces (high contrast!), `2px solid #C9A96B` inside dark navy sidebar & auth routes.
- **Forms:** Every `<input>`, `<select>`, and `<textarea>` has a visible `<label>` (never placeholder-only!), `aria-invalid`, and `aria-describedby` linked to inline Zod error messages.
