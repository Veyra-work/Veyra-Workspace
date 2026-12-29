import { z } from 'zod';

const uuid = z.string().uuid('Invalid identifier');
const optionalDate = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Use YYYY-MM-DD format')
  .or(z.literal(''))
  .transform((v) => (v === '' ? null : v))
  .nullable()
  .optional();

export const loginSchema = z.object({
  email: z.string().trim().email('Enter a valid email address').max(254),
  password: z.string().min(8, 'Password must be at least 8 characters').max(128),
});

export const magicLinkSchema = z.object({
  email: z.string().trim().email('Enter a valid email address').max(254),
});

export const inviteAcceptSchema = z
  .object({
    token: z.string().min(20).max(200),
    fullName: z.string().trim().min(2, 'Enter your full name').max(120),
    title: z.string().trim().max(80).optional(),
    password: z
      .string()
      .min(10, 'Password must be at least 10 characters')
      .max(128)
      .regex(/[A-Za-z]/, 'Include at least one letter')
      .regex(/[0-9]/, 'Include at least one number'),
    confirmPassword: z.string(),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: 'Passwords do not match',
    path: ['confirmPassword'],
  });

export const uuidSchema = uuid;

export const createInviteSchema = z
  .object({
    email: z.string().trim().toLowerCase().email('Enter a valid email address').max(254),
    role: z.enum(['owner', 'team_head', 'member']),
    initialTeamIds: z.array(uuid).default([]),
    initialHeadTeamIds: z.array(uuid).default([]),
  })
  .refine(
    (d) => d.initialHeadTeamIds.every((id) => d.initialTeamIds.includes(id)),
    {
      message: 'Headed departments must also be included in assigned departments.',
      path: ['initialHeadTeamIds'],
    }
  )
  .refine(
    (d) => d.initialHeadTeamIds.length === 0 || d.role !== 'member',
    {
      message: 'Team Members cannot be invited as department heads.',
      path: ['role'],
    }
  );

export const updateMemberRoleStatusSchema = z
  .object({
    memberId: uuid,
    role: z.enum(['owner', 'team_head', 'member']),
    status: z.enum(['active', 'suspended', 'removed']),
  })
  .strict();

export const setMemberTeamAssignmentSchema = z
  .object({
    teamId: uuid,
    memberId: uuid,
    assigned: z.boolean(),
    isHead: z.boolean(),
  })
  .strict();

export const toggleAnnouncementPinSchema = z
  .object({
    id: uuid,
    isPinned: z.boolean(),
  })
  .strict();

export const convertActionItemSchema = z
  .object({
    actionItemId: uuid,
    meetingId: uuid,
  })
  .strict();

export const taskStatusSchema = z.enum(['todo', 'in_progress', 'review', 'done']);
export const taskPrioritySchema = z.enum(['low', 'medium', 'high', 'urgent']);

export const createTaskSchema = z
  .object({
    title: z.string().trim().min(2, 'Title is required').max(200),
    description: z.string().trim().max(10000).optional(),
    teamId: uuid,
    ownerId: uuid.nullable().optional(),
    priority: taskPrioritySchema.default('medium'),
    status: taskStatusSchema.default('todo'),
    dueDate: optionalDate,
    isBlocked: z.boolean().default(false),
    blockerReason: z.string().trim().max(1000).optional(),
  })
  .refine((d) => !d.isBlocked || (d.blockerReason && d.blockerReason.trim().length >= 3), {
    message: 'A blocker reason (at least 3 characters) is required when marking a task blocked.',
    path: ['blockerReason'],
  });

export const updateTaskAdminSchema = z
  .object({
    taskId: uuid,
    title: z.string().trim().min(2).max(200).optional(),
    description: z.string().trim().max(10000).nullable().optional(),
    teamId: uuid.optional(),
    ownerId: uuid.nullable().optional(),
    priority: taskPrioritySchema.optional(),
    status: taskStatusSchema.optional(),
    position: z.number().finite().min(0).optional(),
    dueDate: optionalDate,
    isBlocked: z.boolean().optional(),
    blockerReason: z.string().trim().max(1000).nullable().optional(),
  })
  .refine(
    (d) =>
      d.isBlocked !== true ||
      (typeof d.blockerReason === 'string' && d.blockerReason.trim().length >= 3),
    {
      message: 'A blocker reason (at least 3 characters) is required when marking a task blocked.',
      path: ['blockerReason'],
    }
  );

/** Strict whitelist for Team Members updating their own assigned task. */
export const updateTaskMemberSchema = z
  .object({
    taskId: uuid,
    status: taskStatusSchema.optional(),
    position: z.number().finite().min(0).optional(),
    isBlocked: z.boolean().optional(),
    blockerReason: z.string().trim().max(1000).nullable().optional(),
  })
  .strict()
  .refine(
    (d) =>
      d.isBlocked !== true ||
      (typeof d.blockerReason === 'string' && d.blockerReason.trim().length >= 3),
    {
      message: 'A blocker reason (at least 3 characters) is required when marking a task blocked.',
      path: ['blockerReason'],
    }
  );

export const taskCommentSchema = z.object({
  taskId: uuid,
  body: z.string().trim().min(1, 'Comment cannot be empty').max(5000),
});

export const editTaskCommentSchema = z
  .object({
    commentId: uuid,
    taskId: uuid,
    body: z.string().trim().min(1, 'Comment cannot be empty').max(5000),
  })
  .strict();

export const deleteTaskCommentSchema = z
  .object({
    commentId: uuid,
    taskId: uuid,
  })
  .strict();

export const archiveEntitySchema = z
  .object({
    id: uuid,
    archived: z.boolean(),
  })
  .strict();

