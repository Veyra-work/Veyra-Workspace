# VEYRA Workspace — 3D Scene Blueprint (`06_3D_SCENE_BLUEPRINT.md`)

**Engine:** `three ^0.188`, `@react-three/fiber ^9.8`, `@react-three/drei ^10.7`, `gsap ^3.15` (dynamically imported `ssr: false`).  
**Golden Rule:** **Zero forms, prose, or critical controls inside WebGL.** Dense operational routes (`/tasks`, `/my-tasks`, `/content`, `/updates`, `/meetings`, `/notifications`, `/settings`) mount **zero WebGL canvases**.

---

## 1. Shared Material & Lighting Upgrades (Fixing `UI-08` & `UI-12`)

Why did S1/S2/S3 look too dark/flat in our live screenshots (`step_2_shot_2.png`, `step_5_shot_1.png`, `step_15_shot_1.png`)?
- `SapphireOpticalGlass` attenuated too aggressively on low-light `Lightformer` environments, turning octahedrons & marketing discs nearly **pure black**.
- Zero warm rim bounce lit the bevels on the camera-facing side.

### Upgraded Shared PBR Library (`src/components/three/materials.ts`)
- **`BrushedChampagneGold`:** `#D4B474`, `metalness: 0.92`, `roughness: 0.22`, `clearcoat: 0.32`, `clearcoatRoughness: 0.28`, `envMapIntensity: 1.55`. *(No external texture fetch required for v1; optional ambientCG `Metal048B` CC0 512px WebP only if verified & self-hosted locally in Phase 2/3.)*
- **`LuminousSilkGold` (New for S1):** `#EBD7A1`, `metalness: 0.95`, `roughness: 0.14`, `envMapIntensity: 1.8`, sweeping tapered `BufferGeometry` ribbon with subtle champagne inner edge instead of uniform round tube!
- **`SapphireGlassBright` (High tier):** `color: '#4DA1BC'`, `transmission: 0.78`, `ior: 1.48`, `thickness: 0.9`, `roughness: 0.08`, `attenuationColor: '#143542'`, `attenuationDistance: 2.6`, `envMapIntensity: 1.65`, `clearcoat: 1.0`.
- **`SapphireGlassLite` (Reduced/Mobile & Light-Surface S2/S3):** `color: '#2F7D94'`, `transparent: true`, `opacity: 0.62`, `metalness: 0.22`, `roughness: 0.12`, `clearcoat: 1.0`, `emissive: '#194A5C'`, `emissiveIntensity: 0.18` (reads unmistakably translucent **never black** even under software WebGL!).
- **Studio `<Lightformer>` Rig (Zero CDN Fetch):** Upgraded to 5 positioned softbox lightformers (overhead warm champagne strip, left-front ivory key panel, right-back cool cerulean `#8BD3E6` rim strip, subtle bottom teal bounce card) — giving metallic ribbons crisp architectural highlights on frame 1!

---

## 2. Scene-by-Scene Refinement Plan

### S1 — Convergence Relic (`/login`, `/forgot-password`, `/invite/[token]`)
- **Artistic Refinement:**
  - Replace round `TubeGeometry` V-arms with **sculptural tapered chamfered ribbons** mimicking the `VEYRA` V silhouette's crisp luxury facets (`BufferGeometry` lofted along `CatmullRomCurve3`, width tapering from `0.13` at top wings to `0.05` at apex!).
  - Nest a **smaller, brighter controlled sapphire glass torus knot** inside the V cradle, lit by crisp cerulean + warm champagne rim strips so it glows jewel-like rather than muddy black.
  - **Responsive Camera Framing (`UI-06` Fix):** Auto-adjust camera `z` and canvas box height by viewport height (`h-[min(420px,54svh)]` on desktop; `h-[140px]` compact crown on mobile `<1024px`). Guarantees **zero top-edge clipping at `1280×720`** and keeps the complete sign-in form + `Pause` toggle inside the viewport!
- **Engineering Fixes (`UI-09`):**
  - Store `gsap.context()` / tween refs inside `useEffect` and **explicitly kill on unmount or `mode` change** (never animating disposed `mats.smokedCore`!).
  - Call `invalidate()` on pointer move when `paused=true` so gentle parallax remains interactive even when idle spin is paused.
  - Scale ribbon segments by quality tier (`high: 96×16`, `reduced: 52×10`).

