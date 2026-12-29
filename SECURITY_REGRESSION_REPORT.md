# VEYRA Workspace — Security Regression Report (`SECURITY_REGRESSION_REPORT.md`)

**Date:** 2026-12-29 (IST)  
**Branch:** `feat/final-workspace-completion`  
**Target Environment:** Dedicated VEYRA Supabase Cloud Staging (`iikxkqtjupjmdvlypozy`, `ap-south-1`)  
**Policy Compliance:** `DECISIONS.md` `PD-01` (Cloud-only: Supabase + Vercel + GitHub) & `PD-02` (In-app notifications only; `APP_EMAIL_MODE=test`)

---

## 1. Automated Security Verification Matrix

| Suite | Result | Scope |
|---|---|---|
| `vitest run` (`4` files) | **`47 / 47` PASS** | `core.test.ts` (8), `phase1-security.test.ts` (22), `security-and-sql.test.ts` (12), `final-completion.test.ts` (5) |
| `tests/integration/live-rls-verify.mjs` | **`36 / 36` PASS** | Auth lockdown, RLS isolation, Storage private/MIME rules, triggers, RPC concurrency, HTTP cron `401`/idempotency |
| `tests/integration/e2e-workflows-verify.mjs` | **`22 / 22` PASS** | Scenarios A–E end-to-end across all 3 departments + Owner + Suspended (`A9`–`A11` awaiting `0006` SQL execution) |
| `npm run typecheck` | **Exit `0`** | Strict TypeScript across all 27 routes & actions |
| `npm run lint` | **Exit `0`** | `0` errors, `0` warnings |
| Secret-hygiene scan | **Clean (`0` hits)** | Zero JWTs, Resend keys, Supabase tokens, or passwords in repo files |

---

## 2. Key Security Invariants Re-Verified

1. **Invitation-only lockdown:** Public sign-up disabled (`auth.signUp` rejected by Supabase); unauthenticated clients read `0` tasks; `/api/cron/reminders` returns `401` without constant-time Bearer `CRON_SECRET`.
2. **Role escalation & suspension:** Team Member self-promotion to `owner` blocked; suspended member reads `0` tasks, `0` meetings, `0` teams via RLS.
3. **Cross-department isolation (all 3 departments):**
   - Tech Member / Other Department Member cannot read Tech & Product tasks or edit another member's comments.
   - BD Head cannot read Marketing content items or Tech member weekly updates.
   - Tech Head cannot read BD tasks, Marketing meetings, or move meetings across departments (`TD-06a`).
   - Team Heads cannot publish workspace-wide announcements or create tasks in another team.
4. **TD-13 Regression Guard Preserved:** Unit test `never returns inviteUrl in production mode even when email send fails (TD-13)` caught an overly broad condition during development and was tightened back to `env.APP_EMAIL_MODE !== 'production' && emailRes.status !== 'sent'`.
5. **Private Storage Security:** `workspace-attachments` confirmed private; `image/svg+xml` rejected; non-uploader delete rejected; `attachment_upload_intents` blocks direct client inserts; `cleanupExpiredUploadIntents(50)` now executes safely on cron runs without touching registered attachments.
6. **Concurrent Idempotency:** Two parallel `convert_action_item_to_task` RPC calls produce exactly **1** task; two immediate `/api/cron/reminders` runs produce **0** duplicate notifications.
7. **Forward Migration `0006` Safety:** Additive `archived_at`/`archived_by` columns and partial indexes only; triggers enforce Owner/Head-only archiving and block converting action items from archived meetings.

---

## 3. Open Security / Operational Notes

- **Migration `0006` live execution pending:** Local `supabase` CLI is authenticated to a personal account (including unrelated StarX Flow). Must be run manually in the dedicated VEYRA Supabase Dashboard SQL Editor before tagging `v1.0.0-workspace`.
- **No antivirus/malware scanner configured:** Mitigated by MIME allowlisting (SVG/HTML/executables blocked), 25 MB size limit, private bucket, 60-second signed URLs, and RLS checks.
- **Manual invitation/recovery link hygiene:** Raw tokens are never stored in the database, audit logs, or analytics; shown once strictly to an authenticated Owner in `APP_EMAIL_MODE=test`.
