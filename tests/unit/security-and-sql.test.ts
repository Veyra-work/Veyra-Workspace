import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import { parseEmailAllowlist } from '@/lib/env';
import {
  contentItemSchema,
  inviteAcceptSchema,
  workspaceSettingsSchema,
} from '@/lib/validation/schemas';
import { safeErrorMessage } from '@/lib/utils';
import { escapeHtml, renderVeyraEmailHtml, sendVeyraEmail } from '@/lib/email/resend';

vi.mock('server-only', () => ({}));

const root = process.cwd();

describe('Email security & dev allowlist enforcement', () => {
  it('parses allowlist emails normalized to lowercase', () => {
    const list = parseEmailAllowlist(' Tester@Example.COM , invalid, qa@veyra.test ');
    expect(list.has('tester@example.com')).toBe(true);
    expect(list.has('qa@veyra.test')).toBe(true);
    expect(list.has('invalid')).toBe(false);
  });

  it('escapes HTML and rejects javascript: URLs in email templates', () => {
    const html = renderVeyraEmailHtml({
      eyebrow: 'Alert',
      heading: '<script>alert(1)</script>',
      bodyHtml: `<p>${escapeHtml('<img src=x onerror=alert(1)>')}</p>`,
      ctaLabel: 'Click',
      ctaUrl: 'javascript:alert(1)',
    });
    expect(html).not.toContain('<script>');
    expect(html).not.toContain('javascript:alert(1)');
    expect(html).toContain('href="#"');
    expect(html).toContain('VEYRA');
  });

  it('suppresses outbound email in test mode when recipient is not allowlisted', async () => {
    const prevMode = process.env.APP_EMAIL_MODE;
    const prevAllow = process.env.EMAIL_ALLOWLIST;
    process.env.APP_EMAIL_MODE = 'test';
    process.env.EMAIL_ALLOWLIST = 'qa-only@example.com';

    const res = await sendVeyraEmail({
      to: 'real-person@example.com',
      subject: 'Test',
      html: '<p>Hi</p>',
      text: 'Hi',
    });

    process.env.APP_EMAIL_MODE = prevMode;
    process.env.EMAIL_ALLOWLIST = prevAllow;
    expect(res.status).toBe('suppressed_dev_filter');
  });
});

describe('Schema & safe error hardening', () => {
  it('rejects invalid IANA timezones in workspace settings', () => {
    const base = {
      workspaceName: 'VEYRA Workspace',
      weekStartDay: 1,
      weeklyUpdateDueDay: 5,
      weeklyUpdateDueHour: 18,
      weeklyUpdateDueMinute: 0,
      allowEditAfterSubmit: true,
      inviteExpiryHours: 72,
      emailRemindersEnabled: true,
    };
    expect(workspaceSettingsSchema.safeParse({ ...base, timezone: 'Asia/Kolkata' }).success).toBe(true);
    expect(workspaceSettingsSchema.safeParse({ ...base, timezone: 'Mars/Olympus' }).success).toBe(false);
  });

  it('enforces invite acceptance password policy and matching confirmation', () => {
    const token = 'a'.repeat(40);
    expect(
      inviteAcceptSchema.safeParse({
        token,
        fullName: 'Test Member',
        password: 'weak',
        confirmPassword: 'weak',
      }).success
    ).toBe(false);
    expect(
      inviteAcceptSchema.safeParse({
        token,
        fullName: 'Test Member',
        password: 'StrongPassword123',
        confirmPassword: 'DifferentPassword123',
      }).success
    ).toBe(false);
    expect(
      inviteAcceptSchema.safeParse({
        token,
        fullName: 'Test Member',
        password: 'StrongPassword123',
        confirmPassword: 'StrongPassword123',
      }).success
    ).toBe(true);
  });

  it('rejects non-URL external links in content items', () => {
    const res = contentItemSchema.safeParse({
      title: 'Post',
      accountId: '11111111-1111-4111-8111-111111111111',
      platform: 'linkedin',
      externalLink: 'not-a-url',
    });
    expect(res.success).toBe(false);
  });

  it('masks raw PostgreSQL/PostgREST errors from clients', () => {
    const leaked = safeErrorMessage(new Error('PGRST204 duplicate key violates unique constraint'));
    expect(leaked).toBe('Something went wrong. Please try again.');
  });
});

