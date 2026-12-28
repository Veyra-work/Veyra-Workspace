# VEYRA Workspace — Technical Source Code Handover (`HANDOVER.md`)

**Package:** `VEYRA_WORKSPACE_COMPLETE_SOURCE_HANDOVER.zip`  
**Snapshot Timestamp:** `2026-12-28` (IST / `Asia/Kolkata`)  
**App Version:** `0.1.0` (`private: true`)  
**Brand Rule:** Always **`VEYRA`**, never `EYRA` (accessible text guaranteed via `<VeyraLogo />`).

> **Scope Note:** This is a clean, unmodified, independently reviewable snapshot of the existing project. No secrets, real `.env*` files, `node_modules/`, `.next/`, build caches, or `.git/` metadata are included.

---

## 1. Current Project Status

| Area | Status | Notes |
|---|---|---|
| **Frontend UI, Liquid Glass & Responsive Shell** | **Implemented & Locally Verified** | 27 Next.js routes built; 9-breakpoint CDP checks (`320`–`1920` px) passed with `0` horizontal overflow & `0` console/runtime errors |
| **3D Scenes (S1, S2, S3) & Fallbacks** | **Implemented & Locally Verified** | Live WebGL rendered & captured via Chrome DevTools Protocol; matched SVG fallbacks & reduced-motion/transparency modes verified |
| **Isolated Interactive Demo (`/demo/*`)** | **Implemented & Locally Verified** | Runs strictly in client memory with fictional sample data — zero Supabase/email/storage calls |
| **Real Backend Code (Actions, API, SQL, RLS, RPCs)** | **Implemented & Statically Audited** | Zero compilation/lint issues; 20/20 Vitest unit & SQL static integrity tests passed |
| **Live Supabase / Resend / Vercel Execution** | **Not Yet Verified (Pending External Config)** | No Supabase project, Resend key, or Vercel deployment credentials were present in the source environment |
| **Git Repository** | **Not Initialized** | Source folder has no `.git/` directory (no branch or commit hash available) |

---

## 2. Implemented Functionality vs. Demo-Only vs. Pending Backend

### A. Verified Working Frontend & Isolated Demo Functionality
- **Auth Visual Shell (`/login`, `/forgot-password`, `/invite/[token]`):**
  - Live **S1 3D Convergence Relic** (procedural brushed champagne-gold ribbons, translucent sapphire optical torus knot, orbital rings, damped pointer parallax, Login↔Invite GSAP transition, Pause/Play control, WebGL context-loss fallback).
  - Layered optical **Liquid Glass** (`veyra-glass-shell`, masked `1px` prismatic rim, top lip, pointer specular tracking, Chromium-gated SVG `feDisplacementMap` refraction with `public/glass/veyra_squircle_normal_128.png`).
  - Password / Email Link animated tab toggle (`motion/react`), explicit `setup=pending` hint when Supabase env is absent, accessible invalid/expired/revoked/accepted invite states.
- **Isolated Demo Preview (`/demo/*`, gated by `NEXT_PUBLIC_DEMO_PREVIEW !== 'false'`):**
  - Persistent warning banner: *`DEMO PREVIEW · Fictional sample data · Isolated from the live workspace · Privileged actions disabled`*.
  - `/demo`: Home Dashboard with live **S2 3D Dashboard Pulse**, KPI cards, sample tasks, department progress, pinned announcements.
  - `/demo/tasks`: Interactive local-state `dnd-kit` Kanban (`To Do → In Progress → Review → Done`), separate `Blocked` condition + reason display, Board/List toggle, search & team filter.
  - `/demo/teams`: Interactive **S3 3D Department Constellation** (Tech & Product lattice, Business Development knot, Marketing resonance discs) with hover/select sync, responsive mobile camera framing, and synced Grid toggle.
  - `/demo/content`: Official & Founder account editorial cards/list with stage filter pills (manual posting only).
  - `/demo/updates`: Read-only `Done` / `Doing` / `Stuck` sample report preview.
  - `/demo/meetings`: Agenda, decisions, and local duplicate-safe `Convert to task` toggle.
  - `/demo/notifications`: Local unread alert center & mark-all-read interaction.
  - `/demo/settings`: Security isolation notice + honest 3D asset attribution credits.

