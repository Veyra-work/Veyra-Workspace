# VEYRA Workspace — Creative Direction (`CREATIVE_DIRECTION.md`)

## 1. Creative Vision

**Concept:** *The Quiet Command Room.*  
VEYRA Workspace feels like an architectural private members' studio engineered for decisive daily execution — where centuries-old luxury editorial restraint meets modern high-speed productivity software.

Think: **midnight brushed sapphire glass, chamfered champagne-gold instruments, calm negative space, razor-sharp hierarchy, and fluid dimensional feedback** — never noisy neon gradients, never generic SaaS template cards, never gratuitous floating WebGL blocking real work.

---

## 2. Core Aesthetic Pillars

1. **Editorial Authority Meets Daily Precision**
   - Selective **Cormorant Garamond** strictly for page hero titles, login editorial statement, empty-state display lines, and section greetings (maximum 1–2 focal uses per viewport).
   - **Manrope** for crisp navigation, buttons, column headers, tabs, pills, and card titles.
   - **Inter** (with `font-variant-numeric: tabular-nums`) for task descriptions, dates, deadlines, counters, tables, activity logs, and forms.
   - **Jost** exclusively for the uppercase `VEYRA` wordmark and micro architectural eyebrows.

2. **Midnight Sapphire Ground, Brushed Champagne Accents**
   - Restrained gold usage: Champagne Gold (`#C9A96B`) signals **primary action, active focus, progress milestones, key headings glints, and official brand identity** — never flooding backgrounds or diluting urgency indicators.
   - Semantic colours for `Overdue` (muted ruby-coral), `Blocked` (burnished amber-crimson), `Warning` (warm amber), `Success` (muted sea-emerald), and `Info` (optical cerulean) harmonize natively with `#102A36` / `#133443` / `#071015`.

3. **Tactile Liquid Glass With Optical Restraint**
   - Layered depth hierarchy:
     - **Canvas Base (`L0`):** Sapphire Ink `#071015` with ultra-subtle radial midnight-navy ambient pools (`#102A36` / `#133443`) so optical glass has subtle luminous tone to refract.
     - **App Shell & Sidebar (`L1`):** Midnight Navy `#102A36` brushed matte rail with crisp hairline right edge & top optical glint.
     - **Workspace Panels / Columns (`L2`):** Deep Teal `#133443` translucent vessel (`72–86%` opacity) with `1px` prismatic rim and subtle inner lip.
     - **Interactive Cards / Elevated Items (`L3`):** Slightly brighter layered teal glass (`#163B4B` tint) with hover border lift & subtle pointer-tracking gold sheen on featured cards.
     - **Floating Overlays (`L4`):** Inspector drawers, modals, command palette, popovers, mobile bottom bar — high-contrast optical glass (`blur(24px)`, `88–94%` dark tint) so readability never breaks.

4. **Genuine 3D Depth — Purposeful, Never Decorative Noise**
   - **Login Experience (`/login` & `/invite/[token]`):** Full-height cinematic split composition. Left (desktop) / top-accent (mobile) holds the sculptural **VEYRA Convergence Relic** — intertwined brushed champagne-gold metallic ribbons orbiting an inner faceted translucent sapphire-glass torus core under warm/cool split studio HDRI lighting. Right holds an unobstructed Liquid Glass authentication vessel. Smooth camera/glass choreography transitions cleanly between login and invitation acceptance.
   - **Home Dashboard (`/`):** A **compact horizontal convergence banner** (approx. `180–220px` desktop height, `110px` compact mobile ribbon or collapsed accent) sitting cleanly above immediately visible `My Work` KPIs & tasks. Real workspace completion percentage subtly drives the inner core luminosity and gold arc illumination.
   - **Teams Visualisation (`/teams`):** An **interactive 3D Department Constellation** representing **Tech & Product**, **Business Development**, and **Marketing** as three distinct sculptural motifs anchored along a shared gold convergence orbital ring. Hovering highlights the motif and dims siblings; clicking navigates or opens the live team summary drawer. A synced HTML toggle (`Constellation` | `Cards`) provides an equally powerful non-3D alternative.
   - **Dimensional UI Craft:** Dragged Kanban cards float with physical elevation + soft warm shadow + subtle micro-tilt; task inspector panels glide out with optical edge light; completion checkmarks play a restrained gold ring draw; progress indicators fill with directional brushed-gold shimmer.