export const resetPasswordSchema = z
  .object({
    password: z
      .string()
      .min(10, 'Password must be at least 10 characters')
      .max(128)
      .regex(/[A-Za-z]/, 'Include at least one letter')
      .regex(/[0-9]/, 'Include at least one number'),
    confirmPassword: z.string(),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: 'Passwords do not match',
    path: ['confirmPassword'],
  });

export const workspaceSearchSchema = z.object({
  query: z.string().trim().min(1).max(100),
});

export const teamGoalSchema = z.object({
  id: uuid.optional(),
  teamId: uuid,
  title: z.string().trim().min(2, 'Goal title is required').max(160),
  description: z.string().trim().max(2000).nullable().optional(),
  targetDate: optionalDate,
  progressPct: z.coerce.number().int().min(0).max(100).default(0),
  status: z.enum(['not_started', 'on_track', 'at_risk', 'completed']).default('not_started'),
});

export const createTeamSchema = z.object({
  name: z.string().trim().min(2).max(80),
  slug: z
    .string()
    .trim()
    .toLowerCase()
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'Use lowercase letters, numbers, and hyphens only'),
  description: z.string().trim().max(500).default(''),
  motifKey: z.enum(['tech', 'bizdev', 'marketing', 'default']).default('default'),
});

export const announcementSchema = z
  .object({
    title: z.string().trim().min(2, 'Title is required').max(180),
    body: z.string().trim().min(4, 'Message is required').max(10000),
    scope: z.enum(['workspace', 'team']),
    teamId: uuid.nullable().optional(),
    isPinned: z.boolean().default(false),
  })
  .refine((d) => (d.scope === 'workspace' ? !d.teamId : Boolean(d.teamId)), {
    message: 'Team-scoped announcements must select a team.',
    path: ['teamId'],
  });

export const contentAccountSchema = z.object({
  name: z.string().trim().min(2).max(100),
  accountType: z.enum(['official', 'founder']),
  platform: z.enum(['linkedin', 'instagram', 'x', 'youtube', 'newsletter', 'other']),
  handle: z.string().trim().max(100).nullable().optional(),
  ownerMemberId: uuid.nullable().optional(),
});

export const contentItemSchema = z.object({
  id: uuid.optional(),
  title: z.string().trim().min(2, 'Title is required').max(180),
  accountId: uuid,
  platform: z.enum(['linkedin', 'instagram', 'x', 'youtube', 'newsletter', 'other']),
  assigneeId: uuid.nullable().optional(),
  caption: z.string().trim().max(5000).nullable().optional(),
  scriptNotes: z.string().trim().max(10000).nullable().optional(),
  externalLink: z
    .string()
    .trim()
    .url('Enter a valid URL starting with https://')
    .or(z.literal(''))
    .transform((v) => (v === '' ? null : v))
    .nullable()
    .optional(),
  scheduledFor: z.string().nullable().optional(),
  stage: z.enum(['idea', 'script', 'edit', 'approval', 'posted']).default('idea'),
});

export const weeklyUpdateSchema = z.object({
  weekStartDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  doneMd: z.string().max(10000).default(''),
  doingMd: z.string().max(10000).default(''),
  stuckMd: z.string().max(10000).default(''),
  submit: z.boolean().default(false),
});

export const weeklyUpdateReviewSchema = z.object({
  updateId: uuid,
  reviewNote: z.string().trim().min(1, 'Add a brief review note').max(2000),
});

export const meetingSchema = z.object({
  id: uuid.optional(),
  title: z.string().trim().min(2, 'Meeting title is required').max(180),
  startsAt: z.string().min(1, 'Start date and time required'),
  endsAt: z.string().nullable().optional(),
  locationOrUrl: z.string().trim().max(500).nullable().optional(),
  teamId: uuid.nullable().optional(),
  agendaMd: z.string().max(15000).default(''),
  notesMd: z.string().max(25000).default(''),
  decisionsMd: z.string().max(15000).default(''),
  participantIds: z.array(uuid).default([]),
});

export const meetingActionItemSchema = z.object({
  meetingId: uuid,
  description: z.string().trim().min(2, 'Description is required').max(500),
  responsibleMemberId: uuid.nullable().optional(),
  teamId: uuid.nullable().optional(),
  dueDate: optionalDate,
});

function isValidIanaTimezone(tz: string): boolean {
  try {
    Intl.DateTimeFormat(undefined, { timeZone: tz });
    return true;
  } catch {
    return false;
  }
}

export const workspaceSettingsSchema = z.object({
  workspaceName: z.string().trim().min(2).max(80),
  timezone: z
    .string()
    .trim()
    .min(3)
    .max(64)
    .refine(isValidIanaTimezone, 'Enter a valid IANA timezone (e.g. Asia/Kolkata).'),
  weekStartDay: z.coerce.number().int().min(1).max(7),
  weeklyUpdateDueDay: z.coerce.number().int().min(1).max(7),
  weeklyUpdateDueHour: z.coerce.number().int().min(0).max(23),
  weeklyUpdateDueMinute: z.coerce.number().int().min(0).max(59),
  allowEditAfterSubmit: z.boolean(),
  inviteExpiryHours: z.coerce.number().int().min(1).max(336),
  emailRemindersEnabled: z.boolean(),
});

export const profilePrefsSchema = z.object({
  fullName: z.string().trim().min(2).max(120),
  displayName: z.string().trim().max(60).nullable().optional(),
  title: z.string().trim().max(80).nullable().optional(),
  emailNotifications: z.boolean(),
  qualityTierPref: z.enum(['auto', 'high', 'reduced', 'off']),
});
