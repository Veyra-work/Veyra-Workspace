# VEYRA Workspace — Role-Based Access Control Matrix (`RBAC_MATRIX.md`)

**Enforcement Principle:** Three-layer defence in depth — **PostgreSQL RLS & triggers** (authoritative), **Next.js Server Actions / Route Handlers** (validated before mutation), and **UI affordances** (never relied upon as security).

---

## 1. Roles & Scope Definitions

| Role Key | Display Name | Scope |
|---|---|---|
| `owner` | **Workspace Owner** | Full organisation-wide administrative & operational authority |
| `team_head` | **Team Head** | Elevated operational authority **strictly limited to teams where `team_members.is_head = true`** *(plus own personal items)* |
| `member` | **Team Member** | Personal assigned work & team participation **strictly limited to teams where user is a member** *(subject to OD-03 cross-team read confirmation)* |
| *(inactive)* | Suspended / Removed / Unauth | **Zero access** to workspace tables, Realtime channels, or Storage signed URLs |

> **Important Cross-Team Isolation Default (OD-03):** Planning assumes **strict team scoping** unless the Owner chooses transparent read-only visibility across teams during approval.

---

## 2. Full Capability & RLS Matrix

Legend: **All** = entire workspace · **Headed** = only teams where `is_head = true` · **Own Team** = teams user belongs to · **Own** = user's own created/assigned record · **—** = Denied (`403` / RLS empty)

| Resource / Action | Owner | Team Head | Team Member | Suspended / Unauth |
|---|---|---|---|---|
| **Workspace Settings** (view) | All | All *(non-secret display fields only)* | All *(timezone/name only)* | — |
| **Workspace Settings** (update) | All | — | — | — |
| **Invitations** (list / create / revoke) | All | — | — | — |
| **Members** (view directory) | All | Own Team + Heads/Owner *(for coordination)* | Own Team + Head/Owner *(display name/avatar only)* | — |
| **Members** (change role / suspend / remove) | All *(cannot remove last Owner)* | — | — | — |
| **Teams** (create / archive / assign head / add-remove member) | All | — | — | — |
| **Teams** (view) | All | Headed + Own Team | Own Team | — |
| **Team Goals** (view) | All | Headed + Own Team | Own Team | — |
| **Team Goals** (create / edit / delete) | All | Headed | — | — |
| **Tasks** (view) | All | Headed + Own | Own Team + Own | — |
| **Tasks** (create) | All | Headed | — *(optional future request flow)* | — |
| **Tasks** (assign / reassign `owner_id`, move `team_id`, edit `priority`, `due_date`, `title`, `description`) | All | Headed *(assign only to active members of that headed team!)* | — **(blocked by RLS + DB trigger)** | — |
| **Tasks** (change `status`, `position`, `is_blocked`, `blocker_reason`) | All | Headed + Own | **Own assigned tasks only** | — |
| **Tasks** (delete / archive) | All | Headed *(optional soft-archive only)* | — | — |
| **Task Comments** (view / add) | All | Headed + Own | Visible tasks | — |
| **Task Comments** (edit / soft-delete) | All (mod) | Own comments | Own comments | — |
| **Task Attachments** (view / signed download) | All | Headed + Own | Visible tasks | — |
| **Task Attachments** (upload) | All | Headed + Own | Own assigned tasks | — |
| **Task Attachments** (delete) | All | Headed + Own uploaded | Own uploaded on Own task | — |
| **Task Activity** (view) | All | Headed + Own | Visible tasks | — |
| **Announcements** (view) | All | Workspace + Own/Headed Teams | Workspace + Own Teams | — |
| **Announcements** (create / edit / pin / delete) | All (`workspace` or `team`) | Headed (`scope = 'team'` strictly) | — | — |
| **Content Accounts** (view) | All | Marketing Head + assigned | Marketing members *(others read-only or hidden per OD-02)* | — |
| **Content Accounts** (manage) | All | Marketing Head | — | — |
| **Content Items** (view) | All | Marketing Head + Assignee | Marketing members + Assignee *(or all read-only if OD-02 confirms)* | — |
| **Content Items** (create / edit / stage transition) | All | Marketing Head | Marketing members *(assigned/team items; manual `posted` mark allowed)* | — |
| **Weekly Updates** (view) | All | Own + Headed team members | **Own only** | — |
| **Weekly Updates** (create / edit / submit) | Own | Own | Own *(respects `allow_edit_after_submit`)* | — |
| **Weekly Updates** (review / add `review_note`) | All | Headed team members *(cannot review self unless Owner)* | — | — |
| **Meetings** (view) | All | Own/Headed/Participant | Participant + Own Team meetings | — |
| **Meetings** (create / edit agenda, notes, decisions) | All | Headed / Created by self | — *(view-only per OD-02 default)* | — |
| **Meeting Action Items → Convert to Task** | All | Headed target team | — | — |
| **Notifications** (view / mark read) | Own only | Own only | Own only | — |
| **Notification Deliveries** (view delivery diagnostics) | All (Settings) | — | — | — |
| **Audit Logs** (view) | All | — | — | — |
| **Audit Logs** (update / delete) | — (immutable) | — | — | — |

---

## 3. Escalation & Privilege-Safety Guarantees

1. **No Self-Role Escalation:** `workspace_members` has **zero** `UPDATE` policy for `member` or `team_head`. Only `owner` (via server action + trigger check) modifies `role`, `status`, or `team_members.is_head`.
2. **Cross-Team Leakage Prevention:**
   - Every RLS policy joins against `is_workspace_owner()`, `is_team_head_of(team_id)`, or `is_member_of_team(team_id)` — **never** trusting a `team_id` passed from client query params without DB enforcement.
   - `announcements` `WITH CHECK` enforces `team_id` matches a headed team whenever a Team Head inserts/updates.
   - `tasks` `WITH CHECK` on Team Head assignment verifies `owner_id` belongs to the headed `team_id` (prevents assigning tasks to users in another team!).
3. **Member Field-Tampering Prevention:**
   - Client POSTing `{ status: 'done', owner_id: '<someone_else>' }` fails both Zod whitelist parsing in the Server Action **AND** the PostgreSQL `enforce_task_write_guards()` trigger.
4. **Immediate Suspension Kill-Switch:**
   - `current_member_id()` returns `NULL` whenever `workspace_members.status <> 'active'`.
   - Every RLS policy requires `current_member_id() IS NOT NULL`.
   - `proxy.ts` and `(workspace)/layout.tsx` immediately redirect suspended/removed users to `/login?error=access_revoked` and sign out their session.
5. **Private Storage Path Authorisation:**
   - Storage RLS / signed-URL handler extracts parent entity (`tasks/<id>`, `announcements/<id>`, `content/<id>`) and executes a DB query **using the caller's SSR JWT** (not service role!) to prove read/write access before generating a 60-second signed URL.
6. **Mandatory Blocker Notification Routing:**
   - When a task transitions `is_blocked: false → true`, server fetches:
     - Active **Team Head(s)** of `task.team_id`
     - Active **Workspace Owner(s)**
   - Deduplicates recipient IDs (if someone is both Owner and Head, they receive ONE notification) and sends in-app + Resend email (respecting `EMAIL_ALLOWLIST` in dev).
