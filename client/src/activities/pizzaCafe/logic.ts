import config from '../../../../content/lessons/pizza-cafe.json';
import { pick, randInt, shuffle, type Rng } from '../../core/rng';
import type { Tier } from '../../core/tiers';
import { t } from '../../i18n';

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
const plural = (item: (typeof ITEMS)[number]) => t(`item.${item}`);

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
  const cfg = config.tiers.little;
  const item = pick(rng, ITEMS);
  if (i % 2 === 0) {
    const count = randInt(rng, 2, cfg.countMax);
    return {
      prompt: t('pz.count', { items: plural(item) }),
      hint: t('pz.countHint'),
      visual: { kind: 'items', item, count },
      choices: numberChoices(rng, count, 3, 1, 2),
      answer: String(count),
    };
  }
  let left = randInt(rng, 1, cfg.compareMax);
  let right = randInt(rng, 1, cfg.compareMax);
  while (right === left) right = randInt(rng, 1, cfg.compareMax);
  if (rng() < 0.5) [left, right] = [right, left];
  return {
    prompt: t('pz.more', { items: plural(item) }),
    hint: t('pz.moreHint'),
    visual: { kind: 'compare', item, left, right },
    choices: [t('pz.left'), t('pz.right')],
    answer: left > right ? t('pz.left') : t('pz.right'),
  };
}

function junior(rng: Rng, i: number): Question {
  const cfg = config.tiers.junior;
  if (i % 2 === 0) {
    const paid = pick(rng, [5, 10, 20].filter((p) => p <= cfg.moneyMax));
    const price = randInt(rng, 1, paid - 1);
    const change = paid - price;
    return {
      prompt: t('pz.change', { price, paid }),
      hint: t('pz.changeHint', { price, paid }),
      visual: { kind: 'coins', paid, price },
      choices: numberChoices(rng, change, 4, 0),
      answer: String(change),
    };
  }
  const a = randInt(rng, 1, cfg.addMax - 1);
  const b = randInt(rng, 1, cfg.addMax - a);
  return {
    prompt: t('pz.add', { a, b }),
    hint: t('pz.addHint'),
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
  const cfg = config.tiers.senior;
  if (i % 2 === 0) {
    const slices = pick(rng, cfg.sliceOptions);
    const eaten = randInt(rng, 1, slices - 1);
    const left = slices - eaten;
    const answer = fraction(left, slices);
    const wrong = new Set<string>([answer]);
    const candidates = [fraction(eaten, slices), `${left}/${slices + 1}`, `${slices}/${left}`, `${left + 1}/${slices}`, `1/${slices}`];
    for (const c of candidates) if (wrong.size < 4 && !wrong.has(c) && c !== answer) wrong.add(c);
    return {
      prompt: t('pz.frac', { slices, eaten }),
      hint: t('pz.fracHint', { left, slices }),
      visual: { kind: 'pizza', slices, eaten },
      choices: shuffle(rng, [...wrong]),
      answer,
    };
  }
  const boxes = randInt(rng, 2, cfg.boxMax);
  const perBox = randInt(rng, 2, cfg.perBoxMax);
  return {
    prompt: t('pz.boxes', { boxes, per: perBox }),
    hint: t('pz.boxesHint', { boxes, per: perBox }),
    visual: { kind: 'boxes', boxes, perBox },
    choices: numberChoices(rng, boxes * perBox, 4, 1, 6),
    answer: String(boxes * perBox),
  };
}

export function makeLesson(tier: Tier, rng: Rng, count = config.questionsPerClass): Question[] {
  const make = tier === 'little' ? little : tier === 'junior' ? junior : senior;
  return Array.from({ length: count }, (_, i) => make(rng, i));
}
