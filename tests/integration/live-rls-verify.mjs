/* eslint-disable no-console */
/**
 * VEYRA Workspace — Comprehensive Live Backend & RLS Verification Suite
 *
 * Executes ONLY against a live staging/dev Supabase project configured with
 * authorized test accounts. Never invents credentials, never sends emails to
 * unapproved recipients, and cleans up synthetic rows it creates.
 *
 * Required env vars (in .env.local or shell — never commit):
 *   NEXT_PUBLIC_SUPABASE_URL
 *   NEXT_PUBLIC_SUPABASE_ANON_KEY
 *   SUPABASE_SERVICE_ROLE_KEY           (optional: enables Realtime/cleanup/cron DB checks)
 *   NEXT_PUBLIC_APP_URL                 (optional: enables HTTP signed-url & cron endpoint probes)
 *   CRON_SECRET                         (optional: enables idempotent double-run cron check)
 *   TEST_OWNER_EMAIL / TEST_OWNER_PASSWORD
 *   TEST_HEAD_EMAIL / TEST_HEAD_PASSWORD               (headed team A, e.g. tech-product)
 *   TEST_BD_HEAD_EMAIL / TEST_BD_HEAD_PASSWORD         (optional: headed team B, business-development)
 *   TEST_MKT_HEAD_EMAIL / TEST_MKT_HEAD_PASSWORD       (optional: headed team C, marketing)
 *   TEST_MEMBER_EMAIL / TEST_MEMBER_PASSWORD           (member of team A)
 *   TEST_OTHER_TEAM_MEMBER_EMAIL / TEST_OTHER_TEAM_MEMBER_PASSWORD (optional: team C member)
 *   TEST_SUSPENDED_EMAIL / TEST_SUSPENDED_PASSWORD     (optional: suspended member)
 *
 * Run with:
 *   node --env-file=.env.local tests/integration/live-rls-verify.mjs
 */
import { createClient } from '@supabase/supabase-js';

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
const appUrl = process.env.NEXT_PUBLIC_APP_URL?.replace(/\/$/, '');
const cronSecret = process.env.CRON_SECRET;

if (!url || !anon) {
  console.log('SKIPPED: NEXT_PUBLIC_SUPABASE_URL / NEXT_PUBLIC_SUPABASE_ANON_KEY not configured.');
  process.exit(0);
}

const required = [
  'TEST_OWNER_EMAIL',
  'TEST_OWNER_PASSWORD',
  'TEST_HEAD_EMAIL',
  'TEST_HEAD_PASSWORD',
  'TEST_MEMBER_EMAIL',
  'TEST_MEMBER_PASSWORD',
];
const missing = required.filter((k) => !process.env[k]);
if (missing.length > 0) {
  console.log(`SKIPPED: Missing authorized test account env vars: ${missing.join(', ')}`);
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
  if (error || !data.user) {
    throw new Error(`Sign-in failed for ${email}: ${error?.message ?? 'Unknown error'}`);
  }
  return { client, userId: data.user.id };
}

