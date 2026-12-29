'use server';

import { createClient } from '@/lib/supabase/server';
import { requireActionMember } from '@/lib/auth/session';
import { workspaceSearchSchema } from '@/lib/validation/schemas';

export interface SearchResultItem {
  id: string;
  entity: 'task' | 'team' | 'member' | 'content' | 'meeting';
  title: string;
  subtitle: string;
  href: string;
}

/**
 * RLS-enforced workspace search across Tasks, Teams, Members, Content & Meetings.
 * Uses PostgreSQL ILIKE on the user-scoped Supabase client (zero external search engine).
 */
export async function searchWorkspaceAction(
  rawQuery: string
): Promise<{ ok: true; results: SearchResultItem[] } | { ok: false; error: string }> {
  const auth = await requireActionMember();
  if (!auth.ok) return { ok: false, error: auth.error };

  const parsed = workspaceSearchSchema.safeParse({ query: rawQuery });
  if (!parsed.success) {
    return { ok: true, results: [] };
  }

  // Escape LIKE wildcard characters so user input matches literally
  const escaped = parsed.data.query.replace(/[%_\\]/g, '\\$&');
  const pattern = `%${escaped}%`;
  const supabase = await createClient();

  const [tasksRes, teamsRes, membersRes, contentRes, meetingsRes] = await Promise.all([
    supabase
      .from('tasks')
      .select('id, task_code, title, status, teams!inner(name)')
      .is('archived_at', null)
      .or(`title.ilike.${pattern},task_code.ilike.${pattern},description.ilike.${pattern}`)
      .limit(6),
    supabase
      .from('teams')
      .select('id, slug, name, description')
      .eq('is_archived', false)
      .or(`name.ilike.${pattern},description.ilike.${pattern}`)
      .limit(4),
    supabase
      .from('profiles')
      .select('id, full_name, display_name, email, title')
      .or(`full_name.ilike.${pattern},display_name.ilike.${pattern},email.ilike.${pattern}`)
      .limit(5),
    supabase
      .from('content_items')
      .select('id, title, stage, platform')
      .is('archived_at', null)
      .or(`title.ilike.${pattern},caption.ilike.${pattern}`)
      .limit(5),
    supabase
      .from('meetings')
      .select('id, title, starts_at, teams(name)')
      .is('archived_at', null)
      .or(`title.ilike.${pattern},agenda_md.ilike.${pattern},notes_md.ilike.${pattern}`)
      .limit(5),
  ]);

  const results: SearchResultItem[] = [];

  for (const t of tasksRes.data ?? []) {
    const team = Array.isArray(t.teams) ? t.teams[0] : t.teams;
    results.push({
      id: `task-${t.id}`,
      entity: 'task',
      title: `${t.task_code} · ${t.title}`,
      subtitle: `${(team as { name?: string } | null)?.name ?? 'Task'} · ${String(t.status).replace(/_/g, ' ')}`,
      href: `/tasks/${t.id}`,
    });
  }

  for (const tm of teamsRes.data ?? []) {
    results.push({
      id: `team-${tm.id}`,
      entity: 'team',
      title: tm.name,
      subtitle: tm.description || 'Department',
      href: `/teams/${tm.slug}`,
    });
  }

  for (const m of membersRes.data ?? []) {
    results.push({
      id: `member-${m.id}`,
      entity: 'member',
      title: m.display_name || m.full_name,
      subtitle: m.title || m.email,
      href: '/teams',
    });
  }

  for (const c of contentRes.data ?? []) {
    results.push({
      id: `content-${c.id}`,
      entity: 'content',
      title: c.title,
      subtitle: `${String(c.platform)} · ${String(c.stage)}`,
      href: '/content',
    });
  }

  for (const mt of meetingsRes.data ?? []) {
    const team = Array.isArray(mt.teams) ? mt.teams[0] : mt.teams;
    results.push({
      id: `meeting-${mt.id}`,
      entity: 'meeting',
      title: mt.title,
      subtitle: (team as { name?: string } | null)?.name ?? 'Cross-team meeting',
      href: `/meetings/${mt.id}`,
    });
  }

  return { ok: true, results };
}
