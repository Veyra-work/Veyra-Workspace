import fs from 'node:fs';
import path from 'node:path';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';

// ------------------------------------------------------------------------------
// Shared controllable mocks for executable server-action & API route testing
// ------------------------------------------------------------------------------
const mockState = vi.hoisted(() => ({
  userCtx: null as null | {
    userId: string;
    memberId: string;
    role: 'owner' | 'team_head' | 'member';
    status: 'active' | 'suspended' | 'removed';
    teamIds: string[];
    headTeamIds: string[];
    isMarketingMember: boolean;
    isMarketingHead: boolean;
    timezone: string;
    workspaceName: string;
  },
  proxyUser: null as null | { id: string },
  proxyMemberStatus: 'active' as 'active' | 'suspended' | 'removed' | null,
  storageRemoveSpy: vi.fn(),
  storageListSpy: vi.fn(),
  storageCreateSignedUrlSpy: vi.fn(),
  storageCreateSignedUploadUrlSpy: vi.fn(),
  adminFromImpl: vi.fn(),
  userFromImpl: vi.fn(),
  emailSendSpy: vi.fn(),
  revalidatePathSpy: vi.fn(),
}));

vi.mock('server-only', () => ({}));
vi.mock('next/cache', () => ({
  revalidatePath: mockState.revalidatePathSpy,
  revalidateTag: vi.fn(),
}));
vi.mock('next/navigation', () => ({
  redirect: vi.fn((url: string) => {
    throw new Error(`NEXT_REDIRECT:${url}`);
  }),
}));

vi.mock('@/lib/auth/session', () => ({
  getActiveMemberContext: vi.fn(async () => mockState.userCtx),
  requireActiveMember: vi.fn(async () => {
    if (!mockState.userCtx) throw new Error('NEXT_REDIRECT:/login');
    return mockState.userCtx;
  }),
  requireActionMember: vi.fn(async () => {
    if (!mockState.userCtx) return { ok: false, error: 'Authentication required. Please sign in again.' };
    return { ok: true, ctx: mockState.userCtx };
  }),
  requireActionOwner: vi.fn(async () => {
    if (!mockState.userCtx) return { ok: false, error: 'Authentication required. Please sign in again.' };
    if (mockState.userCtx.role !== 'owner') {
      return { ok: false, error: 'Only the Workspace Owner can perform this action.' };
    }
    return { ok: true, ctx: mockState.userCtx };
  }),
  canManageTeam: (ctx: { role: string; headTeamIds: string[] }, teamId: string) =>
    ctx.role === 'owner' || (ctx.role === 'team_head' && ctx.headTeamIds.includes(teamId)),
  canManageContent: (ctx: { role: string; isMarketingMember: boolean }) =>
    ctx.role === 'owner' || ctx.isMarketingMember,
  canManageContentAccounts: (ctx: { role: string; isMarketingHead: boolean }) =>
    ctx.role === 'owner' || ctx.isMarketingHead,
}));

vi.mock('@/lib/supabase/server', () => ({
  createClient: vi.fn(async () => ({
    from: (table: string) => mockState.userFromImpl(table),
    rpc: vi.fn(async () => ({ data: null, error: null })),
  })),
}));

vi.mock('@/lib/supabase/admin', () => ({
  createAdminClient: vi.fn(() => ({
    from: (table: string) => mockState.adminFromImpl(table),
    storage: {
      from: () => ({
        remove: mockState.storageRemoveSpy,
        list: mockState.storageListSpy,
        createSignedUrl: mockState.storageCreateSignedUrlSpy,
        createSignedUploadUrl: mockState.storageCreateSignedUploadUrlSpy,
      }),
    },
  })),
}));

vi.mock('@/lib/email/resend', () => ({
  escapeHtml: (s: string) => s,
  renderVeyraEmailHtml: () => '<html></html>',
  sendVeyraEmail: mockState.emailSendSpy,
}));

