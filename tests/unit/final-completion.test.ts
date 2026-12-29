import { describe, expect, it } from 'vitest';
import {
  archiveEntitySchema,
  deleteTaskCommentSchema,
  editTaskCommentSchema,
  resetPasswordSchema,
  workspaceSearchSchema,
} from '@/lib/validation/schemas';
import { toDateKeyInTz, toDateTimeLocalInTz } from '@/lib/format/labels';

const validUuid = '11111111-1111-4111-8111-111111111111';

describe('Final completion validation schemas', () => {
  it('validates task comment edits and deletes strictly', () => {
    expect(
      editTaskCommentSchema.safeParse({ commentId: validUuid, taskId: validUuid, body: 'Updated note' }).success
    ).toBe(true);
    expect(
      editTaskCommentSchema.safeParse({ commentId: validUuid, taskId: validUuid, body: '   ' }).success
    ).toBe(false);
    expect(
      editTaskCommentSchema.safeParse({
        commentId: validUuid,
        taskId: validUuid,
        body: 'Injected',
        authorId: validUuid,
      }).success
    ).toBe(false);

    expect(
      deleteTaskCommentSchema.safeParse({ commentId: validUuid, taskId: validUuid }).success
    ).toBe(true);
    expect(
      deleteTaskCommentSchema.safeParse({ commentId: 'bad-id', taskId: validUuid }).success
    ).toBe(false);
  });

  it('validates recoverable archive toggle strictly', () => {
    expect(archiveEntitySchema.safeParse({ id: validUuid, archived: true }).success).toBe(true);
    expect(archiveEntitySchema.safeParse({ id: validUuid, archived: false }).success).toBe(true);
    expect(archiveEntitySchema.safeParse({ id: validUuid, archived: 'yes' }).success).toBe(false);
  });

  it('enforces strong password recovery requirements', () => {
    expect(
      resetPasswordSchema.safeParse({ password: 'short', confirmPassword: 'short' }).success
    ).toBe(false);
    expect(
      resetPasswordSchema.safeParse({ password: 'onlylettersonly', confirmPassword: 'onlylettersonly' }).success
    ).toBe(false);
    expect(
      resetPasswordSchema.safeParse({ password: 'StrongPassword99', confirmPassword: 'DifferentPassword99' }).success
    ).toBe(false);
    expect(
      resetPasswordSchema.safeParse({ password: 'StrongPassword99', confirmPassword: 'StrongPassword99' }).success
    ).toBe(true);
  });

  it('validates bounded workspace search queries', () => {
    expect(workspaceSearchSchema.safeParse({ query: '   ' }).success).toBe(false);
    expect(workspaceSearchSchema.safeParse({ query: 'launch deck' }).success).toBe(true);
    expect(workspaceSearchSchema.safeParse({ query: 'a'.repeat(120) }).success).toBe(false);
  });
});

describe('Asia/Kolkata content & meeting date helpers', () => {
  it('converts UTC timestamps near midnight to correct Asia/Kolkata date key', () => {
    // 2026-12-28T22:00:00Z = 2026-12-29 03:30 IST
    expect(toDateKeyInTz('2026-12-28T22:00:00Z', 'Asia/Kolkata')).toBe('2026-12-29');
    expect(toDateTimeLocalInTz('2026-12-28T22:00:00Z', 'Asia/Kolkata')).toBe('2026-12-29T03:30');
  });
});
