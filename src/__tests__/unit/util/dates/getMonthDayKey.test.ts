import { describe, it, expect } from 'vitest';

import { getMonthDayKey } from '@/lib/date-utils';

describe('getMonthDayKey', () => {
  it('should generate a MMDD numeric key using UTC month and day', () => {
    expect(getMonthDayKey(new Date('2024-01-01T00:00:00Z'))).toBe(101);
    expect(getMonthDayKey(new Date('2024-05-09T12:00:00Z'))).toBe(509);
    expect(getMonthDayKey(new Date('2024-12-31T23:59:59Z'))).toBe(1231);
  });

  it('should ignore the year and produce identical keys across different years', () => {
    const date2020 = new Date('2020-07-15T08:00:00Z');
    const date2026 = new Date('2026-07-15T18:30:00Z');

    expect(getMonthDayKey(date2020)).toBe(715);
    expect(getMonthDayKey(date2026)).toBe(715);
  });

  it('should handle leap day (Feb 29) correctly', () => {
    expect(getMonthDayKey(new Date('2024-02-29T12:00:00Z'))).toBe(229);
  });

  it('should rely on UTC rather than local timezone offsets', () => {
    // Late UTC on Jan 15 (still Jan 15 in UTC, even if Jan 16 in UTC+ timezones)
    const lateUtc = new Date('2024-01-15T23:30:00Z');
    // Early UTC on Jan 15 (still Jan 15 in UTC, even if Jan 14 in UTC- timezones)
    const earlyUtc = new Date('2024-01-15T00:30:00Z');

    expect(getMonthDayKey(lateUtc)).toBe(115);
    expect(getMonthDayKey(earlyUtc)).toBe(115);
  });
});