vi.mock('@supabase/ssr', () => ({
  createServerClient: vi.fn((_url: string, _key: string, opts: { cookies: { setAll: (c: Array<{ name: string; value: string; options: Record<string, unknown> }>) => void } }) => ({
    auth: {
      getUser: vi.fn(async () => {
        if (mockState.proxyUser) {
          opts.cookies.setAll([
            { name: 'sb-refresh-token', value: 'refreshed-val', options: { httpOnly: true, path: '/' } },
          ]);
        }
        return { data: { user: mockState.proxyUser } };
      }),
      signOut: vi.fn(async () => {
        opts.cookies.setAll([
          { name: 'sb-access-token', value: '', options: { maxAge: 0, path: '/' } },
          { name: 'sb-refresh-token', value: '', options: { maxAge: 0, path: '/' } },
        ]);
      }),
    },
    from: () => ({
      select: () => ({
        eq: () => ({
          maybeSingle: async () =>
            mockState.proxyMemberStatus ? { data: { status: mockState.proxyMemberStatus } } : { data: null },
        }),
      }),
    }),
  })),
}));

import { sanitizeNextPath } from '@/lib/auth/redirects';
import { redactAuditData } from '@/lib/audit';
import { isSupabaseConfigured } from '@/lib/env';
import { buildCanonicalStoragePath, parseCanonicalStoragePath } from '@/lib/storage/paths';
import { createInviteSchema } from '@/lib/validation/schemas';
import { deleteTaskAttachmentAction, registerTaskAttachmentAction } from '@/app/actions/tasks';
import { inviteMemberAction, revokeInvitationAction } from '@/app/actions/settings';
import {
  toggleAnnouncementPinAction,
  upsertContentItemAction,
  upsertMeetingAction,
} from '@/app/actions/workspace';
import { POST as signedUrlPost } from '@/app/api/files/signed-url/route';
import { proxy } from '@/proxy';

const UUID_TASK = '11111111-1111-4111-8111-111111111111';
const UUID_ATT = '22222222-2222-4222-8222-222222222222';
const UUID_INTENT = '33333333-3333-4333-8333-333333333333';
const UUID_TEAM_A = '44444444-4444-4444-8444-444444444444';
const UUID_TEAM_B = '55555555-5555-4555-8555-555555555555';
const UUID_MEMBER = '66666666-6666-4666-8666-666666666666';
const UUID_OTHER = '77777777-7777-4777-8777-777777777777';
const UUID_ACCOUNT = '88888888-8888-4888-8888-888888888888';

function makeChain(result: { data?: unknown; error?: unknown }) {
  const chain: Record<string, unknown> = {};
  const self = () => chain;
  chain.select = vi.fn(self);
  chain.insert = vi.fn(self);
  chain.update = vi.fn(self);
  chain.delete = vi.fn(self);
  chain.eq = vi.fn(self);
  chain.is = vi.fn(self);
  chain.in = vi.fn(self);
  chain.lt = vi.fn(self);
  chain.order = vi.fn(self);
  chain.limit = vi.fn(self);
  chain.maybeSingle = vi.fn(async () => result);
  chain.single = vi.fn(async () => result);
  return chain;
}

beforeEach(() => {
  vi.clearAllMocks();
  mockState.userCtx = {
    userId: UUID_MEMBER,
    memberId: UUID_MEMBER,
    role: 'member',
    status: 'active',
    teamIds: [UUID_TEAM_A],
    headTeamIds: [],
    isMarketingMember: false,
    isMarketingHead: false,
    timezone: 'Asia/Kolkata',
    workspaceName: 'VEYRA Workspace',
  };
  mockState.proxyUser = null;
  mockState.proxyMemberStatus = 'active';
  mockState.storageRemoveSpy.mockResolvedValue({ error: null });
  mockState.storageListSpy.mockResolvedValue({ data: [], error: null });
  mockState.storageCreateSignedUrlSpy.mockResolvedValue({
    data: { signedUrl: 'https://example.supabase.co/signed/ok' },
    error: null,
  });
  mockState.storageCreateSignedUploadUrlSpy.mockResolvedValue({
    data: { signedUrl: 'https://example.supabase.co/upload/ok', token: 'tok' },
    error: null,
  });
  mockState.emailSendSpy.mockResolvedValue({ status: 'suppressed_dev_filter' });
});

