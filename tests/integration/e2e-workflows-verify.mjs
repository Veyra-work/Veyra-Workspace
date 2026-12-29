/* eslint-disable no-console */
/**
 * VEYRA Workspace — Live Staging E2E Workflow Verification (Scenarios A–E)
 *
 * Executes ONLY against the dedicated VEYRA Supabase Cloud staging project
 * using synthetic @veyra.invalid accounts. Cleans up every row it creates.
 *
 * Run with:
 *   node --env-file=.env.local tests/integration/e2e-workflows-verify.mjs
 */
import { createClient } from '@supabase/supabase-js';

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!url || !anon || !serviceKey) {
  console.log('SKIPPED: Supabase env vars missing.');
  process.exit(0);
}

let passed = 0;
let failed = 0;
function assert(cond, label) {
  if (!cond) {
    failed += 1;
    console.error(`FAIL: ${label}`);
    process.exitCode = 1;
  } else {
    passed += 1;
    console.log(`PASS: ${label}`);
  }
}

async function signIn(email, password) {
  const client = createClient(url, anon, { auth: { persistSession: false } });
  const { data, error } = await client.auth.signInWithPassword({ email, password });
  if (error || !data.user) throw new Error(`Sign-in failed for ${email}: ${error?.message}`);
  return { client, userId: data.user.id };
}

