# VEYRA Workspace — Phase 1 Remaining Risks (`PHASE_1_REMAINING_RISKS.md`)

**Date:** 2026-12-29 (IST)

---

## 1. Open Verification & Operational Risks

| Risk ID | Severity | Description | Required Action |
|---|---|---|---|
| **RR-01** | **Closed (2026-12-29)** | **Live Supabase Cloud Staging Verification Completed (`36/36` PASS):** Migrations `0001`–`0005` + `seed.sql` applied cleanly; `live-rls-verify.mjs` passed 36/36 across Auth, RLS, Storage, Realtime, concurrent RPC, and cron idempotency. | Re-run before production go-live after any future schema migration. |
| **RR-02** | **Medium (Ops)** | **Daily Cron Delay (`TD-08`):** `vercel.json` remains `0 3 * * *` (`08:30 IST`) for Vercel Hobby compatibility, delaying Friday `18:00 IST` missing-update alerts until Saturday `08:30 IST`. | In **Phase 5**, choose Vercel Pro hourly cron, Supabase `pg_cron`, or accept daily morning digest. |
| **RR-03** | **Medium (Security Limit)** | **No Malware / AV Scanning:** MIME allowlisting and extension checks block browser-executed XSS (`image/svg+xml`, `text/html`), but **do not scan uploaded PDFs/Office docs/ZIPs for malware**. | Evaluate antivirus/content-disarm scanning if untrusted external uploads are ever permitted. |
| **RR-04** | **Medium (Infra)** | **No Automated Scheduler for `cleanupExpiredUploadIntents()`:** The idempotent server-only helper (`src/lib/storage/reconcile.ts`) exists, but is not yet invoked by a cron route. | Wire `cleanupExpiredUploadIntents()` into the scheduled maintenance endpoint during **Phase 2/5**. |
| **RR-05** | **Low (Session Window)** | **Supabase JWT Expiry Window:** Already-minted JWTs remain cryptographically valid up to `jwt_expiry = 3600s`; live staging confirmed `is_workspace_owner() = false`, `is_active_member() = false`, `tasks = 0`, and `mark_all_notifications_read() = 0` for suspended users. | Confirm live Realtime disconnect behavior on suspension in browser UAT (**Phase 2**). |
| **RR-06** | **Low (Frontend / Demo Backlog)** | Pre-existing non-security bugs deferred from Phase 1 per scope rules (`TD-16` literal `\n` in `/demo/updates`, `TD-17` Content Calendar UTC/local shift, `TD-18` Kanban sort/reorder, `TD-19`–`TD-24`, missing CRUD buttons, unused deps). | Address in **Phase 3** and **Phase 4** (`DEVELOPMENT_ROADMAP.md`). |
| **RR-07** | **Low (Edge Hardening)** | No IP/user rate limiting or WAF rules yet on `/api/files/signed-url`, `/login`, or `/invite/[token]`. | Configure rate limiting / Vercel WAF before public production launch (**Phase 5**). |
| **RR-08** | **Low (Doc Drift)** | `DEPLOYMENT_GUIDE.md:95` still mentions hourly cron and `DATABASE_SCHEMA.md` reflects pre-`0004`/`0005` schema details. | Reconcile docs fully when preparing production (**Phase 5**). |
| **RR-09** | **Low (Staging Cleanup)** | **Vercel Staging Config & Synthetic Users:** Owner connected Vercel to the project on 2026-12-29; ensure Vercel env vars keep `APP_EMAIL_MODE=test`, `EMAIL_ALLOWLIST=` empty, `CRON_SECRET` set, and `NEXT_PUBLIC_APP_URL` matched to the Vercel URL. Remove or rotate the 7 synthetic `@veyra.invalid` accounts before onboarding real members. | Verify Vercel env vars & Redirect URL allowlist in Supabase Auth. |

---

## 2. Engineering Quality Score (Evidence-Backed)

- **Code, SQL & Live Staging Verification:** Strong — all 25 original findings + `NEW-11` (`0005` fix) verified with **42/42** unit tests, **36/36** live Supabase Cloud staging checks, clean `typecheck`/`lint`/`build`, and zero leftover synthetic rows.
- **Honest Composite Readiness Score:** **9.4 / 10** *(remaining deductions reflect intentionally deferred operational items: `TD-08` daily cron, `RR-03` AV scanning, `RR-04` orphan intent cleanup scheduler, and `RR-07` WAF/rate limiting)*.
