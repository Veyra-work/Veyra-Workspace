# VEYRA Workspace — Dedicated Supabase Cloud Staging Setup (`SUPABASE_STAGING_SETUP.md`)

**Purpose:** Prepare an **isolated Supabase Cloud staging project** for **Phase 1.1 Executable Security Verification** (zero local Docker/WSL2/PostgreSQL installation required, per `DECISIONS.md` `PD-01`).

> **Strict Isolation & Secret Hygiene Rules**
> - Create a **brand-new project** exclusively for VEYRA staging (never reuse StarX Flow or any existing/production project).
> - **Synthetic test accounts and synthetic data ONLY** — zero real team/production user records.
> - **NEVER** paste `SUPABASE_SERVICE_ROLE_KEY`, passwords, or `CRON_SECRET` into chat, commits, or screenshots. Store them exclusively inside `.env.local` (already gitignored).
> - Keep `APP_EMAIL_MODE=test` and `EMAIL_ALLOWLIST=` empty (**in-app notifications only**, per `PD-02`).

---

## Step 1 — Create Dedicated Staging Project in Supabase Cloud

1. Sign in to Supabase Cloud → **New Project**.
   - Recommended Name: `veyra-workspace-staging`
   - Region: **Mumbai (`ap-south-1`)** (closest to `Asia/Kolkata`)
   - Database Password: strong CSPRNG password (store safely in your password manager).
2. **Disable Public Sign-Ups immediately:**
   - Go to **Authentication → Providers / Sign In → Email**.
   - Toggle **OFF** `Allow new users to sign up` (mandatory — mirrors `enable_signup = false` in `supabase/config.toml`).
3. Configure **Authentication → URL Configuration**:
   - Site URL: `http://localhost:3000`
   - Redirect URLs: `http://localhost:3000/api/auth/callback`

---

## Step 2 — Exact Migration Sequence (Run via SQL Editor)

Run these files **one by one in exact order** against the clean staging database:

1. `supabase/migrations/0001_init_schema.sql` — 21 tables, 12 enums, `task_code_seq`, CHECK/UNIQUE constraints, indexes
2. `supabase/migrations/0002_rls_and_triggers.sql` — RLS enabled on all 21 tables, helper functions, task/owner triggers, private `workspace-attachments` bucket
3. `supabase/migrations/0003_rpcs.sql` — `convert_action_item_to_task`, `mark_all_notifications_read`, weekly update/notification/profile triggers
4. `supabase/migrations/0004_phase1_security_hardening.sql` — `attachment_upload_intents` table + RLS, registered-only `storage_attachments_select`, immutability & cross-team triggers (`meetings`, `task_comments`, `tasks` provenance, `content_items`, `weekly_updates`, `profiles`, `team_goals`), `invitations_head_teams_subset_chk`, hardened `convert_action_item_to_task`, least-privilege `REVOKE`/`GRANT`
5. `supabase/migrations/0005_meetings_select_returning_fix.sql` — fixes `meetings_select` for `INSERT ... RETURNING` via `is_meeting_participant(uuid)` helper + direct column predicates (discovered during Phase 1.1 live staging verification)
6. `supabase/seed.sql` — singleton `workspace_settings` (`Asia/Kolkata`) + 3 empty teams (**Tech & Product**, **Business Development**, **Marketing**)

*(To also test the **upgrade path**, you may optionally pause after `0003` + `seed.sql` to verify tables exist, then apply `0004` cleanly and confirm zero errors.)*

### Verify After Migrations
- **Storage → Buckets → `workspace-attachments`:** confirm **Public = OFF**.
- **Database → Replication / Publications → `supabase_realtime`:** toggle ON: `tasks`, `task_comments`, `notifications`, `announcements`.
- **Tables count:** confirm **22 application tables** (original 21 + `attachment_upload_intents`), every single one showing **RLS Enabled**.

---

## Step 3 — Configure `.env.local` (Gitignored — Never Commit!)

Create `c:\Users\taras\Documents\veyra-workspace\.env.local` with:

