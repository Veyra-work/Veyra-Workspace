import 'server-only';
import { createClient } from '@/lib/supabase/server';
import type {
  AnnouncementRow,
  ContentAccountRow,
  ContentItemRow,
  MeetingActionItemRow,
  MeetingRow,
  MemberSummary,
  TaskActivityRow,
  TaskAttachmentRow,
  TaskCommentRow,
  TaskWithRelations,
  TeamGoalRow,
  TeamRow,
  WeeklyUpdateRow,
} from '@/types/database';

function unwrapOne<T>(val: T | T[] | null | undefined): T | null {
  if (!val) return null;
  return Array.isArray(val) ? (val[0] ?? null) : val;
}

export async function fetchAuthorizedTeams(): Promise<TeamRow[]> {
  const supabase = await createClient();
  const { data } = await supabase
    .from('teams')
    .select('*')
    .eq('is_archived', false)
    .order('sort_order', { ascending: true });
  return (data ?? []) as TeamRow[];
}

export async function fetchMemberDirectory(): Promise<MemberSummary[]> {
  const supabase = await createClient();
  const { data } = await supabase
    .from('workspace_members')
    .select('id, user_id, role, status, profiles!inner(full_name, display_name, email, title)')
    .eq('status', 'active')
    .order('joined_at', { ascending: true });

  return (data ?? []).map((row) => {
    const p = unwrapOne(
      row.profiles as
        | { full_name: string; display_name: string | null; email: string; title: string | null }
        | { full_name: string; display_name: string | null; email: string; title: string | null }[]
    );
    return {
      memberId: row.id as string,
      userId: row.user_id as string,
      fullName: p?.full_name ?? 'Member',
      displayName: p?.display_name ?? null,
      email: p?.email ?? '',
      title: p?.title ?? null,
      role: row.role as MemberSummary['role'],
      status: row.status as MemberSummary['status'],
    };
  });
}

export async function fetchAllMembersForOwner(): Promise<MemberSummary[]> {
  const supabase = await createClient();
  const { data } = await supabase
    .from('workspace_members')
    .select('id, user_id, role, status, profiles!inner(full_name, display_name, email, title)')
    .order('joined_at', { ascending: true });

  return (data ?? []).map((row) => {
    const p = unwrapOne(
      row.profiles as
        | { full_name: string; display_name: string | null; email: string; title: string | null }
        | { full_name: string; display_name: string | null; email: string; title: string | null }[]
    );
    return {
      memberId: row.id as string,
      userId: row.user_id as string,
      fullName: p?.full_name ?? 'Member',
      displayName: p?.display_name ?? null,
      email: p?.email ?? '',
      title: p?.title ?? null,
      role: row.role as MemberSummary['role'],
      status: row.status as MemberSummary['status'],
    };
  });
}

export async function fetchTasksWithRelations(filters?: {
  ownerId?: string;
  teamId?: string;
  includeArchived?: boolean;
}): Promise<TaskWithRelations[]> {
  const supabase = await createClient();
  let query = supabase
    .from('tasks')
    .select(
      `*,
       teams!inner(name, slug),
       owner:workspace_members!tasks_owner_id_fkey(profiles!inner(full_name, display_name, email)),
       source_meeting:meetings(title),
       task_comments(count),
       task_attachments(count)`
    )
    .order('position', { ascending: true });

  if (!filters?.includeArchived) query = query.is('archived_at', null);
  if (filters?.ownerId) query = query.eq('owner_id', filters.ownerId);
  if (filters?.teamId) query = query.eq('team_id', filters.teamId);

  const { data } = await query;

  return (data ?? []).map((row) => {
    const team = unwrapOne(row.teams as { name: string; slug: string } | { name: string; slug: string }[]);
    const ownerMember = unwrapOne(
      row.owner as
        | { profiles: { full_name: string; display_name: string | null; email: string } }
        | { profiles: { full_name: string; display_name: string | null; email: string } }[]
        | null
    );
    const ownerProfile = ownerMember ? unwrapOne(ownerMember.profiles) : null;
    const meeting = unwrapOne(row.source_meeting as { title: string } | { title: string }[] | null);
    const commentsAgg = row.task_comments as { count: number }[] | undefined;
    const attachmentsAgg = row.task_attachments as { count: number }[] | undefined;

    return {
      ...(row as unknown as TaskWithRelations),
      team_name: team?.name ?? 'Team',
      team_slug: team?.slug ?? '',
      owner_name: ownerProfile?.display_name || ownerProfile?.full_name || null,
      owner_email: ownerProfile?.email ?? null,
      comment_count: Number(commentsAgg?.[0]?.count ?? 0),
      attachment_count: Number(attachmentsAgg?.[0]?.count ?? 0),
      source_meeting_title: meeting?.title ?? null,
    };
  });
}

