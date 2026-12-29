# VEYRA Workspace — Post-Takeover Development Roadmap (`DEVELOPMENT_ROADMAP.md`)

**Baseline:** `v0.1.0-handover-baseline` (committed & pushed to private `Veyra-work/Veyra-Workspace`)  
**Permanent Infrastructure Policy (`DECISIONS.md` `PD-01` & `PD-02`):** **Supabase Cloud, Vercel & GitHub only.** No Docker, containers, WSL2, or local PostgreSQL installs. Notifications run **in-app initially** (no outbound email provider enabled without approval).  
**Guiding Rule:** Do not connect production data or onboard real team members until **Phase 1.1** executable staging Supabase verification passes.

---

## Phase 0 — Clean Git Baseline & Private Remote Setup *(Complete)*
- Verify dedicated `github-veyra` SSH identity (`Tara Singh <tech.veyra.org@gmail.com>`).
- Initialize local Git repo with repo-local config only (leaving global Git/SSH & other projects untouched).
- Review `.gitignore`, secret scan (`0` hits), proposed file list, and baseline docs.
- Create initial commit (`chore: establish VEYRA Workspace handover baseline`) and tag (`v0.1.0-handover-baseline`).
- Push to confirmed private `git@github-veyra:Veyra-work/Veyra-Workspace.git` repository.

## Phase 1 & 1.1 — Security, RLS & Live Supabase Cloud Staging Verification *(Complete — Merged & Tagged `v0.2.0-security-hardened`)*
- Fixed **TD-01**–**TD-15** (except `TD-08` deferred to Phase 5) and **NEW-01**–**NEW-10** in code & migration `0004_phase1_security_hardening.sql`.
- Executed Phase 1.1 against dedicated Supabase Cloud staging (`iikxkqtjupjmdvlypozy`, `ap-south-1`, zero Docker/local PG per `PD-01`):
  - Caught & fixed `NEW-11` (`meetings_select` `INSERT ... RETURNING` failure) via forward migration `0005_meetings_select_returning_fix.sql`.
  - **`36/36` live RLS/Auth/Storage/Realtime/RPC/cron checks PASSED** + **`11/11` `0005` strict isolation checks PASSED** + **`42/42` unit tests PASSED**.
- Owner manually confirmed dedicated VEYRA Vercel project targets `iikxkqtjupjmdvlypozy` exclusively; merged into `main` and tagged `v0.2.0-security-hardened` (preserving `v0.1.0-handover-baseline`).

## Phase 2 — Staging Browser UAT, Live 2-Session Realtime & Cleanup *(Next)*
- Verify Vercel staging preview URL (`APP_EMAIL_MODE=test`, `EMAIL_ALLOWLIST=` empty, in-app notifications only per `PD-02`).
- Run live 2-session Realtime Kanban sync, attachment upload/preview/signed-URL browser E2E, and suspended-user Realtime disconnect check.
- Run 9-breakpoint (`320`–`1920` px) browser verification across all authenticated routes.
- Wire `cleanupExpiredUploadIntents()` into scheduled maintenance endpoint (`RR-04`).

## Phase 3 — Frontend, Demo & 3D Polish
- Fix **TD-16**–**TD-24**: demo weekly updates literal `\n`, Content Calendar timezone conversion, Kanban column sorting & in-place reorder, Create Task modal reset, S1 GSAP cleanup & paused parallax, shared S3 material allocation & distinct default team motif, reactive reduced-motion/transparency listeners, derived demo KPIs, consistent badge caps & invite link label.
- Decide on unused dependencies (`react-hook-form`, `@hookform/resolvers`, unused `@radix-ui/*` packages) — either adopt them or prune cleanly.
- Silence non-blocking tooling notices (`vitest.config.mts`, `turbopack.root`).
- Optionally evaluate & locally bundle licensed CC BY 4.0 GLB / CC0 HDRI / ambientCG textures from `3D_ASSET_MANIFEST.md` (with measured triangle/KB stats).

## Phase 4 — Complete Missing CRUD & Search
- Add missing actions & UI: task delete/archive, comment edit/delete, team archive & goal edit/delete, announcement edit/delete, content item/account delete, meeting & action-item edit/delete.
- Add Content Calendar prev/next month navigation and Weekly Updates week picker (`?week=`).
- Add audit log actor names & timezone selector in Settings.
- Expand Command Palette (`⌘K`) to search tasks, teams, meetings, and members.
- Add Playwright E2E regression tests covering auth, Kanban, attachments, meetings, updates, and mobile nav.

## Phase 5 — Production Deployment & Launch Governance
- Decide cron cadence (**TD-08**): Vercel Pro hourly, Supabase `pg_cron`, or keep daily Hobby schedule.
- Configure Vercel project, encrypted env vars (`NEXT_PUBLIC_DEMO_PREVIEW=false` when ready), custom domain, and Supabase Auth redirect URLs.
- Keep `APP_EMAIL_MODE=test` until Resend DNS verification and explicit Owner sign-off for `production`.
- Reconcile doc drift (`DEPLOYMENT_GUIDE.md`, `DATABASE_SCHEMA.md`).
- Perform final security header check, rollback drill, and production smoke test.