---

## 3. Team Visual Motifs (Three Distinct Sculptures, One Material Family)

All three teams share the exact same brushed champagne gold (`#C9A96B`) + translucent sapphire glass (`#1F4A5A` / `#6EC0D8` tint) PBR material library so they read as one cohesive brand family:

| Team | Sculptural Motif | Symbolic Meaning | Subtle Accent Rim |
|---|---|---|---|
| **Tech & Product** | Precision interlocking beveled glass prisms around a gold architectural ring (octahedral lattice) | Systems, engineering precision, layered product craft | Cool optical cerulean `#6EC0D8` |
| **Business Development** | Dual sweeping converging gold ribbons wrapping a clear sapphire lens core | Partnerships, mutual trust, trajectories meeting | Warm champagne `#EBE0A0` |
| **Marketing** | Concentric rippled glass discs radiating from a slender gold axis spire | Resonance, voice, brand storytelling amplification | Soft sea-gold `#C7D8D6` / `#D8BD82` |

---

## 4. Reference UI Pattern Synthesis (Productivity Software)

Synthesising proven daily-driver patterns (without cloning any single product):

- **Navigation & Shell (Linear / Raycast clarity):** Calm fixed collapsible navy left sidebar (`248px` expanded / `72px` collapsed), slim `56px` translucent sticky top header with breadcrumb/title, quick search trigger (`Ctrl/Cmd+K`), notification bell with unread pill, and primary context CTA.
- **Home Dashboard:** Role-aware asymmetric bento layout — compact 3D convergence banner → 4 crisp numeric KPI cards (`Assigned`, `Due This Week`, `Overdue`, `Blocked`) → 2-column split (`My Focus Tasks` + `Upcoming Meetings / Weekly Update Status / Announcements`) → compact `Team Progress` & `Recent Activity`.
- **Kanban Board & Inspector:** High-clarity 4-column horizontal board (`To Do`, `In Progress`, `Review`, `Done`) with thin subtle column headers, card metadata capped at high-signal chips (title, priority glyph, owner avatar, team dot, deadline pill, `BLOCKED` badge if set, comment/file count), drag overlay elevation, and non-blocking right slide-over inspector (`480px–560px`) preserving board context.
- **Content Calendar:** Clean monthly grid with stage color pills + account tag (`VEYRA` vs `Founder`), weekly swimlane time-aware view, and filterable dense list table — plus right-hand Content Preview drawer with caption/script preview.
- **Weekly Updates:** Structured calm 3-pane writing canvas (`Done` / `Doing` / `Stuck`) with live autosave draft indicator, deadline countdown pill in `Asia/Kolkata`, and expandable team review accordion for Heads/Owner.
- **Meetings:** Split-view agenda/notes/decisions editor paired with structured Action Items table where each row carries a tactile `"Convert to Task"` action transitioning seamlessly into a linked task badge (`#TSK-xxx · Linked`).
- **Notifications:** Grouped chronological inbox (`Today`, `Yesterday`, `Earlier`) with category filter pills (`All`, `Unread`, `Blocked`, `Deadlines`, `Updates`), crisp unread gold dot, and one-click deep links.
- **Authentication:** Uncluttered single-column Liquid Glass panel floating beside breathing 3D sculpture; zero marketing clutter, clear security note ("Invitation-only internal workspace").

---

## 5. Anti-Patterns Explicitly Forbidden

- ❌ Generic purple/indigo AI-template gradients or glowing neon cyberpunk cyan borders
- ❌ Heavy frosted white blur wash ruining dark text contrast
- ❌ Giant full-screen 3D hero pushing tasks below the fold on Home Dashboard
- ❌ Putting task titles, forms, buttons, dates, or tables inside WebGL `<Html>` or canvas textures
- ❌ Floating particles/stars that distract during focused reading or form editing
- ❌ Rendering `EYRA` anywhere without an intact, accessible `VEYRA` wordmark
- ❌ Invented placeholder names ("Sarah Chen", "Alex Rivera") or fake KPI numbers in production screens — real empty states must look equally crafted