export async function fetchTaskDetail(taskId: string): Promise<{
  task: TaskWithRelations | null;
  comments: TaskCommentRow[];
  attachments: TaskAttachmentRow[];
  activity: TaskActivityRow[];
}> {
  const supabase = await createClient();
  const { data: row } = await supabase
    .from('tasks')
    .select(
      `*,
       teams!inner(name, slug),
       owner:workspace_members!tasks_owner_id_fkey(profiles!inner(full_name, display_name, email)),
       source_meeting:meetings(title)`
    )
    .eq('id', taskId)
    .maybeSingle();

  if (!row) {
    return { task: null, comments: [], attachments: [], activity: [] };
  }

  const [{ data: comments }, { data: attachments }, { data: activity }] = await Promise.all([
    supabase
      .from('task_comments')
      .select('*, author:workspace_members(profiles(full_name, display_name))')
      .eq('task_id', taskId)
      .is('deleted_at', null)
      .order('created_at', { ascending: true }),
    supabase
      .from('task_attachments')
      .select('*')
      .eq('task_id', taskId)
      .order('created_at', { ascending: false }),
    supabase
      .from('task_activity')
      .select('*, actor:workspace_members(profiles(full_name, display_name))')
      .eq('task_id', taskId)
      .order('created_at', { ascending: false })
      .limit(40),
  ]);

  const team = unwrapOne(row.teams as { name: string; slug: string } | { name: string; slug: string }[]);
  const ownerMember = unwrapOne(
    row.owner as
      | { profiles: { full_name: string; display_name: string | null; email: string } }
      | { profiles: { full_name: string; display_name: string | null; email: string } }[]
      | null
  );
  const ownerProfile = ownerMember ? unwrapOne(ownerMember.profiles) : null;
  const meeting = unwrapOne(row.source_meeting as { title: string } | { title: string }[] | null);

  return {
    task: {
      ...(row as unknown as TaskWithRelations),
      team_name: team?.name ?? 'Team',
      team_slug: team?.slug ?? '',
      owner_name: ownerProfile?.display_name || ownerProfile?.full_name || null,
      owner_email: ownerProfile?.email ?? null,
      comment_count: (comments ?? []).length,
      attachment_count: (attachments ?? []).length,
      source_meeting_title: meeting?.title ?? null,
    },
    comments: (comments ?? []).map((c) => {
      const a = unwrapOne(
        c.author as { profiles: { full_name: string; display_name: string | null } } | null
      );
      const p = a ? unwrapOne(a.profiles) : null;
      return {
        id: c.id as string,
        task_id: c.task_id as string,
        author_id: c.author_id as string | null,
        author_name: p?.display_name || p?.full_name || 'Member',
        body: c.body as string,
        edited_at: c.edited_at as string | null,
        deleted_at: c.deleted_at as string | null,
        created_at: c.created_at as string,
      };
    }),
    attachments: (attachments ?? []) as TaskAttachmentRow[],
    activity: (activity ?? []).map((ev) => {
      const a = unwrapOne(
        ev.actor as { profiles: { full_name: string; display_name: string | null } } | null
      );
      const p = a ? unwrapOne(a.profiles) : null;
      return {
        id: ev.id as string,
        task_id: ev.task_id as string,
        actor_id: ev.actor_id as string | null,
        actor_name: p?.display_name || p?.full_name || 'System',
        action: ev.action as string,
        metadata: (ev.metadata ?? {}) as Record<string, unknown>,
        created_at: ev.created_at as string,
      };
    }),
  };
}

