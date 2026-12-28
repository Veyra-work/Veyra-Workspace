# VEYRA Workspace

Premium 3D, invitation-only internal team management platform for VEYRA's founding team.

> **Brand rule:** Always displays and announces as **VEYRA** (never `EYRA`).  
> **Default timezone:** `Asia/Kolkata` (configurable inside Workspace Settings).  
> **Public registration:** Disabled at both Supabase Auth and application layers.

## Stack

- **Frontend:** Next.js 16 (App Router, Turbopack, `proxy.ts`), React 19, TypeScript strict (`noUncheckedIndexedAccess`), Tailwind CSS v4, customised shadcn/ui primitives, Lucide icons, React Hook Form, Zod v4
- **3D & Motion:** Three.js, React Three Fiber v9, Drei v10, GSAP, Motion (`motion/react`) — all 3D lazy-loaded & 100% WebGL-optional
- **Backend:** Supabase PostgreSQL (RLS + field-guard triggers + atomic RPCs), Supabase Auth, Private Storage (signed URLs), Supabase Realtime
- **Drag-and-Drop & Alerts:** `@dnd-kit/core` + `@dnd-kit/sortable`, Resend (with `EMAIL_ALLOWLIST` dev safety guard), Vercel Cron (`CRON_SECRET`)

## Local Setup

1. **Install dependencies:**
   ```bash
   npm install
   ```
2. **Configure environment variables:**
   Copy `.env.example` to `.env.local` and fill in your real Supabase, Resend, and `CRON_SECRET` values. **Never commit `.env.local`.**
   - Keep `APP_EMAIL_MODE=test` and set `EMAIL_ALLOWLIST=you@yourdomain.com` during development so emails only go to explicitly approved test recipients.
3. **Apply Supabase database migrations & structural seed:**
   - Run `supabase/migrations/0001_init_schema.sql`
   - Run `supabase/migrations/0002_rls_and_triggers.sql`
   - Run `supabase/migrations/0003_rpcs.sql`
   - Run `supabase/seed.sql` *(creates `workspace_settings` singleton with `Asia/Kolkata` and 3 empty initial teams: **Tech & Product**, **Business Development**, **Marketing** — zero fake members or fake metrics)*
   - Ensure **Allow new users to sign up** is **OFF** in Supabase Auth (`enable_signup = false` in `supabase/config.toml`).
4. **Bootstrap the first Workspace Owner (one-time, idempotent):**
   ```bash
   node --env-file=.env.local --experimental-strip-types scripts/bootstrap-owner.ts --email="owner@yourdomain.com" --name="Your Name"
   ```
   Open the printed one-time recovery link to set your password and sign in.
5. **Run locally:**
   ```bash
   npm run dev
   ```

## Scripts

| Command | Description |
|---|---|
| `npm run dev` | Start Next.js development server |
| `npm run typecheck` | Run strict TypeScript checking (`tsc --noEmit`) |
| `npm run lint` | Run ESLint across the repository |
| `npm run test` | Run Vitest unit & static SQL security tests |
| `npm run test:live-rls` | Run live Supabase RLS/RBAC checks (requires authorized test account env vars) |
| `npm run build` | Production build verification |
| `npm run assets:normal-map` | Regenerate `public/glass/veyra_squircle_normal_128.png` |

## Deployment Readiness Notes

- **Do not commit `.env.local` or expose `SUPABASE_SERVICE_ROLE_KEY`.**
- **Vercel Cron:** `vercel.json` schedules `/api/cron/reminders` hourly (`0 * * * *`). Note that Vercel Hobby limits cron jobs to once per day — use Vercel Pro for hourly reminders, adjust the schedule to daily (`0 3 * * *` ≈ 08:30 IST), or trigger `/api/cron/reminders` from Supabase `pg_cron` with `Authorization: Bearer $CRON_SECRET`.
- **Email Safety:** Leave `APP_EMAIL_MODE=test` with `EMAIL_ALLOWLIST` populated until domain verification in Resend and owner sign-off to enable `production`.
- **3D Assets:** Current scenes render with 100% original procedural Three.js PBR geometry and `public/glass/veyra_squircle_normal_128.png` (zero external runtime hotlinks). Optional CC BY 4.0 GLBs and CC0 HDRI/metal maps remain catalogued in `3D_ASSET_MANIFEST.md`.

## Documentation Map

- `DEPLOYMENT_GUIDE.md` *(step-by-step Supabase, Resend, Vercel, Cron & Rollback guide)*
- `REQUIREMENTS.md` · `REFERENCE_ANALYSIS.md` · `CREATIVE_DIRECTION.md` · `DESIGN_SYSTEM.md`
- `3D_SCENE_ARCHITECTURE.md` · `3D_ASSET_MANIFEST.md` · `MOTION_CHOREOGRAPHY.md`
- `ARCHITECTURE.md` · `DATABASE_SCHEMA.md` · `RBAC_MATRIX.md`
- `IMPLEMENTATION_PLAN.md` · `ACCEPTANCE_CRITERIA.md` · `PROJECT_STATUS.md` · `RECOVERY_STATE.md`