### B. Implemented Real Workspace Code (Unverified Against Live Supabase)
- **Authentication & Invitations:** `src/proxy.ts` (Next.js 16 session refresh + JSON `401`/`403`/`503` for `/api/*`), `src/app/actions/auth.ts` (atomic single-use invite claim + `deleteUser`/claim rollback, `shouldCreateUser: false`), `scripts/bootstrap-owner.ts` (idempotent CLI owner provisioning).
- **Tasks & Kanban (`/tasks`, `/tasks/[id]`, `/my-tasks`):** `dnd-kit` Kanban + List view, Realtime subscription, Search/Filters, comments, XHR upload progress bar, safe inline image & PDF (`<object>`) preview via 60s signed URLs (`/api/files/signed-url`), blocked escalation routing (`notifyTaskBlocked`), immutable `task_activity` timeline.
- **Teams, Goals & Announcements (`/teams`, `/teams/[slug]`):** Real task metrics, goals CRUD, workspace/team-scoped pinned announcements.
- **Content Calendar (`/content`):** `content_accounts` (`official`/`founder`), Month/Week/List views, manual posting pipeline (`idea → script → edit → approval → posted`).
- **Weekly Updates (`/updates`):** `Done`/`Doing`/`Stuck`, `Asia/Kolkata` week boundaries & configurable Friday deadline, draft/submit/revision tracking, missing-update badges, Team Head/Owner review flow.
- **Meetings (`/meetings`, `/meetings/[id]`):** Agendas, notes, decisions, participants, atomic `convert_action_item_to_task` RPC (`FOR UPDATE` row lock + `source_action_item_id UNIQUE`).
- **Notifications & Scheduled Jobs (`/notifications`, `/api/cron/reminders`):** In-app unread badge + popover + full inbox, Resend wrapper with strict `EMAIL_ALLOWLIST` dev safety guard, `notification_deliveries` tracking, constant-time `CRON_SECRET` Bearer auth, deduplicated `dedupe_key`.
- **Settings (`/settings`):** Profile & 3D quality preference (`auto`/`high`/`reduced`/`off`), Owner-only member/invite/role/status/team management, workspace policy (`Asia/Kolkata`), immutable `audit_logs`.

### C. Pending External Backend Verification
- Live Supabase Auth signup-disabled test, real invite email→accept→login roundtrip, suspended member revocation
- Live Owner / Team Head / Member / Cross-team RLS execution (`npm run test:live-rls`)
- Live 2-session Supabase Realtime Kanban sync
- Live private Storage upload/preview/signed-URL denial & orphan cleanup
- Live Resend email delivery to allowlisted test recipients
- Live concurrent `convert_action_item_to_task` RPC & double-run cron idempotency
- Authenticated 9-breakpoint visual sweep of `/`, `/tasks`, `/tasks/[id]`, `/teams/[slug]`, `/content`, `/updates`, `/meetings/[id]`, `/notifications`, `/settings`
- Public Vercel deployment & HTTPS verification

---

## 3. Technology Stack & Manifest Versions (`package.json`)

| Category | Packages |
|---|---|
| **Framework & Language** | `next@^16.5.3` (App Router, Turbopack, `proxy.ts`), `react@^19.3.1`, `react-dom@^19.3.1`, `typescript@^5.9.3` (`strict: true`, `noUncheckedIndexedAccess: true`) |
| **Styling & UI** | `tailwindcss@^4.3.5`, `@tailwindcss/postcss@^4.3.5`, Radix UI primitives (`dialog`, `dropdown-menu`, `popover`, `select`, `slot`, `switch`, `tabs`, `tooltip`, `avatar`), `class-variance-authority@^0.7.1`, `clsx@^2.1.1`, `tailwind-merge@^3.7.3`, `lucide-react@^1.96.0` |
| **Forms & Validation** | `react-hook-form@^7.94.0`, `@hookform/resolvers@^5.2.0`, `zod@^4.6.7` |
| **3D & Motion** | `three@^0.188.0`, `@react-three/fiber@^9.8.2`, `@react-three/drei@^10.7.9`, `gsap@^3.15.1`, `motion@^15.0.3` |
| **DnD** | `@dnd-kit/core@^6.3.1`, `@dnd-kit/sortable@^10.0.0`, `@dnd-kit/utilities@^3.2.2` |
| **Backend & Email** | `@supabase/supabase-js@^2.121.0`, `@supabase/ssr@^0.12.7`, `resend@^6.51.2`, `server-only@^0.0.1` |
| **Testing & Lint** | `vitest@^4.0.0`, `eslint@^9.39.0`, `eslint-config-next@^16.5.3`, `@eslint/eslintrc@^3.3.1` |
| **Runtime Requirement** | Node.js `>=20.9.0` (verified on Node `v24.11.1`, npm `11.6.2`) |

