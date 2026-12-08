import {
  CAPSULE_CONTENT_MAX,
  CAPSULE_TITLE_MAX,
  formatNotificationTime,
  parseNotificationTime,
  validateCapsuleInput,
} from '@/lib/validation';

describe('validation (CAP-01, CAP-02, CAP-03)', () => {
  const fixedNow = new Date('2026-12-03T12:00:00.000Z');

  it('CAP-01 & CAP-02: accepts valid title, message, and future unlock date', () => {
    const result = validateCapsuleInput(
      {
        title: 'Letter for next summer',
        content: 'Remember how calm today felt.',
        unlockAt: new Date('2027-06-01T09:00:00.000Z'),
      },
      fixedNow
    );

    expect(result.valid).toBe(true);
    expect(result.errors).toEqual({});
  });

  it('CAP-03: rejects past timestamps', () => {
    const result = validateCapsuleInput(
      {
        title: 'Past test',
        content: 'Should not lock',
        unlockAt: new Date('2026-12-03T11:59:59.000Z'),
      },
      fixedNow
    );

    expect(result.valid).toBe(false);
    expect(result.errors.unlockAt).toBe('must_be_future');
  });

  it('CAP-03: rejects exact current timestamp', () => {
    const result = validateCapsuleInput(
      {
        title: 'Now test',
        content: 'Should not lock',
        unlockAt: new Date('2026-12-03T12:00:00.000Z'),
      },
      fixedNow
    );

    expect(result.valid).toBe(false);
    expect(result.errors.unlockAt).toBe('must_be_future');
  });

  it('rejects empty/whitespace title or content and enforces maximum lengths', () => {
    const empty = validateCapsuleInput(
      {
        title: '   ',
        content: '\n  ',
        unlockAt: new Date('2027-01-01T00:00:00.000Z'),
      },
      fixedNow
    );
    expect(empty.valid).toBe(false);
    expect(empty.errors.title).toBe('required');
    expect(empty.errors.content).toBe('required');

    const tooLong = validateCapsuleInput(
      {
        title: 'a'.repeat(CAPSULE_TITLE_MAX + 1),
        content: 'b'.repeat(CAPSULE_CONTENT_MAX + 1),
        unlockAt: new Date('2027-01-01T00:00:00.000Z'),
      },
      fixedNow
    );
    expect(tooLong.valid).toBe(false);
    expect(tooLong.errors.title).toBe('too_long');
    expect(tooLong.errors.content).toBe('too_long');
  });

  it('parses and formats HH:mm notification times safely', () => {
    expect(parseNotificationTime('08:30')).toEqual({ hour: 8, minute: 30 });
    expect(parseNotificationTime('23:59')).toEqual({ hour: 23, minute: 59 });
    expect(parseNotificationTime('24:00')).toBeNull();
    expect(parseNotificationTime('8:30')).toBeNull();
    expect(formatNotificationTime(7, 5)).toBe('07:05');
  });
});

import { addDuration } from '@/lib/validation';

describe('addDuration', () => {
  it('adds calendar-accurate months and years', () => {
    const base = new Date(2026, 0, 15, 10, 30, 45);
    expect(addDuration(base, { months: 1 }).getMonth()).toBe(1);
    const threeYears = addDuration(base, { months: 36 });
    expect(threeYears.getFullYear()).toBe(2029);
    expect(threeYears.getMonth()).toBe(0);
    expect(threeYears.getDate()).toBe(15);
    expect(addDuration(base, { days: 7 }).getDate()).toBe(22);
  });
});