(async () => {
  const admin = createClient(url, serviceKey, { auth: { autoRefreshToken: false, persistSession: false } });
  const tag = `e2e-${Date.now()}`;
  const cleanup = [];

  try {
    const owner = await signIn(process.env.TEST_OWNER_EMAIL, process.env.TEST_OWNER_PASSWORD);
    const techHead = await signIn(process.env.TEST_HEAD_EMAIL, process.env.TEST_HEAD_PASSWORD);
    const bdHead = await signIn(process.env.TEST_BD_HEAD_EMAIL, process.env.TEST_BD_HEAD_PASSWORD);
    const mktHead = await signIn(process.env.TEST_MKT_HEAD_EMAIL, process.env.TEST_MKT_HEAD_PASSWORD);
    const techMember = await signIn(process.env.TEST_MEMBER_EMAIL, process.env.TEST_MEMBER_PASSWORD);
    const otherMember = await signIn(process.env.TEST_OTHER_TEAM_MEMBER_EMAIL, process.env.TEST_OTHER_TEAM_MEMBER_PASSWORD);
    const suspended = await signIn(process.env.TEST_SUSPENDED_EMAIL, process.env.TEST_SUSPENDED_PASSWORD);

    const { data: teams } = await owner.client.from('teams').select('id, slug');
    const techTeam = teams.find((t) => t.slug === 'tech-product');
    const bdTeam = teams.find((t) => t.slug === 'business-development');
    const mktTeam = teams.find((t) => t.slug === 'marketing');

    const { data: members } = await admin.from('workspace_members').select('id, user_id');
    const mid = (uid) => members.find((m) => m.user_id === uid)?.id;

    const ownerMid = mid(owner.userId);
    const techHeadMid = mid(techHead.userId);
    const techMemberMid = mid(techMember.userId);
    const mktHeadMid = mid(mktHead.userId);

    // ------------------------------------------------------------------
    // SCENARIO A — Task Operations (Create -> Assign -> Progress -> Comment Edit/Delete -> Block -> Resolve -> Done -> Archive/Restore)
    // ------------------------------------------------------------------
    const { data: taskA, error: taskAErr } = await owner.client
      .from('tasks')
      .insert({
        title: `E2E Scenario A ${tag}`,
        team_id: techTeam.id,
        owner_id: techMemberMid,
        created_by: ownerMid,
        status: 'todo',
        priority: 'high',
        due_date: '2026-12-30',
      })
      .select('id, task_code')
      .single();
    assert(!taskAErr && Boolean(taskA?.id), 'A1: Owner creates task in Tech & Product');
    if (taskA?.id) cleanup.push(() => admin.from('tasks').delete().eq('id', taskA.id));

    // Tech Member moves status to in_progress
    const { error: moveErr } = await techMember.client
      .from('tasks')
      .update({ status: 'in_progress' })
      .eq('id', taskA.id);
    assert(!moveErr, 'A2: Assigned member moves task to In Progress');

    // Member posts comment, edits own comment, then soft-deletes own comment
    const { data: comment, error: cErr } = await techMember.client
      .from('task_comments')
      .insert({ task_id: taskA.id, author_id: techMemberMid, body: `Initial comment ${tag}` })
      .select('id')
      .single();
    assert(!cErr && Boolean(comment?.id), 'A3: Member posts task comment');

    const { data: editedC, error: ecErr } = await techMember.client
      .from('task_comments')
      .update({ body: `Edited comment ${tag}`, edited_at: new Date().toISOString() })
      .eq('id', comment.id)
      .select('id, body, edited_at')
      .maybeSingle();
    assert(!ecErr && editedC?.body.includes('Edited'), 'A4: Member edits own comment');

    // Cross-department member cannot edit comment
    const { data: hijackC } = await otherMember.client
      .from('task_comments')
      .update({ body: 'hijacked' })
      .eq('id', comment.id)
      .select('id')
      .maybeSingle();
    assert(!hijackC, 'A5: Other member cannot edit someone else\'s comment');

    const { data: deletedC } = await techMember.client
      .from('task_comments')
      .update({ deleted_at: new Date().toISOString() })
      .eq('id', comment.id)
      .select('id, deleted_at')
      .maybeSingle();
    assert(Boolean(deletedC?.deleted_at), 'A6: Member soft-deletes own comment');

    // Member marks task blocked with reason, then unblocks and completes
    const { error: blockErr } = await techMember.client
      .from('tasks')
      .update({ is_blocked: true, blocker_reason: 'Awaiting API contract verification' })
      .eq('id', taskA.id);
    assert(!blockErr, 'A7: Member marks task blocked with reason');

    const { error: resolveErr } = await techMember.client
      .from('tasks')
      .update({ is_blocked: false, status: 'done' })
      .eq('id', taskA.id);
    assert(!resolveErr, 'A8: Member resolves blocker and completes task');

    // Check migration 0006 archive/restore if deployed
    const { error: colProbeErr } = await owner.client
      .from('tasks')
      .select('archived_at')
      .eq('id', taskA.id)
      .maybeSingle();
    if (!colProbeErr) {
      const { error: memArchErr } = await techMember.client
        .from('tasks')
        .update({ archived_at: new Date().toISOString() })
        .eq('id', taskA.id);
      assert(Boolean(memArchErr), 'A9: Member blocked from archiving task (0006 trigger)');

      const { data: archived } = await techHead.client
        .from('tasks')
        .update({ archived_at: new Date().toISOString() })
        .eq('id', taskA.id)
        .select('id, archived_at')
        .maybeSingle();
      assert(Boolean(archived?.archived_at), 'A10: Team Head archives task');

      const { data: restored } = await techHead.client
        .from('tasks')
        .update({ archived_at: null })
        .eq('id', taskA.id)
        .select('id, archived_at')
        .maybeSingle();
      assert(restored && restored.archived_at === null, 'A11: Team Head restores archived task');
    } else {
      console.log('INFO: Migration 0006 not yet applied on staging — skipping A9–A11 archive checks.');
    }

    // Check activity history recorded
    const { data: activity } = await owner.client
      .from('task_activity')
      .select('action')
      .eq('task_id', taskA.id);
    const actions = new Set((activity ?? []).map((a) => a.action));
    assert(actions.has('created') && actions.has('status_changed') && actions.has('blocked') && actions.has('unblocked'), 'A12: Task activity history records lifecycle');

    // ------------------------------------------------------------------
    // SCENARIO B — Marketing Content Pipeline
    // ------------------------------------------------------------------
    const { data: account } = await owner.client
      .from('content_accounts')
      .insert({ name: `E2E Account ${tag}`, account_type: 'official', platform: 'linkedin', handle: `@e2e_${tag}` })
      .select('id')
      .single();
    if (account?.id) cleanup.push(() => admin.from('content_accounts').delete().eq('id', account.id));

    const { data: contentItem, error: ciErr } = await mktHead.client
      .from('content_items')
      .insert({
        title: `E2E Post ${tag}`,
        account_id: account.id,
        platform: 'linkedin',
        assignee_id: mktHeadMid,
        caption: 'Launch draft',
        stage: 'idea',
        scheduled_for: '2026-12-30T10:00:00Z',
        created_by: mktHeadMid,
      })
      .select('id')
      .single();
    assert(!ciErr && Boolean(contentItem?.id), 'B1: Marketing Head creates content item');
    if (contentItem?.id) cleanup.push(() => admin.from('content_items').delete().eq('id', contentItem.id));

    let stagesOk = true;
    for (const stage of ['script', 'edit', 'approval', 'posted']) {
      const { error } = await mktHead.client
        .from('content_items')
        .update({ stage })
        .eq('id', contentItem.id);
      if (error) stagesOk = false;
    }
    assert(stagesOk, 'B2: Content item moves Idea → Script → Edit → Approval → Posted');

    const { data: bdContent } = await bdHead.client.from('content_items').select('id').eq('id', contentItem.id);
    assert((bdContent ?? []).length === 0, 'B3: BD Head cannot read Marketing content items');

    // Verify migration 0006 content archive/restore if deployed
    const { error: ciColErr } = await owner.client
      .from('content_items')
      .select('archived_at')
      .eq('id', contentItem.id)
      .maybeSingle();
    assert(!ciColErr, 'B4: Migration 0006 content_items.archived_at exists');
    if (!ciColErr) {
      const { error: techArchCiErr } = await techHead.client
        .from('content_items')
        .update({ archived_at: new Date().toISOString() })
        .eq('id', contentItem.id);
      const { data: mktArchCi } = await mktHead.client
        .from('content_items')
        .update({ archived_at: new Date().toISOString() })
        .eq('id', contentItem.id)
        .select('id, archived_at')
        .maybeSingle();
      assert(Boolean(techArchCiErr || !mktArchCi?.id ? false : true), 'B5: Marketing Head archives content item');
      const { data: techCheckCi } = await techHead.client
        .from('content_items')
        .select('id')
        .eq('id', contentItem.id);
      assert((techCheckCi ?? []).length === 0, 'B6: Non-Marketing head cannot read/archive Marketing content');
      const { data: mktRestCi } = await mktHead.client
        .from('content_items')
        .update({ archived_at: null })
        .eq('id', contentItem.id)
        .select('id, archived_at')
        .maybeSingle();
      assert(mktRestCi && mktRestCi.archived_at === null, 'B7: Marketing Head restores content item');
    }

    // ------------------------------------------------------------------
    // SCENARIO C — Weekly Updates (Submit -> Review -> Duplicate Prevention)
    // ------------------------------------------------------------------
    const testWeek = '2026-01-05';
    const { data: updateRow, error: wuErr } = await techMember.client
      .from('weekly_updates')
      .insert({
        member_id: techMemberMid,
        week_start_date: testWeek,
        done_md: 'Completed E2E checks',
        doing_md: 'Monitoring staging',
        stuck_md: '',
        status: 'submitted',
      })
      .select('id')
      .single();
    assert(!wuErr && Boolean(updateRow?.id), 'C1: Member submits weekly update');
    if (updateRow?.id) cleanup.push(() => admin.from('weekly_updates').delete().eq('id', updateRow.id));

    const { error: dupErr } = await techMember.client
      .from('weekly_updates')
      .insert({
        member_id: techMemberMid,
        week_start_date: testWeek,
        done_md: 'Duplicate',
        doing_md: '',
        stuck_md: '',
        status: 'submitted',
      });
    assert(Boolean(dupErr), 'C2: Duplicate weekly update for same member/week blocked');

    const { error: revErr } = await techHead.client
      .from('weekly_updates')
      .update({ reviewed_by: techHeadMid, reviewed_at: new Date().toISOString(), review_note: 'Great progress.' })
      .eq('id', updateRow.id);
    assert(!revErr, 'C3: Tech Head reviews Tech member weekly update');

    const { data: crossHeadUpdate } = await bdHead.client.from('weekly_updates').select('id').eq('id', updateRow.id);
    assert((crossHeadUpdate ?? []).length === 0, 'C4: BD Head cannot read Tech member weekly update');

    // ------------------------------------------------------------------
    // SCENARIO D — Meetings & Atomic Action-Item Conversion
    // ------------------------------------------------------------------
    const { data: meeting, error: mErr } = await techHead.client
      .from('meetings')
      .insert({
        title: `E2E Sync ${tag}`,
        starts_at: new Date(Date.now() + 86400000).toISOString(),
        team_id: techTeam.id,
        agenda_md: 'Agenda item',
        created_by: techHeadMid,
      })
      .select('id')
      .single();
    assert(!mErr && Boolean(meeting?.id), 'D1: Tech Head creates department meeting');
    if (meeting?.id) cleanup.push(() => admin.from('meetings').delete().eq('id', meeting.id));

    const { data: ai, error: aiErr } = await techHead.client
      .from('meeting_action_items')
      .insert({
        meeting_id: meeting.id,
        description: `Follow up task ${tag}`,
        responsible_member_id: techMemberMid,
        team_id: techTeam.id,
        due_date: '2027-01-03',
      })
      .select('id')
      .single();
    assert(!aiErr && Boolean(ai?.id), 'D2: Action item added to meeting');

    const [conv1, conv2] = await Promise.all([
      techHead.client.rpc('convert_action_item_to_task', { p_action_item_id: ai.id }),
      techHead.client.rpc('convert_action_item_to_task', { p_action_item_id: ai.id }),
    ]);
    const r1 = Array.isArray(conv1.data) ? conv1.data[0] : conv1.data;
    const r2 = Array.isArray(conv2.data) ? conv2.data[0] : conv2.data;
    if (r1?.task_id) cleanup.push(() => admin.from('tasks').delete().eq('id', r1.task_id));
    assert(
      !conv1.error && !conv2.error && r1?.task_id && r1.task_id === r2?.task_id && (r1.already_converted !== r2.already_converted),
      'D3: Concurrent meeting action-item conversion creates exactly one linked task'
    );

    // Verify migration 0006 meeting archive/restore & archived-meeting conversion guard
    const { data: ai2 } = await techHead.client
      .from('meeting_action_items')
      .insert({
        meeting_id: meeting.id,
        description: `Archived guard action item ${tag}`,
        responsible_member_id: techMemberMid,
        team_id: techTeam.id,
      })
      .select('id')
      .single();
    const { data: archMtg } = await techHead.client
      .from('meetings')
      .update({ archived_at: new Date().toISOString() })
      .eq('id', meeting.id)
      .select('id, archived_at')
      .maybeSingle();
    assert(Boolean(archMtg?.archived_at), 'D4: Tech Head archives department meeting');

    const { error: convArchErr } = await techHead.client.rpc('convert_action_item_to_task', {
      p_action_item_id: ai2.id,
    });
    assert(Boolean(convArchErr), 'D5: Action-item conversion blocked on archived meeting (0006)');

    const { data: restMtg } = await techHead.client
      .from('meetings')
      .update({ archived_at: null })
      .eq('id', meeting.id)
      .select('id, archived_at')
      .maybeSingle();
    assert(restMtg && restMtg.archived_at === null, 'D6: Tech Head restores archived meeting');

    // ------------------------------------------------------------------
    // SCENARIO E — Cross-Department Isolation & Suspended Access
    // ------------------------------------------------------------------
    const { data: bdTasksAsTech } = await techHead.client.from('tasks').select('id').eq('team_id', bdTeam.id);
    const { data: mktMeetingsAsTech } = await techHead.client.from('meetings').select('id').eq('team_id', mktTeam.id);
    const { data: suspMeetings } = await suspended.client.from('meetings').select('id');
    const { data: suspTeams } = await suspended.client.from('teams').select('id');
    assert((bdTasksAsTech ?? []).length === 0, 'E1: Tech Head cannot read BD tasks');
    assert((mktMeetingsAsTech ?? []).length === 0, 'E2: Tech Head cannot read Marketing meetings');
    assert((suspMeetings ?? []).length === 0 && (suspTeams ?? []).length === 0, 'E3: Suspended member sees zero meetings or teams');

    console.log(`\nE2E Workflows Summary: ${passed} passed, ${failed} failed.`);
  } finally {
    for (const fn of cleanup.reverse()) {
      try {
        await fn();
      } catch (e) {
        console.warn('Cleanup warning:', e?.message ?? e);
      }
    }
  }
})();
