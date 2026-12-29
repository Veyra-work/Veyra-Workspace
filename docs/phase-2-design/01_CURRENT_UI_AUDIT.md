# VEYRA Workspace — Current UI/UX Audit (`01_CURRENT_UI_AUDIT.md`)

**Date:** 2026-12-29 (IST)  
**Baseline Audited:** `v0.2.0-security-hardened` (`eae8437`)  
**Live Deployment:** `https://veyra-workspace.vercel.app/`  
**Brand Reference:** `https://veyra-prototype-sigma.vercel.app/`  
**Method:** Independent headless browser screenshots (`1440×900`, `1280×720`, `390×844`) + read-only source inspection across `src/app/`, `src/components/`, and `src/lib/`. Zero forms submitted; zero mutations performed.

---

## 1. Confirmed Live Visual Issues (Independently Verified)

| ID | Prompt Issue | Verification Verdict | Exact Root Cause & Evidence |
|---|---|---|---|
| **UI-01** | Dark dashboard instead of cream workspace | **CONFIRMED** | `src/app/globals.css:10-26, 77-92` hardcodes `color-scheme: dark`, canvas `#071015`, surfaces `#102A36`/`#133443`. All `/demo/*` & workspace screens render uniformly dark (`step_5_shot_1.png`), whereas Prototype Chapter IV (`step_22_shot_4.png`) establishes warm cream `#F4EFE3` clarity. |
| **UI-02** | Conventional bordered panels instead of optical glass | **CONFIRMED** | `.veyra-lg-vessel` uses dark semi-opaque fill with uniform `1px` teal border on **every** container (outer card → nested list box → action item → badge), producing up to **5 nested wireframe borders** on `/demo/tasks` (`step_8_shot_1.png`) and **3 levels** on `/demo/meetings`. No ambient light contrast exists for refraction to read cleanly. |
| **UI-03** | Partially clipped Done column in Kanban board | **CONFIRMED (Code Math)** | In real `src/components/features/tasks/task-board-client.tsx:216,586`, `4 × min-w-[270px] + 3 × 16px gap = 1128px`. Inside `1440px` minus `252px` sidebar minus `64px` padding (`1124px`), **Done clips by 4px at `1440px` and ~164px at `1280px`**. In `/demo/tasks` (`min-w-[260px]`), it barely fits at `1440px` (`1088px <= 1124px`) but clips at `1280px`. |
| **UI-04** | Literal `\n` characters in Weekly Updates | **CONFIRMED** | `src/app/demo/updates/page.tsx:18,22` passes double-quoted JSX string literals (`"• ...\\n• ..."`) into read-only `<Textarea>`, visibly printing `\n` (`step_13_shot_1.png`). Real `weekly-updates-client.tsx` uses `whitespace-pre-wrap` cleanly, but lacks `?week=` picker and prop-syncing. |
| **UI-05** | Content Calendar lacks true calendar presentation | **CONFIRMED** | `src/app/demo/content/page.tsx` renders only `Cards | List` toggles with unsorted ISO dates (`2026-12-30`, `2027-01-02`, `2026-12-28`, `2026-12-24`) and lowercase enum chips (`official`, `founder`) (`step_11_shot_1.png`). Real `content-calendar-client.tsx:94-115` has `month | week | list` views, **but zero prev/next month or week navigation** (locked to `todayStr`). |
| **UI-06** | Sign-in screen extends beyond shorter desktops | **CONFIRMED** | At `1280×720` (`step_2_shot_2.png`), `/login` measures `794.69px` tall (**+75px scroll**). S1's `h-[520px]` canvas clips V-arms at the top edge, and descriptive subtext + `Pause` button drop below the fold. |
| **UI-07** | Excessive repeated card styling & unused space | **CONFIRMED** | Below content on `/demo/tasks` List (`~300px`), `/demo/content` (`~400px`), `/demo/updates` (`~450px`), `/demo/teams` Grid (`~450px`), `/demo/meetings` (`~340px`), `/demo/notifications` (`~380px`). Every section uses identical rounded `1px` bordered card chrome. |
| **UI-08** | Department sculptures require artistic polish | **CONFIRMED** | `step_15_shot_1.png`: S3 renders octahedron/discs so dark they read near-black instead of luminous sapphire glass; **zero labels** on or beneath sculptures (only bottom caption for selected node); `createVeyraMaterials(tier)` allocated **4×** (`teams-constellation-scene.tsx:36,127`); `bizdev` ignores tier; no `IntersectionObserver` or `paused` prop. |

---

## 2. Additional Issues Independently Discovered