*(Exact resolved versions are pinned in `package-lock.json`.)*

---

## 4. Exact Installation & Startup Commands

```bash
# 1. Install reproducible dependencies
npm ci

# 2. Frontend Demo Preview (works immediately — ZERO Supabase credentials needed)
npm run dev
# Open http://localhost:3000/login or http://localhost:3000/demo

# 3. Quality checks & production build
npm run typecheck
npm run lint
npm run test
npm run build
npm run start

# 4. Live backend verification (requires .env.local + authorized test accounts)
npm run test:live-rls
```

---

## 5. Required Environment Variable Names (See `.env.example`)

- **Public (`NEXT_PUBLIC_*`):**
  - `NEXT_PUBLIC_SUPABASE_URL`
  - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
  - `NEXT_PUBLIC_APP_URL`
  - `NEXT_PUBLIC_DEMO_PREVIEW` (`true` for staging/preview; `false` disables `/demo` with 404)
- **Server-Only (NEVER prefix with `NEXT_PUBLIC_`):**
  - `SUPABASE_SERVICE_ROLE_KEY`
  - `RESEND_API_KEY`
  - `RESEND_FROM_EMAIL`
  - `APP_EMAIL_MODE` (`test` enforces `EMAIL_ALLOWLIST`; keep `test` until approved)
  - `EMAIL_ALLOWLIST` (comma-separated approved test emails)
  - `CRON_SECRET` (32-byte random hex for Bearer auth on `/api/cron/reminders`)

---

## 6. Database Setup Requirements

Run in exact order against a PostgreSQL 15+ Supabase project with **public sign-ups disabled** (`enable_signup = false`):
1. `supabase/migrations/0001_init_schema.sql` (enums, 21 tables, constraints, GIN FTS & indexes)
2. `supabase/migrations/0002_rls_and_triggers.sql` (RLS enabled on all 21 tables, `SECURITY DEFINER` helpers, task field guard, last-owner guard, private `workspace-attachments` Storage bucket)
3. `supabase/migrations/0003_rpcs.sql` (`convert_action_item_to_task`, `mark_all_notifications_read`, weekly-update reviewer guard, notification `read_at`-only guard, profile email immutability guard)
4. `supabase/seed.sql` (structural singleton `workspace_settings` with `Asia/Kolkata` + 3 empty teams: `Tech & Product`, `Business Development`, `Marketing`)
5. Enable Realtime replication on: `tasks`, `task_comments`, `notifications`, `announcements`.
6. Bootstrap first Workspace Owner via `scripts/bootstrap-owner.ts`.

Full walkthrough: `DEPLOYMENT_GUIDE.md`.

---

## 7. Directory Overview

```text
.
├── *.md                           # 15 planning, architecture, status & deployment docs + HANDOVER.md
├── FILE_MANIFEST.txt              # Complete archived path list
├── REVIEW_EVIDENCE/               # Desktop (1440×900), Mobile (390×844) PNGs & WebM walkthroughs
├── package.json / package-lock.json
├── next.config.ts / tsconfig.json / postcss.config.mjs / eslint.config.mjs / vitest.config.ts / vercel.json
├── .env.example / .gitignore
├── public/
│   ├── icon.svg                   # VEYRA chamfered gold V favicon
│   └── glass/veyra_squircle_normal_128.png  # Original procedural refraction normal map
├── scripts/
│   ├── bootstrap-owner.ts         # Secure one-time owner provisioning CLI
│   └── generate-normal-map.mjs    # Deterministic normal-map generator
├── supabase/
│   ├── config.toml                # enable_signup = false
│   ├── seed.sql                   # Structural seed only (zero fake people)
│   └── migrations/0001..0003.sql
├── src/
│   ├── proxy.ts                   # Next.js 16 session refresh & API/route gating
│   ├── app/
│   │   ├── globals.css            # Tailwind v4 tokens + optical Liquid Glass + a11y overrides
│   │   ├── layout.tsx             # Google Fonts (Cormorant, Manrope, Inter, Jost), SVG refract filter, MotionConfig
│   │   ├── (auth)/                # /login, /forgot-password, /invite/[token]
│   │   ├── (workspace)/           # Protected real routes (/, /tasks, /tasks/[id], /my-tasks, /teams, /teams/[slug], /content, /updates, /meetings, /meetings/[id], /notifications, /settings)
│   │   ├── demo/                  # Isolated client-memory interactive preview (/demo/*)
│   │   ├── actions/               # auth.ts, settings.ts, tasks.ts, workspace.ts
│   │   └── api/                   # auth/callback, files/signed-url, cron/reminders
│   ├── components/
│   │   ├── brand/                 # VeyraLogo (accessible intact VEYRA)
│   │   ├── ui/                    # LiquidGlass + customised shadcn/ui primitives
│   │   ├── layout/                # WorkspaceShell (collapsible sidebar, command palette, mobile nav/drawer)
│   │   ├── three/                 # Lazy R3F scenes (S1/S2/S3), quality tiering, ErrorBoundary, SVG fallbacks
│   │   └── features/              # auth, tasks, teams, content, updates, meetings, notifications, settings, demo
│   ├── lib/                       # env, timezone, utils, constants, audit, auth, email, notifications, validation, data, demo
│   └── types/database.ts
└── tests/
    ├── unit/                      # core.test.ts, security-and-sql.test.ts
    └── integration/               # live-rls-verify.mjs
```