describe('TD-01: Safe attachment registration via upload intents', () => {
  it('rejects arbitrary client storagePath payloads', async () => {
    const res = await registerTaskAttachmentAction({
      taskId: UUID_TASK,
      storagePath: `tasks/${UUID_TASK}/victim.pdf`,
      fileName: 'victim.pdf',
      mimeType: 'application/pdf',
      sizeBytes: 1024,
    });
    expect(res.ok).toBe(false);
    expect(mockState.storageRemoveSpy).not.toHaveBeenCalled();
  });

  it('rejects registering another member’s upload intent without touching Storage', async () => {
    mockState.adminFromImpl.mockReturnValue(
      makeChain({
        data: {
          id: UUID_INTENT,
          entity_type: 'task',
          entity_id: UUID_TASK,
          uploaded_by: UUID_OTHER,
          storage_path: `tasks/${UUID_TASK}/${UUID_INTENT}-doc.pdf`,
          file_name: 'doc.pdf',
          mime_type: 'application/pdf',
          size_bytes: 512,
          status: 'pending',
          expires_at: new Date(Date.now() + 60_000).toISOString(),
          registered_attachment_id: null,
        },
        error: null,
      })
    );

    const res = await registerTaskAttachmentAction({ intentId: UUID_INTENT });
    expect(res.ok).toBe(false);
    expect(mockState.storageRemoveSpy).not.toHaveBeenCalled();
  });

  it('never deletes Storage object when DB metadata insert fails (marks intent failed)', async () => {
    const intentUpdateSpy = vi.fn(() => makeChain({ data: { id: UUID_INTENT }, error: null }));
    mockState.adminFromImpl.mockImplementation((table: string) => {
      if (table === 'attachment_upload_intents') {
        const c = makeChain({
          data: {
            id: UUID_INTENT,
            entity_type: 'task',
            entity_id: UUID_TASK,
            uploaded_by: UUID_MEMBER,
            storage_path: `tasks/${UUID_TASK}/${UUID_INTENT}-doc.pdf`,
            file_name: 'doc.pdf',
            mime_type: 'application/pdf',
            size_bytes: 512,
            status: 'pending',
            expires_at: new Date(Date.now() + 60_000).toISOString(),
            registered_attachment_id: null,
          },
          error: null,
        });
        c.update = intentUpdateSpy;
        return c;
      }
      return makeChain({ data: null, error: null });
    });

    mockState.userFromImpl.mockImplementation((table: string) => {
      if (table === 'tasks') {
        return makeChain({ data: { id: UUID_TASK, team_id: UUID_TEAM_A, owner_id: UUID_MEMBER }, error: null });
      }
      // Simulate DB insert failure on task_attachments
      return makeChain({ data: null, error: { code: '42501', message: 'RLS denied' } });
    });

    mockState.storageListSpy.mockResolvedValue({
      data: [{ name: `${UUID_INTENT}-doc.pdf` }],
      error: null,
    });

    const res = await registerTaskAttachmentAction({ intentId: UUID_INTENT });
    expect(res.ok).toBe(false);
    expect(mockState.storageRemoveSpy).not.toHaveBeenCalled();
    expect(intentUpdateSpy).toHaveBeenCalledWith({ status: 'failed' });
  });

  it('returns idempotent success for already-registered intent without Storage mutation', async () => {
    mockState.adminFromImpl.mockReturnValue(
      makeChain({
        data: {
          id: UUID_INTENT,
          entity_type: 'task',
          entity_id: UUID_TASK,
          uploaded_by: UUID_MEMBER,
          storage_path: `tasks/${UUID_TASK}/${UUID_INTENT}-doc.pdf`,
          file_name: 'doc.pdf',
          mime_type: 'application/pdf',
          size_bytes: 512,
          status: 'registered',
          expires_at: new Date(Date.now() + 60_000).toISOString(),
          registered_attachment_id: UUID_ATT,
        },
        error: null,
      })
    );

    const res = await registerTaskAttachmentAction({ intentId: UUID_INTENT });
    expect(res.ok).toBe(true);
    expect(res.data?.idempotent).toBe(true);
    expect(mockState.storageRemoveSpy).not.toHaveBeenCalled();
  });
});

