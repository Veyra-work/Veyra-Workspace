# Phase 1 — Storage Security Blueprint (`05_STORAGE_SECURITY_BLUEPRINT.md`)

**Bucket:** `workspace-attachments` (`public = false`, `25 MiB` limit, strict MIME allowlist).  
**Important Honesty Note:** Extension checks and MIME allowlisting prevent common browser-rendered XSS vectors (`image/svg+xml`, `text/html`), **but do NOT provide antivirus or malware scanning.**

---

## 1. Canonical Storage Path Format

```text
<folder>/<entity_uuid>/<intent_uuid>-<sanitized_filename>
```
- `<folder>`: strictly `tasks` | `announcements` | `content`
- `<entity_uuid>`: canonical RFC-4122 UUID (`^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$`)
- `<intent_uuid>`: server-generated UUID matching `attachment_upload_intents.id`
- `<sanitized_filename>`: basename only, `..` collapsed, ASCII `[a-zA-Z0-9._-]`, leading dots stripped, max `120` chars.
- **Rejected everywhere:** `..`, `%2e`, `%2f`, `%5c`, `\`, null bytes (`\0`), extra path segments (`parts.length !== 3`), non-canonical UUIDs.

---

## 2. Safe Upload & Registration Lifecycle (`TD-01` Fix)

Because Supabase Storage and PostgreSQL cannot participate in a single distributed ACID transaction, we use a **two-phase intent lifecycle** with idempotent reconciliation:

```mermaid
sequenceDiagram
    participant C as Browser Client
    participant API as POST /api/files/signed-url
    participant DB as PostgreSQL (RLS + Intents)
    participant S as Private Storage

    C->>API: mode='upload', entityType, entityId, fileName, mimeType, sizeBytes
    API->>DB: Verify active member + write permission via user-scoped RLS
    API->>DB: INSERT attachment_upload_intents (status='pending', expires_at=now()+15m)
    API->>S: admin.createSignedUploadUrl(canonicalPath)
    API-->>C: { intentId, signedUrl, token, cleanName }
    C->>S: XHR PUT file bytes directly to signedUrl
    C->>API: registerTaskAttachmentAction({ intentId })
    API->>DB: Lock intent FOR UPDATE; verify uploaded_by === ctx.memberId & entity match
    alt Already status='registered'
        API-->>C: { ok: true, idempotent: true }
    else status='pending' and not expired
        API->>S: Verify object exists via admin.list/info (exact path + size <= max + mime)
        API->>DB: INSERT task_attachments (derived strictly from intent!)
        API->>DB: UPDATE intent SET status='registered', registered_attachment_id=...
        API->>DB: INSERT task_activity ('attachment_added')
        API-->>C: { ok: true }
    end
```

### Failure Recovery & Reconciliation
- **DB insert fails during registration:** **NEVER** delete a Storage object blindly! Mark only *that owned pending intent* as `failed` (if not already `registered`). Leave cleanup to a dedicated reconciliation sweep.
- **Client abandons XHR PUT or crashes before registration:** Intent expires (`expires_at < now()`). A safe server-only reconciliation helper (never user-invocable) queries expired `pending`/`failed` intents NOT referenced by `task_attachments.storage_path`, deletes their object from Storage if present, and marks `status = 'cleaned'`.
- **Duplicate registration retry:** Returns `{ ok: true }` idempotently without creating duplicates or deleting objects.
- **Attempting to register another user's `intentId`:** Fails `uploaded_by === ctx.memberId` check immediately (`403` / `{ ok: false }`).

---

## 3. Safe Deletion Lifecycle (`TD-02` Fix)

1. Validate `attachmentId` with Zod UUID schema.
2. Require active member (`requireActiveMemberForAction`).
3. Execute **authoritative user-scoped RLS delete**:
   ```ts
   const { data: deleted, error } = await userSupabase
     .from('task_attachments')
     .delete()
     .eq('id', attachmentId)
     .select('id, task_id, storage_path, file_name')
     .maybeSingle();
   ```
4. If `error`: return safe error. **Zero Storage calls, zero activity inserts.**
5. If `!deleted`: return `{ ok: false, error: 'Attachment not found or not authorised to delete.' }`. **Zero Storage calls, zero activity inserts.**
6. **Only when `deleted` is returned:**
   - Remove `deleted.storage_path` (derived exclusively from the DB row!) via admin client.
   - Insert `task_activity` (`attachment_deleted`, `actor_id: ctx.memberId`).
   - If Storage removal transiently fails, log structured error for reconciliation (row is already removed so no broken/unauthorised download URL can ever be issued!).

---

## 4. Download / Signed URL Issuance (`NEW-01`, `TD-04`, `TD-05`)

- **Preferred payload:** `{ mode: 'download', entityType: 'task', attachmentId: '<uuid>' }` (also supports `entityType: 'announcement' | 'content'` with `entityId`).
- **Resolution flow:**
  1. Authenticate `getActiveMemberContext()` (`401` if null/suspended).
  2. Query `task_attachments` (or `announcements` / `content_items`) **using user-scoped RLS** (`403` / `404` if hidden/absent).
  3. Issue **60-second signed download URL** (`createSignedUrl(row.storage_path, 60)`).
- **Backward compatibility guard:** If legacy `{ mode: 'download', storagePath }` is submitted, strictly validate canonical format (rejecting `..`, `\`, `%`, extra segments, non-canonical UUID) **AND** require an exact match against a registered row readable via user-scoped RLS.
- **Upload permission alignment (`TD-05`):** Content upload permission matches `content_items_update` RLS exactly (`owner`, `marketing head`, or `marketing member` where `assignee_id === memberId || created_by === memberId`, or `assignee_id === memberId`).

---

## 5. Limits & Allowed File Categories

- **Max size:** `25 MB` (`26,214,400` bytes) enforced in client check, Zod, `/api/files/signed-url`, `attachment_upload_intents`, `task_attachments`, and Supabase bucket config.
- **Signed URL expiry:** `60` seconds (download); `15` minutes intent window (upload).
- **Allowed MIME types (12):** `application/pdf`, `image/png`, `image/jpeg`, `image/webp`, `image/gif`, `text/plain`, `text/markdown`, `text/csv`, `application/zip`, `.docx`, `.xlsx`, `.pptx`.
- **Explicitly blocked:** `image/svg+xml`, `text/html`, JavaScript, executables, arbitrary MIME types.
