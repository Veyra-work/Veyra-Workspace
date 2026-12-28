# VEYRA Workspace — 3D Asset & Texture Manifest (`3D_ASSET_MANIFEST.md`)

**Policy:** Every external 3D model, HDRI, and PBR texture MUST come from a verified reputable source with commercially permitted licensing (CC0 or CC BY 4.0). No unverified assets may be bundled. Local self-hosting under `public/models/`, `public/hdri/`, and `public/textures/` prevents third-party runtime outages.

> **Verification Note:** Exact byte sizes and post-optimisation triangle counts are marked **Pending Local Download** until assets are fetched and run through `gltf-transform` / Sharp optimisation during Phase 3.

---

## 1. Acquired / Candidate External Assets

| Asset ID | Name | Category | Source URL | Creator | Licence | Attribution Required? | Target Local Path | Target Size / Budget | Optimisation Strategy |
|---|---|---|---|---|---|---|---|---|---|
| **A-01** | **Quantum Knot** | 3D Model (GLB) | https://sketchfab.com/3d-models/quantum-knot-18ca4240a5b141aca4b160285251b365 | CG Lads (`@CGlads`) | **CC BY 4.0** (verified via live reference site attribution & Sketchfab listing) | **Yes** — credit creator, title, source link, licence, and modification note in Settings → Credits | `public/models/quantum-knot-opt.glb` | Target `<= 350 KB` compressed; `<= 25k` tris *(exact pre-opt stats pending download)* | Inspect mesh deduplication; strip unused animations/emissive maps; simplify if >25k tris via `gltf-transform simplify`; quantize + Draco/Meshopt compress; re-materialise with VEYRA gold/sapphire PBR shaders |
| **A-02** | **Torus Knot (Free Download)** | 3D Model (GLB) | https://sketchfab.com/3d-models/torus-knot-free-download-0003fd14111e410d9bf834c7790606a7 | Riejoncer | **CC BY 4.0** (verified via live reference site attribution & Sketchfab listing) | **Yes** — credit creator, title, source link, licence, and modification note in Settings → Credits | `public/models/torus-knot-opt.glb` | Target `<= 180 KB` compressed; `<= 12k` tris *(exact pre-opt stats pending download)* | Strip default materials, Draco compress, reuse as inner sapphire core & mobile lightweight hero sculpture |
| **A-03** | **Ferndale Studio 09** | HDRI Environment | https://polyhaven.com/a/ferndale_studio_09 | Dimitrios Savva & Jarod Guest | **CC0 1.0 (Public Domain)** | No (credited voluntarily) | `public/hdri/ferndale_studio_09_1k.hdr` | Target `<= 1.6 MB` (`1K` HDR) *(pending download)* | Download 1K `.hdr` (warm high-contrast dark studio setup with soft umbrella key ideal for champagne gold reflections); serve only on High desktop tier |
| **A-04** | **Studio Small 09** | HDRI Environment | https://polyhaven.com/a/studio_small_09 | Dimitrios Savva & Sergej Majboroda *(confirm exact author tag on asset page during Phase 3 download)* | **CC0 1.0 (Public Domain)** | No (credited voluntarily) | `public/hdri/studio_small_09_512.hdr` | Target `<= 420 KB` (`512×256` HDR) *(pending download)* | Downscale from 1K to `512×256` HDR for mobile / Reduced tier to prevent heavy memory use |
| **A-05** | **Blue Photo Studio** *(Optional Alt)* | HDRI Environment | https://polyhaven.com/a/blue_photo_studio | Sergej Majboroda | **CC0 1.0 (Public Domain)** | No (credited voluntarily) | Candidate swap for cool sapphire contrast testing | Target `<= 1.5 MB` (`1K`) | Evaluate during Phase 3 look-dev if cool rim tone needs deeper studio blue reflections |
| **A-06** | **Metal034** | PBR Metal Map Set | https://ambientcg.com/a/Metal034 | ambientCG (Lennart Demes) | **CC0 1.0 (Public Domain)** | No (credited voluntarily) | `public/textures/metal034_roughness.webp`, `metal034_normal.webp` | Target `<= 140 KB` total (`512×512` WebP) *(pending download)* | Use roughness & OpenGL normal maps only (discard unused albedo/displacement since colour comes from VEYRA `#C9A96B` material) |
| **A-07** | **Metal048B** | PBR Metal Map Set | https://ambientcg.com/a/Metal048B | ambientCG (Lennart Demes) | **CC0 1.0 (Public Domain)** | No (credited voluntarily) | `public/textures/metal048b_roughness.webp`, `metal048b_normal.webp` | Target `<= 140 KB` total (`512×512` WebP) *(pending download)* | Resize to `512×512` lossless/high-quality WebP for crisp micro-brushed champagne gold variation |
| **A-08** | **Brushed Gold 01** *(Backup Alt)* | PBR Metal Map Set | https://www.cgbookcase.com/textures/brushed-gold-01 | Dorian Zgraggen (`cgbookcase.com`) | **CC0 1.0 (Public Domain)** | No (credited voluntarily) | Backup only if stronger linear brush anisotropy desired | Target `<= 180 KB` (`512×512` WebP) | Verify download licence tag on page before any inclusion |

