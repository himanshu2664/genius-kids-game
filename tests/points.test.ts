import { describe, expect, it } from 'vitest';
import { balance, classPoints, earn, spend, starsFor } from '../client/src/core/points';

describe('points ledger', () => {
  it('adds earnings and subtracts spends', () => {
    const ledger = [] as Parameters<typeof earn>[0];
    earn(ledger, 50, 'class');
    spend(ledger, 20, 'hat');
    expect(balance(ledger)).toBe(30);
  });
  it('refuses to overspend or accept bad amounts', () => {
    const ledger = [] as Parameters<typeof earn>[0];
    earn(ledger, 10, 'x');
    expect(() => spend(ledger, 11, 'y')).toThrow();
    expect(() => earn(ledger, -5, 'z')).toThrow();
    expect(() => earn(ledger, 1.5, 'z')).toThrow();
  });
});

describe('stars and class points', () => {
  it('always gives at least one star', () => {
    expect(starsFor({ total: 5, firstTry: 0 })).toBe(1);
    expect(starsFor({ total: 5, firstTry: 3 })).toBe(2);
    expect(starsFor({ total: 5, firstTry: 4 })).toBe(3);
  });
  it('halves points for replays', () => {
    const full = classPoints({ total: 5, firstTry: 5 }, false);
    expect(full).toBe(60);
    expect(classPoints({ total: 5, firstTry: 5 }, true)).toBe(30);
  });
});
