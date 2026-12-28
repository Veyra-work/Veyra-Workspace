# VEYRA Workspace — Beginner-Friendly Deployment & Release Guide (`DEPLOYMENT_GUIDE.md`)

> **Safety Rule:** Never paste secret keys (`SUPABASE_SERVICE_ROLE_KEY`, `RESEND_API_KEY`, `CRON_SECRET`) into chat, commits, or screenshots. Store them exclusively inside `.env.local` (local dev) and Vercel encrypted Environment Variables (hosting).

---

## 1. Prerequisites Checklist

Before going live, create accounts (if you don't already have them) for:
1. **GitHub** (private repository recommended for internal tool source code)
2. **Supabase** (PostgreSQL + Auth + Storage + Realtime)
3. **Resend** (transactional & reminder email delivery with a verified domain)
4. **Vercel** (Next.js hosting & optional Cron)

---

## 2. Step-by-Step Supabase Setup

1. Create a new Supabase project in the region closest to your team (e.g., **Mumbai `ap-south-1`** for `Asia/Kolkata`).
2. **Disable Public Sign-Ups immediately:**
   - Go to **Authentication → Providers / Sign In → Email**.
   - Turn **OFF** `Allow new users to sign up` (mirrors `enable_signup = false` in `supabase/config.toml`).
3. **Run Database Migrations in exact order** (via Supabase **SQL Editor** or `supabase db push`):
   1. `supabase/migrations/0001_init_schema.sql`
   2. `supabase/migrations/0002_rls_and_triggers.sql`
   3. `supabase/migrations/0003_rpcs.sql`
   4. `supabase/seed.sql` *(creates `Asia/Kolkata` settings + 3 empty teams: Tech & Product, Business Development, Marketing)*
4. **Verify Storage Privacy:**
   - Go to **Storage → Buckets → `workspace-attachments`** and confirm **Public** is **OFF**.
5. **Enable Realtime Replication** (for instant Kanban & notification updates):
   - Go to **Database → Replication / Publications → `supabase_realtime`** and toggle ON: `tasks`, `task_comments`, `notifications`, `announcements`.
6. **Copy Supabase Credentials into `.env.local`** (Project Settings → API):
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - `SUPABASE_SERVICE_ROLE_KEY` *(server-only — NEVER prefix with `NEXT_PUBLIC_`)*

---

## 3. Step-by-Step Resend Setup (Safe Test Mode First)

1. Verify your sending domain in **Resend → Domains** (add the DNS TXT/DKIM records).
2. Create a sending-only API key in **Resend → API Keys**.
3. Put these in `.env.local`:
   ```env
   RESEND_API_KEY=<your-resend-key>
   RESEND_FROM_EMAIL="VEYRA Workspace <workspace@your-verified-domain.com>"
   APP_EMAIL_MODE=test
   EMAIL_ALLOWLIST=your-test-email@yourdomain.com
   ```
   > Leave `APP_EMAIL_MODE=test` until all staging tests pass and you explicitly authorise production emails.

---

## 4. Bootstrap Initial Workspace Owner & Test Accounts

1. Generate a strong `CRON_SECRET` locally:
   ```bash
   node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"
   ```
   Save it as `CRON_SECRET` in `.env.local`.
2. Run the idempotent one-time Owner bootstrap script:
   ```bash
   node --env-file=.env.local --experimental-strip-types scripts/bootstrap-owner.ts --email="you@yourdomain.com" --name="Your Full Name"
   ```
3. Open the printed one-time recovery link to set your password and sign in to `/`.
4. Inside **Settings → Invite Team Member**, invite your staging test accounts (`Team Head`, `Team Member`, and optionally suspend one test account for suspension verification).

---

## 5. Run Live Verification Against Staging

Once `.env.local` and your test accounts are ready, run:

```bash
node --env-file=.env.local tests/integration/live-rls-verify.mjs
```

Verify every line prints `PASS:` (public sign-up disabled, unauth lockdown, role escalation blocked, cross-team isolation, blocked mandatory reason, Realtime subscribed, private Storage + SVG rejection, concurrent action-item conversion = 1 task, cron `401` + idempotent double-run zero duplicates).

Then test the authenticated UI at `http://localhost:3000` (or staging URL) across `320, 360, 390, 414, 768, 1024, 1366, 1440, 1920` px covering:
- `/` (Dashboard S2 3D Pulse & real DB metrics)
- `/tasks` & `/tasks/[id]` (`dnd-kit` drag-and-drop, List View, Realtime 2-tab sync, private attachment upload/preview/download/delete, blocker escalation)
- `/teams` (S3 3D Constellation + Grid toggle) & `/teams/[slug]`
- `/content` (Month/Week/List, Official & Founder accounts, manual stage changes)
- `/updates` (`Done`/`Doing`/`Stuck`, draft/submit/review, missing badges)
- `/meetings` & `/meetings/[id]` (action-item conversion link)
- `/notifications` (mark read / mark all read)
- `/settings` (roles, team assignments, workspace policy, audit logs, 3D Credits)

---

## 6. Vercel Deployment Preparation & Cron Compatibility

1. Initialize Git & push to a **private** repository (confirm `.env.local` is NOT tracked):
   ```bash
   git init
   git status
   ```
2. Import the repository into **Vercel** (Framework: **Next.js**).
3. Add every variable from `.env.example` in **Vercel → Settings → Environment Variables** (`NEXT_PUBLIC_APP_URL` set to your Vercel HTTPS URL, **keep `APP_EMAIL_MODE=test` first**!).
4. **CRITICAL — Vercel Cron Plan Check:**
   - [vercel.json](file:///c:/veyra%20project%201/vercel.json) currently uses `"schedule": "0 * * * *"` (**hourly**).
   - **Vercel Pro** supports hourly cron natively.
   - **Vercel Hobby** limits cron jobs to **once per day** and rejects hourly schedules at deploy time! On Hobby, either:
     - Change `vercel.json` to `"0 3 * * *"` (once daily ≈ `08:30 IST`), **OR**
     - Remove `crons` from `vercel.json` and call `GET https://<your-domain>/api/cron/reminders` with `Authorization: Bearer <CRON_SECRET>` using **Supabase `pg_cron` + `pg_net`**.
5. Set Supabase **Authentication → URL Configuration**:
   - Site URL: `https://<your-domain>`
   - Redirect URL: `https://<your-domain>/api/auth/callback`
6. After explicit owner sign-off and verified Resend DNS, switch `APP_EMAIL_MODE` to `production`.

---

## 7. Rollback & Incident Procedures

| Scenario | Rollback Action |
|---|---|
| **Bad application deployment** | In **Vercel → Deployments**, open the last known healthy deployment → click `⋯` → **Promote to Production** (instant zero-rebuild rollback). |
| **Unwanted email burst** | Immediately set `APP_EMAIL_MODE=test` and clear `EMAIL_ALLOWLIST` in Vercel Env Vars, then redeploy; or toggle **Email Reminders** OFF inside **Settings → Workspace Configuration**. |
| **Compromised member account** | In **Settings → Members**, switch member status to **Suspended** (RLS + `proxy.ts` immediately revoke access on next request). Rotate `auth` sessions in Supabase Dashboard if needed. |
| **Compromised secret key** | Rotate `SUPABASE_SERVICE_ROLE_KEY`, `RESEND_API_KEY`, or `CRON_SECRET` in the provider dashboard, update Vercel Env Vars, and redeploy. |
| **Database migration rollback** | Before running future migrations, take a Supabase backup/PITR snapshot. Note `0001`–`0003` are additive initial schema files; on a clean staging reset, revert by restoring the pre-migration snapshot rather than dropping live production tables manually. |