describe('TD-02: Safe attachment deletion (zero-row RLS protection)', () => {
  it('blocks Storage deletion and activity log when RLS silently deletes 0 rows', async () => {
    const activityInsertSpy = vi.fn(() => makeChain({ data: null, error: null }));
    mockState.userFromImpl.mockReturnValue(makeChain({ data: null, error: null }));
    mockState.adminFromImpl.mockImplementation((table: string) => {
      if (table === 'task_activity') {
        const c = makeChain({ data: null, error: null });
        c.insert = activityInsertSpy;
        return c;
      }
      return makeChain({ data: null, error: null });
    });

    const res = await deleteTaskAttachmentAction(UUID_ATT);
    expect(res.ok).toBe(false);
    expect(mockState.storageRemoveSpy).not.toHaveBeenCalled();
    expect(activityInsertSpy).not.toHaveBeenCalled();
  });

  it('deletes Storage object strictly from DB-returned row on authorised delete', async () => {
    const dbPath = `tasks/${UUID_TASK}/${UUID_INTENT}-report.pdf`;
    const activityInsertSpy = vi.fn(() => Promise.resolve({ error: null }));
    mockState.userFromImpl.mockReturnValue(
      makeChain({
        data: { id: UUID_ATT, task_id: UUID_TASK, storage_path: dbPath, file_name: 'report.pdf' },
        error: null,
      })
    );
    mockState.adminFromImpl.mockReturnValue({ insert: activityInsertSpy });

    const res = await deleteTaskAttachmentAction(UUID_ATT);
    expect(res.ok).toBe(true);
    expect(mockState.storageRemoveSpy).toHaveBeenCalledTimes(1);
    expect(mockState.storageRemoveSpy).toHaveBeenCalledWith([dbPath]);
    expect(activityInsertSpy).toHaveBeenCalledTimes(1);
  });

  it('rejects non-UUID attachment identifiers', async () => {
    const res = await deleteTaskAttachmentAction('not-a-uuid');
    expect(res.ok).toBe(false);
    expect(mockState.storageRemoveSpy).not.toHaveBeenCalled();
  });
});

describe('TD-03: Proxy cookie preservation & suspended user gating', () => {
  it('preserves cleared sign-out cookies on suspended user redirect and API 403', async () => {
    process.env.NEXT_PUBLIC_SUPABASE_URL = 'https://example.supabase.co';
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = 'a'.repeat(40);
    mockState.proxyUser = { id: UUID_MEMBER };
    mockState.proxyMemberStatus = 'suspended';

    const pageRes = await proxy(new NextRequest('http://127.0.0.1:3000/tasks'));
    expect(pageRes.status).toBe(307);
    expect(pageRes.headers.get('location')).toContain('/login?error=access_revoked');
    const pageCookies = pageRes.headers.getSetCookie?.() ?? [pageRes.headers.get('set-cookie') ?? ''];
    expect(pageCookies.join(';')).toContain('sb-access-token=');

    const apiRes = await proxy(new NextRequest('http://127.0.0.1:3000/api/files/signed-url'));
    expect(apiRes.status).toBe(403);
    const apiCookies = apiRes.headers.getSetCookie?.() ?? [apiRes.headers.get('set-cookie') ?? ''];
    expect(apiCookies.join(';')).toContain('sb-access-token=');

    delete process.env.NEXT_PUBLIC_SUPABASE_URL;
    delete process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  });

  it('allows /login?error=access_revoked without redirect loop', async () => {
    process.env.NEXT_PUBLIC_SUPABASE_URL = 'https://example.supabase.co';
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = 'a'.repeat(40);
    mockState.proxyUser = { id: UUID_MEMBER };
    mockState.proxyMemberStatus = 'suspended';

    const res = await proxy(new NextRequest('http://127.0.0.1:3000/login?error=access_revoked'));
    expect(res.status).toBe(200);

    delete process.env.NEXT_PUBLIC_SUPABASE_URL;
    delete process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  });
});

