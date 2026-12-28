# Phase 1 — Acceptance Criteria (`10_ACCEPTANCE_CRITERIA.md`)

Phase 1 can be marked complete only when **every** criterion below has recorded evidence (and items requiring unavailable Docker/disposable Postgres are explicitly flagged **Unverified Pending Disposable DB**, never fabricated as passed).

| ID | Criterion | Verification Method |
|---|---|---|
| **P1-AC-01** | `TD-01`–`TD-15` and `NEW-01`–`NEW-10` are each individually resolved or documented with justified deferral (`TD-08` daily cron schedule) | Closure report traceability matrix |
| **P1-AC-02** | `registerTaskAttachmentAction` accepts only server-issued `intentId` owned by caller and never deletes Storage objects on failed/denied/duplicate DB inserts | Unit regression test (`phase1-security.test.ts`) + code inspection |
| **P1-AC-03** | `deleteTaskAttachmentAction` checks `.delete().select().maybeSingle()` and triggers zero Storage deletions or activity inserts on 0-row/RLS/failed deletes | Unit regression test (`phase1-security.test.ts`) |
| **P1-AC-04** | `src/proxy.ts` preserves cookie-clearing headers on suspended `307` and `403` responses, forwards refreshed cookies, and never loops on `/login` | Unit regression test (`phase1-security.test.ts`) |
| **P1-AC-05** | `/api/files/signed-url` resolves downloads from registered DB rows (preferred `attachmentId`), rejects traversal/encoded/non-canonical paths, and aligns `content` upload permission with RLS | Unit regression test (`phase1-security.test.ts`) |
| **P1-AC-06** | Forward migration `0004_phase1_security_hardening.sql` preserves `0001`–`0003` untouched and adds all planned tables, triggers, policies, CHECKs, and `REVOKE`/`GRANT` rules | Static SQL test (`security-and-sql.test.ts`) — *live Postgres execution gated on Docker/staging DB* |
| **P1-AC-07** | Cron reminders exclude suspended/removed owners; `notifyTaskBlocked` checks `workspace_members.role IN ('team_head','owner')` | Unit regression test (`phase1-security.test.ts`) |
| **P1-AC-08** | All mutating server actions enforce Zod runtime validation and return `{ ok: false }` on 0-row updates; `posted_at` preserved on edit; `inviteUrl` never returned in production | Unit regression test (`phase1-security.test.ts`) |
| **P1-AC-09** | `acceptInvitationAction` checks/handles errors across `team_members`, `accepted_user_id`, and `signInWithPassword` | Unit regression test (`phase1-security.test.ts`) |
| **P1-AC-10** | `recordAuditLog` redacts secret/token/password/hash fields; `sanitizeNextPath` rejects `//` and `/\` open redirects | Unit regression test (`phase1-security.test.ts`) |
| **P1-AC-11** | All 8 `/demo/*` routes remain strictly isolated (zero DB/Storage/Email imports) and operational on desktop & mobile | Static import scan + browser smoke test |
| **P1-AC-12** | All existing (`20`) and new automated tests pass; `typecheck`, `lint`, and `next build` exit `0` | Recorded command output |
| **P1-AC-13** | Dedicated branch `feat/phase-1-security-hardening` used; `v0.1.0-handover-baseline` untouched; no merge/push/deploy; no credentials committed; no live DB modified; no real emails sent | `git status`, `git log`, `git branch`, secret scan |
| **P1-AC-14** | Required closure docs produced (`PHASE_1_SECURITY_CLOSURE_REPORT.md`, `PHASE_1_TEST_REPORT.md`, `PHASE_1_REMAINING_RISKS.md`, updated `ARCHITECTURE.md`, `TECHNICAL_DEBT.md`, `PROJECT_STATUS.md`, `RECOVERY_STATE.md`) | File existence & review |
| **P1-AC-15** | Live PostgreSQL/RLS execution of `tests/integration/live-rls-verify.mjs` | **Conditionally Gated:** Marked `UNVERIFIED` unless Docker or a disposable Postgres/staging Supabase DB is provided |
