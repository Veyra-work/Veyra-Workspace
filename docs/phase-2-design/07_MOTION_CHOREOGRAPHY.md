# VEYRA Workspace — Motion Choreography (`07_MOTION_CHOREOGRAPHY.md`)

**Stack:** `motion` v15 (`motion/react` wrapped in `<MotionConfig reducedMotion="user">`) + `gsap` v3.15 (strictly inside S1 ref timelines with `gsap.context()` cleanup) + GPU-only CSS transitions.

**Productivity Principle:** Motion **explains state transitions and spatial relationships** — it never stalls clicks, delays form submission, or replays slow fade-and-slide-up entrances on every page navigation.

---

## 1. Unified Easing & Spring Tokens

| Token | Definition | Duration / Feel | Usage |
|---|---|---|---|
| `--ease-architectural` | `cubic-bezier(0.22, 1, 0.36, 1)` | `180–280ms` | Sidebar collapse, borders, popovers, dropdowns |
| `--ease-convergence` | `cubic-bezier(0.16, 1, 0.3, 1)` | `360–520ms` | Inspector drawer slide-over, Login↔Invite transition, gold sheen |
| `--ease-liquid` | `cubic-bezier(0.32, 0.72, 0, 1)` | `160–260ms` | Gliding `layoutId` active nav & segmented control pills |
| `spring.tactile` | `{ stiffness: 420, damping: 32, mass: 0.8 }` | Crisp settle | Kanban drag drop, segmented thumb, dialog scale pop |
| `spring.calm` | `{ stiffness: 260, damping: 28, mass: 1.0 }` | Composed | S3 department selection focus, progress arc fill |

---

## 2. Signature Interactions (Zero Decorative Bloat)

| Surface / Action | Motion Behavior | Duration |
|---|---|---|
| **Sidebar Expand / Collapse (`236px ↔ 72px`)** | Labels fade out quickly (`90ms`) *before* rail width eases (`240ms`), preventing wrapping jitter; active row highlight glides smoothly via `layoutId="sidebar-active"`. | `240ms` |
| **Segmented Controls (`Board \| List`, `Month \| Week \| List`, `3D \| Grid`, `Password \| Email Link`)** | Glass/ivory active thumb slides on `spring.tactile` via `layoutId`; content crossfades swiftly (`140ms`). | `180–240ms` |
| **Gold Primary CTA (`.veyra-cta-gold`)** | Hover diagonal specular sweep (`-125% → +125%`), subtle lift (`-1px`), tactile press scale `0.975`. | `520ms` sweep / `110ms` press |
| **Kanban Drag & Drop (`dnd-kit` + `Motion`)** | Pickup scales `1.025`, soft tilt (`1.4°`), deep warm shadow (`shadow-drag`); target column highlights in Soft Teal `#DCEBE7` rim; drop settles immediately in local sorted array (no snap-back bug!); moving into **Done** plays a restrained 300ms champagne-gold rim pulse + checkmark draw. | `180–300ms` |
| **Task Detail Drawer / Modals / Sheets** | Radix Dialog/Sheet backdrop fades (`160ms`), panel slides `x: 24px → 0` (desktop drawer) or `y: 24px → 0` (mobile sheet) with `opacity: 0 → 1`. | `240ms` in / `180ms` out |
| **Progress Bars & S2 Completion Arc** | Fill smoothly on initial mount and real-time DB updates (`scaleX` GPU transform — zero width layout thrashing!). | `420ms` |
| **S3 Department Selection** | Selected motif lifts (`+0.12 Y`) and rotates smoothly to face viewer while siblings damp softly (`0.55` highlight intensity); bottom HTML pill transitions cleanly in sync. | `480ms` |
| **Login ↔ Email Link ↔ Invite** | `AnimatePresence mode="wait"` swaps inner form cleanly (`y: 6px → 0`, `180ms`); GSAP eases S1 ribbon yaw `+18°` (properly killed on unmount!). | `180ms` / `650ms` |
| **Page Navigation** | **Zero blocking entrance replay.** Keep page shell instant and crisp (`opacity: 1` immediately); animate only state changes responding to the user! | `0ms` block |

---

## 3. Reduced Motion & GPU Budget
- Under `@media (prefers-reduced-motion: reduce)`: spatial travel disabled (`<= 100ms` opacity crossfades only), S1/S2/S3 fall back to matched static SVGs, GSAP jumps immediately to resting pose.
- Animate **strictly GPU-composited properties**: `transform`, `opacity`, `clip-path`, and small CSS vars (`--mx`, `--my`). Never animate `box-shadow` spread on long lists or `backdrop-filter: blur()` values.
