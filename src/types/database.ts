export type WorkspaceRole = 'owner' | 'team_head' | 'member';
export type MemberStatus = 'active' | 'suspended' | 'removed';
export type TaskStatus = 'todo' | 'in_progress' | 'review' | 'done';
export type TaskPriority = 'low' | 'medium' | 'high' | 'urgent';
export type GoalStatus = 'not_started' | 'on_track' | 'at_risk' | 'completed';
export type ContentAccountType = 'official' | 'founder';
export type ContentPlatform = 'linkedin' | 'instagram' | 'x' | 'youtube' | 'newsletter' | 'other';
export type ContentStage = 'idea' | 'script' | 'edit' | 'approval' | 'posted';
export type AnnouncementScope = 'workspace' | 'team';
export type NotificationType =
  | 'task_assigned'
  | 'task_due_tomorrow'
  | 'task_overdue'
  | 'task_blocked'
  | 'weekly_update_missing';
export type DeliveryChannel = 'in_app' | 'email';
export type DeliveryStatus = 'queued' | 'sent' | 'failed' | 'suppressed_dev_filter';
export type QualityTierPref = 'auto' | 'high' | 'reduced' | 'off';
export type TeamMotifKey = 'tech' | 'bizdev' | 'marketing' | 'default';

export interface ProfileRow {
  id: string;
  full_name: string;
  display_name: string | null;
  email: string;
  avatar_path: string | null;
  title: string | null;
  email_notifications: boolean;
  quality_tier_pref: QualityTierPref;
  sidebar_collapsed_pref: boolean;
  created_at: string;
  updated_at: string;
}

export interface WorkspaceMemberRow {
  id: string;
  user_id: string;
  role: WorkspaceRole;
  status: MemberStatus;
  joined_at: string;
  suspended_at: string | null;
  removed_at: string | null;
  updated_at: string;
}

export interface AuthenticatedMemberContext {
  userId: string;
  memberId: string;
  role: WorkspaceRole;
  status: MemberStatus;
  profile: ProfileRow;
  teamIds: string[];
  headTeamIds: string[];
  timezone: string;
  workspaceName: string;
  isMarketingMember: boolean;
  isMarketingHead: boolean;
}

export interface WorkspaceSettingsRow {
  id: number;
  workspace_name: string;
  timezone: string;
  week_start_day: number;
  weekly_update_due_day: number;
  weekly_update_due_hour: number;
  weekly_update_due_minute: number;
  allow_edit_after_submit: boolean;
  invite_expiry_hours: number;
  email_reminders_enabled: boolean;
  updated_by: string | null;
  updated_at: string;
}

export interface TeamRow {
  id: string;
  slug: string;
  name: string;
  description: string;
  motif_key: TeamMotifKey;
  sort_order: number;
  is_archived: boolean;
  created_at: string;
  updated_at: string;
}

export interface TeamGoalRow {
  id: string;
  team_id: string;
  title: string;
  description: string | null;
  target_date: string | null;
  progress_pct: number;
  status: GoalStatus;
  created_by: string | null;
  created_at: string;
  updated_at: string;
}

export interface MemberSummary {
  memberId: string;
  userId: string;
  fullName: string;
  displayName: string | null;
  email: string;
  title: string | null;
  role: WorkspaceRole;
  status: MemberStatus;
  isHead?: boolean;
}

export interface TaskRow {
  id: string;
  task_code: string;
  title: string;
  description: string | null;
  team_id: string;
  owner_id: string | null;
  created_by: string | null;
  status: TaskStatus;
  priority: TaskPriority;
  position: number;
  due_date: string | null;
  is_blocked: boolean;
  blocker_reason: string | null;
  blocked_at: string | null;
  blocked_by: string | null;
  completed_at: string | null;
  archived_at?: string | null;
  archived_by?: string | null;
  source_meeting_id: string | null;
  source_action_item_id: string | null;
  created_at: string;
  updated_at: string;
}

export interface TaskWithRelations extends TaskRow {
  team_name: string;
  team_slug: string;
  owner_name: string | null;
  owner_email: string | null;
  comment_count: number;
  attachment_count: number;
  source_meeting_title: string | null;
}

