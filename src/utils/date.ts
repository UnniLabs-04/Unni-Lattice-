const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

/** True for a valid `YYYY-MM-DD` calendar date. */
export function isValidDateString(value: string): boolean {
  if (!DATE_RE.test(value)) return false;
  const [y, m, d] = value.split('-').map(Number);
  if (y === undefined || m === undefined || d === undefined) return false;
  const date = new Date(Date.UTC(y, m - 1, d));
  return date.getUTCFullYear() === y && date.getUTCMonth() === m - 1 && date.getUTCDate() === d;
}

/** Local date as `YYYY-MM-DD` (avoids UTC off-by-one when serialising date inputs). */
export function toDateInputValue(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function todayInputValue(): string {
  return toDateInputValue(new Date());
}

function startOfDay(d: Date): Date {
  const copy = new Date(d);
  copy.setHours(0, 0, 0, 0);
  return copy;
}

export function daysFromToday(dateString: string): number {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateString);
  if (!match) return Number.NaN;
  const [, y, m, d] = match;
  const target = new Date(Number(y), Number(m) - 1, Number(d));
  const today = startOfDay(new Date());
  return Math.round((startOfDay(target).getTime() - today.getTime()) / 86_400_000);
}

/** Human-friendly short date, e.g. "12 Nov 2026" — falls back to raw input. */
export function formatDate(dateString: string | null | undefined): string {
  if (!dateString) return '';
  if (DATE_RE.test(dateString)) {
    const [y, m, d] = dateString.split('-').map(Number);
    if (y !== undefined && m !== undefined && d !== undefined) {
      return new Date(y, m - 1, d).toLocaleDateString(undefined, {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
      });
    }
  }
  const parsed = new Date(dateString);
  if (Number.isNaN(parsed.getTime())) return dateString;
  return parsed.toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
}

/** Due-date wording with urgency: "Today", "Tomorrow", "3d overdue", "12 Nov". */
export function formatDueDate(dateString: string | null | undefined): string {
  if (!dateString) return '';
  const delta = daysFromToday(dateString);
  if (Number.isNaN(delta)) return formatDate(dateString);
  if (delta === 0) return 'Today';
  if (delta === 1) return 'Tomorrow';
  if (delta === -1) return 'Yesterday';
  if (delta < 0) return `${Math.abs(delta)}d overdue`;
  if (delta < 7) return `In ${delta}d`;
  return formatDate(dateString);
}

export function isOverdue(dateString: string | null | undefined): boolean {
  if (!dateString) return false;
  const delta = daysFromToday(dateString);
  return !Number.isNaN(delta) && delta < 0;
}

/** Relative time such as "just now", "4 min ago", "3 days ago". */
export function formatRelative(iso: string | undefined | null): string {
  if (!iso) return '';
  const then = new Date(iso).getTime();
  if (Number.isNaN(then)) return '';
  const seconds = Math.round((Date.now() - then) / 1000);
  if (seconds < 45) return 'just now';
  const minutes = Math.round(seconds / 60);
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours} hr ago`;
  const days = Math.round(hours / 24);
  if (days === 1) return 'yesterday';
  if (days < 30) return `${days} days ago`;
  const months = Math.round(days / 30);
  if (months < 12) return `${months} mo ago`;
  return `${Math.round(months / 12)} yr ago`;
}

export function formatTime(date: Date): string {
  return date.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' });
}