---

## 8. 3D Asset Sources & Licensing

- **Currently Bundled & Rendered (100% Original / Zero External Runtime Hotlinks):**
  - Procedural `CatmullRomCurve3` brushed champagne-gold ribbons (`src/components/three/materials.ts`)
  - Procedural beveled sapphire optical `TorusKnotGeometry`, Tech octahedral prism lattice, Marketing concentric wave discs & spire, Dashboard progress arc
  - Procedural Drei `<Lightformer>` studio HDRI lighting rig
  - Original deterministic `128×128` squircle normal map (`public/glass/veyra_squircle_normal_128.png`)
  - Original matched vector SVG fallbacks (`src/components/three/svg-fallbacks.tsx`)
- **Optional Future Enhancements (Not Bundled Yet — Catalogued in `3D_ASSET_MANIFEST.md`):**
  - *Quantum Knot* by CG Lads (CC BY 4.0) — Sketchfab
  - *Torus Knot (Free Download)* by Riejoncer (CC BY 4.0) — Sketchfab
  - *Ferndale Studio 09* & *Studio Small 09* HDRIs (CC0 1.0) — Poly Haven
  - *Metal034* & *Metal048B* PBR maps (CC0 1.0) — ambientCG

---

## 9. Known Limitations & Handover Notes

1. **Task Detail & Task Creation Form in Demo Mode:** The real authenticated app includes the full task creation modal (`/tasks?new=1`) and task detail/attachment/comment page (`/tasks/[id]`), whereas `/demo/tasks` intentionally implements only the interactive Kanban Board, List View, filters, and drag-and-drop. Adding demo mirrors of those sub-forms was skipped to honor the handover freeze rule (*no new functionality added*).
2. **Valid-Token Invitation Acceptance Screenshot:** Only the invalid/unconfigured `/invite/[token]` state can be captured without a live Supabase database issuing a real hashed token row.
3. **Demo Data Volatility:** `/demo` state resets on page reload; no data is persisted or sent to any backend.
4. **Vitest Warning (Non-blocking):** `vitest.config.ts` prints a Vite CJS-config deprecation notice (`vitest.config.mts` or `"type": "module"` eliminates it cleanly if desired later).
5. **Vercel Cron Schedule:** `vercel.json` is set to daily `0 3 * * *` (≈ 08:30 IST) for Hobby/Pro compatibility; switch to hourly on Vercel Pro or use Supabase `pg_cron`.
6. **External Services Required for Live Testing:** Supabase, Resend, and Vercel accounts/credentials must be supplied securely by the technical lead or owner.

---

## 10. Verified Test Results (Pre-Handover)

- `npm run typecheck`: **exit 0** (`strict`, `noUncheckedIndexedAccess`)
- `npm run lint`: **exit 0** (`0` errors, `0` warnings)
- `npm run test`: **20/20 passed** (`core.test.ts` 8 tests + `security-and-sql.test.ts` 12 tests)
- `npm run test:live-rls`: **SKIPPED cleanly** (no live Supabase credentials)
- `npm run build`: **exit 0** (27 routes + `ƒ Proxy (Middleware)`)
- 9-breakpoint Chrome DevTools verification (`320`–`1920` px): **27/27 auth checks** + **72/72 demo checks** passed (`overflow=false`, `VEYRA=true`, `bareEYRA=false`, `smallTouch=0`, `0` console/runtime errors)
- Secret scan on staged archive: **0 real credentials detected**

*(Archive-extracted verification results are reported in the handover delivery summary.)*