export interface TaskCommentRow {
  id: string;
  task_id: string;
  author_id: string | null;
  author_name: string;
  body: string;
  edited_at: string | null;
  deleted_at: string | null;
  created_at: string;
}

export interface TaskAttachmentRow {
  id: string;
  task_id: string;
  uploaded_by: string | null;
  storage_path: string;
  file_name: string;
  mime_type: string;
  size_bytes: number;
  created_at: string;
}

export type UploadIntentStatus = 'pending' | 'registered' | 'expired' | 'failed' | 'cleaned';

export interface AttachmentUploadIntentRow {
  id: string;
  entity_type: 'task' | 'announcement' | 'content';
  entity_id: string;
  uploaded_by: string;
  storage_path: string;
  file_name: string;
  mime_type: string;
  size_bytes: number;
  status: UploadIntentStatus;
  expires_at: string;
  registered_attachment_id: string | null;
  created_at: string;
  updated_at: string;
}

export interface TaskActivityRow {
  id: string;
  task_id: string;
  actor_id: string | null;
  actor_name: string;
  action: string;
  metadata: Record<string, unknown>;
  created_at: string;
}

export interface AnnouncementRow {
  id: string;
  title: string;
  body: string;
  author_id: string | null;
  author_name: string;
  scope: AnnouncementScope;
  team_id: string | null;
  team_name: string | null;
  attachment_path: string | null;
  attachment_name: string | null;
  attachment_mime: string | null;
  is_pinned: boolean;
  published_at: string;
  created_at: string;
  updated_at: string;
}

export interface ContentAccountRow {
  id: string;
  name: string;
  account_type: ContentAccountType;
  platform: ContentPlatform;
  handle: string | null;
  owner_member_id: string | null;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface ContentItemRow {
  id: string;
  title: string;
  account_id: string;
  account_name: string;
  account_type: ContentAccountType;
  platform: ContentPlatform;
  assignee_id: string | null;
  assignee_name: string | null;
  caption: string | null;
  script_notes: string | null;
  external_link: string | null;
  attachment_path: string | null;
  attachment_name: string | null;
  scheduled_for: string | null;
  stage: ContentStage;
  posted_at: string | null;
  archived_at?: string | null;
  archived_by?: string | null;
  created_by: string | null;
  created_at: string;
  updated_at: string;
}

export interface WeeklyUpdateRow {
  id: string;
  member_id: string;
  member_name: string;
  week_start_date: string;
  done_md: string;
  doing_md: string;
  stuck_md: string;
  status: 'draft' | 'submitted';
  submitted_at: string | null;
  revision_count: number;
  reviewed_by: string | null;
  reviewer_name: string | null;
  reviewed_at: string | null;
  review_note: string | null;
  created_at: string;
  updated_at: string;
}

export interface MeetingRow {
  id: string;
  title: string;
  starts_at: string;
  ends_at: string | null;
  location_or_url: string | null;
  team_id: string | null;
  team_name: string | null;
  agenda_md: string;
  notes_md: string;
  decisions_md: string;
  archived_at?: string | null;
  archived_by?: string | null;
  created_by: string | null;
  created_at: string;
  updated_at: string;
}

export interface MeetingActionItemRow {
  id: string;
  meeting_id: string;
  description: string;
  responsible_member_id: string | null;
  responsible_member_name: string | null;
  team_id: string | null;
  team_name: string | null;
  due_date: string | null;
  converted_task_id: string | null;
  converted_task_code: string | null;
  converted_at: string | null;
}

export interface NotificationRow {
  id: string;
  recipient_id: string;
  type: NotificationType;
  title: string;
  body: string;
  entity_type: string | null;
  entity_id: string | null;
  action_url: string | null;
  dedupe_key: string;
  read_at: string | null;
  created_at: string;
}

export interface AuditLogRow {
  id: string;
  actor_id: string | null;
  actor_name: string | null;
  action: string;
  target_table: string;
  target_id: string | null;
  before_data: Record<string, unknown> | null;
  after_data: Record<string, unknown> | null;
  created_at: string;
}

export interface InvitationRow {
  id: string;
  email: string;
  role: WorkspaceRole;
  initial_team_ids: string[];
  initial_head_team_ids: string[];
  expires_at: string;
  accepted_at: string | null;
  revoked_at: string | null;
  created_at: string;
}
