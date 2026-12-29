# VEYRA Workspace — Real Team Onboarding Guide (`TEAM_ONBOARDING_GUIDE.md`)

This guide walks the **Workspace Owner** through onboarding the real VEYRA team safely once the production environment and migration `0006` are confirmed.

> **Safety Rule:** Do **not** share passwords, API keys, or invitation links in public chats, logs, or Git. Share each one-time link privately with the exact recipient.

---

## 1. Pre-Onboarding Checklist

- [ ] Dedicated VEYRA Supabase project confirmed (separate from StarX Flow).
- [ ] Migrations `0001`–`0006` and `supabase/seed.sql` applied.
- [ ] Public sign-up disabled (`Allow new users to sign up = OFF`).
- [ ] Private `workspace-attachments` Storage bucket created (max 25 MB, public = OFF).
- [ ] Vercel `https://veyra-workspace.vercel.app/` connected to `main` with correct environment variables.
- [ ] All synthetic `@veyra.invalid` test users and test rows cleaned up (or a fresh production Supabase project created).
- [ ] `NEXT_PUBLIC_DEMO_PREVIEW` set to your preference (`true` to keep `/demo` public with fictional data, `false` to disable it).

---

## 2. Step 1 — Bootstrap the First Workspace Owner

Provide **only** your preferred Owner email and display name when running locally (never paste a password in chat):

```bash
npm run bootstrap:owner -- --email="owner@yourdomain.com" --name="Your Name"
```

After bootstrapping, sign in at `https://veyra-workspace.vercel.app/login` with your password (or use a recovery link generated from Supabase Auth Dashboard → Users → Send recovery / Copy link).

---

## 3. Step 2 — Configure Workspace Policies (`Settings`)

1. Open **Settings → Workspace Configuration**.
2. Confirm:
   - **Workspace Name:** `VEYRA Workspace`
   - **Timezone:** `Asia/Kolkata`
   - **Weekly Update Deadline:** Friday `18:00` IST (or your preferred cutoff)
   - **Allow editing updates after submit:** On / Off
   - **Invite Expiry:** `72` hours (recommended)

---

## 4. Step 3 — Invite Team Heads & Members (Manual One-Time Links)

Because outbound email delivery is intentionally disabled under `PD-02` (`APP_EMAIL_MODE=test`), **invitations use secure Owner-issued one-time links**:

1. Go to **Settings → Invite Team Member**.
2. Enter the recipient's email address.
3. Choose role:
   - **Team Head** — can create/assign tasks, manage goals/announcements, schedule department meetings, review department weekly updates, and convert meeting action items within their assigned department.
   - **Team Member** — can update status/progress/blocker reason on their own assigned tasks, comment, upload private attachments, and submit weekly updates.
   - **Workspace Owner** — full workspace administration (keep to 1–2 trusted founders).
4. Select the initial department (`Tech & Product`, `Business Development`, or `Marketing`) and check **Designate as Team Head** when inviting a head.
5. Click **Send invite**.
6. A **private one-time invitation link** appears once with a **Copy link** button.
7. Send that link privately to the recipient via your trusted team channel.
   - The link is single-use, SHA-256 hashed in the database, and expires automatically after the configured window.
   - If lost or sent to the wrong person, click **Revoke** next to the pending invite immediately.

---

## 5. Step 4 — Password Recovery (Without Outbound Email)

If an active team member forgets their password while `APP_EMAIL_MODE=test`:

1. Open **Settings → Members & Team Assignments**.
2. Click **Reset link** next to the member's name.
3. Copy the one-time recovery link and share it privately with that member.
4. They open the link and set a new password directly on `/forgot-password?mode=reset`.

*(No password or recovery link is ever recorded in `audit_logs`.)*

---

## 6. Step 5 — Initial Workspace Kickoff

1. **Content Accounts (`Content Calendar`):** Add your official VEYRA and founder accounts (manual posting only — no social media OAuth).
2. **Department Goals (`Teams`):** Each Team Head adds 2–3 quarterly goals for their department.
3. **First Real Tasks (`Task Board`):** Create real tasks with owners, deadlines, and priorities.
4. **Weekly Sync (`Meetings`):** Schedule the first weekly leadership sync and capture action items; convert approved action items straight into tracked tasks.
5. **Weekly Updates (`Weekly Updates`):** Remind the team of the Friday `18:00 IST` Done / Doing / Stuck submission cutoff.

---

## 7. Suspending or Reactivating a Member

- Open **Settings → Members & Team Assignments**.
- Change the member's status to **Suspended** (with confirmation dialog). They lose access to all workspace pages, API routes, Storage signed URLs, and cron reminders immediately.
- To restore access later, change their status back to **Active** — suspended members remain visible to Owners in Settings.
- *(Note: The database prevents suspending, removing, or downgrading the last active Workspace Owner.)*

---

## 8. Safe Cleanup of Synthetic Staging Data

Do **not** indiscriminately truncate tables. Only remove records belonging to the synthetic `@veyra.invalid` test accounts:
1. Delete synthetic rows created by `@veyra.invalid` test users (tasks, comments, attachments, meetings, content items, weekly updates, invitations, notifications).
2. Verify zero real records are affected.
3. Remove the 7 `@veyra.invalid` Auth users in Supabase Dashboard → Authentication → Users.
4. Re-check `SELECT count(*) FROM teams;` confirms the 3 real departments remain intact.