*(CGTrader was reviewed; free abstract glass/gold sculptures there vary across custom/royalty-free individual licenses and lack consistent clean CC-BY/GLB provenance compared to Sketchfab + Poly Haven + ambientCG, so **zero CGTrader assets are selected** for this release.)*

---

## 2. Original Procedural Assets (Built In-House)

Creating simple, mathematically pure architectural forms procedurally yields **smaller payloads (`0 KB` download), sharper normals, and exact alignment with the VEYRA `V` convergence identity** than importing oversized sculpted meshes.

| Asset ID | Name | Geometry Strategy | Complexity | File Size | Used In |
|---|---|---|---|---|---|
| **P-01** | **VEYRA Convergence Ribbons** | Tapered extruded sweep along dual mirrored `CatmullRomCurve3` splines matching the VEYRA chamfered gold angle | `~4,800` tris (both ribbons) | `0 KB` (code) | S1 (Login), S2 (Dashboard Pulse), S3 (Biz Dev motif) |
| **P-02** | **Tech & Product Lattice Motif** | Octahedral beveled glass prism core + 2 slender concentric gold calibration `TorusGeometry` rings | `~2,400` tris | `0 KB` (code) | S3 (Team Constellation) |
| **P-03** | **Marketing Resonance Motif** | 3 stacked chamfered concentric glass wave discs + slender central gold spire (`CylinderGeometry` + finial) | `~3,100` tris | `0 KB` (code) | S3 (Team Constellation) |
| **P-04** | **Orbital Convergence Ring & Progress Arc** | Dynamic partial `TorusGeometry` / tube arc sweeping `0 → completionRatio * 2π` | `~900` tris | `0 KB` (code) | S2 (Dashboard Pulse), S3 (Team Constellation) |
| **P-05** | **Squircle Normal Map** | Original `128×128` PNG generated via deterministic build script encoding smooth convex edge normals (`R=Nx, G=Ny`) for SVG `#veyra-glass-refract` | 128×128 px | `~4 KB` | Liquid Glass optional refraction layer |
| **P-06** | **Matched Vector SVG Fallbacks** | Original static SVG silhouettes matching S1, S2, and S3 compositions in VEYRA gold/sapphire linear gradients | Vector | `~2–3 KB` each | WebGL-disabled / loading / reduced-motion fallback |

---

## 3. Verification Checklist (Executed in Phase 3)

- [ ] Confirm live download licences for `A-01` (`Quantum Knot`), `A-02` (`Torus Knot`), `A-03`–`A-04` (Poly Haven), and `A-06`–`A-07` (ambientCG) and archive source screenshots/metadata in `public/assets-provenance.md`.
- [ ] Run `gltf-transform inspect` on downloaded GLBs and record exact pre/post triangle count, draw calls, vertex count, and KB size in this table.
- [ ] Notice `Studio Small 09` credit discrepancy to verify: Poly Haven metadata sources listed both Sergej Majboroda and Dimitrios Savva; confirm exact creator line directly on `https://polyhaven.com/a/studio_small_09` before shipping.
- [ ] Render **3D Asset Attribution & Licences** dialog accessible from `Settings → About & 3D Credits` listing every CC BY 4.0 model with exact author name, source URL, licence link, and modification summary.
- [ ] Confirm zero direct asset hotlinking to external CDNs at runtime.
