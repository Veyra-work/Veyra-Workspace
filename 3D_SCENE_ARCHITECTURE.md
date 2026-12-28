# VEYRA Workspace — 3D Scene Architecture (`3D_SCENE_ARCHITECTURE.md`)

**Engine Stack:** `three` + `@react-three/fiber` v9 + `@react-three/drei` v10 (React 19 compatible, dynamically imported with `ssr: false`).  
**Golden Rule:** **NO functional forms, task text, calendar controls, tables, or critical navigation ever live inside WebGL.** Every scene enhances spatial brand craft and remains 100% optional.

---

## 1. Scene Inventory & Budgets

| Scene ID | Route(s) | Purpose | Footprint | Max Draw Calls | Target Triangle Budget |
|---|---|---|---|---|---|
| **S1 — Convergence Relic** | `/login`, `/invite/[token]` | Cinematic brushed-gold & translucent sapphire-glass hero sculpture accompanying authentication | Left/Background stage (`50–55%` desktop, subtle top crest mobile) | `<= 16` | `<= 45k` desktop / `<= 18k` mobile |
| **S2 — Workspace Pulse** | `/` (Home Dashboard) | Compact ambient ribbon & core reacting subtly to real workspace completion % (`0..1`) | Compact header banner (`180–216px` tall desktop, `104px` mobile) | `<= 10` | `<= 22k` desktop / `<= 10k` mobile |
| **S3 — Department Constellation** | `/teams` | Interactive 3-team sculptural cluster (**Tech & Product**, **Business Development**, **Marketing**) | Interactive stage (`300–340px` tall desktop, optional mobile tab toggle) | `<= 24` | `<= 40k` desktop / `<= 16k` mobile |

*(On dense operational routes — `/tasks`, `/my-tasks`, `/content`, `/updates`, `/meetings`, `/notifications`, `/settings` — **zero WebGL canvases mount**, preserving battery, RAM, and 60fps UI responsiveness during drag-and-drop and editing.)*

---

## 2. Detailed Scene Compositions

### S1 — Convergence Relic (Authentication Stage)
- **Visual Form:** Two counter-sweeping chamfered **brushed Champagne Gold ribbons** (procedural high-resolution `CatmullRomCurve3` → tapered swept ribbon geometry OR instanced deduplicated `Quantum Knot` strands re-materialised — see `3D_ASSET_MANIFEST.md`) enveloping a **translucent Sapphire Optical Torus Core** (`Torus Knot` by Riejoncer or custom beveled sapphire glass torus).
- **Framing Guarantee:** Camera target and sculpture offset dynamically via viewport aspect ratio so on desktop (`>= 1024px`) the sculpture anchors cleanly in the **left visual column** and NEVER overlaps the right-side Liquid Glass auth card. On narrow viewports (`< 1024px`), it scales down into a balanced subtle crown behind/above the form with a protective radial scrim (`rgba(7,16,21,0.72)`) preserving input contrast.
- **Lighting Rig:**
  - `Environment` using local Poly Haven HDRI (`ferndale_studio_09_1k.hdr` on desktop High/Auto, `studio_small_09_512.hdr` on mobile/Reduced — or Drei `<Lightformer>` fallback if HDR load stalls).
  - Warm key directional light (`#F6E2B3`, intensity `1.8`, angled upper-left `[4, 5, 4]`).
  - Cool sapphire rim light (`#6EC0D8`, intensity `1.1`, rear-right `[-4, 2, -3]`).
  - Deep midnight hemisphere bounce (`#1F4A5A` sky / `#071015` ground, intensity `0.55`).
- **Interactivity:** Subtle damped pointer parallax (`±0.14 rad` Y, `±0.08 rad` X via `MathUtils.damp` in `useFrame`), idle gentle vertical float (`±0.08` units), Pause/Play toggle & subtle quality badge in corner.
- **Login ↔ Invite Transition:** Smooth GSAP/R3F ref transition rotates the outer gold ribbons `22°` and shifts inner core glow warmth slightly when switching between Login and Invite Acceptance modes.

### S2 — Workspace Pulse (Dashboard Header Banner)
- **Visual Form:** Sleek horizontal sculptural wave — twin slender brushed-gold ribbons flowing through a shallow dark sapphire glass arc ring, anchored on the **right side** of the compact welcome banner so the Cormorant greeting & live subtitle on the left stay crystal clear.
- **Data-Driven Illumination (Real DB Data):** Receives `completionRatio` (`0..1`, ratio of `done` / total active tasks user can view) and `hasBlockedUrgent` boolean as lightweight React props:
  - Inner gold progress arc sweeps smoothly to match `completionRatio`.
  - Soft warm emissive pulse heightens slightly with progress; muted amber accent whisper appears only when blocked count > 0 (never garish red flashing).
- **Framing & Sizing:** `pointer-events-none` background layer inside an overflow-clipped `20px` Liquid Glass vessel so it never intercepts buttons or steals vertical space above `My Work`.

