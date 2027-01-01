import { describe, expect, it } from 'vitest';
import { ACTIVITIES } from '../client/src/activities/registry';
import { makePuzzleForTest, reaches, shortest, expand, compress } from '../client/src/activities/robotPaths';
import type { ActivityId } from '../client/src/activities/types';
import { makeRng } from '../client/src/core/rng';
import { TIERS } from '../client/src/core/tiers';

const ids = Object.keys(ACTIVITIES) as ActivityId[];

describe('every class game', () => {
  for (const id of ids) {
    for (const tier of TIERS) {
      it(`${id} (${tier}) makes fair questions`, () => {
        for (let seed = 1; seed <= 40; seed++) {
          const qs = ACTIVITIES[id].questions(tier, makeRng(seed * 7919));
          expect(qs.length).toBeGreaterThanOrEqual(4);
          for (const q of qs) {
            expect(q.prompt.length).toBeGreaterThan(5);
            expect(q.hint.length).toBeGreaterThan(3);
            expect(q.choices).toContain(q.answer);
            expect(new Set(q.choices).size).toBe(q.choices.length);
            expect(q.choices.length).toBeGreaterThanOrEqual(2);
            expect(q.prompt).not.toMatch(/\{[a-z]+\}/);
            if (q.choiceArt) for (const c of q.choices) expect(q.choiceArt[c]).toBeTruthy();
          }
        }
      });
    }
  }
});

describe('Robot Paths', () => {
  it('has exactly one program that reaches the battery', () => {
    for (let seed = 1; seed <= 200; seed++) {
      for (const tier of ['junior', 'senior'] as const) {
        const { puzzle, right, wrong } = makePuzzleForTest(makeRng(seed), tier);
        expect(reaches(puzzle, right)).toBe(true);
        for (const w of wrong) expect(reaches(puzzle, w)).toBe(false);
        expect(expand(right).length).toBeGreaterThanOrEqual(shortest(puzzle));
      }
    }
  });

  it('writes repeated moves as a loop and reads them back', () => {
    const moves = expand('3×(→) ↑');
    expect(moves).toEqual(['→', '→', '→', '↑']);
    expect(expand(compress(moves))).toEqual(moves);
  });
});
