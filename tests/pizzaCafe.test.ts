import { describe, expect, it } from 'vitest';
import { makeLesson } from '../client/src/activities/pizzaCafe/logic';
import { makeRng } from '../client/src/core/rng';
import { TIERS } from '../client/src/core/tiers';

describe('pizza café lessons', () => {
  for (const tier of TIERS) {
    it(`${tier}: every question has unique choices including the answer`, () => {
      for (let seed = 1; seed <= 300; seed++) {
        for (const q of makeLesson(tier, makeRng(seed))) {
          expect(q.choices).toContain(q.answer);
          expect(new Set(q.choices).size).toBe(q.choices.length);
          expect(q.choices.length).toBeGreaterThanOrEqual(2);
          expect(q.prompt.length).toBeGreaterThan(5);
        }
      }
    });
  }

  it('answers are mathematically right', () => {
    for (let seed = 1; seed <= 300; seed++) {
      for (const tier of TIERS) {
        for (const q of makeLesson(tier, makeRng(seed))) {
          const v = q.visual;
          if (v.kind === 'items') expect(q.answer).toBe(String(v.count));
          if (v.kind === 'compare') expect(q.answer).toBe(v.left > v.right ? 'Left tray' : 'Right tray'); // English strings by default
          if (v.kind === 'coins') expect(Number(q.answer)).toBe(v.paid - v.price);
          if (v.kind === 'plates') expect(Number(q.answer)).toBe(v.a + v.b);
          if (v.kind === 'boxes') expect(Number(q.answer)).toBe(v.boxes * v.perBox);
          if (v.kind === 'pizza') {
            const [n, d] = q.answer.split('/').map(Number);
            expect(n / d).toBeCloseTo((v.slices - v.eaten) / v.slices);
          }
        }
      }
    }
  });

  it('keeps little-tier numbers small', () => {
    for (let seed = 1; seed <= 100; seed++) {
      for (const q of makeLesson('little', makeRng(seed))) {
        for (const c of q.choices) if (/^\d+$/.test(c)) expect(Number(c)).toBeLessThanOrEqual(10);
      }
    }
  });
});
