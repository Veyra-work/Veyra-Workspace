# VEYRA Workspace — Project Status (`PROJECT_STATUS.md`)

**Last Updated:** 2026-12-29 (IST)  
**Active Stage:** **Phase 1.1 Verified & Pushed — Blocked Before Merge-to-`main` (Vercel Staging Unverified)**  
**Branch:** `feat/phase-1-security-hardening` (pushed to private `origin/feat/phase-1-security-hardening`; **NOT merged into `main`**)  
**Rollback Baseline:** `main` / tag `v0.1.0-handover-baseline` (`5cc940345127df53e4b53cc37a5e1cfa2dcbc81f`)  
**Next Tag (Pending Vercel Verification):** `v0.2.0-security-hardened` *(not yet created)*  
**Infrastructure Policy (`DECISIONS.md` `PD-01` & `PD-02`):** **Supabase Cloud + Vercel + GitHub only** (zero Docker, WSL2, or local PostgreSQL installs). **In-app notifications initially** (`APP_EMAIL_MODE=test`, `EMAIL_ALLOWLIST=` empty).  
**Live Public Prototype:** `https://veyra-prototype-sigma.vercel.app/` (untouched)  
**Supabase Staging Connected?** **Yes** (`https://iikxkqtjupjmdvlypozy.supabase.co`, `ap-south-1`, migrations `0001`–`0005` + `seed.sql` applied, `disable_signup: true`, private `workspace-attachments` bucket)  
**Vercel Staging Verified?** **NO — BLOCKER** (local `vercel` CLI is signed in only to personal account `tarasinghsikh1903-9152`, where no `veyra-workspace` project exists and no `.vercel/project.json` link is present; cannot confirm which Supabase project the connected Vercel environment targets)  
**Production Emails Enabled?** **No**

---

## Status Summary

- ✅ **Phase 0 Complete:** Clean handover baseline committed, tagged (`v0.1.0-handover-baseline`), and pushed to private `Veyra-work/Veyra-Workspace`.
- ✅ **Phase 1 Code/SQL Hardening Complete (`42/42` tests):** All 25 findings addressed in code/SQL (`TD-08` daily cron intentionally deferred to Phase 5), `typecheck` (`0`), `lint` (`0`), `build` (`0`, `27` routes), `7/7` smoke test checks passed.
- ✅ **Phase 1.1 Live Supabase Cloud Staging Verification Complete:**
  - `tests/integration/live-rls-verify.mjs`: **`36/36` passed, `0` failed**
  - Migration `0005` strict isolation & `INSERT ... RETURNING` check: **`11/11` passed, `0` failed** (confirms zero broadened access and stricter `is_active_member()` guard)
  - Fresh `npm run build` after `0005`: **exit `0`** (`27` routes)
  - Committed & pushed to `origin/feat/phase-1-security-hardening`.
- ⛔ **Merge Gate Blocked (Step 5):** Stopped before merging into `main` or creating `v0.2.0-security-hardened` because the connected Vercel project's `NEXT_PUBLIC_SUPABASE_URL` cannot be verified from this workstation.

## Key Documents
- `DECISIONS.md` (`PD-01` Cloud-Only Infrastructure, `PD-02` In-App Notifications Initially)
- `docs/phase-1-security/SUPABASE_STAGING_SETUP.md`
- `PHASE_1_SECURITY_CLOSURE_REPORT.md` · `PHASE_1_TEST_REPORT.md` · `PHASE_1_REMAINING_RISKS.md`