describe('TD-04, TD-05 & NEW-01: Signed URL endpoint & canonical paths', () => {
  it('rejects traversal, encoded, backslash, and non-canonical UUID paths', () => {
    expect(parseCanonicalStoragePath(`tasks/${UUID_TASK}/../secret.pdf`)).toBeNull();
    expect(parseCanonicalStoragePath(`tasks/${UUID_TASK}/%2e%2e/secret.pdf`)).toBeNull();
    expect(parseCanonicalStoragePath(`tasks\\${UUID_TASK}\\doc.pdf`)).toBeNull();
    expect(parseCanonicalStoragePath(`tasks/not-a-uuid/doc.pdf`)).toBeNull();
    expect(parseCanonicalStoragePath(`tasks/${UUID_TASK}/nested/doc.pdf`)).toBeNull();

    const built = buildCanonicalStoragePath({
      folder: 'tasks',
      entityId: UUID_TASK,
      intentId: UUID_INTENT,
      fileName: '../../Plan (Final).pdf',
    });
    expect(parseCanonicalStoragePath(built.storagePath)).not.toBeNull();
  });

  it('rejects legacy arbitrary storagePath download mode completely (D-07)', async () => {
    const req = new Request('http://127.0.0.1:3000/api/files/signed-url', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        mode: 'download',
        storagePath: `tasks/${UUID_TASK}/${UUID_INTENT}-doc.pdf`,
      }),
    });
    const res = await signedUrlPost(req);
    expect(res.status).toBe(400);
    expect(mockState.storageCreateSignedUrlSpy).not.toHaveBeenCalled();
  });

  it('denies non-head marketing member uploading to another member’s content item (TD-05)', async () => {
    mockState.userCtx = {
      ...mockState.userCtx!,
      isMarketingMember: true,
      isMarketingHead: false,
    };
    mockState.userFromImpl.mockReturnValue(
      makeChain({
        data: { id: UUID_TASK, assignee_id: UUID_OTHER, created_by: UUID_OTHER },
        error: null,
      })
    );

    const req = new Request('http://127.0.0.1:3000/api/files/signed-url', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        mode: 'upload',
        entityType: 'content',
        entityId: UUID_TASK,
        fileName: 'draft.pdf',
        mimeType: 'application/pdf',
        sizeBytes: 1024,
      }),
    });
    const res = await signedUrlPost(req);
    expect(res.status).toBe(403);
    expect(mockState.storageCreateSignedUploadUrlSpy).not.toHaveBeenCalled();
  });

  it('returns 401 when unauthenticated or suspended', async () => {
    mockState.userCtx = null;
    const req = new Request('http://127.0.0.1:3000/api/files/signed-url', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ mode: 'download', entityType: 'task', attachmentId: UUID_ATT }),
    });
    const res = await signedUrlPost(req);
    expect(res.status).toBe(401);
  });
});

