/**
 * Humanized UI label & date formatting helpers.
 * Never expose raw lowercase/snake_case database enum values inside user-facing UI pills.
 */

const ACCOUNT_KIND_LABELS: Record<string, string> = {
  official: 'VEYRA Official',
  founder: 'Founder',
};

const CONTENT_STAGE_LABELS: Record<string, string> = {
  idea: 'Idea',
  script: 'Script',
  edit: 'Edit',
  approval: 'Approval',
  posted: 'Posted',
};

const PLATFORM_LABELS: Record<string, string> = {
  linkedin: 'LinkedIn',
  instagram: 'Instagram',
  x: 'X',
  youtube: 'YouTube',
  newsletter: 'Newsletter',
  other: 'Other',
};

const TASK_STATUS_LABELS: Record<string, string> = {
  todo: 'To Do',
  in_progress: 'In Progress',
  review: 'Review',
  done: 'Done',
};

const PRIORITY_LABELS: Record<string, string> = {
  low: 'Low',
  medium: 'Medium',
  high: 'High',
  urgent: 'Urgent',
};

const NOTIFICATION_TYPE_LABELS: Record<string, string> = {
  task_assigned: 'Assigned',
  task_due_tomorrow: 'Due Tomorrow',
  task_overdue: 'Overdue',
  task_blocked: 'Task Blocked',
  weekly_update_missing: 'Missing Update',
};

function fallbackTitleCase(raw: string): string {
  return raw
    .replace(/[_-]+/g, ' ')
    .trim()
    .replace(/\b\w/g, (ch) => ch.toUpperCase());
}

export function formatAccountKind(kind: string): string {
  return ACCOUNT_KIND_LABELS[kind] ?? fallbackTitleCase(kind);
}

export function formatContentStage(stage: string): string {
  return CONTENT_STAGE_LABELS[stage] ?? fallbackTitleCase(stage);
}

export function formatPlatform(platform: string): string {
  return PLATFORM_LABELS[platform] ?? fallbackTitleCase(platform);
}

export function formatTaskStatus(status: string): string {
  return TASK_STATUS_LABELS[status] ?? fallbackTitleCase(status);
}

export function formatPriority(priority: string): string {
  return PRIORITY_LABELS[priority] ?? fallbackTitleCase(priority);
}

export function formatNotificationType(type: string): string {
  return NOTIFICATION_TYPE_LABELS[type] ?? fallbackTitleCase(type);
}

/**
 * Formats an ISO date (`YYYY-MM-DD` or full timestamp) into readable `Dec 29`
 * without UTC off-by-one shift by pinning `Asia/Kolkata` when a timestamp is given.
 */
export function formatShortDate(input: string | null | undefined, tz = 'Asia/Kolkata'): string {
  if (!input) return '';
  const dateOnly = /^(\d{4})-(\d{2})-(\d{2})$/.exec(input);
  if (dateOnly) {
    const [, y, m, d] = dateOnly;
    const dt = new Date(Date.UTC(Number(y), Number(m) - 1, Number(d), 12, 0, 0));
    return new Intl.DateTimeFormat('en-US', {
      month: 'short',
      day: 'numeric',
      timeZone: 'UTC',
    }).format(dt);
  }
  const dt = new Date(input);
  if (Number.isNaN(dt.getTime())) return input;
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    timeZone: tz,
  }).format(dt);
}

/** Formats a UTC timestamp into `YYYY-MM-DDTHH:mm` in `Asia/Kolkata` for datetime-local inputs. */
export function toDateTimeLocalInTz(iso: string | null | undefined, tz = 'Asia/Kolkata'): string {
  if (!iso) return '';
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return '';
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: tz,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(dt);
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? '00';
  return `${get('year')}-${get('month')}-${get('day')}T${get('hour')}:${get('minute')}`;
}

/** Returns `YYYY-MM-DD` date key in `Asia/Kolkata` (or supplied tz). */
export function toDateKeyInTz(iso: string | null | undefined, tz = 'Asia/Kolkata'): string {
  if (!iso) return '';
  if (/^\d{4}-\d{2}-\d{2}$/.test(iso)) return iso;
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return '';
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: tz,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(dt);
}
