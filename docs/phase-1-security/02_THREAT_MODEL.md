# Phase 1 — Threat Model (`02_THREAT_MODEL.md`)

**Scope:** VEYRA Workspace — invite-only internal platform for 3 departments (`Tech & Product`, `Business Development`, `Marketing`), 3 roles (`owner`, `team_head`, `member`), private attachments, email notifications, scheduled cron jobs, and isolated `/demo/*`.

---

## 1. Trust Boundaries

| Boundary | Untrusted Input | Authoritative Control |
|---|---|---|
| **B1 — Public Internet → Next.js App / Proxy** | HTTP requests, cookies, query params (`?next=`), `/invite/[token]`, `/api/cron/reminders` | `src/proxy.ts` cookie refresh + status check, open-redirect sanitizer, constant-time `CRON_SECRET`, token SHA-256 lookup |
| **B2 — Browser Client → Server Actions / API Routes** | JSON payloads, `taskId`, `attachmentId`, `storagePath`, `teamId`, `ownerId`, `mimeType`, `sizeBytes` | `getActiveMemberContext()`, strict Zod schemas, ownership/role checks, **never** trusting client identity/role/path |
| **B3 — Authenticated JWT → Supabase PostgREST / Realtime** | Direct REST/WS calls bypassing UI/Server Actions | PostgreSQL RLS on all 21 tables, `BEFORE INSERT/UPDATE` field-guard triggers, `REVOKE EXECUTE` on internal functions |
| **B4 — Application Server → Privileged Service Role** | Server-side admin calls (`createAdminClient()`) | `import 'server-only'`, gated strictly AFTER user-scoped RLS verification (never directly exposed) |
| **B5 — Client → Private Object Storage (`workspace-attachments`)** | Direct XHR PUT to signed upload URL, direct SELECT attempts | 60s single-object signed upload/download URLs, private bucket, MIME/size allowlist, `storage.objects` RLS |
| **B6 — App → Outbound Email (Resend)** | Recipient emails, user-authored task titles/reasons/URLs | `APP_EMAIL_MODE=test` + `EMAIL_ALLOWLIST` guard, `escapeHtml`, `https?://` URL guard |
| **B7 — Isolated Demo (`/demo/*`) ↔ Real Workspace** | Public visitors exploring `/demo` | Client-only fictional state; zero DB/Storage/Email imports; fail-closed real routes when unconfigured |

---

## 2. STRIDE Analysis (Key Assets)

| Category | Threat | Mapping | Primary Mitigation |
|---|---|---|---|
| **Spoofing** | Forged `actor_id`, `author_id`, `uploaded_by`, `created_by`, or cron trigger | `NEW-02`, `TD-06b/c` | Derive identity solely from `auth.uid()` / `current_member_id()` / `ctx.memberId`; constant-time `CRON_SECRET` |
| **Tampering** | Member reassigning task `owner_id`/`team_id`, Team Head altering `source_meeting_id` or moving meeting cross-team, editing notification title or comment `author_id` | `TD-06a–d`, `NEW-03` | Strict Zod `.strict()` schemas + PostgreSQL column-immutability triggers + `convert_action_item_to_task` checks |
| **Repudiation** | Forged `attachment_deleted` activity row on failed delete, missing audit log on owner mutations, secret leakage in `audit_logs` | `TD-02`, `NEW-10` | Log activity/audit **only after** confirmed DB mutation returning row; redact secret keys in `recordAuditLog()` |
| **Information Disclosure** | Arbitrary signed download URL for unregistered/other-team objects, suspended user retaining session cookies, `inviteUrl` leaked in production responses, raw SQL error leaks | `NEW-01`, `TD-03`, `TD-04`, `TD-13` | Attachment-ID resolution backed by DB RLS, cookie-preserving redirects, non-prod-only `inviteUrl`, `safeErrorMessage()` |
| **Denial of Service / Integrity Loss** | Arbitrary Storage file deletion via `registerTaskAttachmentAction` / `deleteTaskAttachmentAction`, duplicate action-item conversion, duplicate cron reminders | `TD-01`, `TD-02`, `TD-07`, `TD-14` | Owned upload intents, verified-delete-then-remove, `FOR UPDATE` + `UNIQUE` constraints, deterministic `dedupe_key` |
| **Elevation of Privilege** | Member self-promoting to `owner`/`team_head`, Team Head inviting/assigning cross-team, `PUBLIC`/`anon` executing `SECURITY DEFINER` helpers | `TD-06d`, `TD-15`, `NEW-02` | Owner-only `workspace_members`/`invitations` RLS, `prevent_last_owner_lockout()`, `REVOKE EXECUTE ... FROM PUBLIC, anon` |

---

## 3. Explicit Non-Goals / Accepted Limits for Phase 1

- **Malware scanning:** MIME allowlisting and file extensions **do not** provide antivirus or content-disarm scanning (documented honestly in `05_STORAGE_SECURITY_BLUEPRINT.md`).
- **Rate limiting / WAF:** Application-level IP/user rate limiting (e.g., Upstash/Edge WAF) is deferred to Phase 5 deployment hardening unless required earlier.
- **Realtime JWT expiry window:** Existing Supabase Realtime WebSocket connections remain open until token refresh/close (~1h `jwt_expiry`); DB RLS immediately denies new event delivery on `status <> 'active'`, while `proxy.ts` and Server Actions block on every request.
