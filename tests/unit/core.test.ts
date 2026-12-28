import { describe, expect, it } from 'vitest';
import {
  addDaysToDateString,
  getTodayDateString,
  getWeekStartDateString,
  isDueThisWeek,
  isDueTomorrow,
  isOverdue,
  isPastWeeklyDeadline,
} from '@/lib/timezone';
import {
  announcementSchema,
  createTaskSchema,
  updateTaskMemberSchema,
} from '@/lib/validation/schemas';
import { ALLOWED_ATTACHMENT_MIME_TYPES } from '@/lib/constants';
import { sanitizeFileName } from '@/lib/utils';

describe('Asia/Kolkata timezone utilities', () => {
  it('computes local date across UTC midnight boundary in IST (+05:30)', () => {
    // 2026-12-28T20:00:00Z is 2026-12-29 01:30 IST
    const instant = new Date('2026-12-28T20:00:00Z');
    expect(getTodayDateString('Asia/Kolkata', instant)).toBe('2026-12-29');
    expect(getTodayDateString('UTC', instant)).toBe('2026-12-28');
  });

  it('computes Monday ISO week start in IST', () => {
    // Sunday 2026-12-27 12:00 IST belongs to week starting 2026-12-21
    const sunday = new Date('2026-12-27T06:30:00Z');
    expect(getWeekStartDateString('Asia/Kolkata', 1, sunday)).toBe('2026-12-21');
  });

  it('detects due tomorrow, due this week, and overdue correctly', () => {
    const now = new Date('2026-12-28T06:00:00Z'); // Monday 2026-12-28 11:30 IST
    expect(isDueTomorrow('2026-12-29', 'Asia/Kolkata', now)).toBe(true);
    expect(isDueTomorrow('2026-12-28', 'Asia/Kolkata', now)).toBe(false);
    expect(isOverdue('2026-12-27', 'in_progress', 'Asia/Kolkata', now)).toBe(true);
    expect(isOverdue('2026-12-27', 'done', 'Asia/Kolkata', now)).toBe(false);
    expect(isDueThisWeek('2027-01-03', 'Asia/Kolkata', 1, now)).toBe(true);
    expect(addDaysToDateString('2026-12-28', 7)).toBe('2027-01-04');
  });

  it('evaluates configurable Friday 18:00 IST weekly deadline', () => {
    const before = new Date('2027-01-01T12:00:00Z'); // Fri 17:30 IST
    const after = new Date('2027-01-01T12:35:00Z'); // Fri 18:05 IST
    expect(isPastWeeklyDeadline(5, 18, 0, 1, 'Asia/Kolkata', before)).toBe(false);
    expect(isPastWeeklyDeadline(5, 18, 0, 1, 'Asia/Kolkata', after)).toBe(true);
  });
});

describe('Security & domain validation schemas', () => {
  const validUuid = '11111111-1111-4111-8111-111111111111';

  it('requires blocker reason when task is marked blocked', () => {
    const bad = createTaskSchema.safeParse({
      title: 'Verify launch copy',
      teamId: validUuid,
      isBlocked: true,
      blockerReason: ' ',
    });
    expect(bad.success).toBe(false);

    const good = createTaskSchema.safeParse({
      title: 'Verify launch copy',
      teamId: validUuid,
      isBlocked: true,
      blockerReason: 'Waiting for founder sign-off on tagline.',
    });
    expect(good.success).toBe(true);
  });

  it('rejects protected ownership field tampering by team members via strict schema', () => {
    const tamper = updateTaskMemberSchema.safeParse({
      taskId: validUuid,
      status: 'done',
      ownerId: validUuid,
    });
    expect(tamper.success).toBe(false);

    const valid = updateTaskMemberSchema.safeParse({
      taskId: validUuid,
      status: 'review',
      isBlocked: false,
    });
    expect(valid.success).toBe(true);
  });

  it('enforces announcement scope/team pairing', () => {
    expect(
      announcementSchema.safeParse({
        title: 'Team update',
        body: 'Important milestone note',
        scope: 'team',
        teamId: null,
      }).success
    ).toBe(false);

    expect(
      announcementSchema.safeParse({
        title: 'All hands',
        body: 'Meeting moved to Friday',
        scope: 'workspace',
        teamId: validUuid,
      }).success
    ).toBe(false);
  });

  it('blocks SVG and HTML uploads while sanitising filenames', () => {
    expect(ALLOWED_ATTACHMENT_MIME_TYPES.has('image/svg+xml')).toBe(false);
    expect(ALLOWED_ATTACHMENT_MIME_TYPES.has('text/html')).toBe(false);
    expect(ALLOWED_ATTACHMENT_MIME_TYPES.has('application/pdf')).toBe(true);
    expect(sanitizeFileName('../../evil<script>.pdf')).toBe('evil_script_.pdf');
  });
});
