import type {
  ContentPlatform,
  ContentStage,
  TaskPriority,
  TaskStatus,
  TeamMotifKey,
} from '@/types/database';

/**
 * STRICTLY FICTIONAL SAMPLE DATA for the isolated `/demo` interactive preview.
 * Zero real VEYRA member identities, emails, credentials, or live workspace data.
 */

export interface DemoTeam {
  slug: string;
  name: string;
  description: string;
  motifKey: TeamMotifKey;
  headLabel: string;
  memberLabels: string[];
  goals: { id: string; title: string; progressPct: number; status: 'on_track' | 'at_risk' | 'completed' }[];
}

export interface DemoTask {
  id: string;
  code: string;
  title: string;
  description: string;
  teamSlug: string;
  teamName: string;
  ownerLabel: string;
  priority: TaskPriority;
  status: TaskStatus;
  dueDate: string;
  isBlocked: boolean;
  blockerReason: string | null;
  commentsCount: number;
  attachmentsCount: number;
  sourceMeeting?: string;
}

export interface DemoContentItem {
  id: string;
  title: string;
  accountName: string;
  accountType: 'official' | 'founder';
  platform: ContentPlatform;
  assigneeLabel: string;
  stage: ContentStage;
  scheduledDate: string;
  caption: string;
}

export interface DemoMeeting {
  id: string;
  title: string;
  whenLabel: string;
  teamName: string;
  agenda: string;
  decisions: string;
  actionItems: {
    id: string;
    description: string;
    ownerLabel: string;
    teamName: string;
    dueDate: string;
    convertedCode: string | null;
  }[];
}

export interface DemoNotification {
  id: string;
  type: 'task_assigned' | 'task_blocked' | 'task_due_tomorrow' | 'task_overdue' | 'weekly_update_missing';
  title: string;
  body: string;
  when: string;
  read: boolean;
}

export const DEMO_TEAMS: DemoTeam[] = [
  {
    slug: 'tech-product',
    name: 'Tech & Product',
    description: 'Technology, product architecture, engineering delivery, and design craft.',
    motifKey: 'tech',
    headLabel: 'Sample Team Lead A (Fictional)',
    memberLabels: ['Sample Team Lead A (Fictional)', 'Fictional Engineer 1', 'Fictional Designer 2'],
    goals: [
      { id: 'dg-1', title: 'Ship core onboarding milestone (Sample)', progressPct: 72, status: 'on_track' },
      { id: 'dg-2', title: 'Complete mobile accessibility audit (Sample)', progressPct: 45, status: 'at_risk' },
    ],
  },
  {
    slug: 'business-development',
    name: 'Business Development',
    description: 'Strategic partnerships, stakeholder relationships, and growth pipeline.',
    motifKey: 'bizdev',
    headLabel: 'Sample Team Lead B (Fictional)',
    memberLabels: ['Sample Team Lead B (Fictional)', 'Fictional Partnerships 1'],
    goals: [
      { id: 'dg-3', title: 'Draft university outreach shortlist (Sample)', progressPct: 80, status: 'on_track' },
      { id: 'dg-4', title: 'Confirm advisor briefing deck (Sample)', progressPct: 100, status: 'completed' },
    ],
  },
  {
    slug: 'marketing',
    name: 'Marketing',
    description: 'Brand storytelling, editorial calendar, campaigns, and community voice.',
    motifKey: 'marketing',
    headLabel: 'Sample Team Lead C (Fictional)',
    memberLabels: ['Sample Team Lead C (Fictional)', 'Fictional Content Lead 1'],
    goals: [
      { id: 'dg-5', title: 'Publish founding story mini-series (Sample)', progressPct: 60, status: 'on_track' },
      { id: 'dg-6', title: 'Finalize visual guidelines pack (Sample)', progressPct: 90, status: 'on_track' },
    ],
  },
];