| ID | Route / Area | Finding | Severity |
|---|---|---|---|
| **UI-09** | `/login` (`auth-relic-scene.tsx:48-61`) | **GSAP tween leak**: `gsap.to` tweens are never killed on unmount or `mode` change, risking animation of disposed `mats.smokedCore`. Also pointer parallax freezes when `paused=true`. | Medium |
| **UI-10** | `/login` (`login-form.tsx`) | Password placeholder (`•••••••••`) looks like a pre-filled password; `V` SVG sits slightly larger/lower than `EYRA` baseline; plain text extraction reads `EYRA` visually on some copy tools despite `sr-only` `"VEYRA"` (`veyra-logo.tsx:41-89`). | Medium |
| **UI-11** | `/demo` & Shell (`demo-shell.tsx:137-153`) | Stacked double top bar (`DEMO PREVIEW` amber bar + `Demo Mode` header) eats `~87px` desktop / `~115px` mobile (wrapping onto 2 lines + `Member Sign In` orphan line at `390×844`). | Medium |
| **UI-12** | `/demo` (`step_5_shot_1.png`) | S2 Dashboard Pulse orb reads as a tiny flat bronze circle with poor contrast; on mobile it sits directly behind wrapped hero copy. No upcoming Meetings card on `/demo`. KPI values hardcoded (`demo/page.tsx:50-51`). | Medium |
| **UI-13** | `/demo/tasks` & Real Board (`task-board-client.tsx:395-400`) | Assignee names truncate heavily (`Sample Team Le...`), footer icons/dates pack tightly (`2 2 12-29`). In real Kanban, `handleDragEnd` computes `targetTask.position + 1` **without reordering local state** (card snaps back until refresh) and risks position collisions. | High |
| **UI-14** | `/demo/updates` (`step_13_shot_1.png`) | Read-only `<Textarea>` elements show native bottom-right resize handles. | Low |
| **UI-15** | `/demo/teams` Grid (`step_15_shot_2.png`) | Subtitle still says *"Hover or click a sculptural motif..."* when Grid View hides the 3D scene. Department cards duplicate the 3D caption bar directly beneath the canvas. | Low |
| **UI-16** | `/demo/content` & `/demo/notifications` | Raw lowercase DB enum strings exposed in UI pills (`official`, `founder`, `approval`, `task blocked`, `weekly update missing`). | Low |
| **UI-17** | `/demo/settings` (`step_18_shot_3.png`) | `3D Asset Attribution & Licences` leaks internal repo filenames (`3D_ASSET_MANIFEST.md`, *"not bundled in public/ yet"*) to end users. Low-contrast body copy inside `Security Isolation Active`. | Low |
| **UI-18** | `src/components/features/notifications/notifications-client.tsx:21` & `weekly-updates-client.tsx:38-40` | `useState(initialItems)` / `useState(myCurrentUpdate?.done_md)` do not re-sync when server props change (breaks `?week=` switching & live refreshes). | Medium |
| **UI-19** | `src/app/(workspace)/settings/page.tsx:32` & `settings-client.tsx:423` | `audit_logs` hardcodes `actor_name: null`; timezone input is free-text instead of curated dropdown/select. | Low |
| **UI-20** | Console/Network HUD (`/login`, `/demo/teams`) | `0` JS console errors across all routes; noted aborted RSC prefetch warnings on navigation (`http://127.0.0.1:3000/login?_rsc=...` during live check — verify `NEXT_PUBLIC_APP_URL` / prefetch link hygiene in CP7). | Low |
| **UI-21** | `package.json` Unused UI Primitives | 8 installed `@radix-ui/*` packages (`dialog`, `dropdown-menu`, `popover`, `select`, `switch`, `tabs`, `tooltip`, `avatar`) are **unused** — leaving custom modals/dropdowns without full Radix focus-trapping, roving tabindex, or ARIA primitives. | Medium |

---

## 3. Verified Baseline Metrics (Before Phase 2)
- Console errors: `0`
- Horizontal overflow (`scrollWidth <= innerWidth`): `0px` on all tested `/demo/*` and `/login` routes (note: real `/tasks` clips internally inside `overflow-x-auto` at `1440px` due to `1128px > 1124px`).
- Security & test suite: `42/42` unit tests, `36/36` live staging RLS/Auth/Storage/Realtime/RPC checks, `11/11` migration `0005` strict isolation checks.
- Screenshot evidence stored under `browser_sandbox/screenshots/` of browser audit subagent `723ae89e-ea71-4e78-a881-e17626129061` (steps 2, 5, 8, 11, 13, 15, 18, 22).
