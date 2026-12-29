import type {
  ContentPlatform,
  ContentStage,
  GoalStatus,
  TaskPriority,
  TaskStatus,
  WorkspaceRole,
} from '@/types/database';

export const TASK_STATUSES: { id: TaskStatus; label: string; shortLabel: string }[] = [
  { id: 'todo', label: 'To Do', shortLabel: 'To Do' },
  { id: 'in_progress', label: 'In Progress', shortLabel: 'Active' },
  { id: 'review', label: 'Review', shortLabel: 'Review' },
  { id: 'done', label: 'Done', shortLabel: 'Done' },
];

export const TASK_PRIORITIES: { id: TaskPriority; label: string; color: string }[] = [
  { id: 'low', label: 'Low', color: '#9AA2A3' },
  { id: 'medium', label: 'Medium', color: '#7CC9E6' },
  { id: 'high', label: 'High', color: '#F2C97D' },
  { id: 'urgent', label: 'Urgent', color: '#F5928C' },
];

export const GOAL_STATUSES: { id: GoalStatus; label: string }[] = [
  { id: 'not_started', label: 'Not Started' },
  { id: 'on_track', label: 'On Track' },
  { id: 'at_risk', label: 'At Risk' },
  { id: 'completed', label: 'Completed' },
];

export const CONTENT_STAGES: { id: ContentStage; label: string }[] = [
  { id: 'idea', label: 'Idea' },
  { id: 'script', label: 'Script' },
  { id: 'edit', label: 'Edit' },
  { id: 'approval', label: 'Approval' },
  { id: 'posted', label: 'Posted' },
];

export const CONTENT_PLATFORMS: { id: ContentPlatform; label: string }[] = [
  { id: 'linkedin', label: 'LinkedIn' },
  { id: 'instagram', label: 'Instagram' },
  { id: 'x', label: 'X / Twitter' },
  { id: 'youtube', label: 'YouTube' },
  { id: 'newsletter', label: 'Newsletter' },
  { id: 'other', label: 'Other' },
];

export const ROLE_LABELS: Record<WorkspaceRole, string> = {
  owner: 'Workspace Owner',
  team_head: 'Team Head',
  member: 'Team Member',
};

export const WEEKDAYS = [
  { value: 1, label: 'Monday' },
  { value: 2, label: 'Tuesday' },
  { value: 3, label: 'Wednesday' },
  { value: 4, label: 'Thursday' },
  { value: 5, label: 'Friday' },
  { value: 6, label: 'Saturday' },
  { value: 7, label: 'Sunday' },
];

export const MAX_ATTACHMENT_BYTES = 25 * 1024 * 1024; // 25 MB

export const ALLOWED_ATTACHMENT_MIME_TYPES = new Set<string>([
  'application/pdf',
  'image/png',
  'image/jpeg',
  'image/webp',
  'image/gif',
  'text/plain',
  'text/markdown',
  'text/csv',
  'application/zip',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'application/vnd.openxmlformats-officedocument.presentationml.presentation',
]);

export const BLOCKED_MIME_NOTE =
  'Allowed: PDF, PNG, JPG, WebP, GIF, TXT, MD, CSV, DOCX, XLSX, PPTX, ZIP (max 25 MB). SVG and HTML are blocked for security.';

export const NAV_ITEMS = [
  { href: '/', label: 'Home', icon: 'home', mobilePrimary: true },
  { href: '/tasks', label: 'Task Board', icon: 'kanban', mobilePrimary: true },
  { href: '/my-tasks', label: 'My Tasks', icon: 'check-square', mobilePrimary: true },
  { href: '/teams', label: 'Teams', icon: 'users', mobilePrimary: false },
  { href: '/content', label: 'Content Calendar', icon: 'calendar', mobilePrimary: false },
  { href: '/updates', label: 'Weekly Updates', icon: 'clipboard-list', mobilePrimary: false },
  { href: '/meetings', label: 'Meetings', icon: 'video', mobilePrimary: false },
  { href: '/notifications', label: 'Notifications', icon: 'bell', mobilePrimary: true },
  { href: '/settings', label: 'Settings', icon: 'settings', mobilePrimary: false },
] as const;

export const THREE_D_CREDITS = [
  {
    title: 'VEYRA Convergence Ribbons, Relic & Department Sculptures',
    creator: 'VEYRA Design & Engineering',
    licence: 'Original Procedural Geometry',
    sourceUrl: '',
    note: 'Rendered live inside the browser using custom tapered spline ribbons, luminous sapphire optical geometry, studio softbox reflections, and a lightweight optical normal map.',
  },
  {
    title: 'Interface & Editorial Typography',
    creator: 'Google Fonts (Cormorant Garamond, Manrope, Inter, Jost)',
    licence: 'SIL Open Font License 1.1',
    sourceUrl: 'https://fonts.google.com/',
    note: 'Self-bundled via Next.js font optimization for crisp rendering and reliable offline caching.',
  },
  {
    title: 'Interface Iconography',
    creator: 'Lucide Contributors',
    licence: 'ISC License',
    sourceUrl: 'https://lucide.dev/',
    note: 'Consistent architectural stroke icons across navigation, task workflows, and calendar views.',
  },
] as const;
