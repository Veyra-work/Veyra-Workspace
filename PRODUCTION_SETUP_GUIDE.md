# VEYRA Workspace — Production Setup Guide (`PRODUCTION_SETUP_GUIDE.md`)

**Policy (`DECISIONS.md` `PD-01` & `PD-02`):** Supabase Cloud + Vercel + GitHub **only**. No Docker, WSL2, local PostgreSQL servers, Redis, external search engines, or unapproved email providers.

---

## 1. Environment Topology & Account Isolation

| Layer | Dedicated VEYRA Resource | Notes |
|---|---|---|
| **GitHub** | `https://github.com/Veyra-work/Veyra-Workspace` (Private) | Production deploys from `main` |
| **Supabase Cloud (Staging)** | `https://iikxkqtjupjmdvlypozy.supabase.co` (`ap-south-1`) | Migrations `0001`–`0005` + `seed.sql` applied; **migration `0006` ready to apply** |
| **Vercel (Dedicated)** | `https://veyra-workspace.vercel.app/` | Connected to `Veyra-work/Veyra-Workspace` `main` |
| **Original Prototype** | `https://veyra-prototype-sigma.vercel.app/` | **Separate project — DO NOT modify** |

> **CRITICAL — Account Separation Notice (Verified 2026-12-29):**
> - The local machine's `supabase` CLI is logged into a **personal** account containing unrelated projects (including StarX Flow). **Never** run `supabase db push` or `supabase link` from that session. Apply SQL migrations via the **dedicated VEYRA Supabase Dashboard SQL Editor** instead.
> - The local machine's `vercel` CLI is logged into a **personal** team (`tarasinghsikh1903-9152s-projects`). A duplicate project deployment (`veyra-workspace-woad.vercel.app`) was created earlier from CLI; **do not** confuse it with the dedicated `https://veyra-workspace.vercel.app/` project. The Owner may remove that duplicate project manually in their personal Vercel dashboard if desired.

---

## 2. Applying Forward Migration `0006`

Before promoting or testing archive/restore on live staging or production:

1. Open the **dedicated VEYRA Supabase project** (`iikxkqtjupjmdvlypozy` for staging).
2. Navigate to **SQL Editor → New query**.
3. Paste the full contents of `supabase/migrations/0006_final_completion.sql`.
4. Run the query and confirm zero errors.
5. Re-run `node --env-file=.env.local tests/integration/e2e-workflows-verify.mjs` to verify checks **`A9`–`A11`** (archive/restore + member block trigger) pass live.

### Staging → Production Recommendation
- For a small internal team launch, you may either:
  - **(Preferred)** Create a separate free-tier VEYRA production Supabase project when ready, run migrations `0001`–`0006` + `supabase/seed.sql`, disable public sign-up, create the private `workspace-attachments` bucket, bootstrap the real Owner, and point the dedicated Vercel project's Production env vars to it; **OR**
  - Promote the existing staging project **only after** cleanly removing all 7 synthetic `@veyra.invalid` test users and test rows, verifying zero remaining test records, and bootstrapping the real Owner identity.

---

## 3. Supabase Auth & Storage Configuration

1. **Auth → Providers → Email:** Enable Email/Password; keep **Allow new users to sign up = OFF** (`disable_signup: true`).
2. **Auth → URL Configuration:**
   - **Site URL:** `https://veyra-workspace.vercel.app`
   - **Redirect URLs:**
     - `https://veyra-workspace.vercel.app/api/auth/callback`
     - `https://veyra-workspace.vercel.app/api/auth/callback?next=/forgot-password%3Fmode%3Dreset`
     - `http://localhost:3000/api/auth/callback` *(local dev only)*
3. **Storage → Buckets:**
   - Bucket name: `workspace-attachments`
   - **Public bucket: OFF** (private only)
   - Max file size: `25 MB` (`26214400` bytes)
   - Allowed MIME types exclude `image/svg+xml`, `text/html`, and executables.
4. **Realtime:** Ensure `tasks` and `notifications` tables are enabled under **Database → Publications → supabase_realtime** for live authorized updates.

---

## 4. Required Vercel Environment Variables

Set on the **dedicated** `veyra-workspace` Vercel project:

| Variable | Scope | Value / Notes |
|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | Public | Dedicated VEYRA Supabase project URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Public | Dedicated VEYRA anon key |
| `NEXT_PUBLIC_APP_URL` | Public | `https://veyra-workspace.vercel.app` |
| `NEXT_PUBLIC_DEMO_PREVIEW` | Public | `true` (or `false` to disable `/demo/*` in production) |
| `SUPABASE_SERVICE_ROLE_KEY` | **Secret (Server-only)** | Dedicated VEYRA service role key — never expose to client |
| `CRON_SECRET` | **Secret (Server-only)** | High-entropy random string (`>= 32` chars) matching Vercel Cron |
| `APP_EMAIL_MODE` | Server-only | `test` *(under `PD-02`: keeps outbound email off & enables Owner-only manual invitation links)* |
| `EMAIL_ALLOWLIST` | Server-only | Empty `""` under `PD-02` |
| `RESEND_API_KEY` / `RESEND_FROM_EMAIL` | Server-only | Optional — leave unset until Owner approves enabling outbound email |

---

## 5. Automated Reminders & Orphaned Upload Cleanup (Cron)

- `vercel.json` defines:
  ```json
  {
    "crons": [{ "path": "/api/cron/reminders", "schedule": "0 3 * * *" }]
  }
  ```
- **Timing Note:** `0 3 * * *` UTC runs daily at **08:30 IST** (compatible with Vercel Hobby & Pro). On Vercel Hobby, cron runs once per day, so Friday `18:00 IST` missing-update alerts fire on Saturday `08:30 IST`. Upgrading to Vercel Pro allows hourly scheduling (`0 * * * *`) if tighter timing is ever wanted.
- The endpoint is protected by constant-time `Authorization: Bearer <CRON_SECRET>` verification and is fully **idempotent** (`dedupe_key` unique index).
- Every run performs 4 safe operations:
  1. Tasks due tomorrow (`Asia/Kolkata`, non-archived, active owners only)
  2. Overdue incomplete tasks (max once/day, non-archived, active owners only)
  3. Missing weekly updates (after configured deadline in `Asia/Kolkata`)
  4. `cleanupExpiredUploadIntents(50)` — safely removes expired/failed unreferenced Storage upload intents while **never** touching registered attachments.

---

## 6. Security & Scanning Limitations (Honest Notes)

- **File malware scanning:** No antivirus/ClamAV/cloud malware scanning service is configured under the Supabase Cloud + Vercel-only constraint (`PD-01`). Risk is mitigated via strict MIME allowlisting (SVG/HTML/executables blocked), 25 MB size cap, private bucket with 60-second signed URLs, canonical server-generated UUID paths, and RLS-verified downloads.
- **Email delivery (`PD-02`):** No external email provider is enabled by default. Invitations and password recovery use **Owner-generated, short-lived, one-time links** shown once in Settings (never stored plaintext in the database or audit logs).
