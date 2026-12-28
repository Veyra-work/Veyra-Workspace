# Phase 1 — Testing & Verification Strategy (`08_TESTING_STRATEGY.md`)

**Honesty Rule:** Static SQL assertions verify migration text and schemas, **NOT** live PostgreSQL RLS execution. Never claim live RLS enforcement passed without executing tests against a real PostgreSQL engine.

---

## 1. Local Environment Tooling Discovery (Verified 2026-12-28)

| Tool | Status | Impact |
|---|---|---|
| `node` / `npm` | Available (`v26.4.0` / `12.0.2`) | Vitest unit tests, mocked action/route tests, Next.js build |
| `supabase` CLI | Available (`C:\Users\taras\scoop\shims\supabase.exe`) | Not used for local containers (**Docker is permanently out of scope per `DECISIONS.md` `PD-01`**) |
| `docker` / containers | **Out of Scope (`PD-01`)** | Permanently excluded from VEYRA Workspace; never install or require Docker/Podman |
| Standalone PostgreSQL | Target `PostgreSQL.PostgreSQL.17` (`17.12-4` via `winget`) | Isolated local `initdb` cluster on `127.0.0.1:55432` for DB-level SQL/RLS/RPC/concurrency testing (approval required before install) |

**Consequence:** In Phase 1, automated verification will cover **all executable Node/Vitest unit & behavioral regression tests** (mocking Supabase client responses including 0-row RLS denials, `23505` duplicates, cookie forwarding, Storage call assertions, and cron filtering) **plus** expanded static SQL migration checks. Executable live PostgreSQL/RLS tests (`tests/integration/live-rls-verify.mjs`) will be updated with every new adversarial actor/case and clearly marked **UNVERIFIED (Awaiting Docker or disposable staging Postgres)** until executed.

---

## 2. Test Layers & Suites

### Layer A — Existing Baseline Tests (Must Stay Green: `20/20`)
- `tests/unit/core.test.ts` (8 tests)
- `tests/unit/security-and-sql.test.ts` (12 tests)

### Layer B — New Phase 1 Unit & Behavioral Regression Tests (`tests/unit/phase1-security.test.ts`)
1. **`TD-01` (`registerTaskAttachmentAction`):**
   - Arbitrary client `storagePath` rejected (accepts only server-issued `intentId`).
   - Unauthorised caller registering another user's `intentId` → `{ ok: false }`, **`admin.storage.remove` called 0 times**.
   - Duplicate registration of already-`registered` intent → idempotent `{ ok: true }`, **0 Storage removals**.
   - DB insert error on `pending` intent → marks intent `failed`, **0 Storage removals**.
2. **`TD-02` (`deleteTaskAttachmentAction`):**
   - Zero-row RLS delete (`{ data: null, error: null }`) → `{ ok: false }`, **`admin.storage.remove` called 0 times**, **`task_activity.insert` called 0 times**.
   - DB delete error → `{ ok: false }`, **0 Storage removals / 0 activity rows**.
   - Authorised delete returning row → `admin.storage.remove` called **once** with DB-returned `storage_path`, activity logged once.
   - Repeated delete (retry) → `{ ok: false }` cleanly, **0 Storage removals**.
3. **`TD-03` (`src/proxy.ts`):**
   - Suspended member on `/tasks` → `307 /login?error=access_revoked` **WITH** `Set-Cookie` clearing headers preserved from `signOut()`.
   - Suspended member on `/api/files/signed-url` → `403` JSON **WITH** clearing cookies preserved.
   - Unauthenticated redirect forwards refreshed cookies.
   - `/login?error=access_revoked` renders cleanly with no redirect loop.
4. **`TD-04`, `TD-05`, `NEW-01` (`/api/files/signed-url`):**
   - Traversal paths (`../`, `%2e%2e`, `\`, extra slash, non-canonical UUID) rejected (`400`).
   - Unregistered / pending / cross-team download request returns `403`/`404` with **0** `createSignedUrl` calls.
   - Non-owner/non-head marketing member cannot request upload URL for another member's content item (`403`).
   - Suspended user receives `401`.
5. **`TD-07`, `TD-14` (Cron & Notifications):**
   - Cron queries exclude suspended/removed task owners.
   - `notifyTaskBlocked` excludes `team_members.is_head = true` rows where `workspace_members.role = 'member'`.
   - Duplicate `dedupeKey` suppresses repeat sends cleanly.
6. **`TD-09`–`TD-15` (Server Action Validation & Zero-Row Guards):**
   - Invalid UUIDs/enums rejected on Owner actions (`revokeInvitationAction`, `updateMemberRoleStatusAction`, `setMemberTeamAssignmentAction`).
   - Silent 0-row updates return `{ ok: false }` across `toggleAnnouncementPinAction`, `upsertContentItemAction`, `reviewWeeklyUpdateAction`, `upsertMeetingAction`, `revokeInvitationAction`.
   - `upsertContentItemAction` preserves original `posted_at` when editing an already-`posted` item.
   - `inviteMemberAction` never returns `inviteUrl` when `APP_EMAIL_MODE === 'production'` even if Resend fails.
   - `createInviteSchema` rejects `initialHeadTeamIds` not in `initialTeamIds` or with `role === 'member'`.
   - `acceptInvitationAction` rolls back cleanly when `team_members.insert` fails.
   - `sanitizeNextPath` rejects `//evil.com`, `/\evil.com`, and control chars (`NEW-06`).
   - `recordAuditLog` redacts password/token/secret/hash fields (`NEW-10`).

### Layer C — Static SQL Integrity Tests (Migration `0004`)
- Confirms `0001..0003` remain unmodified and `0004_phase1_security_hardening.sql` adds:
  - `attachment_upload_intents` with `ENABLE ROW LEVEL SECURITY`
  - Hardened `storage_attachments_select` joined to `public.task_attachments`
  - `enforce_task_comment_immutability`, `enforce_meeting_write_guards`, `enforce_content_item_guards`, `enforce_profile_immutability`
  - `invitations_head_teams_subset_chk`
  - `REVOKE ALL ... FROM PUBLIC, anon` on every `SECURITY DEFINER` function
  - `SET search_path = public` on `set_updated_at()`
  - `convert_action_item_to_task` team-membership verification

### Layer D — Executable Live RLS Suite (`tests/integration/live-rls-verify.mjs` — Expanded)
- Expand to cover all required actors (Owner, Tech Head, BD Head, Marketing Head, members of each team, suspended member, unauthenticated) and adversarial cases:
  - Meeting reassignment cross-team / post-demotion edit blocked
  - Comment `author_id` / `task_id` tampering blocked
  - Direct `storage.objects` read of unregistered object blocked
  - Cross-team member read/write denial (wiring up unused `TEST_OTHER_TEAM_MEMBER_*`)
- **Execution Gate:** Only runs against a **disposable local/staging** Postgres/Supabase instance — never production, unrelated Supabase projects, or StarX Flow databases.

### Layer E — Build, Quality & Browser Smoke Verification
- `npm run typecheck`
- `npm run lint`
- `npm run test`
- `npm run build`
- Desktop (`1440×900`) & Mobile (`390×844`) browser smoke test confirming `/login`, `/demo`, `/demo/tasks`, `/demo/teams`, `/demo/settings` remain intact with zero console/runtime errors and zero visual regressions.
