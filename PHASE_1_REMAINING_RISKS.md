# VEYRA Workspace — Phase 1 Remaining Risks (`PHASE_1_REMAINING_RISKS.md`)

**Date:** 2026-12-28 (IST)

---

## 1. Open Verification & Operational Risks

| Risk ID | Severity | Description | Required Action |
|---|---|---|---|
| **RR-01** | **High (Verification Gate)** | **Live PostgreSQL / RLS Execution `UNVERIFIED`:** Migration `0004_phase1_security_hardening.sql` (and `0001`–`0003`) have passed static checks only; no real PostgreSQL 17.12 engine or Docker daemon is available locally. | Execute `tests/integration/live-rls-verify.mjs` (plus `0001`–`0004` apply test) against a disposable Postgres/Supabase staging environment in **Phase 2** before onboarding real users. |
| **RR-02** | **Medium (Ops)** | **Daily Cron Delay (`TD-08`):** `vercel.json` remains `0 3 * * *` (`08:30 IST`) for Vercel Hobby compatibility, delaying Friday `18:00 IST` missing-update alerts until Saturday `08:30 IST`. | In **Phase 5**, choose Vercel Pro hourly cron, Supabase `pg_cron`, or accept daily morning digest. |
| **RR-03** | **Medium (Security Limit)** | **No Malware / AV Scanning:** MIME allowlisting and extension checks block browser-executed XSS (`image/svg+xml`, `text/html`), but **do not scan uploaded PDFs/Office docs/ZIPs for malware**. | Evaluate antivirus/content-disarm scanning if untrusted external uploads are ever permitted. |
| **RR-04** | **Medium (Infra)** | **No Automated Scheduler for `cleanupExpiredUploadIntents()`:** The idempotent server-only helper (`src/lib/storage/reconcile.ts`) exists, but is not yet invoked by a cron route. | Wire `cleanupExpiredUploadIntents()` into the scheduled maintenance endpoint during **Phase 2/5** after staging verification. |
| **RR-05** | **Medium (Session Window)** | **Supabase JWT Expiry Window:** Already-minted JWTs remain cryptographically valid up to `jwt_expiry = 3600s`; however `proxy.ts`, `getActiveMemberContext()`, `/api/files/signed-url`, and PostgreSQL `current_member_id()` all enforce `status = 'active'` on **every request**. | Verify live suspension revocation against staging Supabase Realtime WebSockets in **Phase 2**. |
| **RR-06** | **Low (Frontend / Demo Backlog)** | Pre-existing non-security bugs deferred from Phase 1 per scope rules (`TD-16` literal `\n` in `/demo/updates`, `TD-17` Content Calendar UTC/local shift, `TD-18` Kanban sort/reorder, `TD-19`–`TD-24`, missing CRUD buttons, unused deps). | Address in **Phase 3** and **Phase 4** (`DEVELOPMENT_ROADMAP.md`). |
| **RR-07** | **Low (Edge Hardening)** | No IP/user rate limiting or WAF rules yet on `/api/files/signed-url`, `/login`, or `/invite/[token]`. | Configure rate limiting / Vercel WAF before public production launch (**Phase 5**). |
| **RR-08** | **Low (Doc Drift)** | `DEPLOYMENT_GUIDE.md:95` still mentions hourly cron and `DATABASE_SCHEMA.md` reflects pre-`0004` schema details. | Reconcile docs fully when live staging migrations are applied (**Phase 2/5**). |

---

## 2. Engineering Quality Score (Evidence-Backed)

- **Code & Architecture Hardening:** Strong — all 24 code/SQL findings closed with focused regression tests (`42/42` passing), clean `typecheck`/`lint`/`build`.
- **Honest Composite Readiness Score:** **8.6 / 10** *(cannot honestly claim 9.7/10 until **RR-01** — executable PostgreSQL 17.12 / live RLS + Storage + Realtime + concurrent RPC verification — runs and passes against a real disposable database)*.
