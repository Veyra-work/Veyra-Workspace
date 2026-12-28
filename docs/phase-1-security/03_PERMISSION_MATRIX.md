# Phase 1 — Permission & RBAC Matrix (`03_PERMISSION_MATRIX.md`)

Separates **Read (SELECT)** from **Write (INSERT / UPDATE / DELETE)** and distinguishes **Authoritative DB Enforcement** from **Server Action Guards**.

Legend: **All** = entire workspace · **Headed** = only teams where `is_head = true AND wm.role IN ('team_head','owner')` · **Own Team** = teams where caller is active member · **Own** = caller's own record · **Denied** = `—`

---

## 1. Table-by-Table Read / Write Matrix (All 21 Tables)

| # | Table | Operation | Owner | Team Head | Member | Suspended / Unauth |
|---|---|---|---|---|---|---|
| 1 | `profiles` | Read | All | Self + Owner/Heads + Own Team | Self + Owner/Heads + Own Team | — |
| | | Update | Self *(non-`id`/`email`/`created_at`)* | Self *(non-`id`/`email`/`created_at`)* | Self *(non-`id`/`email`/`created_at`)* | — |
| 2 | `workspace_settings` | Read | All | All | All | — |
| | | Update | All (`id=1`) | — | — | — |
| 3 | `workspace_members` | Read | All | Self + Owner/Heads + Own Team | Self + Owner/Heads + Own Team | — |
| | | Insert/Update | All *(cannot remove last active Owner)* | — | — | — |
| 4 | `teams` | Read | All | Headed + Own Team | Own Team | — |
| | | Insert/Update/Delete | All | — | — | — |
| 5 | `team_members` | Read | All | Self + Own/Headed Team | Self + Own Team | — |
| | | Insert/Update/Delete | All *(server checks active member + role consistency)* | — | — | — |
| 6 | `team_goals` | Read | All | Headed + Own Team | Own Team | — |
| | | Insert/Update/Delete | All | Headed *(no cross-team move)* | — | — |
| 7 | `invitations` | Read/Insert/Update | All *(CHECK: head teams ⊆ teams)* | — | — | — |
| 8 | `meetings` | Read | All | Created + Headed/Own Team + Participant | Created + Own Team + Participant | — |
| | | Insert | All | Headed (`team_id IS NOT NULL`, `created_by = self`) | — | — |
| | | Update | All | Headed *(cannot change `team_id`/`created_by`)* | — *(Decision D-04)* | — |
| | | Delete | All | Headed | — | — |
| 9 | `meeting_participants` | Read | Visible meetings | Visible meetings | Visible meetings | — |
| | | Insert/Update/Delete | All | Headed meeting's team | — *(Decision D-04)* | — |
| 10 | `meeting_action_items` | Read | Visible meetings | Visible meetings | Visible meetings | — |
| | | Insert/Update/Delete | All | Headed meeting's team | — *(Decision D-04)* | — |
| | | Convert RPC | All | Target `team_id` Head *(target assignee must be active member of target team)* | — | — |
| 11 | `tasks` | Read | All | Headed + Own Team + Own | Own Team + Own | — |
| | | Insert | All | Headed *(assignee active member of `team_id`)* | — | — |
| | | Update | All *(provenance immutable)* | Headed *(assignee active member; provenance immutable)* | **Own assigned only**: `status`, `position`, `is_blocked`, `blocker_reason` | — |
| | | Delete | All | Headed | — | — |
| 12 | `task_comments` | Read | Visible tasks | Visible tasks | Visible tasks | — |
| | | Insert | Visible tasks (`author_id = self`) | Visible tasks (`author_id = self`) | Visible tasks (`author_id = self`) | — |
| | | Update | All *(`task_id`/`author_id`/`created_at` immutable)* | Self *(`task_id`/`author_id`/`created_at` immutable; no undelete)* | Self *(`task_id`/`author_id`/`created_at` immutable; no undelete)* | — |
| 13 | `task_attachments` | Read | Visible tasks | Visible tasks | Visible tasks | — |
| | | Insert | All | Headed | Own assigned task | — |
| | | Delete | All | Headed | Own uploaded on own assigned task | — |
| 14 | `task_activity` | Read | Visible tasks | Visible tasks | Visible tasks | — |
| | | Write | Service/Trigger only | — | — | — |
| 15 | `announcements` | Read | All | Workspace + Own/Headed Teams | Workspace + Own Teams | — |
| | | Insert/Update/Delete | All (`workspace` or `team`) | Headed (`scope='team'` only, `author_id=self`) | — | — |
| 16 | `content_accounts` | Read | All | Marketing Head/Member + Account Owner | Marketing Member + Account Owner | — |
| | | Insert/Update/Delete | All | Marketing Head | — | — |
| 17 | `content_items` | Read | All | Marketing + Assignee | Marketing + Assignee | — |
| | | Insert | All | Marketing Head/Member | Marketing Member | — |
| | | Update | All | Marketing Head | Marketing Member (own assigned/created — *no `created_by`/`assignee_id`/`account_id` hijack*) | — |
| | | Delete | All | Marketing Head | — | — |
| 18 | `weekly_updates` | Read | All | Self + Headed team members | **Self only** | — |
| | | Insert | Self | Self | Self | — |
| | | Update | All | Self *(policy-checked)* OR Headed member *(review cols ONLY)* | Self *(respects `allow_edit_after_submit`; no review cols)* | — |
| 19 | `notifications` | Read | Self only | Self only | Self only | — |
| | | Update | Self *(`read_at` ONLY)* | Self *(`read_at` ONLY)* | Self *(`read_at` ONLY)* | — |
| 20 | `notification_deliveries` | Read | All | — | — | — |
| | | Write | Service role only | — | — | — |
| 21 | `audit_logs` | Read | All | — | — | — |
| | | Write | Service role / RPC only (immutable) | — | — | — |
| **22 (new)** | `attachment_upload_intents` | Read | Own / Owner | Own | Own | — |
| | | Write | Server / Service role only (or strictly scoped RPC) | — | — | — |

*(Note: `profiles` and `workspace_members` intentionally exclude cross-team non-head members; only Owners and Team Heads are visible cross-team for coordination. See Decision `D-02` in `11_DECISIONS.md`.)*
