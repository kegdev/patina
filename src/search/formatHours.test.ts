import { describe, expect, it } from 'vitest';
import { formatHours } from './formatHours';

describe('formatHours', () => {
  it('groups consecutive days with the same hours', () => {
    expect(
      formatHours([
        'Monday: 10:00AM – 5:00PM',
        'Tuesday: 10:00AM – 5:00PM',
        'Wednesday: 10:00AM – 5:00PM',
        'Thursday: 10:00AM – 5:00PM',
        'Friday: 10:00AM – 5:00PM',
        'Saturday: 10:00AM – 5:00PM',
        'Sunday: Closed',
      ]),
    ).toBe('Mon–Sat 10:00AM – 5:00PM; Sun Closed');
  });

  it('keeps non-consecutive matches separate', () => {
    expect(formatHours(['Monday: Closed', 'Tuesday: 9 – 5', 'Wednesday: Closed'])).toBe(
      'Mon Closed; Tue 9 – 5; Wed Closed',
    );
  });

  it('returns empty text when there are no hours', () => {
    expect(formatHours(undefined)).toBe('');
    expect(formatHours([])).toBe('');
  });

  it('stays within the hours field limit', () => {
    const long = Array.from({ length: 7 }, (_, i) => `Day${i}: ${'x'.repeat(60)}`);
    expect(formatHours(long).length).toBeLessThanOrEqual(300);
  });
});