export const INITIAL_DEMO_TASKS: DemoTask[] = [
  {
    id: 'dt-1',
    code: 'DEMO-101',
    title: 'Finalize onboarding UX walkthrough (Sample)',
    description: 'Review step clarity for retiring professionals and first-time student mentors.',
    teamSlug: 'tech-product',
    teamName: 'Tech & Product',
    ownerLabel: 'Sample Team Lead A',
    priority: 'high',
    status: 'in_progress',
    dueDate: '2026-12-30',
    isBlocked: false,
    blockerReason: null,
    commentsCount: 3,
    attachmentsCount: 1,
  },
  {
    id: 'dt-2',
    code: 'DEMO-102',
    title: 'Prepare partner briefing PDF (Sample)',
    description: 'One-page summary outlining VEYRA mentorship pilots for small businesses.',
    teamSlug: 'business-development',
    teamName: 'Business Development',
    ownerLabel: 'Sample Team Lead B',
    priority: 'urgent',
    status: 'review',
    dueDate: '2026-12-29',
    isBlocked: true,
    blockerReason: 'Awaiting sample copy sign-off from Demo Leadership before export.',
    commentsCount: 2,
    attachmentsCount: 2,
    sourceMeeting: 'Sample Weekly Leadership Sync',
  },
  {
    id: 'dt-3',
    code: 'DEMO-103',
    title: 'Script launch teaser video (Sample)',
    description: '60-second editorial script highlighting intergenerational collaboration.',
    teamSlug: 'marketing',
    teamName: 'Marketing',
    ownerLabel: 'Sample Team Lead C',
    priority: 'medium',
    status: 'todo',
    dueDate: '2027-01-03',
    isBlocked: false,
    blockerReason: null,
    commentsCount: 1,
    attachmentsCount: 0,
  },
  {
    id: 'dt-4',
    code: 'DEMO-104',
    title: 'Verify typography contrast tokens (Sample)',
    description: 'Double-check Warm Ivory on Midnight Navy contrast across mobile breakpoints.',
    teamSlug: 'tech-product',
    teamName: 'Tech & Product',
    ownerLabel: 'Fictional Designer 2',
    priority: 'low',
    status: 'done',
    dueDate: '2026-12-27',
    isBlocked: false,
    blockerReason: null,
    commentsCount: 4,
    attachmentsCount: 1,
  },
  {
    id: 'dt-5',
    code: 'DEMO-105',
    title: 'Compile advisor cohort FAQ (Sample)',
    description: 'Fictional FAQ covering time commitments and session etiquette.',
    teamSlug: 'business-development',
    teamName: 'Business Development',
    ownerLabel: 'Fictional Partnerships 1',
    priority: 'medium',
    status: 'done',
    dueDate: '2026-12-26',
    isBlocked: false,
    blockerReason: null,
    commentsCount: 1,
    attachmentsCount: 0,
  },
  {
    id: 'dt-6',
    code: 'DEMO-106',
    title: 'Audit Instagram story template ratio (Sample)',
    description: 'Confirm safe margins for editorial quotes on 9:16 mobile previews.',
    teamSlug: 'marketing',
    teamName: 'Marketing',
    ownerLabel: 'Fictional Content Lead 1',
    priority: 'low',
    status: 'todo',
    dueDate: '2027-01-05',
    isBlocked: false,
    blockerReason: null,
    commentsCount: 0,
    attachmentsCount: 1,
  },
];

export const DEMO_ANNOUNCEMENTS = [
  {
    id: 'da-1',
    title: 'Welcome to the VEYRA Workspace Preview',
    body: 'All names, tasks, dates, and updates inside /demo are fictional sample records stored only in browser memory. Real team data stays protected behind invitation-only Supabase auth.',
    author: 'Preview System',
    scope: 'All teams',
    pinned: true,
    when: 'Today · IST',
  },
  {
    id: 'da-2',
    title: 'Sample Milestone Review Scheduled',
    body: 'Example team-wide announcement demonstrating pinned and scoped communication cards.',
    author: 'Sample Team Lead A (Fictional)',
    scope: 'Tech & Product',
    pinned: false,
    when: '2 days ago · IST',
  },
];

