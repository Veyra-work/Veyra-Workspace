# Phase 1 — Authentication & Session Security Blueprint (`06_AUTHENTICATION_SECURITY_BLUEPRINT.md`)

---

## 1. Invitation-Only Boundary

- **Supabase Auth:** `enable_signup = false` (`supabase/config.toml`).
- **Magic Link (`sendMagicLinkAction`):** `shouldCreateUser: false`; uniform calm success response preventing member email enumeration.
- **Password Sign-In (`signInWithPasswordAction`):** checks `workspace_members.status === 'active'` immediately; signs out otherwise.
- **Callback (`src/app/api/auth/callback/route.ts`):** strengthen `sanitizeNextPath(rawNext, origin)` (`NEW-06`) rejecting `//`, `/\`, backslashes, control chars, and cross-origin targets. Share helper with `/login`.
- **Bootstrap (`scripts/bootstrap-owner.ts`):** idempotent, aborts if active Owner exists, uses one-time recovery link.

---

## 2. Suspended User Session Handling (`TD-03`)

### Distinction: Revocation vs. Per-Request Enforcement
- **Session revocation:** `supabase.auth.signOut()` clears browser cookies and invalidates the refresh token. (Existing already-minted JWTs remain cryptographically valid until `jwt_expiry = 3600s`.)
- **Per-request enforcement (authoritative):** Every protected path checks `workspace_members.status === 'active'` directly in PostgreSQL:
  1. `src/proxy.ts` — blocks page navigation & `/api/*` immediately.
  2. `getActiveMemberContext()` / `requireActiveMember()` — returns `null` / denies Server Components & Actions.
  3. `/api/files/signed-url` — returns `401` JSON before generating any signed URL.
  4. PostgreSQL RLS (`current_member_id()`) — returns `NULL` when `status <> 'active'`, denying all reads/writes even if a JWT is replayed directly against PostgREST.

### Cookie Preservation Fix in `src/proxy.ts`
```ts
function copyCookies(source: NextResponse, target: NextResponse): NextResponse {
  for (const cookie of source.cookies.getAll()) {
    target.cookies.set(cookie);
  }
  return target;
}
```
- Apply `copyCookies(supabaseResponse, response)` to:
  - Unauthenticated redirect (`/login?next=<safePath>`)
  - Suspended API `403` JSON response
  - Suspended redirect (`/login?error=access_revoked`)
- **Redirect Loop Prevention:** `/login` is in `PUBLIC_PATHS` and does NOT bounce suspended users back to `/`. Add explicit check in `proxy.ts` so `pathname === '/login'` always renders cleanly.
- **Optional Recovery:** Keep `/forgot-password` and `/invite/[token]` in `PUBLIC_PATHS`.
- **Server Action Auth Helper (`NEW-08`):** Add `getRequiredActionMember()` returning `{ ok: false, error: 'Authentication required.' }` / `{ ok: false, error: 'Owner access required.' }` instead of throwing Next.js `NEXT_REDIRECT` inside `try/catch` blocks (`settings.ts`, `workspace.ts`).

---

## 3. Invitation Acceptance Integrity (`TD-11`, `TD-13`, `TD-15`)

- Token entropy: `32` bytes CSPRNG (`base64url`), stored **only as SHA-256 hash**.
- Atomic claim (`accepted_at IS NULL AND revoked_at IS NULL AND expires_at > now()`) before `auth.admin.createUser`.
- Check errors on **all** post-claim steps:
  1. `profiles.insert` → rollback user + release claim.
  2. `workspace_members.insert` → rollback user + release claim.
  3. `team_members.insert` → rollback user + release claim (previously ignored!).
  4. `invitations.update({ accepted_user_id })` → log & surface error rather than silently ignoring (previously ignored!).
  5. `supabase.auth.signInWithPassword` → if session creation fails after successful activation, return `{ ok: true, data: { signedIn: false } }` so UI routes cleanly to `/login` instead of silently failing.
- **`inviteUrl` Exposure (`TD-13`):** Return raw `inviteUrl` **only** when `env.APP_EMAIL_MODE !== 'production' && emailRes.status === 'suppressed_dev_filter'`. Never return raw invite links in production responses when email delivery fails.
- **Head-Team Subset Validation (`TD-15`):** Zod `.refine()` + DB `CHECK` ensure `initialHeadTeamIds ⊆ initialTeamIds` and `role !== 'member'` when head teams are specified.