describe('TD-09, TD-10, TD-12, TD-13, TD-15 & NEW-04..10 hardening', () => {
  it('hardens open-redirect helper against //, /\\, backslashes and cross-origin URLs', () => {
    expect(sanitizeNextPath('/tasks?filter=blocked')).toBe('/tasks?filter=blocked');
    expect(sanitizeNextPath('//evil.com')).toBe('/');
    expect(sanitizeNextPath('/\\evil.com')).toBe('/');
    expect(sanitizeNextPath('https://evil.com/phish')).toBe('/');
    expect(sanitizeNextPath('/tasks\r\nSet-Cookie:x')).toBe('/');
  });

  it('redacts sensitive fields recursively from audit log payloads', () => {
    const clean = redactAuditData({
      email: 'a@b.test',
      password: 'secret',
      nested: { token_hash: 'abc', api_key: '123', role: 'member' },
    }) as Record<string, unknown>;
    expect(clean.email).toBe('a@b.test');
    expect(clean.password).toBe('[REDACTED]');
    expect((clean.nested as Record<string, unknown>).token_hash).toBe('[REDACTED]');
    expect((clean.nested as Record<string, unknown>).api_key).toBe('[REDACTED]');
    expect((clean.nested as Record<string, unknown>).role).toBe('member');
  });

  it('rejects placeholder values in isSupabaseConfigured()', () => {
    const prevUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const prevAnon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    process.env.NEXT_PUBLIC_SUPABASE_URL = 'https://YOUR_PROJECT_REF.supabase.co';
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = 'YOUR_SUPABASE_ANON_KEY';
    expect(isSupabaseConfigured()).toBe(false);
    if (prevUrl === undefined) delete process.env.NEXT_PUBLIC_SUPABASE_URL;
    else process.env.NEXT_PUBLIC_SUPABASE_URL = prevUrl;
    if (prevAnon === undefined) delete process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    else process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = prevAnon;
  });

  it('enforces createInviteSchema head-team subset and role rule (TD-15)', () => {
    expect(
      createInviteSchema.safeParse({
        email: 'head@example.com',
        role: 'team_head',
        initialTeamIds: [UUID_TEAM_A],
        initialHeadTeamIds: [UUID_TEAM_B],
      }).success
    ).toBe(false);
    expect(
      createInviteSchema.safeParse({
        email: 'mem@example.com',
        role: 'member',
        initialTeamIds: [UUID_TEAM_A],
        initialHeadTeamIds: [UUID_TEAM_A],
      }).success
    ).toBe(false);
    expect(
      createInviteSchema.safeParse({
        email: 'head@example.com',
        role: 'team_head',
        initialTeamIds: [UUID_TEAM_A],
        initialHeadTeamIds: [UUID_TEAM_A],
      }).success
    ).toBe(true);
  });

  it('returns { ok: false } on zero-row RLS updates and invalid UUIDs (TD-09, TD-10)', async () => {
    mockState.userFromImpl.mockReturnValue(makeChain({ data: null, error: null }));
    mockState.adminFromImpl.mockReturnValue(makeChain({ data: null, error: null }));
    mockState.userCtx = { ...mockState.userCtx!, role: 'owner' };

    expect((await toggleAnnouncementPinAction(UUID_TASK, true)).ok).toBe(false);
    expect((await revokeInvitationAction('bad-id')).ok).toBe(false);
    expect((await revokeInvitationAction(UUID_TASK)).ok).toBe(false);
  });

  it('preserves original posted_at when editing an already-posted content item (TD-12)', async () => {
    const originalPostedAt = '2026-11-01T10:00:00.000Z';
    const updateSpy = vi.fn(() => makeChain({ data: { id: UUID_TASK }, error: null }));
    mockState.userCtx = { ...mockState.userCtx!, role: 'owner' };
    mockState.userFromImpl.mockImplementation(() => {
      const c = makeChain({
        data: { id: UUID_TASK, stage: 'posted', posted_at: originalPostedAt },
        error: null,
      });
      c.update = updateSpy;
      return c;
    });

    const res = await upsertContentItemAction({
      id: UUID_TASK,
      title: 'Updated Caption',
      accountId: UUID_ACCOUNT,
      platform: 'linkedin',
      stage: 'posted',
    });
    expect(res.ok).toBe(true);
    const updateCalls = updateSpy.mock.calls as unknown as Array<[Record<string, unknown>]>;
    expect(updateCalls[0]?.[0]?.posted_at).toBe(originalPostedAt);
  });

  it('never returns inviteUrl in production mode even when email send fails (TD-13)', async () => {
    const prevMode = process.env.APP_EMAIL_MODE;
    process.env.APP_EMAIL_MODE = 'production';
    mockState.userCtx = { ...mockState.userCtx!, role: 'owner' };
    mockState.emailSendSpy.mockResolvedValue({ status: 'failed', errorMessage: 'Provider down' });
    mockState.adminFromImpl.mockImplementation((table: string) => {
      if (table === 'workspace_settings') {
        return makeChain({ data: { invite_expiry_hours: 72, workspace_name: 'VEYRA' }, error: null });
      }
      if (table === 'invitations') {
        return makeChain({ data: { id: UUID_ATT }, error: null });
      }
      return makeChain({ data: null, error: null });
    });

    const res = await inviteMemberAction({
      email: 'new-member@example.com',
      role: 'member',
      initialTeamIds: [UUID_TEAM_A],
      initialHeadTeamIds: [],
    });
    if (prevMode === undefined) delete process.env.APP_EMAIL_MODE;
    else process.env.APP_EMAIL_MODE = prevMode;
    expect(res.ok).toBe(true);
    expect(res.data?.inviteUrl).toBeUndefined();
  });

  it('blocks Team Head from editing another team’s meeting or moving team_id (NEW-04)', async () => {
    mockState.userCtx = {
      ...mockState.userCtx!,
      role: 'team_head',
      headTeamIds: [UUID_TEAM_A],
    };
    mockState.userFromImpl.mockReturnValue(
      makeChain({ data: { id: UUID_TASK, team_id: UUID_TEAM_B }, error: null })
    );
    const res = await upsertMeetingAction({
      id: UUID_TASK,
      title: 'Hijacked Meeting',
      startsAt: new Date().toISOString(),
      teamId: UUID_TEAM_A,
      agendaMd: '',
      notesMd: '',
      decisionsMd: '',
      participantIds: [],
    });
    expect(res.ok).toBe(false);
  });
});