export const DEMO_CONTENT_ITEMS: DemoContentItem[] = [
  {
    id: 'dc-1',
    title: 'Why Experience Deserves a Second Stage (Sample)',
    accountName: 'VEYRA Official (Demo)',
    accountType: 'official',
    platform: 'linkedin',
    assigneeLabel: 'Sample Team Lead C',
    stage: 'approval',
    scheduledDate: '2026-12-30',
    caption: 'Sample editorial draft celebrating decades of practical judgement meeting new builders.',
  },
  {
    id: 'dc-2',
    title: 'Founder Reflection — Building Quietly (Sample)',
    accountName: 'Founder Account (Demo)',
    accountType: 'founder',
    platform: 'linkedin',
    assigneeLabel: 'Sample Team Lead C',
    stage: 'script',
    scheduledDate: '2027-01-02',
    caption: 'Example manual-posting draft. No automatic social publishing is enabled.',
  },
  {
    id: 'dc-3',
    title: 'Visual Identity Teaser Reel (Sample)',
    accountName: 'VEYRA Official (Demo)',
    accountType: 'official',
    platform: 'instagram',
    assigneeLabel: 'Fictional Content Lead 1',
    stage: 'edit',
    scheduledDate: '2026-12-28',
    caption: 'Brushed gold and deep sapphire motion study for brand reveal.',
  },
  {
    id: 'dc-4',
    title: 'Monthly Cohort Update Newsletter (Sample)',
    accountName: 'VEYRA Official (Demo)',
    accountType: 'official',
    platform: 'newsletter',
    assigneeLabel: 'Sample Team Lead B',
    stage: 'posted',
    scheduledDate: '2026-12-24',
    caption: 'Published manually (demo record).',
  },
];

export const DEMO_MEETINGS: DemoMeeting[] = [
  {
    id: 'dm-1',
    title: 'Sample Weekly Leadership Sync',
    whenLabel: '29 Dec 2026, 18:00 IST (Sample)',
    teamName: 'Cross-team',
    agenda: '1. Review Q1 pilot priorities\n2. Clear sample blocked tasks\n3. Align editorial calendar dates',
    decisions: 'Keep onboarding intentionally calm and invitation-only. Manual social posting only.',
    actionItems: [
      {
        id: 'dai-1',
        description: 'Circulate sample partner briefing PDF to reviewers',
        ownerLabel: 'Sample Team Lead B',
        teamName: 'Business Development',
        dueDate: '2026-12-29',
        convertedCode: 'DEMO-102',
      },
      {
        id: 'dai-2',
        description: 'Prepare sample launch announcement copy deck',
        ownerLabel: 'Sample Team Lead C',
        teamName: 'Marketing',
        dueDate: '2027-01-02',
        convertedCode: null,
      },
    ],
  },
];

export const INITIAL_DEMO_NOTIFICATIONS: DemoNotification[] = [
  {
    id: 'dn-1',
    type: 'task_blocked',
    title: 'Task blocked: DEMO-102',
    body: 'Sample escalation routed to Team Head and Workspace Owner with mandatory blocker reason.',
    when: '15m ago (Sample)',
    read: false,
  },
  {
    id: 'dn-2',
    type: 'task_due_tomorrow',
    title: 'Due tomorrow: DEMO-102',
    body: 'Example scheduled reminder evaluated in Asia/Kolkata timezone.',
    when: '2h ago (Sample)',
    read: false,
  },
  {
    id: 'dn-3',
    type: 'weekly_update_missing',
    title: 'Weekly update reminder (Sample)',
    body: 'Example reminder dispatched once per week after configured Friday 18:00 IST deadline.',
    when: 'Yesterday (Sample)',
    read: true,
  },
];
