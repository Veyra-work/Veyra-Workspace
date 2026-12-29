# VEYRA Workspace — Responsive Strategy (`09_RESPONSIVE_STRATEGY.md`)

**Target Verification Matrix (10 Viewport Profiles):**
`320×568` · `360×740` · `390×844` (Galaxy S22 class) · `414×896` · `768×1024` (tablet) · `1024×768` · **`1280×720` (short desktop!)** · `1440×900` · `1440×700` (short laptop) · `1920×1080` (ultra-wide).

---

## 1. Breakpoint Architecture

| Range | Shell & Navigation | Kanban | Content Calendar | 3D Tier & Framing |
|---|---|---|---|---|
| **320–639px (Mobile)** | Single slim `52px` glass top bar + compact floating `60px` bottom nav (`Home`, `Board`, `My Tasks`/`Teams`, `Alerts`, `More`) + `safe-area-inset-bottom` | Defaults to **List View** (Board remains switchable w/ smooth snap-scroll) | Defaults to **List / Agenda** (Month grid scrolls cleanly or swaps to compact day dots + agenda list) | **Reduced** tier; S1 `h-[140px]` crown; S2 subtle right accent never under text; S3 compact or Grid toggle |
| **640–1023px (Tablet)** | Top glass bar + bottom nav / slide-out drawer; 2-column dashboard grids | 2-column snap-scroll Board or full List View | Compact 7-col Month or Week swimlane | **Reduced** tier; S1 `h-[220px]` balanced top; S3 `h-[260px]` |
| **1024–1279px (Laptop)** | Collapsible Navy sidebar (`72px` default option / `236px` expanded) + `52px` top bar | `min-w-[245px]` horizontal snap-scroll (zero clipping!) | Full 7-col Month grid + slide-over preview drawer | **High** tier; S1 `h-[min(380px,50svh)]` (fits `1280×720`!) |
| **1280–1535px (Desktop)** | Expanded `236px` Navy sidebar + `52px` top bar | **4-column `grid-cols-4 min-w-0`** — **100% visible, zero horizontal clipping at `1280px` & `1440px`!** | Full 7-col Month grid + side preview drawer | **High** tier; S1 `h-[min(420px,54svh)]`; S2 `118–132px`; S3 `280px` |
| **>=1536–1920px (Ultra-Wide)** | `max-w-[1560px]` centered cleanly inside calm Warm Cream `#F4EFE3` ground | Generous 4-column breathing room (`~310px`/lane) | Spacious Month grid | **High** tier, DPR capped `[1, 1.75]` |

---

## 2. Short Desktop Viewport Strategy (`1280×720`, `1440×700`)
- **`/login`:** Zero vertical scroll target! Compact `py-4` shell padding, `h-[min(380px,48svh)]` S1 canvas, tighter form vertical rhythm (`space-y-4` instead of `space-y-6`).
- **Workspace Header:** Collapsing the stacked demo amber banner into a single inline pill inside the `52px` header saves **`+35px` desktop / `+63px` mobile** immediately above the fold!
- **Dashboard:** Compact Navy S2 banner (`118px`) + unified single-row KPI strip (`78px`) = **urgent tasks & meetings start at `~270px` from top**, visible above the fold even on `720px`-tall laptops!

---

## 3. Touch, Overflow & Mobile Ergonomics
- `overflow-x: clip` at shell root (preserves `sticky` positioning while preventing accidental page-wide horizontal wobble).
- **Minimum touch targets:** `>= 44×44px` on mobile interactive controls (bottom nav icons, filter pills, task status pickers, modal close buttons, Kanban action menus).
- Bottom nav labels capped at 1 short word (`Home`, `Board`, `Tasks`, `Alerts`, `More`) — zero truncation down to `320px`.
- Mobile drawers/dialogs become bottom sheets (`rounded-t-[24px]`, `max-h-[88svh]`, drag handle) so thumbs reach controls effortlessly.
