import { describe, expect, it } from 'vitest';
import { formatInt, formatPeople, formatPercent, formatPercent0, plural } from '../src/ui/format';

const NBSP = ' ';

describe('format', () => {
  it('groups thousands with a no-break space', () => {
    expect(formatInt(1407084)).toBe(`1${NBSP}407${NBSP}084`);
    expect(formatInt(754)).toBe('754');
  });

  it('formats percentages the Czech way', () => {
    expect(formatPercent(0.828)).toBe(`82,8${NBSP}%`);
    expect(formatPercent(1)).toBe(`100,0${NBSP}%`);
    expect(formatPercent0(0.5575)).toBe(`56${NBSP}%`);
  });

  it('picks Czech plural forms', () => {
    expect([0, 1, 2, 4, 5, 22].map((n) => plural(n, 'část', 'části', 'částí'))).toEqual([
      'částí',
      'část',
      'části',
      'části',
      'částí',
      'částí',
    ]);
    expect(formatPeople(3)).toBe('3 obyvatelé');
    expect(formatPeople(12345)).toBe(`12${NBSP}345 obyvatel`);
  });
});
