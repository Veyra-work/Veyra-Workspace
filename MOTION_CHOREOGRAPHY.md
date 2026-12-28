# VEYRA Workspace — Motion Choreography (`MOTION_CHOREOGRAPHY.md`)

**Core Motion Stack:**
- **Motion (`motion` v15)** — layout animations, spring drag/drop feel, shared-element tab pills, drawers, modals, staggered lists, completion checkmarks.
- **GSAP (`gsap` v3.15)** — precision login convergence timeline, 3D scene camera/ribbon transition orchestration (`gsap.to` against Three.js refs — zero React re-renders per frame).
- **CSS Transitions** — button sheen sweeps, glass rim highlights, focus rings, sidebar width transitions.

---

## 1. Signature Easing Curves & Timing Tokens

Preserved verbatim from the VEYRA prototype design language:

| Token | Curve / Spring | Duration Range | Purpose |
|---|---|---|---|
| `--ease-architectural` | `cubic-bezier(0.22, 1, 0.36, 1)` | `180ms–320ms` | Layout shifts, borders, shadows, sidebar collapse, dropdown reveals |
| `--ease-convergence` | `cubic-bezier(0.16, 1, 0.3, 1)` | `450ms–750ms` | Brand reveal, gold sheen sweep, inspector slide-over, Login↔Invite swap |
| `--ease-liquid` | `cubic-bezier(0.32, 0.72, 0, 1)` | `160ms–340ms` | Active nav pill (`layoutId`), tab indicator, card press, glass state |
| `spring.tactile` | `{ stiffness: 420, damping: 32, mass: 0.8 }` | Natural settle | Dragged Kanban card snap-back, toggle switches, dialog pop |
| `spring.calm` | `{ stiffness: 260, damping: 28, mass: 1 }` | Natural settle | Team motif highlight settle, floating tooltip reposition |

---

## 2. Choreographed Sequences

### A. Login & Invitation Acceptance (`/login` & `/invite/[token]`)
1. **Immediate Readability (`0ms`):** Form shell & VEYRA lockup render immediately at readable opacity (`>= 0.92` on frame 1 or fast `280ms` settle); 3D canvas displays matched SVG silhouette fading smoothly to live WebGL (`450ms` crossfade).
2. **Brand Arrival (`0–650ms`):** Gold `V` strokes subtly clip-draw into place (`transform` + `opacity`, no layout shift); editorial Cormorant headline settles upward `12px → 0` with `--ease-convergence`.
3. **Login ↔ Invite State Transition:** Crossfade + vertical slide `10px` on inner form content (`AnimatePresence mode="wait"`), while GSAP smoothly eases the 3D ribbon assembly `+22°` yaw and shifts core emissive warmth (`0.75s`, `power3.out`).
4. **Error Feedback:** Horizontal damp micro-shake (`±4px`, `220ms`) ONLY on invalid submit — never on focus/blur.

### B. Application Shell & Navigation
- **Sidebar Collapse/Expand:** Smooth `248px ↔ 72px` width transition (`240ms`, `--ease-architectural`); text labels fade quickly (`120ms`) before rail narrows to prevent wrapping flicker.
- **Active Nav Highlight:** Shared-element `layoutId="sidebar-active-pill"` gliding softly between items using `--ease-liquid`.
- **Page Entry:** Subtle restrained content settle (`opacity: 0 → 1`, `y: 8px → 0`, `220ms`) — snappy for daily productivity, never sluggish!

### C. Kanban Drag-and-Drop (`dnd-kit` + `Motion`)
- **Pickup:** Card elevates to `<DragOverlay>` scaling to `1.03`, subtle rotational tilt (`1.5°` damped), crisp chamfered-gold rim tint, and deep ambient drop shadow (`0 24px 48px -12px rgba(0,0,0,0.65)`).
- **Hover Over Valid Column:** Column surface rim brightens subtly (`#C9A96B59`); placeholder slot smoothly reserves vertical gap.
- **Drop & Settle:** Spring settle (`stiffness: 420, damping: 32`).
- **Move to `Done`:** Brief tasteful champagne-gold border sweep + checkmark SVG `pathLength` draw (`320ms`) — crisp satisfaction without confetti clutter!
- **Toggle `Blocked`:** Amber-crimson rail slides vertically down left edge (`180ms`) as required `blocker_reason` field expands smoothly (`AnimatePresence`).

### D. Task Inspector & Floating Panels
- **Task Detail Drawer:** Slides from right (`x: 32px → 0`, `opacity: 0 → 1`, `300ms`, `--ease-convergence`) with soft dimmed backdrop (`blur(4px)`). Close reverses at `200ms`.
- **Command Palette / Modals:** Scale `0.97 → 1` + `y: 6px → 0` (`220ms`, `--ease-architectural`).
- **Notification Popover:** Anchored top-right origin scale `0.96 → 1` (`180ms`). Unread count badge performs a single soft pulse ONLY when a new real-time notification arrives.

### E. Content Calendar & Weekly Updates
- Switching `Month` / `Week` / `List` uses shared `layoutId` pill selector + snappy `160ms` crossfade.
- Weekly Update autosave indicator subtly transitions `Saving…` → muted emerald checkmark `Saved`.

### F. Gold Surface Micro-Interactions
- `.veyra-cta-gold`: Diagonal specular shimmer sweep (`-125% → +125%`, `640ms`, `--ease-convergence`) on hover; press scale `0.972`.
- Featured Liquid Glass vessels: Pointer-tracked soft radial specular glow (`transform`/CSS variables only — zero React state updates on `pointermove`).

---

## 3. Accessibility & Performance Guardrails

- Wrap app root in `<MotionConfig reducedMotion="user">`.
- Under `@media (prefers-reduced-motion: reduce)`:
  - All transforms/sheens/scrolls snap cleanly without spatial travel (opacity-only `<= 120ms` fades permitted).
  - 3D scenes drop to `Off` tier / static matched SVG fallback.
  - GSAP timelines skip straight to resting state.
- Animate **only GPU-composited properties** (`transform`, `opacity`, `clip-path`, CSS custom properties on small areas) — avoid animating `height` (except lightweight Framer/grid-template-rows), `width` (aside from desktop sidebar shell), `box-shadow` spread on large lists, or `filter: blur()` transitions.
- Never block user clicks waiting for an animation to complete.