export async function fetchAnnouncements(teamId?: string): Promise<AnnouncementRow[]> {
  const supabase = await createClient();
  let query = supabase
    .from('announcements')
    .select(
      '*, author:workspace_members(profiles(full_name, display_name)), teams(name)'
    )
    .order('is_pinned', { ascending: false })
    .order('published_at', { ascending: false })
    .limit(20);

  if (teamId) {
    query = query.or(`scope.eq.workspace,team_id.eq.${teamId}`);
  }

  const { data } = await query;
  return (data ?? []).map((a) => {
    const author = unwrapOne(
      a.author as { profiles: { full_name: string; display_name: string | null } } | null
    );
    const p = author ? unwrapOne(author.profiles) : null;
    const t = unwrapOne(a.teams as { name: string } | null);
    return {
      id: a.id as string,
      title: a.title as string,
      body: a.body as string,
      author_id: a.author_id as string | null,
      author_name: p?.display_name || p?.full_name || 'VEYRA',
      scope: a.scope as AnnouncementRow['scope'],
      team_id: a.team_id as string | null,
      team_name: t?.name ?? null,
      attachment_path: a.attachment_path as string | null,
      attachment_name: a.attachment_name as string | null,
      attachment_mime: a.attachment_mime as string | null,
      is_pinned: Boolean(a.is_pinned),
      published_at: a.published_at as string,
      created_at: a.created_at as string,
      updated_at: a.updated_at as string,
    };
  });
}

export async function fetchTeamGoals(teamId: string): Promise<TeamGoalRow[]> {
  const supabase = await createClient();
  const { data } = await supabase
    .from('team_goals')
    .select('*')
    .eq('team_id', teamId)
    .order('created_at', { ascending: false });
  return (data ?? []) as TeamGoalRow[];
}

export async function fetchContentData(options?: {
  includeArchived?: boolean;
}): Promise<{
  accounts: ContentAccountRow[];
  items: ContentItemRow[];
}> {
  const supabase = await createClient();
  let itemsQuery = supabase
    .from('content_items')
    .select(
      '*, content_accounts!inner(name, account_type), assignee:workspace_members(profiles(full_name, display_name))'
    )
    .order('scheduled_for', { ascending: true, nullsFirst: false });
  if (!options?.includeArchived) {
    itemsQuery = itemsQuery.is('archived_at', null);
  }
  const [{ data: accounts }, { data: items }] = await Promise.all([
    supabase.from('content_accounts').select('*').order('name', { ascending: true }),
    itemsQuery,
  ]);

  return {
    accounts: (accounts ?? []) as ContentAccountRow[],
    items: (items ?? []).map((item) => {
      const acc = unwrapOne(
        item.content_accounts as { name: string; account_type: ContentItemRow['account_type'] } | null
      );
      const assignee = unwrapOne(
        item.assignee as { profiles: { full_name: string; display_name: string | null } } | null
      );
      const p = assignee ? unwrapOne(assignee.profiles) : null;
      return {
        ...(item as unknown as ContentItemRow),
        account_name: acc?.name ?? 'Account',
        account_type: acc?.account_type ?? 'official',
        assignee_name: p?.display_name || p?.full_name || null,
      };
    }),
  };
}

export async function fetchWeeklyUpdates(weekStartDate?: string): Promise<WeeklyUpdateRow[]> {
  const supabase = await createClient();
  let query = supabase
    .from('weekly_updates')
    .select(
      `*,
       member:workspace_members!weekly_updates_member_id_fkey(profiles(full_name, display_name)),
       reviewer:workspace_members!weekly_updates_reviewed_by_fkey(profiles(full_name, display_name))`
    )
    .order('week_start_date', { ascending: false })
    .order('updated_at', { ascending: false });

  if (weekStartDate) query = query.eq('week_start_date', weekStartDate);
  const { data } = await query;

  return (data ?? []).map((u) => {
    const m = unwrapOne(
      u.member as { profiles: { full_name: string; display_name: string | null } } | null
    );
    const mp = m ? unwrapOne(m.profiles) : null;
    const r = unwrapOne(
      u.reviewer as { profiles: { full_name: string; display_name: string | null } } | null
    );
    const rp = r ? unwrapOne(r.profiles) : null;
    return {
      id: u.id as string,
      member_id: u.member_id as string,
      member_name: mp?.display_name || mp?.full_name || 'Member',
      week_start_date: u.week_start_date as string,
      done_md: u.done_md as string,
      doing_md: u.doing_md as string,
      stuck_md: u.stuck_md as string,
      status: u.status as 'draft' | 'submitted',
      submitted_at: u.submitted_at as string | null,
      revision_count: Number(u.revision_count ?? 0),
      reviewed_by: u.reviewed_by as string | null,
      reviewer_name: rp?.display_name || rp?.full_name || null,
      reviewed_at: u.reviewed_at as string | null,
      review_note: u.review_note as string | null,
      created_at: u.created_at as string,
      updated_at: u.updated_at as string,
    };
  });
}