```env
# --- Dedicated VEYRA Staging Supabase Project ---
NEXT_PUBLIC_SUPABASE_URL=https://<YOUR_STAGING_REF>.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=<YOUR_STAGING_ANON_KEY>
SUPABASE_SERVICE_ROLE_KEY=<YOUR_STAGING_SERVICE_ROLE_KEY>

# --- Local App & Isolated Demo ---
NEXT_PUBLIC_APP_URL=http://localhost:3000
NEXT_PUBLIC_DEMO_PREVIEW=true

# --- In-App Notifications Only (PD-02: No outbound emails) ---
APP_EMAIL_MODE=test
EMAIL_ALLOWLIST=

# --- Cron Secret (generate locally: node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))") ---
CRON_SECRET=<RANDOM_64_HEX_CHARS>

# --- Synthetic Staging Test Accounts (Used ONLY by tests/integration/live-rls-verify.mjs) ---
TEST_OWNER_EMAIL=owner-staging@veyra.invalid
TEST_OWNER_PASSWORD=<SYNTHETIC_PASSWORD>
TEST_HEAD_EMAIL=tech-head-staging@veyra.invalid
TEST_HEAD_PASSWORD=<SYNTHETIC_PASSWORD>
TEST_BD_HEAD_EMAIL=bd-head-staging@veyra.invalid
TEST_BD_HEAD_PASSWORD=<SYNTHETIC_PASSWORD>
TEST_MKT_HEAD_EMAIL=mkt-head-staging@veyra.invalid
TEST_MKT_HEAD_PASSWORD=<SYNTHETIC_PASSWORD>
TEST_MEMBER_EMAIL=tech-member-staging@veyra.invalid
TEST_MEMBER_PASSWORD=<SYNTHETIC_PASSWORD>
TEST_OTHER_TEAM_MEMBER_EMAIL=mkt-member-staging@veyra.invalid
TEST_OTHER_TEAM_MEMBER_PASSWORD=<SYNTHETIC_PASSWORD>
TEST_SUSPENDED_EMAIL=suspended-staging@veyra.invalid
TEST_SUSPENDED_PASSWORD=<SYNTHETIC_PASSWORD>
```

> **Note:** You do **NOT** need `RESEND_API_KEY` or `RESEND_FROM_EMAIL` (`PD-02` keeps notifications strictly in-app!).

---

## Step 4 — Bootstrap Synthetic Staging Owner & Test Accounts

1. Run the idempotent bootstrap script to create the staging **Workspace Owner**:
   ```bash
   node --env-file=.env.local --experimental-strip-types scripts/bootstrap-owner.ts --email="owner-staging@veyra.invalid" --name="Staging Owner"
   ```
   Open the printed recovery link (or set a synthetic password directly in Supabase Staging Auth Dashboard for automated testing).
2. Create the remaining synthetic test actors via **Supabase Auth Dashboard → Users → Add User** (with `Auto Confirm User` ON) and assign matching `profiles`, `workspace_members`, and `team_members` rows — **OR** invite them through **Settings** in the app (copying the one-time dev invite link displayed when `APP_EMAIL_MODE=test` & `EMAIL_ALLOWLIST=` is empty!).
   - `tech-head-staging@veyra.invalid` → `role='team_head'`, `tech-product` (`is_head=true`)
   - `bd-head-staging@veyra.invalid` → `role='team_head'`, `business-development` (`is_head=true`)
   - `mkt-head-staging@veyra.invalid` → `role='team_head'`, `marketing` (`is_head=true`)
   - `tech-member-staging@veyra.invalid` → `role='member'`, `tech-product` (`is_head=false`)
   - `mkt-member-staging@veyra.invalid` → `role='member'`, `marketing` (`is_head=false`)
   - `suspended-staging@veyra.invalid` → `role='member'`, `status='suspended'`, `tech-product`

---

## Step 5 — Run Executable Security Verification

Once `.env.local` and the staging migrations + synthetic accounts are ready, confirm and we will run:

```bash
node --env-file=.env.local tests/integration/live-rls-verify.mjs
```

Verified checks cover:
- Public sign-up disabled & unauthenticated lockdown
- Owner / 3 Dept Heads / Team Members / Cross-team member / Suspended member isolation
- Self-role escalation blocked & `audit_logs` read protection
- Cross-team task & announcement denial
- Meeting reassignment & post-demotion edit blocked (`TD-06a`)
- Task provenance & comment `author_id` immutability (`TD-06b/c`)
- Unauthorised attachment deletion returns 0 rows (`TD-02`)
- `attachment_upload_intents` RLS isolation (`TD-01`)
- Private `workspace-attachments` bucket & SVG rejection
- `invitations_head_teams_subset_chk` (`TD-15`)
- Notification `title` tampering guard
- Realtime subscription connectivity
- Concurrent `convert_action_item_to_task` RPC idempotency & invalid assignee guard (`NEW-03`)
- Cron `401` guard & double-run idempotency
