import { randInt, shuffle, type Rng } from '../core/rng';

/** Builds distinct number choices around the answer, never below a minimum. */
export function numberChoices(rng: Rng, answer: number, count: number, min = 0, spread = 3): string[] {
  const set = new Set<number>([answer]);
  let guard = 0;
  while (set.size < count && guard++ < 100) {
    const n = answer + randInt(rng, -spread, spread);
    if (n >= min) set.add(n);
  }
  let extra = answer + 1;
  while (set.size < count) set.add(extra++);
  return shuffle(rng, [...set]).map(String);
}

/** Picks the answer plus distinct wrong answers, shuffled. */
export function withWrong(rng: Rng, answer: string, wrong: readonly string[], count: number): string[] {
  const set = new Set<string>([answer]);
  for (const w of shuffle(rng, wrong)) if (set.size < count && w !== answer) set.add(w);
  return shuffle(rng, [...set]);
}

/** A themed frame around a drawing. */
export function artFrame(inner: string, bg = '#fffdf7'): string {
  return `<div class="art-frame" style="background:${bg}">${inner}</div>`;
}
