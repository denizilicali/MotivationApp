export const CAPSULE_TITLE_MIN = 1;
export const CAPSULE_TITLE_MAX = 120;
export const CAPSULE_CONTENT_MIN = 1;
export const CAPSULE_CONTENT_MAX = 10000;

export interface CapsuleValidationResult {
  valid: boolean;
  errors: {
    title?: 'required' | 'too_long';
    content?: 'required' | 'too_long';
    unlockAt?: 'invalid' | 'must_be_future';
  };
}

/**
 * Validates capsule inputs prior to preview or submission.
 * Note: Server-side PostgreSQL RPC independently re-validates unlockAt against server NOW() (CAP-12).
 */
export function validateCapsuleInput(
  input: {
    title: string;
    content: string;
    unlockAt: Date | string;
  },
  now: Date = new Date()
): CapsuleValidationResult {
  const errors: CapsuleValidationResult['errors'] = {};

  const trimmedTitle = input.title.trim();
  if (trimmedTitle.length < CAPSULE_TITLE_MIN) {
    errors.title = 'required';
  } else if (trimmedTitle.length > CAPSULE_TITLE_MAX) {
    errors.title = 'too_long';
  }

  const trimmedContent = input.content.trim();
  if (trimmedContent.length < CAPSULE_CONTENT_MIN) {
    errors.content = 'required';
  } else if (trimmedContent.length > CAPSULE_CONTENT_MAX) {
    errors.content = 'too_long';
  }

  const unlockDate =
    input.unlockAt instanceof Date ? input.unlockAt : new Date(input.unlockAt);

  if (Number.isNaN(unlockDate.getTime())) {
    errors.unlockAt = 'invalid';
  } else if (unlockDate.getTime() <= now.getTime()) {
    // CAP-03: Past or current timestamps are rejected
    errors.unlockAt = 'must_be_future';
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
  };
}

const TIME_PATTERN = /^([01][0-9]|2[0-3]):([0-5][0-9])$/;

export function parseNotificationTime(time: string): { hour: number; minute: number } | null {
  const match = TIME_PATTERN.exec(time.trim());
  if (!match) {
    return null;
  }
  return {
    hour: Number(match[1]),
    minute: Number(match[2]),
  };
}

export function formatNotificationTime(hour: number, minute: number): string {
  const clampedHour = Math.max(0, Math.min(23, Math.floor(hour)));
  const clampedMinute = Math.max(0, Math.min(59, Math.floor(minute)));
  return `${String(clampedHour).padStart(2, '0')}:${String(clampedMinute).padStart(2, '0')}`;
}

export function formatLocalDateKey(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function formatDisplayDate(isoString: string, locale: string = 'en'): string {
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return '';
  return new Intl.DateTimeFormat(locale, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  }).format(date);
}

export function formatDisplayDateTime(isoString: string, locale: string = 'en'): string {
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return '';
  return new Intl.DateTimeFormat(locale, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  }).format(date);
}

/** Adds calendar-accurate months/days to a date (used for 1 month / 1 year / 3 year presets). */
export function addDuration(base: Date, duration: { days?: number; months?: number }): Date {
  const next = new Date(base.getTime());
  if (duration.months) next.setMonth(next.getMonth() + duration.months);
  if (duration.days) next.setDate(next.getDate() + duration.days);
  next.setSeconds(0, 0);
  return next;
}
