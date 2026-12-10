import { describe, it, expect } from 'vitest';

import { isWithinDateRange } from '@/lib/date-utils';

describe('isWithinDateRange', () => {
  describe('year-round ranges (same start and end month/day)', () => {
    const start = new Date('2024-06-15T00:00:00Z');
    const endSameYear = new Date('2024-06-15T23:59:59Z');
    const endDifferentYear = new Date('2026-06-15T00:00:00Z');

    it('should return true for any date when start and end share the same month and day', () => {
      expect(isWithinDateRange(start, endSameYear, new Date('2024-01-01T12:00:00Z'))).toBe(true);
      expect(isWithinDateRange(start, endSameYear, new Date('2024-06-15T12:00:00Z'))).toBe(true);
      expect(isWithinDateRange(start, endSameYear, new Date('2024-12-31T12:00:00Z'))).toBe(true);
      expect(isWithinDateRange(start, endDifferentYear, new Date('2025-03-10T12:00:00Z'))).toBe(
        true,
      );
    });
  });

  describe('standard single-year window (e.g., May 1 -> Sep 30)', () => {
    const start = new Date('2024-05-01T00:00:00Z');
    const end = new Date('2024-09-30T23:59:59Z');

    it('should return true for dates inside the range', () => {
      expect(isWithinDateRange(start, end, new Date('2024-07-15T12:00:00Z'))).toBe(true);
    });

    it('should be inclusive of the exact start and end month/day boundaries', () => {
      expect(isWithinDateRange(start, end, new Date('2024-05-01T23:59:59Z'))).toBe(true);
      expect(isWithinDateRange(start, end, new Date('2024-09-30T00:00:00Z'))).toBe(true);
    });

    it('should return false for dates outside the range', () => {
      expect(isWithinDateRange(start, end, new Date('2024-04-30T23:59:59Z'))).toBe(false);
      expect(isWithinDateRange(start, end, new Date('2024-10-01T00:00:00Z'))).toBe(false);
    });

    it('should ignore the year on start, end, and target dates', () => {
      expect(isWithinDateRange(start, end, new Date('2020-06-20T12:00:00Z'))).toBe(true);
      expect(isWithinDateRange(start, end, new Date('2030-11-10T12:00:00Z'))).toBe(false);
    });
  });

  describe('wrap-around window across New Year (e.g., Nov 15 -> Feb 15)', () => {
    const start = new Date('2024-11-15T00:00:00Z');
    const end = new Date('2025-02-15T23:59:59Z');

    it('should return true for dates in the late-year portion (Nov 15 - Dec 31)', () => {
      expect(isWithinDateRange(start, end, new Date('2024-12-25T12:00:00Z'))).toBe(true);
      expect(isWithinDateRange(start, end, new Date('2024-12-31T23:59:59Z'))).toBe(true);
    });

    it('should return true for dates in the early-year portion (Jan 1 - Feb 15)', () => {
      expect(isWithinDateRange(start, end, new Date('2025-01-01T00:00:00Z'))).toBe(true);
      expect(isWithinDateRange(start, end, new Date('2025-01-20T12:00:00Z'))).toBe(true);
    });

    it('should be inclusive of the exact start and end boundaries', () => {
      expect(isWithinDateRange(start, end, new Date('2024-11-15T00:00:00Z'))).toBe(true);
      expect(isWithinDateRange(start, end, new Date('2025-02-15T23:59:59Z'))).toBe(true);
    });

    it('should return false for dates in the excluded middle of the year', () => {
      expect(isWithinDateRange(start, end, new Date('2024-11-14T23:59:59Z'))).toBe(false);
      expect(isWithinDateRange(start, end, new Date('2025-02-16T00:00:00Z'))).toBe(false);
      expect(isWithinDateRange(start, end, new Date('2024-07-04T12:00:00Z'))).toBe(false);
    });

    it('should handle leap day (Feb 29) inside a wrap-around range', () => {
      const leapEnd = new Date('2024-03-01T00:00:00Z');
      expect(isWithinDateRange(start, leapEnd, new Date('2024-02-29T12:00:00Z'))).toBe(true);
    });
  });
});