describe('SQL migrations, seed & Supabase config static integrity', () => {
  const m1 = fs.readFileSync(path.join(root, 'supabase/migrations/0001_init_schema.sql'), 'utf8');
  const m2 = fs.readFileSync(path.join(root, 'supabase/migrations/0002_rls_and_triggers.sql'), 'utf8');
  const m3 = fs.readFileSync(path.join(root, 'supabase/migrations/0003_rpcs.sql'), 'utf8');
  const seed = fs.readFileSync(path.join(root, 'supabase/seed.sql'), 'utf8');
  const cfg = fs.readFileSync(path.join(root, 'supabase/config.toml'), 'utf8');

  it('enables RLS on every single table defined in migration 0001', () => {
    const created = [...m1.matchAll(/CREATE TABLE\s+([a-z_]+)/g)].map((m) => m[1]);
    const rlsEnabled = new Set(
      [...m2.matchAll(/ALTER TABLE\s+([a-z_]+)\s+ENABLE ROW LEVEL SECURITY/g)].map((m) => m[1])
    );
    expect(created.length).toBeGreaterThanOrEqual(21);
    for (const tbl of created) {
      expect(rlsEnabled.has(tbl), `Missing RLS on ${tbl}`).toBe(true);
    }
  });

  it('keeps public sign-up disabled and storage bucket private', () => {
    expect(cfg).toMatch(/enable_signup\s*=\s*false/);
    expect(m2).toMatch(/'workspace-attachments'[\s\S]*false,/);
    expect(m2).not.toContain('image/svg+xml');
  });

  it('enforces key invariants (no blocked stage, mandatory reason, unique dedupe & conversion, fixed triggers)', () => {
    expect(m1).toMatch(/CREATE TYPE task_status AS ENUM \('todo', 'in_progress', 'review', 'done'\)/);
    expect(m1).toContain('tasks_blocked_reason_required_chk');
    expect(m1).toMatch(/source_action_item_id uuid UNIQUE/);
    expect(m1).toMatch(/dedupe_key text NOT NULL UNIQUE/);
    expect(m3).toContain('FOR UPDATE');
    expect(m3).toContain('notifications_enforce_read_only');
    expect(m3).toContain('profiles_enforce_email_immutable');
  });

  it('seeds only structural Asia/Kolkata settings and the 3 empty teams (no fake users)', () => {
    expect(seed).toContain("'Asia/Kolkata'");
    expect(seed).toContain("'Tech & Product'");
    expect(seed).toContain("'Business Development'");
    expect(seed).toContain("'Marketing'");
    expect(seed).not.toMatch(/INSERT INTO (profiles|workspace_members|tasks|invitations)/i);
  });
});

describe('Cron route authentication guard', () => {
  it('rejects missing or invalid CRON_SECRET and accepts valid Bearer secret', async () => {
    const { GET } = await import('@/app/api/cron/reminders/route');
    const prevSecret = process.env.CRON_SECRET;
    process.env.CRON_SECRET = 'test-cron-secret-value-at-least-16-chars';

    const rMissing = await GET(new Request('http://localhost:3000/api/cron/reminders'));
    expect(rMissing.status).toBe(401);

    const rWrong = await GET(
      new Request('http://localhost:3000/api/cron/reminders', {
        headers: { Authorization: 'Bearer wrong-secret-value-12345' },
      })
    );
    expect(rWrong.status).toBe(401);

    const rValid = await GET(
      new Request('http://localhost:3000/api/cron/reminders', {
        headers: { Authorization: 'Bearer test-cron-secret-value-at-least-16-chars' },
      })
    );
    // Supabase env intentionally absent locally -> 503 after passing 401 auth check
    expect(rValid.status).toBe(503);

    process.env.CRON_SECRET = prevSecret;
  });
});