export async function fetchMeetings(options?: { includeArchived?: boolean }): Promise<MeetingRow[]> {
  const supabase = await createClient();
  let query = supabase
    .from('meetings')
    .select('*, teams(name)')
    .order('starts_at', { ascending: false });
  if (!options?.includeArchived) query = query.is('archived_at', null);
  const { data } = await query;

  return (data ?? []).map((m) => {
    const t = unwrapOne(m.teams as { name: string } | null);
    return {
      id: m.id as string,
      title: m.title as string,
      starts_at: m.starts_at as string,
      ends_at: m.ends_at as string | null,
      location_or_url: m.location_or_url as string | null,
      team_id: m.team_id as string | null,
      team_name: t?.name ?? null,
      agenda_md: m.agenda_md as string,
      notes_md: m.notes_md as string,
      decisions_md: m.decisions_md as string,
      archived_at: (m.archived_at as string | null | undefined) ?? null,
      created_by: m.created_by as string | null,
      created_at: m.created_at as string,
      updated_at: m.updated_at as string,
    };
  });
}

export async function fetchMeetingDetail(meetingId: string): Promise<{
  meeting: MeetingRow | null;
  participantIds: string[];
  actionItems: MeetingActionItemRow[];
}> {
  const supabase = await createClient();
  const { data: m } = await supabase
    .from('meetings')
    .select('*, teams(name)')
    .eq('id', meetingId)
    .maybeSingle();

  if (!m) return { meeting: null, participantIds: [], actionItems: [] };

  const [{ data: parts }, { data: items }] = await Promise.all([
    supabase
      .from('meeting_participants')
      .select('member_id')
      .eq('meeting_id', meetingId),
    supabase
      .from('meeting_action_items')
      .select(
        `*,
         responsible:workspace_members(profiles(full_name, display_name)),
         teams(name),
         converted:tasks!meeting_action_items_converted_task_fk(task_code)`
      )
      .eq('meeting_id', meetingId)
      .order('created_at', { ascending: true }),
  ]);

  const t = unwrapOne(m.teams as { name: string } | null);

  return {
    meeting: {
      id: m.id as string,
      title: m.title as string,
      starts_at: m.starts_at as string,
      ends_at: m.ends_at as string | null,
      location_or_url: m.location_or_url as string | null,
      team_id: m.team_id as string | null,
      team_name: t?.name ?? null,
      agenda_md: m.agenda_md as string,
      notes_md: m.notes_md as string,
      decisions_md: m.decisions_md as string,
      archived_at: (m.archived_at as string | null | undefined) ?? null,
      created_by: m.created_by as string | null,
      created_at: m.created_at as string,
      updated_at: m.updated_at as string,
    },
    participantIds: (parts ?? []).map((p) => p.member_id as string),
    actionItems: (items ?? []).map((item) => {
      const resp = unwrapOne(
        item.responsible as { profiles: { full_name: string; display_name: string | null } } | null
      );
      const rp = resp ? unwrapOne(resp.profiles) : null;
      const team = unwrapOne(item.teams as { name: string } | null);
      const conv = unwrapOne(item.converted as { task_code: string } | null);
      return {
        id: item.id as string,
        meeting_id: item.meeting_id as string,
        description: item.description as string,
        responsible_member_id: item.responsible_member_id as string | null,
        responsible_member_name: rp?.display_name || rp?.full_name || null,
        team_id: item.team_id as string | null,
        team_name: team?.name ?? null,
        due_date: item.due_date as string | null,
        converted_task_id: item.converted_task_id as string | null,
        converted_task_code: conv?.task_code ?? null,
        converted_at: item.converted_at as string | null,
      };
    }),
  };
}
