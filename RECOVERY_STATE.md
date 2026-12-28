# VEYRA Workspace — Recovery State (`RECOVERY_STATE.md`)

**Timestamp:** `2026-12-28T22:35+05:30` (IST)  
**Active Project Root:** `c:\Users\taras\Documents\veyra-workspace`  
**Branch:** `feat/phase-1-security-hardening` *(pushed through `0b8d77b`; latest cloud-only prep commit local)*  
**Rollback Baseline:** `main` / tag `v0.1.0-handover-baseline` (`5cc940345127df53e4b53cc37a5e1cfa2dcbc81f`)  
**Permanent Infrastructure (`DECISIONS.md`):** Supabase Cloud + Vercel + GitHub only (`PD-01`); In-app notifications initially (`PD-02`). **Zero local Docker/WSL2/PostgreSQL installs.**

---

## Exact Approval / Configuration Gate
Paused at **Supabase Cloud Staging Configuration Gate** (`docs/phase-1-security/SUPABASE_STAGING_SETUP.md`):
1. Owner creates a dedicated **empty Supabase Cloud staging project** (e.g., `veyra-workspace-staging`, Mumbai `ap-south-1`, completely separate from StarX Flow).
2. Disable public sign-ups (`Allow new users to sign up` = OFF).
3. Run migrations in exact order: `0001_init_schema.sql` → `0002_rls_and_triggers.sql` → `0003_rpcs.sql` → `0004_phase1_security_hardening.sql` → `seed.sql`.
4. Populate gitignored `.env.local` with staging credentials + synthetic test accounts (`APP_EMAIL_MODE=test`, `EMAIL_ALLOWLIST=` empty).
5. Notify agent to run `node --env-file=.env.local tests/integration/live-rls-verify.mjs` and complete Phase 1.1 verification.
