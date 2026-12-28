# VEYRA Workspace — Permanent Architecture & Project Decisions (`DECISIONS.md`)

Permanent decisions governing VEYRA Workspace across all phases.

---

## PD-01 — Cloud-Only Infrastructure (Supabase Cloud, Vercel & GitHub — No Local DB/Containers)

- **Date:** 2026-12-28 (IST) *(revised from standalone PostgreSQL proposal)*
- **Status:** **PERMANENT / MANDATORY**
- **Decision:** All VEYRA Workspace infrastructure uses **only**:
  - **Version Control:** GitHub (private repository `Veyra-work/Veyra-Workspace`)
  - **Backend, Auth, PostgreSQL, Storage & Realtime:** **Supabase Cloud** (separate dedicated staging & production projects — completely isolated from StarX Flow)
  - **Hosting & Deployment:** **Vercel**
- **Explicitly Out of Scope:**
  - **Do NOT** install or require Docker, Docker Desktop, Docker Compose, Podman, or container runtimes.
  - **Do NOT** install WSL2 distributions, standalone PostgreSQL servers, or additional local infrastructure.
- **Verification Model:**
  - **Local machine:** Node/Vitest unit & behavioral tests, `typecheck`, `lint`, `next build`, isolated `/demo` browser verification.
  - **Dedicated Supabase Cloud Staging:** Executable PostgreSQL migrations (`0001`–`0004` + `seed.sql`), live RLS/RBAC matrix (`npm run test:live-rls`), private Storage, Auth, Realtime, and concurrent RPC tests using **synthetic test data only**.

---

## PD-02 — In-App Notifications Initially (No Additional Email Providers)

- **Date:** 2026-12-28 (IST)
- **Status:** **PERMANENT (Until Explicitly Approved Otherwise)**
- **Decision:** Use **in-app notifications** initially across staging and early verification.
  - Keep `APP_EMAIL_MODE=test` and `EMAIL_ALLOWLIST=` (empty) so zero outbound emails are sent.
  - Do **not** introduce additional email providers, external schedulers, or third-party infrastructure without explicit owner approval.
