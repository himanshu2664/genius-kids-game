import config from '../../../../content/lessons/pizza-cafe.json';
import { pick, randInt, shuffle, type Rng } from '../../core/rng';
import type { Tier } from '../../core/tiers';

/** What the café counter should draw for a question. */
export type Visual =
  | { kind: 'items'; item: 'apple' | 'cupcake' | 'cookie'; count: number }
  | { kind: 'compare'; item: 'apple' | 'cupcake' | 'cookie'; left: number; right: number }
  | { kind: 'coins'; paid: number; price: number }
  | { kind: 'plates'; a: number; b: number }
  | { kind: 'pizza'; slices: number; eaten: number }
  | { kind: 'boxes'; boxes: number; perBox: number };

export interface Question {
  prompt: string;
  hint: string;
  visual: Visual;
  choices: string[];
  answer: string;
}

const ITEMS = ['apple', 'cupcake', 'cookie'] as const;
const PLURAL: Record<(typeof ITEMS)[number], string> = { apple: 'apples', cupcake: 'cupcakes', cookie: 'cookies' };

/** Builds distinct number choices around the answer, never below a minimum. */
function numberChoices(rng: Rng, answer: number, count: number, min = 0, spread = 3): string[] {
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

function gcd(a: number, b: number): number {
  return b === 0 ? a : gcd(b, a % b);
}

function little(rng: Rng, i: number): Question {
  const t = config.tiers.little;
  const item = pick(rng, ITEMS);
  if (i % 2 === 0) {
    const count = randInt(rng, 2, t.countMax);
    return {
      prompt: `A customer wants ${PLURAL[item]}! How many ${PLURAL[item]} are on the tray?`,
      hint: `Touch each one and count out loud: one, two, three…`,
      visual: { kind: 'items', item, count },
      choices: numberChoices(rng, count, 3, 1, 2),
      answer: String(count),
    };
  }
  let left = randInt(rng, 1, t.compareMax);
  let right = randInt(rng, 1, t.compareMax);
  while (right === left) right = randInt(rng, 1, t.compareMax);
  if (rng() < 0.5) [left, right] = [right, left];
  return {
    prompt: `Which tray has MORE ${PLURAL[item]}?`,
    hint: `Count both trays. The bigger number has more.`,
    visual: { kind: 'compare', item, left, right },
    choices: ['Left tray', 'Right tray'],
    answer: left > right ? 'Left tray' : 'Right tray',
  };
}

function junior(rng: Rng, i: number): Question {
  const t = config.tiers.junior;
  if (i % 2 === 0) {
    const paid = pick(rng, [5, 10, 20].filter((p) => p <= t.moneyMax));
    const price = randInt(rng, 1, paid - 1);
    const change = paid - price;
    return {
      prompt: `A pizza costs ${price} coins. The customer pays ${paid} coins. How much change do you give back?`,
      hint: `Start at ${price} and count up until you reach ${paid}.`,
      visual: { kind: 'coins', paid, price },
      choices: numberChoices(rng, change, 4, 0),
      answer: String(change),
    };
  }
  const a = randInt(rng, 1, t.addMax - 1);
  const b = randInt(rng, 1, t.addMax - a);
  return {
    prompt: `Table one ate ${a} slices. Table two ate ${b} slices. How many slices in total?`,
    hint: `Put the plates together and count all the slices.`,
    visual: { kind: 'plates', a, b },
    choices: numberChoices(rng, a + b, 4, 1),
    answer: String(a + b),
  };
}

function fraction(n: number, d: number): string {
  const g = gcd(n, d);
  return `${n / g}/${d / g}`;
}

function senior(rng: Rng, i: number): Question {
  const t = config.tiers.senior;
  if (i % 2 === 0) {
    const slices = pick(rng, t.sliceOptions);
    const eaten = randInt(rng, 1, slices - 1);
    const left = slices - eaten;
    const answer = fraction(left, slices);
    const wrong = new Set<string>([answer]);
    const candidates = [fraction(eaten, slices), `${left}/${slices + 1}`, `${slices}/${left}`, `${left + 1}/${slices}`, `1/${slices}`];
    for (const c of candidates) if (wrong.size < 4 && !wrong.has(c) && c !== answer) wrong.add(c);
    return {
      prompt: `This pizza was cut into ${slices} equal slices. A customer ate ${eaten}. What fraction of the pizza is left? (simplest form)`,
      hint: `${left} of ${slices} slices are left. Can you divide both numbers by the same number?`,
      visual: { kind: 'pizza', slices, eaten },
      choices: shuffle(rng, [...wrong]),
      answer,
    };
  }
  const boxes = randInt(rng, 2, t.boxMax);
  const perBox = randInt(rng, 2, t.perBoxMax);
  return {
    prompt: `The school party needs ${boxes} boxes with ${perBox} cupcakes each. How many cupcakes is that?`,
    hint: `That's ${boxes} groups of ${perBox}. Try ${boxes} × ${perBox}.`,
    visual: { kind: 'boxes', boxes, perBox },
    choices: numberChoices(rng, boxes * perBox, 4, 1, 6),
    answer: String(boxes * perBox),
  };
}

export function makeLesson(tier: Tier, rng: Rng, count = config.questionsPerClass): Question[] {
  const make = tier === 'little' ? little : tier === 'junior' ? junior : senior;
  return Array.from({ length: count }, (_, i) => make(rng, i));
}
