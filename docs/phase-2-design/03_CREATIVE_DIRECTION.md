# VEYRA Workspace — Creative Direction (`03_CREATIVE_DIRECTION.md`)

**Title:** **VEYRA — The Liquid Command Room**  
**Shift from Baseline:** Evolves from the baseline's all-dark `#071015` shell (`DESIGN_SYSTEM.md` v1) into the warm architectural polarity glimpsed in VEYRA Prototype Chapter IV (`step_22_shot_4.png`): **deep navy structural anchor + warm cream daily canvas + selective optical Liquid Glass controls + brushed champagne gold actions + deep/soft teal state language** — while keeping the **dark cinematic stage** exclusively for `/login`, `/forgot-password`, and `/invite/[token]`.

---

## 1. Visual World & Mood

Imagine an executive architect's command studio overlooking sapphire water in morning light:
- **Left Anchor (Persistent Deep Navy `#0B1D27`):** Grounded, calm, unwavering orientation. Subtle translucent frosted-teal rail highlights the active route with a restrained champagne-gold indicator; crisp gold `VEYRA` wordmark anchors top left.
- **Primary Canvas (Warm Cream `#F4EFE3`):** Effortless long-session readability with zero screen fatigue — feels tactile like heavy cotton rag stationery rather than stark `#FFFFFF` SaaS glare.
- **Elevated Work Surfaces (Warm Ivory `#FCF9F2`):** Lift subtly off cream through delicate warm-navy contact shadows (`rgba(11,29,39,0.06)`) and **ultra-fine hairline edges**, replacing the baseline's 3–5 levels of nested wireframe borders.
- **Optical Liquid Glass (Selective Only):** Appears where a physical glass loupe or bezel belongs — floating header bar, active segmented pill, dropdown popovers, dialogs, task inspector slide-over, command palette, mobile bottom navigation bar, and auth card shell. **Never wraps dense prose or distorts text.**
- **Brand Metal (Champagne Gold `#C9A96B`):** Strictly signals primary actions (`New Task`, `Save Changes`, `Sign In`), active focal cues, progress milestones, and the `VEYRA` emblem. *(Small gold text/icons on cream step down to WCAG-AA Bronze Gold `#8F7139`.)*
- **Operational State Color (Deep Teal `#143542` & Soft Teal `#DCEBE7`):** Anchors selected states, progress tracks/bars, active filters, and calm informational accents — harmonizing naturally with cream and navy.

---

## 2. Two Cohesive Modes (Route-Bound, Not a User Toggle)

Per Phase 2 direction ("avoid introducing an additional theme system unless justified and separately approved"), there is **no dark/light theme switcher**:

1. **Cinematic Nocturne (Auth Routes Only):** `/login`, `/forgot-password`, `/invite/[token]`  
   Deep Sapphire Ink `#071015` → Deep Navy `#0B1D27` ground showcasing **S1 Convergence Relic** in full sculptural drama beside a crisp frosted dark-sapphire glass auth vessel — sized cleanly to fit inside `1280×720` with zero vertical scroll.
2. **Warm Command Room (All Authenticated Workspace & `/demo/*` Routes):**  
   Deep Navy `#0B1D27` sidebar + Warm Cream `#F4EFE3` canvas + Warm Ivory `#FCF9F2` data planes + Soft Teal `#DCEBE7` active tints + optical ivory/navy Liquid Glass floating chrome.

*(Stepping from `/login` into `/` feels like walking from twilight into morning clarity inside the exact same architectural building — unified by identical typography, radii, champagne gold, and navy DNA.)*

---

## 3. Anti-Patterns Explicitly Eliminated

- ❌ All-dark dashboard canvas pushing warm cream off-screen
- ❌ 3–5 nested `1px` bordered wireframe boxes inside every card
- ❌ Flat uniform `backdrop-blur` slapped onto 40 identical cards
- ❌ Distorting text, inputs, or icons through SVG displacement
- ❌ Cookie-cutter repeated KPI cards with wasted `350–450px` empty bottoms
- ❌ Oversized hero sections pushing real tasks below the `900px` desktop fold
- ❌ Raw lowercase enum badges (`official`, `task blocked`) or literal `\n` escapes
- ❌ Internal repo filenames (`3D_ASSET_MANIFEST.md`) leaked in end-user Settings UI
- ❌ Truncated ellipses on primary assignees or clipped Kanban columns at `1280px`–`1440px`
- ❌ Heavy CPU displacement pipelines mimicking the prototype's worst-case cost