### S3 — Department Constellation (Teams Overview)
- **Visual Form:** Three sculptural pedestals orbiting softly along a thin horizontal champagne-gold convergence ring:
  - **Tech & Product** (`[-2.6, 0, 0.2]`): Faceted sapphire glass octahedron lattice framed by two thin gold calibration rings.
  - **Business Development** (`[0, 0.15, -0.35]`): Intertwined dual brushed-gold ribbon knot cradling a smoked sapphire sphere core.
  - **Marketing** (`[2.6, 0, 0.2]`): Three concentric floating glass wave discs pierced by a vertical slender gold spire.
- **Interaction Contract:**
  - Hovering a motif lifts it slightly (`+0.12` Y), boosts rim intensity, sets cursor pointer, and emits `onHoverTeam(slug)` so an HTML floating caption card displays live team metrics (real DB task count, progress %, member count).
  - Clicking a motif selects that team (`onSelectTeam(slug)`) syncing directly with the adjacent accessible HTML Team Selector strip and opening/navigating to `/teams/[slug]`.
  - **Keyboard & Non-3D Parity:** HTML cards/tabs below or beside the canvas expose identical selection, metrics, and navigation (`Constellation | Grid` toggle persisted in `localStorage`).

---

## 3. Shared PBR Material Definitions

| Material Name | Three.js Class | Base Parameters |
|---|---|---|
| `BrushedChampagneGold` | `MeshPhysicalMaterial` | `color: '#C9A96B'`, `metalness: 0.94`, `roughness: 0.24`, `roughnessMap` (`ambientCG Metal048B`), `normalMap` (`normalScale: 0.18`), `envMapIntensity: 1.35`, `clearcoat: 0.25`, `clearcoatRoughness: 0.35` |
| `LuminousRimGold` | `MeshPhysicalMaterial` | `color: '#E5CE94'`, `metalness: 0.96`, `roughness: 0.16`, `envMapIntensity: 1.5` |
| `SapphireOpticalGlass` | `MeshPhysicalMaterial` | High tier: `color: '#174A5E'`, `transmission: 0.88`, `ior: 1.52`, `thickness: 1.4`, `roughness: 0.08`, `attenuationColor: '#0A2530'`, `attenuationDistance: 1.8`, `envMapIntensity: 1.4`. Reduced/Mobile tier (no transmission pass): `transparent: true`, `opacity: 0.42`, `metalness: 0.15`, `roughness: 0.12`, `clearcoat: 1.0`, `color: '#2A6D84'` |
| `SmokedTealCore` | `MeshStandardMaterial` | `color: '#0D2631'`, `metalness: 0.35`, `roughness: 0.38`, `emissive: '#C9A96B'`, `emissiveIntensity: 0.06` (modulated subtly by real progress) |

---

## 4. Runtime Performance, Tiering & Graceful Degradation

### Device Capability Tiering (`src/components/three/quality-tier.ts`)
Evaluates once on client mount (overridable via Settings → 3D Visual Quality):

| Tier | Criteria | DPR Cap | Glass Mode | HDRI | Shadows | Post-FX |
|---|---|---|---|---|---|---|
| **High** | Desktop (`>= 1024px`), `deviceMemory >= 4` (or unknown), `hardwareConcurrency >= 4`, non-SwiftShader GPU | `[1, 1.75]` | Physical `transmission` | `1K` HDR | None (studio baked feel via HDRI) | Optional subtle vignette in CSS (zero heavy Bloom composer unless verified >55fps) |
| **Reduced** | Mobile (`< 1024px`), low memory/cores, battery saver, or user preference | `[1, 1.25]` | Fast reflective transparent glass | `512×256` HDR or Drei `<Lightformer>` | None | None |
| **Off** | `prefers-reduced-motion: reduce`, no WebGL2 support, `webglcontextlost`, or user setting `Off` | N/A | Static layered SVG + CSS luxury fallback | None | None | None |

### Lifecycle & Reliability Rules
1. **Dynamic Import Only:** `<Canvas>` never imported in Server Components or root bundle; loaded via `next/dynamic(..., { ssr: false })` inside `requestIdleCallback` so first paint hits instantly.
2. **Pause When Inactive:** `IntersectionObserver` sets `frameloop={isVisible && !isPaused && isTabActive ? 'always' : 'demand'}` and listens to `document.visibilitychange`. Zero GPU burn when tab is hidden or scrolled past!
3. **Instant First-Frame Composition:** Sculptures start at their **composed resting pose** (opacity crossfade over `450ms` from matched vector SVG fallback) rather than flying in slowly from off-screen so users immediately perceive premium 3D quality even on slower devices.
4. **Error Boundary & Context Recovery:** Every scene wraps in `<SceneErrorBoundary fallback={<SvgFallback />}>` handling `webglcontextlost` with automatic graceful fallback (attempting restore once before settling on SVG).
5. **Memory Hygiene:** Custom geometries/textures/materials created via `useMemo` are explicitly disposed in `useEffect` cleanup on unmount.
