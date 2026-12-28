# VEYRA Workspace — Permanent Architecture & Project Decisions (`DECISIONS.md`)

Permanent decisions governing VEYRA Workspace across all phases.

---

## PD-01 — Docker-Free Workflow (No Containers)

- **Date:** 2026-12-28 (IST)
- **Status:** **PERMANENT / MANDATORY**
- **Decision:** Docker and container-based development are explicitly **out of scope** for VEYRA Workspace.
  - **Do NOT** install or require Docker, Docker Desktop, Docker Compose, Podman, or alternative container runtimes in any development, verification, CI, or deployment phase.
- **Approved Stack Instead:**
  - **Local database verification:** Standalone PostgreSQL (target `17.12` via isolated cluster on `127.0.0.1:55432` — separate data directory, DB user, database, and synthetic test data; never touching StarX Flow's `StarX-SXIE-Verify` WSL2 distro or databases).
  - **Full integration testing & production backend:** Supabase Cloud (`ap-south-1` / Mumbai recommended; GoTrue Auth, PostgREST, Private Storage, Realtime).
  - **Hosting & deployment:** Vercel.
- **Documentation & Recovery Rule:** Every development, testing, deployment, and recovery instruction must support a 100% Docker-free workflow. PostgreSQL-level local SQL/RLS verification must always be reported separately from full Supabase Cloud integration verification (Auth HTTP, Storage HTTP, Realtime).
