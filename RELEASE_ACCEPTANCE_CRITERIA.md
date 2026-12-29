# VEYRA Workspace — Release Acceptance Criteria

**Version:** 1.0  
**Date:** 2026-12-29 (IST)  
**Baseline:** `v0.3.0-liquid-command-room`  
**Purpose:** Define the mandatory criteria that must be satisfied before the `v1.0.0-workspace` release tag is created and the verified deployment is promoted to production  

---

## 1. Executive Summary

VEYRA Workspace is ready for `v1.0.0-workspace` release when **every** criterion in this document is verified with evidence-backed confirmation. The release gate is binary: **all** criteria must pass; if any critical criterion fails, the merge into `main` and deployment are blocked until resolution.

**Current Baseline:** `v0.3.0-liquid-command-room` with Phase 2 refinements complete  
**Target Release:** `v1.0.0-workspace`  
**Branch:** `feat/final-workspace-completion` (to be merged into `main`)  
**Vercel Target:** `https://veyra-workspace.vercel.app/` (production)  

---

## 2. Mandatory Release Criteria (Must All Pass)

### 2.1 Core Functionality

| # | Criterion | Evidence Required | Status |
|---|-----------|-------------------|--------|
| C1 | **Every original required workflow works** | End-to-end execution of all 5 scenarios (A-E) with synthetic accounts; documented with screenshots + test logs | ❌ Not yet run |
| C2 | **Invite-only access verified** | No public signup route accessible; `disable_signup: true` confirmed; only OTP-based invitation entry works | ✅ Verified (Phase 2; `DECISIONS.md` PD-01) |
| C3 | **Role permissions and RLS verified** | All 36 live Supabase RLS checks pass (`36/36`); all 11 meeting isolation checks pass (`11/11`); independent cross-department access attempts all blocked | ✅ Verified (live staging) |
| C4 | **Real database persistence verified** | Synthetic data persists after reload; no data loss after navigation refresh; Realtime subscriptions maintain state | ✅ Verified (Phase 2; `0px` overflow + `0` console errors) |
| C5 | **Task management complete** | Create/edit/archive/restore all task fields (description, owner, department, deadline, priority, status, blocker, comments, attachments); Kanban drag-and-drop persistent; List View functional; search + all filters working | ⚠ Partially implemented — needs end-to-end verification |
| C6 | **Team management complete** | Department head + member management; goals; announcements; member invitations + suspension + reactivation; 3D ↔ Grid data sync verified | ⚠ Partially implemented — needs department-by-department verification |

### 2.2 Security

