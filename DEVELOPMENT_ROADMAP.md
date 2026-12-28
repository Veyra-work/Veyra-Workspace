# VEYRA Workspace — Post-Takeover Development Roadmap (`DEVELOPMENT_ROADMAP.md`)

**Baseline:** `v0.1.0-handover-baseline` (committed & pushed to private `Veyra-work/Veyra-Workspace`)  
**Permanent Workflow Constraint (`DECISIONS.md` `PD-01`):** 100% **Docker-free**. No Docker, Docker Desktop, Docker Compose, Podman, or container runtimes in any phase. Local DB verification uses **standalone PostgreSQL**, integration testing & production use **Supabase Cloud**, and hosting uses **Vercel**.  
**Guiding Rule:** Do not connect production data or onboard real team members until **Phase 1** security defects and **Phase 2** live Supabase Cloud RLS verification pass.

---

## Phase 0 — Clean Git Baseline & Private Remote Setup *(Current Gate)*
- Verify dedicated `github-veyra` SSH identity (`Tara Singh <tech.veyra.org@gmail.com>`).
- Initialize local Git repo with repo-local config only (leaving global Git/SSH & other projects untouched).
- Review `.gitignore`, secret scan (`0` hits), proposed file list, and baseline docs.
- Create initial commit (`chore: establish VEYRA Workspace handover baseline`) and tag (`v0.1.0-handover-baseline`).
- Push to confirmed private `git@github-veyra:OWNER/veyra-workspace.git` repository after owner sign-off.

## Phase 1 — Security, RLS & Data-Integrity Hardening
- Fix **TD-01** & **TD-02** (`registerTaskAttachmentAction` / `deleteTaskAttachmentAction`): verify row ownership & `.select()` affected count before any admin Storage deletion; verify uploaded object exists & matches MIME/size.
- Fix **TD-03** (`src/proxy.ts`): copy cleared cookies from `supabaseResponse` onto suspension/redirect responses.
- Fix **TD-04** & **TD-05** (`/api/files/signed-url`): reject `..` path segments; align `content` upload check with `content_items_update` RLS.
- Add SQL migration `0004_hardening.sql` for **TD-06** (`meetings_update` `team_id` guard, `task_comments` immutability trigger).
- Fix **TD-07** (filter active members in cron reminders), **TD-09**–**TD-15** (explicit 0-row errors, Zod validation on Owner actions, `acceptInvitationAction` error checks, preserve `posted_at`, tighten `inviteUrl` return, deterministic `dedupeKey`).
- Expand unit tests covering every regression fix.

## Phase 2 — Supabase Staging, Resend Test Mode & Live RLS Verification
- Provision dedicated staging Supabase project (`ap-south-1` / Mumbai recommended), disable public sign-up (`enable_signup = false`).
- Apply `0001..0004.sql` + `seed.sql`; verify private `workspace-attachments` bucket and Realtime publication (`tasks`, `task_comments`, `notifications`, `announcements`).
- Bootstrap staging Owner via `scripts/bootstrap-owner.ts` and invite test `Team Head`, `Team Member`, and `Suspended` accounts.
- Run `npm run test:live-rls` (and add cross-team member test using `TEST_OTHER_TEAM_MEMBER_*`).
- Verify live 2-session Realtime Kanban sync, Storage upload/preview/signed-URL denial, concurrent action-item conversion RPC, Resend delivery (`APP_EMAIL_MODE=test` + `EMAIL_ALLOWLIST`), and cron idempotency.
- Run 9-breakpoint (`320`–`1920` px) browser verification across all authenticated routes.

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
