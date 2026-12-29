# VEYRA Workspace — Technical Debt & Risk Ledger (`TECHNICAL_DEBT.md`)

**Updated:** 2026-12-29 (IST) — Final Completion Pass (`feat/final-workspace-completion`)

---

## 1. Closed Security & Functional Items

| ID | Original Issue | Resolution & Status |
|---|---|---|
| **TD-01** | `registerTaskAttachmentAction` deleted Storage objects on DB error | **Closed** — Two-phase `attachment_upload_intents` + `cleanupExpiredUploadIntents()` wired into `/api/cron/reminders` |
| **TD-02** | `deleteTaskAttachmentAction` deleted Storage on 0-row RLS delete | **Closed** — `.delete().select().maybeSingle()` first |
| **TD-03** | `proxy.ts` dropped cleared sign-out cookies | **Closed** — `copyResponseCookies` on all exits |
| **TD-04** | Non-canonical `parseStorageEntity` validation | **Closed** — `src/lib/storage/paths.ts` + removed legacy `storagePath` downloads |
| **TD-05** | Content upload permission wider than RLS | **Closed** — Aligned with `content_items_update` |
| **TD-06** | Missing immutability/cross-team RLS & triggers | **Closed & Live-Verified (`0004`/`0005`)** — Forward archive guards added in `0006` |
| **TD-07** | Cron reminders alerted suspended/removed task owners | **Closed** — Active-owner join + non-archived task filter (`0006`) |
| **TD-09..15** | Zero-row updates, Zod schemas, invite rollback, `posted_at`, `inviteUrl` prod guard (`TD-13`), `notifyTaskBlocked` dedupe, head-team subset check | **Closed & Unit/Live Verified** |
| **NEW-01..11** | Storage registration, `SECURITY DEFINER` grants, RPC team check, `meetings_select` `INSERT ... RETURNING` fix (`0005`) | **Closed & Live-Verified** |
| **TD-16** | Literal `\n` in Demo Weekly Updates | **Closed (Phase 2)** |
| **TD-17** | UTC timestamp passed to `<input type="datetime-local">` | **Closed (Phase 2)** + Week view IST bug fixed in final pass (`toDateKeyInTz`) |
| **TD-18** | Kanban reorder collision / snap-back | **Closed (Phase 2)** — Midpoint float position + `arrayMove` |
| **TD-19** | Stale Create Task modal values on cancel | **Closed (Phase 2)** |
| **TD-20** | Uncleaned GSAP tweens in S1 scene | **Closed (Phase 2)** — `gsap.context()` + `ctx.revert()` |
| **TD-21** | S3 per-node material allocation | **Closed (Phase 2)** — Shared material pool (`4× → 1×`) |
| **TD-23** | Demo hardcoded KPIs / `'DEMO-107'` / disconnected state | **Closed** — Shared `DemoWorkspaceProvider` context syncs KPIs, tasks, meetings, content & unread alerts across `/demo/*` |
| **TD-24** | Minor UI mismatches (dark pills in Settings, attachment preview contrast, meeting `canEdit` UI mismatch, suspended members hidden from Owner Settings) | **Closed (Final Pass)** — All resolved |
| **FC-01..06** | Task comment edit/delete, recoverable archive/restore (`tasks`, `content_items`, `meetings`), dashboard `?filter=week`, Cmd+K RLS search, meeting metadata editing, team announcements/goal editing, honest email-disabled recovery & Owner reset link | **Closed (Final Pass)** — Migration `0006` ready to apply to staging/prod |

---

## 2. Accepted / Deferred Limitations (Non-Blocking for v1.0)

| ID | Limitation | Mitigation / Future Option |
|---|---|---|
| **TD-08** | Daily Vercel Cron (`0 3 * * *` / `08:30 IST`) delays Friday `18:00 IST` missing-update alerts until Saturday morning | Compatible with Vercel Hobby. Switch `vercel.json` to `0 * * * *` if upgrading to Vercel Pro. |
| **SEC-MS** | No automated antivirus/malware scanning service on uploaded files | Mitigated by strict MIME allowlist (SVG/HTML/executables blocked), 25 MB limit, private bucket, 60s signed URLs, RLS enforcement. |
| **DEV-FPS** | Physical-device FPS profiling on Dell Inspiron `i7-1355U` / Intel Iris Xe & Samsung Galaxy S22 not yet recorded | Structural budgets enforced (lazy 3D, `0` WebGL on board/list/tables, `<=22px` blur cap, `IntersectionObserver` pause). |
| **VID-CAP** | Environment captures PNG screenshots rather than MP4 recordings | Complete PNG screenshot comparison archive included. |
| **DEP-UN** | `react-hook-form`, `@hookform/resolvers`, and some unused `@radix-ui/*` packages remain in `package.json` | Harmless unused dependencies (tree-shaken out of bundles); safe cleanup candidate post-launch. |
| **CLI-ENV** | Local `supabase` CLI & `vercel` CLI are logged into personal accounts (separate from dedicated VEYRA team projects) | Documented in `PRODUCTION_SETUP_GUIDE.md`; apply SQL via dedicated VEYRA Supabase Dashboard & deploy via GitHub-linked Vercel `main`. |
| **AUTH-EM** | Outbound email delivery disabled under `PD-02` | Handled honestly via Owner-issued one-time invite & recovery links (`APP_EMAIL_MODE=test`). |