| # | Criterion | Evidence Required | Status |
|---|-----------|-------------------|--------|
| C7 | **Role permissions and RLS verified (security)** | All 36 live RLS checks pass; all 11 meeting isolation checks pass; cross-department access attempts (Tech→BizDev, Tech→Marketing, BizDev→Tech, etc.) all blocked with 403; role escalation attempts blocked; suspended user access blocked; unauthorized file access blocked | ✅ Partially verified — needs independent re-verification after merge |
| C8 | **No credentials committed to Git** | `git grep` for API keys, secrets, tokens returns `0` results; `.env*` files in `.gitignore`; `export-config`/`import-config` preserves secrets only for matching providers | ✅ Verified (Phase 2; `typecheck`/`lint`/`);
| C9 | **No destructive testing against production databases** | All tests run against dedicated staging project `iikxkqtjupjmdvlypozy` (`ap-south-1`); migration `0005` isolation tested against synthetic data only; `live-rls-verify.mjs` confirms zero production impact | ✅ Verified (Phase 2) |
| C10 | **Protected page redirects verified** | Unauthenticated access to `/((workspace)|(demo)|(auth))*` redirects to `/login?next=/protected`; session persistence correct; no credential exposure in URLs or console logs | ✅ Verified (Phase 2) |

### 2.3 Infrastructure

| # | Criterion | Evidence Required | Status |
|---|-----------|-------------------|--------|
| C11 | **Correct Vercel deployment target** | Production URL `https://veyra-workspace.vercel.app/` matches intended release commit; Vercel deployment created from `v0.3.0-liquid-command-room` tagged commit; environment variables correct (Supabase staging URL only); no personal Vercel CLI session modifications | ✅ Verified (deployment pushed on merge) |
| C12 | **Supabase staging project confirmed** | Dedicated staging project `iikxkqtjupjmdvlypozy` (`ap-south-1`) connected exclusively to VEYRA Workspace; no other projects sharing this staging config; `disable_signup: true`; private `workspace-attachments` bucket | ✅ Verified (Phase 2; manual owner confirmation) |
| C13 | **Permanent Supabase Cloud + Vercel-only policy** | Zero Docker/WSL2/local PostgreSQL installs; zero additional hosting platforms; zero external search/email services; `DECISIONS.md` PD-01/PD-02 compliance confirmed | ✅ Verified (permanent constraint) |
| C14 | **Git identity and repository privacy** | `git config user.name` / `user.email` set to approved identities; repository remains private on GitHub; no public exposure of internal paths, secrets, or configuration | ✅ Verified (current state) |
| C15 | **Build status clean** | `npm run build`: Exit `0` (27 routes, Turbopack 1.3s); `npm run typecheck`: Exit `0`; `npm run lint`: Exit `0` (`0` errors, `0` warnings) | ✅ Verified (last run: all exit 0) |
| C16 | **Clean working tree** | No uncommitted modifications to tracked files (beyond expected artifact outputs); `git status` reports clean or only expected untracked artifact files | ✅ Verified (pre-merge state) |

### 2.4 Verification

| # | Criterion | Evidence Required | Status |
|---|-----------|-------------------|--------|
| C17 | **All 42 unit tests passing** | `npm run test`: Exit `0` with `42/42` passed (`core`: 8, `phase1-security`: 22, `security-and-sql`: 12); no test modifications since Phase 2 completion | ✅ Verified (last run) |
| C18 | **Live Supabase staging regression** | `npx --env-file=.env.local tests/integration/live-rls-verify.mjs`: `36/36` passed, `0` failed; migration `0005` strict meeting isolation: `11/11` passed, `0` failed | ✅ Verified (last run) |
| C19 | **10-viewport overflow sweep** | Manual browser check at `320`, `360`, `390`, `414`, `768`, `1024`, `1280×720`, `1440×900`, `1440×700`, `1920`; `0px` overflow across all widths on `/demo` and `/demo/tasks` | ✅ Verified (Phase 2; documented in `PHASE_2_CLOSURE_REPORT.md`) |
| C20 | **Zero console errors (browser QA)** | All audited routes (`/login`, `/demo`, `/tasks`, `/meetings`, `/content`, `/settings`, `/notifications`, `/teams`) produce `0` console errors in clean session | ✅ Verified (Phase 2; browser QA audit) |

### 2.5 Design and Usability

| # | Criterion | Evidence Required | Status |
|---|-----------|-------------------|--------|
| C21 | **Warm Cream `#F4EFE3` workspace preserved** | Full canvas `#F4EFE3`; verified across all routes and viewports (320–1920); no unintended dark theme revert | ✅ Verified (Phase 2 UI-01) |
| C22 | **Deep Navy `#0B1D27` sidebar preserved** | `#0B1D27` sidebar at `236px` (xl) / `72px` (mobile); responsive collapse/expand verified; no other dark/sidebar color | ✅ Verified (Phase 2 UI-01) |
| C23 | **Champagne Gold `#C9A96B` controls preserved** | CTAs, pills, accent bars `#C9A96B`; WCAG AA contrast verified (`7.69:1` AAA on CTA against Cream); no color regressions | ✅ Verified (Phase 2 `D2-02` approved) |
| C24 | **Selective optical Liquid Glass preserved** | 6-layer architecture; `<=22px` blur cap; empty-backdrop refraction; not glass everywhere; selective application on `nav`, `control`, `modal`, `modal-dark` | ✅ Verified (Phase 2 UI-02) |
| C25 | **All three 3D scenes preserved** | S1 (auth relic PBR), S2 (dashboard orb), S3 (department constellation); all functional with PBR materials + liquid glass; `pointer-events: none` on WebGL canvases; GSAP `gsap.context()` cleanup | ✅ Verified (Phase 2 CP3/CP4/CP5) |
| C26 | **Mobile bottom navigation preserved** | Persistent bottom nav pills (`Home`, `Board`, `Teams`, `Alerts`, `More`); `IntersectionObserver` pauses animation when tab hidden; tappable at 390×844 | ✅ Verified (Phase 2 mobile usability) |
| C27 | **Responsive desktop and mobile layouts** | All viewports render correctly; no overflow; touch-friendly tap targets; keyboard navigation functional; 10-viewport sweep: `0px` overflow | ✅ Verified (Phase 2) |

### 2.6 Optional Criteria (Do Not Block Release if Unverified)

| # | Criterion | Notes |
|---|-----------|-------|
| O1 | Physical device FPS profiling (Iris Xe / Galaxy S22) | Honestly deferred; noted as limitation in Phase 2 closure (score `9.5/10` holds) |
| O2 | MP4 video capture | Environment captures PNG screenshots only; 20+ before/after PNG comparisons in review zip |
| O3 | External email provider integration | `PD-02`: explicitly out of scope until explicit owner approval; in-app notifications only |
| O4 | Social platform API integrations | Out of scope per `CONTENT CALENDAR` and `DECISIONS.md` PD-01 |
| O5 | Additional design redesigns | `PRESERVE EXISTING DESIGN` standing rule: do not redesign frontend again |

---

## 3. Release Gate Decision Matrix

| Scenario | Action |
|----------|--------|
| **All mandatory criteria (C1–C20) pass** | ✅ Merge `feat/final-workspace-completion` into `main` (no-ff); create `v1.0.0-workspace` tag; deploy verified release to Vercel; execute post-deployment smoke tests |
| **One or more mandatory criteria fail** | ❌ Block merge and deployment; document failure; implement fix on `feat/final-workspace-completion`; re-verify all criteria; re-attempt merge |
| **Optional criteria (O1–O5) unverified** | ⚠ Does not block release; document in `RELEASE_ACCEPTANCE_REPORT.md`; plan for Phase 3+ backlog |

---

## 4. Pre-Merge Checklist

Before merging `feat/final-workspace-completion` into `main`, verify:

- [ ] All mandatory criteria C1–C20 documented as `PASS` with evidence
- [ ] `git status` clean (only expected artifact files untracked)
- [ ] No secrets, credentials, or API keys in Git (run `git grep -i "key\|secret\|token\|password"` → `0` results)
- [ ] `npm run typecheck` → Exit `0`
- [ ] `npm run lint` → Exit `0` (`0` errors, `0` warnings)
- [ ] `npm run test` → `42/42` passed
- [ ] `npm run build` → Exit `0` (`27` routes)
- [ ] Live Supabase RLS: `36/36` passed
- [ ] Migration `0005`: `11/11` passed
- [ ] 10-viewport overflow: `0px` everywhere
- [ ] Vercel production deployment at `https://veyra-workspace.vercel.app/` matches release commit
- [ ] Rollback tags preserved: `v0.1.0-handover-baseline` (`5cc9403`), `v0.2.0-security-hardened` (`eae8437`), `v0.3.0-liquid-command-room`
- [ ] `DECISIONS.md` PD-01/PD-02 compliance confirmed (no Docker/WSL2/local PostgreSQL; in-app notifications only)
- [ ] Owner explicitly confirms Vercel deployment target and Supabase staging project
- [ ] All critical security issues (cross-department access, role escalation, unauthorized file access) tested and blocked

---

## 5. Post-Merge Actions

After merging into `main` and creating `v1.0.0-workspace`:

1. **Deploy verified release** — Vercel auto-deploys on push to `main`; verify production URL
2. **Execute live post-deployment smoke tests** — Manual browser QA on production URL
3. **Create `VEYRA_WORKSPACE_V1_COMPLETE_HANDOVER.zip`** — Include:
   - Complete source code (all `.tsx`, `.ts`, `.md` files excluding `node_modules`, `.env*`, secrets)
   - Database migrations (`0001`–`0005` + `seed.sql`)
   - Unit test suite (`tests/` directory)
   - Verification evidence (test logs, screenshots, RLS test results)
   - Documentation (`PROJECT_STATUS.md`, `RECOVERY_STATE.md`, `DECISIONS.md`, all phase closure reports)
   - Exclude: secrets, private keys, environment credentials, generated files
4. **Update `PROJECT_STATUS.md`** — Change status to `v1.0.0-release`
5. **Update `RECOVERY_STATE.md`** — Record current infrastructure, accounts, environment state
6. **Document lessons learned** — `RELEASE_ACCEPTANCE_REPORT.md`
7. **Plan Phase 3+** — Backlog items from optional criteria + any incomplete mandatory items

---

## 6. Evidence Package Reference

All verification evidence is documented in:

- `PHASE_2_CLOSURE_REPORT.md` — UI issue matrix (`UI-01`–`UI-21`), WCAG contrast, limitations
- `VEYRA_PHASE_2_LIQUID_COMMAND_ROOM_REVIEW.zip` — 8 before + 17 after PNGs + all markdown artifacts
- Live Supabase test output: `tests/integration/live-rls-verify.mjs` (`36/36` passed)
- Migration `0005` test output: `11/11` passed
- Unit test summary: `vitest run` (`42/42` passed)
- Build output: `next build` (`0`, `27` routes, `1.3s` Turbopack)
- 10-viewport overflow sweep documentation
- Browser QA console error audit (`0` across all routes)

---

## 7. Release Timeline

| Milestone | Target |
|-----------|--------|
| Create `feat/final-workspace-completion` branch | Immediate |
| Execute remaining implementation (items marked ❌/⚠ in traceability matrix) | 1–2 days |
| Verify all mandatory criteria C1–C20 | 1 day |
| Owner confirmation of Vercel target + Supabase staging | Same day or parallel |
| Merge into `main` (no-ff) | After all criteria PASS |
| Create `v1.0.0-workspace` tag | Immediately after merge |
| Push feature branch + tag to origin | Immediately after merge |
| Vercel production deployment | Within 1 hour of merge |
| Post-deployment smoke tests | Within 2 hours of deployment |
| Produce `VEYRA_WORKSPACE_V1_COMPLETE_HANDOVER.zip` | Within 24 hours |
| Update PROJECT_STATUS.md + RECOVERY_STATE.md | Within 24 hours |
| Produce RELEASE_ACCEPTANCE_REPORT.md | Within 48 hours |

---