describe('Migration 0004 static SQL integrity', () => {
  const m4 = fs.readFileSync(
    path.join(process.cwd(), 'supabase/migrations/0004_phase1_security_hardening.sql'),
    'utf8'
  );

  it('adds upload intents table with RLS, hardened storage policy, triggers, CHECK, and REVOKE/GRANT', () => {
    expect(m4).toContain('CREATE TABLE public.attachment_upload_intents');
    expect(m4).toContain('ALTER TABLE public.attachment_upload_intents ENABLE ROW LEVEL SECURITY');
    expect(m4).toContain('FROM public.task_attachments ta');
    expect(m4).toContain('invitations_head_teams_subset_chk');
    expect(m4).toContain('enforce_task_comment_immutability');
    expect(m4).toContain('enforce_meeting_write_guards');
    expect(m4).toContain('enforce_content_item_guards');
    expect(m4).toContain('enforce_profile_immutability');
    expect(m4).toContain('enforce_team_goal_immutability');
    expect(m4).toContain('REVOKE ALL ON FUNCTION public.convert_action_item_to_task(uuid) FROM PUBLIC, anon');
    expect(m4).toContain('REVOKE ALL ON FUNCTION public.enforce_task_write_guards() FROM PUBLIC, anon, authenticated');
    expect(m4).toContain('SET search_path = public');
  });
});