### S2 — Dashboard Pulse (`/` & `/demo`)
- **Placement & Surface:** Compact **Deep Navy `#0B1D27`→`#143542` anchor card** (`118–132px` desktop height, `96px` mobile) sitting gracefully beside the editorial greeting & quick primary CTAs on the **cream `#F4EFE3` workspace** — creating the exact navy-to-cream luxury contrast seen in Prototype Chapter IV!
- **Data Mapping (100% Real Authorised Data, Textual Equivalent Always Visible):**
  - `completionRatio` (`done / total` visible tasks) → smoothly sweeps the champagne-gold orbital progress arc (`0 → 2π`).
  - `blockedCount > 0` → gently warms one accent ring stop to burnished amber (never flashing).
  - Adjacent semantic HTML readout always states exact numbers (e.g., `"33% complete · 2 of 6 tasks done · 1 blocked"`).
- **Mobile Rule:** On `<640px`, hide or tuck the orb cleanly to the right edge (`opacity-35` small right crop, never behind wrapped body text — fixes `UI-12`!).
- **Lifecycle:** Keep `IntersectionObserver` + `visibilitychange` + add optional `paused` toggle matching S1.

### S3 — Department Constellation (`/teams` & `/demo/teams`)
- **Stage Polarity:** Mounted inside a refined **Deep Navy `#0B1D27` architectural display viewport** (`h-[280px]` desktop, compact on mobile) framed gently inside the warm cream `/teams` page — letting champagne gold and luminous sapphire glass *pop* dramatically!
- **Three Distinct, Cohesive Sculptural Identities:**
  1. **Tech & Product** — Beveled **luminous sapphire octahedral core** suspended inside two angled precision **champagne-gold gimbal calibration rings** (communicating systems & engineering precision).
  2. **Business Development** — Dual **sweeping intertwined gold silk ribbons** embracing a **translucent smoked-teal lens sphere** (communicating partnership & mutual convergence).
  3. **Marketing** — **Three floating graduated glass wave discs** radiating around a **slender tapered gold axis spire** (communicating resonance, voice & campaigns).
- **Relationship Cue:** A sleek chamfered gold elliptical orbital ring + faint dashed teal meridian threads visually unite all 3 departments into one organisation.
- **Ambiguity Fix (`UI-08`):** Add **synchronized HTML overlay pill labels** positioned neatly directly beneath each sculpture column (pure DOM, zero WebGL `<Html>` cost!) showing Department Name + Task % + active selection indicator in **Soft Teal / Gold**. Clicking either a 3D motif **or** its pill focuses/smoothly rotates the camera & highlights that node (dimming siblings subtly to `0.55` scale-opacity feel).
- **Performance Fixes:**
  - Instantiate `createVeyraMaterials(tier)` **ONCE** in the parent scene and pass down (cuts allocations **4× → 1×**!).
  - Respect `tier` for `bizdev` knot segments (`high: 84×16`, `reduced: 48×10`).
  - Add `IntersectionObserver` + `visibilitychange` + `paused` prop.
  - Handle cursor cleanup locally per unmount.
- **Grid View Parity (`UI-15`):** Toggle cleanly between `3D Constellation` and `Grid` (persisted in `localStorage`), **updating subtitle copy dynamically** so Grid View never talks about hidden motifs.

---

## 3. External Assets Policy
- All 3 refined scenes remain **100% crisp procedural geometry + local `<Lightformer>` studio rig (`0 KB` external GLB/HDR download)** for immediate load, zero third-party outage risk, and exact brand silhouette match.
- Optional future CC BY 4.0 GLB models (`Quantum Knot`, `Torus Knot`) and CC0 HDRIs documented in `3D_ASSET_MANIFEST.md` remain cleanly gated behind verified provenance & Settings attribution — **never leak internal markdown filenames (`3D_ASSET_MANIFEST.md`) or dev notes ("not bundled in public/ yet") in end-user UI (`UI-17`)**!

---

## 4. Fallbacks & WebGL Safety
- Every scene wraps in `<SceneErrorBoundary>` + matched static **vector SVG fallback** matching S1/S2/S3 silhouettes (upgraded to match the new cream/navy luminous palette!).
- `prefers-reduced-motion: reduce`, missing WebGL, `webglcontextlost`, or Settings `3D Quality = Off` instantly display the static luxury SVG fallback with zero error flash.
