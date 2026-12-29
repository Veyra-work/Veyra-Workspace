# VEYRA Workspace — Performance Budget (`11_PERFORMANCE_BUDGET.md`)

**Target Hardware Profiles (Honest Measurement Note — No Fabricated Benchmarks):**
1. **Desktop Target:** Dell Inspiron (`i7-1355U`, Intel Iris Xe integrated GPU, `16 GB RAM`)
2. **Mobile Target:** Samsung Galaxy S22 (mid-to-high mobile GPU, `120 Hz` OLED)
*(Actual physical-device measurements remain **Pending Owner Verification**; automated headless/Chromium DevTools traces will be recorded honestly in CP6/CP7 without inventing physical FPS numbers.)*

---

## 1. Strict Quantitative Budgets

| Metric | Budget Target | Enforcement Strategy |
|---|---|---|
| **WebGL Canvases on Operational Routes** | **`0`** | `/tasks`, `/my-tasks`, `/content`, `/updates`, `/meetings`, `/notifications`, `/settings` mount zero Three.js canvases. |
| **External 3D Asset Download Size** | **`0 KB`** *(v1 procedural)* | All S1/S2/S3 geometry + studio `<Lightformer>` lighting stay in-house; zero CDN runtime fetches. |
| **SVG Refraction Elements per Viewport** | **`<= 2`** | `#veyra-glass-refract` (`scale="6"`) strictly Chromium desktop `>= 1024px` + empty backdrop layer only. |
| **Backdrop Blur Cap** | **`<= 22px`** | Lowered from prototype's `36px` (`nav: 20px`, `control: 14px`, `modal: 22px`). Solid `#FCF9F2` for cards/prose. |
| **S1 Triangles / Draw Calls** | `<= 28k` high / `<= 12k` reduced · `<= 12` draws | Tiered ribbon segments (`96×16` vs `52×10`); GSAP cleanup on unmount. |
| **S2 Triangles / Draw Calls** | `<= 14k` high / `<= 7k` reduced · `<= 8` draws | `IntersectionObserver` + `visibilitychange` pauses rendering immediately when off-screen or tab hidden. |
| **S3 Triangles / Draw Calls** | `<= 24k` high / `<= 11k` reduced · `<= 14` draws | Single shared `createVeyraMaterials(tier)` (4× → 1×); add `IntersectionObserver` + `visibilitychange` + `paused` prop. |
| **DPR Caps** | High `[1, 1.75]` · Reduced `[1, 1.25]` | Prevents 3×–4× pixel fill-rate burn on HiDPI/Retina/S22 displays. |
| **Pointer Specular Updates** | **`0` React re-renders** | Mutate CSS vars `--mx`/`--my`/`--spec-op` directly on DOM ref inside `pointerType === 'mouse'` check. |
| **New NPM Packages** | **`0`** | Reuses already-installed `@radix-ui/*`, `motion`, `gsap`, `three`, `@react-three/fiber`, `lucide-react`. |
| **Console / Page Errors** | **`0`** | Verified across all routes + desktop/mobile viewports in CP6 & CP7. |

---

## 2. Measurement Plan (Before vs. After)
In **CP6/CP7**, capture measurable browser metrics using Chrome/Playwright:
- Bundle sizes (`next build` route JS output) before vs. after Phase 2.
- Route load timing (`DOMContentLoaded`, `LCP`, `CLS`, `INP` synthetic trace where available) for `/login`, `/demo`, `/demo/tasks`, `/demo/teams`, `/demo/content`.
- Active WebGL `frameloop` pause confirmation when hidden/off-screen.
- Memory & geometry disposal confirmation on repeated `/login ↔ /demo/teams ↔ /demo/tasks` navigation.
- Clearly label any metrics from headless/local Chromium vs. real physical hardware tests (never claim Galaxy S22 / Iris Xe FPS unless actually measured on that device!).
