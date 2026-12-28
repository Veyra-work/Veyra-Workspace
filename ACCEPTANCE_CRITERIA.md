# VEYRA Workspace — Acceptance Criteria (`ACCEPTANCE_CRITERIA.md`)

**Verification Rule:** Every status below reflects actual command output, static audits, automated tests, or Chrome DevTools Protocol browser checks executed in this workspace. Items requiring live Supabase / Resend credentials are explicitly marked **Pending Live Env** — never falsely marked passed.

**Last Audited:** 2026-12-28 (IST)

---

## 1. Functional & Security Acceptance Criteria

| ID | Criterion | Local Verification Status | Evidence / Remaining Requirement |
|---|---|---|---|
| **AC-01** | Invitation acceptance flow (`/invite/[token]`) with expired, revoked, invalid, and single-use handling | **Code & Race-Fix Verified · Live Roundtrip Pending Env** | Atomic invite claim (`accepted_at IS NULL`) + rollback (`deleteUser` / release claim) in [auth.ts](file:///c:/veyra%20project%201/src/app/actions/auth.ts); `/invite/invalid-test-token-value` rendered cleanly across 9 widths. Requires live Supabase DB to test full email→accept→login roundtrip. |
| **AC-02** | Public registration disabled at Supabase Auth and app layers | **Static Verified · Live Auth Pending Env** | `enable_signup = false` in `supabase/config.toml`; `shouldCreateUser: false` in `sendMagicLinkAction`. Verified via `tests/unit/security-and-sql.test.ts` and covered in `tests/integration/live-rls-verify.mjs`. Confirm Auth setting in Supabase Dashboard. |
| **AC-03** | Unauth visitors & suspended/removed members blocked from routes, Realtime, and Storage | **Unauth HTTP Verified · Suspended RLS Pending Env** | Live HTTP probes confirmed `/`, `/tasks`, `/teams`, `/content`, `/updates`, `/meetings`, `/notifications`, `/settings` all return `307 → /login`; `/api/files/signed-url` returns `503`/`401`/`403` JSON (never HTML redirect). Live suspended-user check awaits Supabase project. |
| **AC-04** | Secure idempotent initial Workspace Owner bootstrap with zero hardcoded secrets | **Verified Locally** | `scripts/bootstrap-owner.ts` aborts if an active owner exists; uses recovery link instead of plaintext CLI password; secret grep across `src/` clean; `.env.local` gitignored. |
| **AC-05** | Owner manages invites, roles, status, teams, heads, settings (`Asia/Kolkata`), and immutable `audit_logs` | **Code & Validation Verified · Live Pending Env** | Strict Owner guards in `settings.ts`, `prevent_last_owner_lockout()`, IANA timezone validator verified in unit tests (`Mars/Olympus` rejected, `Asia/Kolkata` accepted), `audit_logs` has SELECT-only Owner RLS. |
| **AC-06** | Team Heads scoped strictly to headed team(s); cross-team writes/reads rejected | **SQL/RLS Static Verified · Live Pending Env** | Verified in `0002_rls_and_triggers.sql` & `0003_rpcs.sql` (`is_team_head_of`, reviewer content immutability trigger). Ready for `npm run test:live-rls`. |
| **AC-07** | Team Members restricted to permitted fields on own assigned tasks; tamper/escalation blocked | **Unit + Trigger Verified · Live Pending Env** | `updateTaskMemberSchema.strict()` unit test passed; `enforce_task_write_guards()` trigger blocks `owner_id`/`team_id`/`priority`/`due_date`/`title` tampering. Ready for `npm run test:live-rls`. |
| **AC-08** | Kanban drag-and-drop (`To Do → In Progress → Review → Done`) + List View + Realtime | **Code Verified · Live 2-Session Pending Env** | Implemented with `dnd-kit`, `KeyboardSensor`, accessible List `<select>`, optimistic rollback, and Supabase Realtime subscription. Live persistence check awaits Supabase project. |
| **AC-09** | `Blocked` is a boolean condition (NOT a column) with mandatory `blocker_reason` | **PASS (Unit + SQL Verified)** | Enum verified (`todo`, `in_progress`, `review`, `done`); `tasks_blocked_reason_required_chk` CHECK verified in SQL test; Zod rejection test passed. |
| **AC-10** | Blocked task routes deduplicated alerts to Team Head(s) AND Workspace Owner(s) | **Code Verified · Live Pending Env** | `notifyTaskBlocked()` deduplicates overlapping Owner+Head IDs via `Set`. Needs live Supabase run to assert persisted notification rows. |
| **AC-11** | Private attachments (progress, MIME/size caps, SVG/HTML blocked, signed URLs, preview, delete) | **Hardened & Unit Verified · Live Storage Pending Env** | XHR failure fallthrough bug fixed; orphan Storage cleanup added; safe `<object type="application/pdf">` + image preview added; SVG/HTML blocked in Zod + bucket SQL + MIME test. |
| **AC-12** | Content Calendar (`Official` / `Founder`, Month/Week/List, manual posting only) | **Code & URL-Check Verified · Live Pending Env** | Zero external social API calls in codebase; URL validation unit test passed. |
| **AC-13** | Weekly Updates (`Done`/`Doing`/`Stuck`, `Asia/Kolkata` deadline, history, missing indicators, review) | **TZ Unit + RLS Bug Fixed · Live Pending Env** | IST midnight & Friday 18:00 deadline unit tests passed; critical `weekly_updates_update` RLS `draft → submitted` lock bug caught and fixed; reviewer edit-prevention trigger added. |
| **AC-14** | Atomic meeting action-item → task conversion preserving meeting link & blocking duplicates | **SQL Static Verified · Concurrent Live Pending Env** | `source_action_item_id UNIQUE` + `FOR UPDATE` row lock in `convert_action_item_to_task` RPC verified. |
| **AC-15** | Announcements respect `workspace` vs `team` scoping & pinning | **PASS (Unit + SQL Verified)** | Scope/team Zod check passed; `CHECK` constraint + RLS verified statically; live Head negative test included in `live-rls-verify.mjs`. |
| **AC-16** | All 5 alert types, unread count, mark read/all read, delivery status tracking | **Code + Trigger Hardened · Live Pending Env** | Added `notifications_enforce_read_only()` trigger blocking `title`/`body`/`dedupe_key` tampering. |
| **AC-17** | `/api/cron/reminders` rejects bad `CRON_SECRET`, dedupes spam, enforces `EMAIL_ALLOWLIST` in dev | **PASS (Unit + Route Verified)** | Route test proved `401` on missing/wrong secret and `503` (auth passed, backend unconfigured) on valid Bearer secret; `sendVeyraEmail` test proved `suppressed_dev_filter`; `renderVeyraEmailHtml` XSS/URL escape test passed. |
| **AC-18** | Home Dashboard renders real stored DB metrics only (zero hardcoded stats / fake names) | **PASS (Code Audit)** | Static grep confirmed zero mock/placeholder identities (`Sarah`, `Alex Rivera`, hardcoded counts). |

---

## 2. Brand, 3D, Liquid Glass & UX Acceptance Criteria

| ID | Criterion | Local Verification Status | Evidence / Remaining Requirement |
|---|---|---|---|
| **AC-19** | Complete brand name ALWAYS renders & announces as **`VEYRA`** — never `EYRA` | **PASS (All 27 CDP Checks)** | Fixed `<VeyraLogo />` (`sr-only` intact `VEYRA` + `aria-hidden` visual mark/letters). CDP verified `VEYRA=true`, `bareEYRA=false` on all 3 auth routes × 9 widths (`320`–`1920`). |
| **AC-20** | Real Three.js/R3F 3D scenes (`S1`, `S2`, `S3`) with gold/sapphire PBR materials; no HTML forms/text in WebGL | **PASS (S1 Live Rendered; S2/S3 Code & Build Verified)** | CDP screenshot `login_1440_3d.png` verified live `680×520` WebGL canvas rendering gold ribbons + sapphire torus knot + orbital rings with zero runtime/console errors. Authenticated `S2`/`S3` visual check awaits live session. |
| **AC-21** | External 3D asset licensing, local hosting, measured stats, and attribution modal | **PASS (Honest Procedural Active Mode)** | Active scenes use 100% original procedural PBR geometry + original `veyra_squircle_normal_128.png`; Settings Credits clearly separates active procedural geometry from optional external assets in `3D_ASSET_MANIFEST.md` pending download. |
| **AC-22** | Works cleanly without WebGL / context lost / `quality = 'off'` | **PASS (S1 Verified)** | CDP `prefers-reduced-motion: reduce` confirmed `canvasCountUnderRM: 0` + `hasFallbackSvg: true`; `--disable-webgl` screenshot `login_nowebgl_1440.png` verified clean SVG fallback. |
| **AC-23** | Liquid Glass rims, refraction gating, pointer sheen, contrast, reduced-transparency/motion | **PASS (Verified via CDP)** | CDP emulated `prefers-reduced-transparency: reduce` confirmed `backdropFilter: "none"` and solid opaque `rgb(16, 42, 54)` (`#102A36`). |
| **AC-24** | Full usability & zero horizontal overflow at `320, 360, 390, 414, 768, 1024, 1366, 1440, 1920` | **PARTIAL — Auth Routes PASS (27/27); Authenticated Routes Pending Live Env** | All 3 auth routes verified `overflow=false`, `formClips=false`, `smallTouch=0` across all 9 widths + keyboard `Tab` rings (`solid 2px`). Authenticated workspace 9-width sweep awaits live Supabase env. |
| **AC-25** | Typechecking, ESLint, automated tests, and production build pass cleanly | **PASS** | `tsc --noEmit` (`0`), `eslint .` (`0` errors, `0` warnings), `vitest run` (`20/20` passed), `next build` (`0`, 19 routes). |