(async () => {
  const admin = serviceKey
    ? createClient(url, serviceKey, { auth: { autoRefreshToken: false, persistSession: false } })
    : null;

  const cleanup = [];
  const tag = `rls-verify-${Date.now()}`;

  try {
    // ------------------------------------------------------------------
    // 1. Invitation-only auth & unauthenticated lockdown
    // ------------------------------------------------------------------
    const anonClient = createClient(url, anon, { auth: { persistSession: false } });
    const signupRes = await anonClient.auth.signUp({
      email: `uninvited-${tag}@example.invalid`,
      password: 'StrongPassword123',
    });
    assert(Boolean(signupRes.error), 'Public sign-up is disabled');

    const { data: unauthTasks } = await anonClient.from('tasks').select('id');
    assert((unauthTasks ?? []).length === 0, 'Unauthenticated client cannot read tasks');

    const owner = await signIn(process.env.TEST_OWNER_EMAIL, process.env.TEST_OWNER_PASSWORD);
    const head = await signIn(process.env.TEST_HEAD_EMAIL, process.env.TEST_HEAD_PASSWORD);
    const member = await signIn(process.env.TEST_MEMBER_EMAIL, process.env.TEST_MEMBER_PASSWORD);

    const { data: ownerTeams } = await owner.client
      .from('teams')
      .select('id, slug')
      .order('sort_order');
    assert((ownerTeams ?? []).length >= 3, 'Owner sees seeded 3 departments');

    const techTeam = (ownerTeams ?? []).find((t) => t.slug === 'tech-product') ?? ownerTeams[0];
    const mktTeam = (ownerTeams ?? []).find((t) => t.slug === 'marketing') ?? ownerTeams[1];

    const { data: memberRow } = await member.client
      .from('workspace_members')
      .select('id, role')
      .eq('user_id', member.userId)
      .single();
    const { data: headRow } = await head.client
      .from('workspace_members')
      .select('id, role')
      .eq('user_id', head.userId)
      .single();

    // ------------------------------------------------------------------
    // 2. Role escalation & audit log protection
    // ------------------------------------------------------------------
    const { data: memberLogs } = await member.client.from('audit_logs').select('id');
    assert((memberLogs ?? []).length === 0, 'Team Member cannot read audit_logs');

    await member.client
      .from('workspace_members')
      .update({ role: 'owner' })
      .eq('user_id', member.userId);
    const { data: recheckMember } = await member.client
      .from('workspace_members')
      .select('role')
      .eq('user_id', member.userId)
      .single();
    assert(recheckMember?.role !== 'owner', 'Member self-role escalation blocked');

    // Suspended user check (if configured)
    if (process.env.TEST_SUSPENDED_EMAIL && process.env.TEST_SUSPENDED_PASSWORD) {
      const suspended = await signIn(
        process.env.TEST_SUSPENDED_EMAIL,
        process.env.TEST_SUSPENDED_PASSWORD
      );
      const { data: suspTasks } = await suspended.client.from('tasks').select('id');
      assert((suspTasks ?? []).length === 0, 'Suspended member sees zero tasks via RLS');
    }

    // Cross-team member isolation check (if configured — wires TEST_OTHER_TEAM_MEMBER_*)
    if (
      process.env.TEST_OTHER_TEAM_MEMBER_EMAIL &&
      process.env.TEST_OTHER_TEAM_MEMBER_PASSWORD
    ) {
      const otherMember = await signIn(
        process.env.TEST_OTHER_TEAM_MEMBER_EMAIL,
        process.env.TEST_OTHER_TEAM_MEMBER_PASSWORD
      );
      const { data: otherTeamTasks } = await otherMember.client
        .from('tasks')
        .select('id')
        .eq('team_id', techTeam.id);
      assert(
        (otherTeamTasks ?? []).length === 0,
        'Member of another department cannot read Tech & Product tasks'
      );
    }

    // ------------------------------------------------------------------
    // 3. Cross-team data isolation
    // ------------------------------------------------------------------
    const { error: crossAnnErr } = await head.client.from('announcements').insert({
      title: `${tag} unauthorized global`,
      body: 'Should fail RLS',
      scope: 'workspace',
      team_id: null,
      author_id: headRow?.id,
    });
    assert(Boolean(crossAnnErr), 'Team Head cannot publish organisation-wide announcement');

    if (mktTeam && techTeam && mktTeam.id !== techTeam.id) {
      const { error: crossTeamTaskErr } = await head.client.from('tasks').insert({
        title: `${tag} cross-team task`,
        team_id: mktTeam.id,
        status: 'todo',
        priority: 'low',
      });
      assert(Boolean(crossTeamTaskErr), 'Team Head cannot create tasks in another team');
    }

    // ------------------------------------------------------------------
    // 3b. Phase 1.1 Migration 0004 & 0005 guards (meeting create/move, intents RLS, invite CHECK)
    // ------------------------------------------------------------------
    if (mktTeam && techTeam && mktTeam.id !== techTeam.id) {
      const { data: techMeeting, error: techMeetingErr } = await owner.client
        .from('meetings')
        .insert({
          title: `${tag} guard meeting`,
          starts_at: new Date().toISOString(),
          team_id: techTeam.id,
        })
        .select('id')
        .single();
      assert(
        !techMeetingErr && Boolean(techMeeting?.id),
        `Owner can create meeting with INSERT ... RETURNING (0005 fix)${techMeetingErr ? `: ${techMeetingErr.message}` : ''}`
      );
      if (techMeeting?.id) {
        cleanup.push(() => owner.client.from('meetings').delete().eq('id', techMeeting.id));
        const { error: moveErr } = await head.client
          .from('meetings')
          .update({ team_id: mktTeam.id })
          .eq('id', techMeeting.id);
        assert(Boolean(moveErr), 'Team Head cannot reassign meeting to another department (TD-06a)');
      }

      // Optional BD Head & Marketing Head cross-team checks
      if (process.env.TEST_BD_HEAD_EMAIL && process.env.TEST_BD_HEAD_PASSWORD) {
        const bdHead = await signIn(process.env.TEST_BD_HEAD_EMAIL, process.env.TEST_BD_HEAD_PASSWORD);
        const { error: bdCrossErr } = await bdHead.client.from('tasks').insert({
          title: `${tag} bd cross-team`,
          team_id: techTeam.id,
          status: 'todo',
          priority: 'low',
        });
        assert(Boolean(bdCrossErr), 'BD Head cannot create tasks in Tech & Product');
      }
      if (process.env.TEST_MKT_HEAD_EMAIL && process.env.TEST_MKT_HEAD_PASSWORD) {
        const mktHead = await signIn(process.env.TEST_MKT_HEAD_EMAIL, process.env.TEST_MKT_HEAD_PASSWORD);
        const { error: mktCrossErr } = await mktHead.client.from('tasks').insert({
          title: `${tag} mkt cross-team`,
          team_id: techTeam.id,
          status: 'todo',
          priority: 'low',
        });
        assert(Boolean(mktCrossErr), 'Marketing Head cannot create tasks in Tech & Product');
      }

      // Invitations head-team subset CHECK (TD-15)
      const { error: badInviteErr } = await owner.client.from('invitations').insert({
        email: `bad-invite-${tag}@example.invalid`,
        token_hash: `hash-${tag}`,
        role: 'member',
        initial_team_ids: [techTeam.id],
        initial_head_team_ids: [mktTeam.id],
        invited_by: owner.userId ? (await owner.client.from('workspace_members').select('id').eq('user_id', owner.userId).single()).data?.id : null,
        expires_at: new Date(Date.now() + 3600 * 1000).toISOString(),
      });
      assert(Boolean(badInviteErr), 'DB CHECK rejects invalid invitation head-team subset (TD-15)');
    }

    // Upload intents direct client write blocked (TD-01)
    const { error: intentWriteErr } = await member.client
      .from('attachment_upload_intents')
      .insert({
        entity_type: 'task',
        entity_id: techTeam.id,
        uploaded_by: memberRow?.id,
        storage_path: `tasks/${techTeam.id}/forged-${tag}.pdf`,
        file_name: 'forged.pdf',
        mime_type: 'application/pdf',
        size_bytes: 128,
        expires_at: new Date(Date.now() + 600_000).toISOString(),
      });
    assert(Boolean(intentWriteErr), 'Client cannot directly insert attachment_upload_intents rows');

    // ------------------------------------------------------------------
    // 4. Task lifecycle, member field protection & blocked CHECK
    // ------------------------------------------------------------------
    const { error: missingReasonErr } = await owner.client.from('tasks').insert({
      title: `${tag} missing blocker reason`,
      team_id: techTeam.id,
      status: 'todo',
      priority: 'low',
      is_blocked: true,
      blocker_reason: '',
    });
    assert(Boolean(missingReasonErr), 'DB CHECK rejects blocked task without blocker_reason');

    const { data: createdTask, error: taskCreateErr } = await owner.client
      .from('tasks')
      .insert({
        title: `${tag} owned task`,
        team_id: techTeam.id,
        owner_id: memberRow?.id,
        status: 'todo',
        priority: 'medium',
        position: 99999,
      })
      .select('id')
      .single();
    assert(!taskCreateErr && Boolean(createdTask?.id), 'Owner creates task assigned to member');

    if (createdTask?.id) {
      cleanup.push(() => owner.client.from('tasks').delete().eq('id', createdTask.id));

      // Member updates allowed field (status & position)
      const { error: memMoveErr } = await member.client
        .from('tasks')
        .update({ status: 'in_progress', position: 100500 })
        .eq('id', createdTask.id);
      assert(!memMoveErr, 'Member can update status & position on own assigned task');

      // Member attempts protected reassignment (must fail trigger!)
      const { error: memTamperErr } = await member.client
        .from('tasks')
        .update({ owner_id: headRow?.id ?? null })
        .eq('id', createdTask.id);
      assert(Boolean(memTamperErr), 'Member cannot reassign protected owner_id field');

      // Member marks task blocked with reason
      const { error: memBlockErr } = await member.client
        .from('tasks')
        .update({ is_blocked: true, blocker_reason: 'Waiting on staging credentials.' })
        .eq('id', createdTask.id);
      assert(!memBlockErr, 'Member can mark own task blocked with valid reason');

      // Comment ownership & task reference immutability (TD-06b)
      const { data: comment } = await member.client
        .from('task_comments')
        .insert({ task_id: createdTask.id, author_id: memberRow?.id, body: `${tag} comment` })
        .select('id')
        .single();
      if (comment?.id) {
        const { error: cTamperErr } = await member.client
          .from('task_comments')
          .update({ author_id: headRow?.id })
          .eq('id', comment.id);
        assert(Boolean(cTamperErr), 'Comment author_id tampering blocked by trigger');
      }

      // Attachment impersonation blocked even for Owner; valid upload by head cannot be deleted by member (TD-02)
      const { error: forgeAttErr } = await owner.client
        .from('task_attachments')
        .insert({
          task_id: createdTask.id,
          uploaded_by: headRow?.id,
          storage_path: `tasks/${createdTask.id}/00000000-0000-4000-8000-000000000099-forge.pdf`,
          file_name: 'forge.pdf',
          mime_type: 'application/pdf',
          size_bytes: 128,
        });
      assert(Boolean(forgeAttErr), 'Attachment uploaded_by impersonation blocked by RLS');

      const { data: attRow, error: attInsertErr } = await head.client
        .from('task_attachments')
        .insert({
          task_id: createdTask.id,
          uploaded_by: headRow?.id,
          storage_path: `tasks/${createdTask.id}/00000000-0000-4000-8000-000000000001-check.pdf`,
          file_name: 'check.pdf',
          mime_type: 'application/pdf',
          size_bytes: 128,
        })
        .select('id')
        .single();
      assert(
        !attInsertErr && Boolean(attRow?.id),
        `Team Head inserts own attachment metadata row${attInsertErr ? `: ${attInsertErr.message}` : ''}`
      );
      if (attRow?.id) {
        const { data: delAttempt } = await member.client
          .from('task_attachments')
          .delete()
          .eq('id', attRow.id)
          .select('id');
        assert(
          (delAttempt ?? []).length === 0,
          'Non-uploader member cannot delete another member’s attachment row'
        );
      }
    }

    // ------------------------------------------------------------------
    // 5. Realtime subscription connectivity
    // ------------------------------------------------------------------
    const rtOk = await new Promise((resolve) => {
      const ch = owner.client
        .channel(`verify-${tag}`)
        .on('postgres_changes', { event: '*', schema: 'public', table: 'tasks' }, () => {})
        .subscribe((status) => {
          if (status === 'SUBSCRIBED') {
            owner.client.removeChannel(ch);
            resolve(true);
          } else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
            owner.client.removeChannel(ch);
            resolve(false);
          }
        });
      setTimeout(() => {
        owner.client.removeChannel(ch);
        resolve(false);
      }, 6000);
    });
    assert(rtOk, 'Supabase Realtime subscribes cleanly to tasks channel');

    // ------------------------------------------------------------------
    // 6. Private Storage bucket & blocked SVG upload check
    // ------------------------------------------------------------------
    if (admin) {
      const { data: bucket } = await admin.storage.getBucket('workspace-attachments');
      assert(bucket?.public === false, 'Storage bucket workspace-attachments is private');

      const { error: svgErr } = await admin.storage
        .from('workspace-attachments')
        .upload(`tasks/test-svg-${tag}.svg`, Buffer.from('<svg/>'), {
          contentType: 'image/svg+xml',
        });
      assert(Boolean(svgErr), 'Storage bucket rejects image/svg+xml uploads');
    }

    // ------------------------------------------------------------------
    // 7. Weekly update reviewer immutability & notification read_at guard
    // ------------------------------------------------------------------
    let { data: myNotifs } = await member.client.from('notifications').select('id').limit(1);
    if ((!myNotifs || myNotifs.length === 0) && admin && memberRow?.id) {
      const { data: seededNotif, error: nSeedErr } = await admin
        .from('notifications')
        .insert({
          recipient_id: memberRow.id,
          type: 'task_assigned',
          title: `${tag} notif`,
          body: 'Synthetic verification notification.',
          dedupe_key: `verify:${tag}:${memberRow.id}`,
        })
        .select('id')
        .single();
      if (!nSeedErr && seededNotif?.id) {
        myNotifs = [seededNotif];
        cleanup.push(() => admin.from('notifications').delete().eq('id', seededNotif.id));
      }
    }
    assert(Boolean(myNotifs?.[0]?.id), 'Member can read own notification row');
    if (myNotifs?.[0]) {
      const { error: nErr } = await member.client
        .from('notifications')
        .update({ title: 'Tampered' })
        .eq('id', myNotifs[0].id);
      assert(Boolean(nErr), 'Notification title tampering blocked by DB trigger');
    }

    // ------------------------------------------------------------------
    // 8. Concurrent meeting action-item -> task conversion duplicate guard
    // ------------------------------------------------------------------
    const { data: meeting, error: meetingErr } = await owner.client
      .from('meetings')
      .insert({
        title: `${tag} meeting`,
        starts_at: new Date().toISOString(),
        team_id: techTeam.id,
      })
      .select('id')
      .single();

    assert(
      !meetingErr && Boolean(meeting?.id),
      `Owner creates meeting for conversion test${meetingErr ? `: ${meetingErr.message}` : ''}`
    );

    if (meeting?.id) {
      cleanup.push(() => owner.client.from('meetings').delete().eq('id', meeting.id));

      const { data: actionItem, error: actionErr } = await owner.client
        .from('meeting_action_items')
        .insert({
          meeting_id: meeting.id,
          description: `${tag} atomic conversion check`,
          team_id: techTeam.id,
          responsible_member_id: memberRow?.id ?? null,
        })
        .select('id')
        .single();

      assert(
        !actionErr && Boolean(actionItem?.id),
        `Owner creates meeting action item${actionErr ? `: ${actionErr.message}` : ''}`
      );

      if (actionItem?.id) {
        const [r1, r2] = await Promise.all([
          owner.client.rpc('convert_action_item_to_task', { p_action_item_id: actionItem.id }),
          owner.client.rpc('convert_action_item_to_task', { p_action_item_id: actionItem.id }),
        ]);
        const id1 = r1.data?.[0]?.task_id;
        const id2 = r2.data?.[0]?.task_id;
        assert(Boolean(id1) && id1 === id2, 'Concurrent action-item conversion creates exactly 1 task');
        if (id1) cleanup.push(() => owner.client.from('tasks').delete().eq('id', id1));
      }

      // Cross-team invalid assignee guard in convert_action_item_to_task (NEW-03)
      if (mktTeam && techTeam && mktTeam.id !== techTeam.id) {
        const { data: badActionItem } = await owner.client
          .from('meeting_action_items')
          .insert({
            meeting_id: meeting.id,
            description: `${tag} invalid cross-team assignee`,
            team_id: mktTeam.id,
            responsible_member_id: memberRow?.id ?? null,
          })
          .select('id')
          .single();
        if (badActionItem?.id) {
          const { error: badConvErr } = await owner.client.rpc('convert_action_item_to_task', {
            p_action_item_id: badActionItem.id,
          });
          assert(
            Boolean(badConvErr),
            'convert_action_item_to_task rejects assignee outside target team (NEW-03)'
          );
        }
      }
    }

    // ------------------------------------------------------------------
    // 9. Scheduled reminders endpoint auth & idempotency check
    // ------------------------------------------------------------------
    if (appUrl && cronSecret) {
      const badCron = await fetch(`${appUrl}/api/cron/reminders`);
      assert(badCron.status === 401, 'Cron rejects missing CRON_SECRET with 401');

      const run1 = await fetch(`${appUrl}/api/cron/reminders`, {
        headers: { Authorization: `Bearer ${cronSecret}` },
      });
      const run2 = await fetch(`${appUrl}/api/cron/reminders`, {
        headers: { Authorization: `Bearer ${cronSecret}` },
      });
      const j2 = await run2.json().catch(() => ({}));
      assert(run1.status === 200 && run2.status === 200, 'Cron runs cleanly with valid CRON_SECRET');
      assert(
        j2.dueTomorrowCreated === 0 && j2.overdueCreated === 0 && j2.missingUpdatesCreated === 0,
        'Second immediate cron run produces zero duplicate notifications'
      );
    }
  } finally {
    for (const fn of cleanup.reverse()) {
      try {
        await fn();
      } catch {}
    }
    console.log(`\nLive verification complete: ${passed} passed, ${failed} failed.`);
  }
})();
