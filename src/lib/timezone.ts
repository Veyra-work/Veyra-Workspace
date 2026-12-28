/**
 * Timezone-safe date utilities aligned to workspace_settings.timezone
 * (default: Asia/Kolkata). All DB instant timestamps remain UTC timestamptz.
 */

export const DEFAULT_TIMEZONE = 'Asia/Kolkata';

export interface ZonedDateParts {
  year: number;
  month: number; // 1..12
  day: number;   // 1..31
  isoWeekday: number; // 1=Mon .. 7=Sun
  hour: number;
  minute: number;
}

const WEEKDAY_TO_ISO: Record<string, number> = {
  Mon: 1,
  Tue: 2,
  Wed: 3,
  Thu: 4,
  Fri: 5,
  Sat: 6,
  Sun: 7,
};

export function getZonedParts(date: Date, timeZone = DEFAULT_TIMEZONE): ZonedDateParts {
  const formatter = new Intl.DateTimeFormat('en-US', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    weekday: 'short',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  });

  const parts = formatter.formatToParts(date);
  const pick = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((p) => p.type === type)?.value ?? '';

  const hourNum = Number(pick('hour'));
  return {
    year: Number(pick('year')),
    month: Number(pick('month')),
    day: Number(pick('day')),
    isoWeekday: WEEKDAY_TO_ISO[pick('weekday')] ?? 1,
    hour: hourNum === 24 ? 0 : hourNum,
    minute: Number(pick('minute')),
  };
}

export function formatIsoDate(year: number, month: number, day: number): string {
  return `${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

/** Returns YYYY-MM-DD for "today" in the given workspace timezone. */
export function getTodayDateString(timeZone = DEFAULT_TIMEZONE, now = new Date()): string {
  const p = getZonedParts(now, timeZone);
  return formatIsoDate(p.year, p.month, p.day);
}

/** Adds delta calendar days to a YYYY-MM-DD string cleanly (UTC anchor). */
export function addDaysToDateString(isoDate: string, deltaDays: number): string {
  const [y = 1970, m = 1, d = 1] = isoDate.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + deltaDays));
  return formatIsoDate(dt.getUTCFullYear(), dt.getUTCMonth() + 1, dt.getUTCDate());
}

/** Returns YYYY-MM-DD for start of the week containing `now` in workspace TZ. */
export function getWeekStartDateString(
  timeZone = DEFAULT_TIMEZONE,
  weekStartDay = 1,
  now = new Date()
): string {
  const p = getZonedParts(now, timeZone);
  const todayStr = formatIsoDate(p.year, p.month, p.day);
  const diff = (p.isoWeekday - weekStartDay + 7) % 7;
  return addDaysToDateString(todayStr, -diff);
}

export function isDueToday(dueDate: string | null | undefined, timeZone = DEFAULT_TIMEZONE, now = new Date()): boolean {
  if (!dueDate) return false;
  return dueDate === getTodayDateString(timeZone, now);
}

export function isDueTomorrow(dueDate: string | null | undefined, timeZone = DEFAULT_TIMEZONE, now = new Date()): boolean {
  if (!dueDate) return false;
  const tomorrow = addDaysToDateString(getTodayDateString(timeZone, now), 1);
  return dueDate === tomorrow;
}

export function isOverdue(
  dueDate: string | null | undefined,
  status: string,
  timeZone = DEFAULT_TIMEZONE,
  now = new Date()
): boolean {
  if (!dueDate || status === 'done') return false;
  return dueDate < getTodayDateString(timeZone, now);
}

export function isDueThisWeek(
  dueDate: string | null | undefined,
  timeZone = DEFAULT_TIMEZONE,
  weekStartDay = 1,
  now = new Date()
): boolean {
  if (!dueDate) return false;
  const start = getWeekStartDateString(timeZone, weekStartDay, now);
  const end = addDaysToDateString(start, 6);
  return dueDate >= start && dueDate <= end;
}

/** Checks if current local time in workspace TZ is past weekly update deadline. */
export function isPastWeeklyDeadline(
  dueDay: number,
  dueHour: number,
  dueMinute: number,
  weekStartDay = 1,
  timeZone = DEFAULT_TIMEZONE,
  now = new Date()
): boolean {
  const p = getZonedParts(now, timeZone);
  const relToday = (p.isoWeekday - weekStartDay + 7) % 7;
  const relDue = (dueDay - weekStartDay + 7) % 7;
  if (relToday > relDue) return true;
  if (relToday < relDue) return false;
  return p.hour * 60 + p.minute >= dueHour * 60 + dueMinute;
}

export function formatReadableDate(isoDate: string | null | undefined): string {
  if (!isoDate) return 'No date';
  const [y = 1970, m = 1, d = 1] = isoDate.split('-').map(Number);
  return new Intl.DateTimeFormat('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(new Date(Date.UTC(y, m - 1, d)));
}

export function formatZonedDateTime(
  isoTimestamp: string | null | undefined,
  timeZone = DEFAULT_TIMEZONE
): string {
  if (!isoTimestamp) return '—';
  const dt = new Date(isoTimestamp);
  if (Number.isNaN(dt.getTime())) return '—';
  return new Intl.DateTimeFormat('en-IN', {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
    timeZone,
  }).format(dt);
}
