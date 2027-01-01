import { pick, shuffle, type Rng } from '../core/rng';
import type { Tier } from '../core/tiers';
import { t, type Key } from '../i18n';
import { picture } from '../ui/pictures';
import { artFrame, withWrong } from './choices';
import type { QuizQuestion } from './types';

const COLORS: Record<string, string> = { red: '#e53935', yellow: '#fdd835', blue: '#1e88e5', orange: '#fb8c00', green: '#43a047', purple: '#8e24aa' };
export const MIXES: [string, string, string][] = [['red', 'yellow', 'orange'], ['blue', 'yellow', 'green'], ['red', 'blue', 'purple']];
export const FLOATS: [string, boolean][] = [['feather', true], ['rock', false], ['leaf', true], ['coin', false], ['duck', true], ['key', false]];
const ALIVE = ['tree', 'cat', 'fish', 'flower'];
const NOT_ALIVE = ['car', 'chair', 'ball', 'cup', 'rock'];

/** Junior and senior science facts: question key, right answer key, wrong answer keys, picture. */
export const JUNIOR: [Key, Key, Key[], string][] = [
  ['sci.j1', 'ans.solid', ['ans.liquid', 'ans.gas'], 'beaker'],
  ['sci.j2', 'ans.gas', ['ans.solid', 'ans.liquid'], 'beaker'],
  ['sci.j3', 'ans.liquid', ['ans.solid', 'ans.gas'], 'cup'],
  ['sci.j4', 'ans.sunlight', ['ans.sand', 'ans.noise', 'ans.darkness'], 'flower'],
  ['sci.j5', 'ans.clip', ['ans.paper', 'ans.rubber', 'ans.wood'], 'key'],
  ['sci.j6', 'ans.roots', ['ans.petals', 'ans.seeds'], 'tree'],
  ['sci.j7', 'ans.chick', ['ans.puppy', 'ans.kitten'], 'bird'],
  ['sci.j8', 'ans.blocked', ['ans.wind', 'ans.water'], 'sun'],
];
export const SENIOR: [Key, Key, Key[], string][] = [
  ['sci.s1', 'ans.mercury', ['ans.venus', 'ans.earth', 'ans.mars'], 'sun'],
  ['sci.s2', 'ans.jupiter', ['ans.earth', 'ans.mars', 'ans.venus'], 'moon'],
  ['sci.s3', 'ans.mars', ['ans.jupiter', 'ans.venus', 'ans.mercury'], 'star'],
  ['sci.s4', 'ans.fox', ['ans.carrot', 'ans.grass'], 'leaf'],
  ['sci.s5', 'ans.evaporate', ['ans.freeze', 'ans.stir'], 'beaker'],
  ['sci.s6', 'ans.copper', ['ans.plastic', 'ans.glass', 'ans.wood'], 'coin'],
  ['sci.s7', 'ans.heart', ['ans.lungs', 'ans.stomach'], 'beaker'],
  ['sci.s8', 'ans.oxygen', ['ans.smoke', 'ans.helium'], 'tree'],
];

export function flask(color: string, size = 80): string {
  return `<svg viewBox="-50 -50 100 100" width="${size}" height="${size}" aria-hidden="true"><path d="M-12-42H12V-12L34 34H-34L-12-12Z" fill="#e1f5fe" stroke="#546e7a" stroke-width="4" stroke-linejoin="round"/><path d="M-22 8H22L34 34H-34Z" fill="${color}"/><circle cx="-6" cy="20" r="4" fill="#fff" opacity=".6"/><circle cx="8" cy="14" r="3" fill="#fff" opacity=".6"/></svg>`;
}

const bench = (inner: string) => artFrame(`<div class="art-row">${inner}</div>`, '#ede7f6');

/** A fact question built from a bank entry. */
export function factQuestion(rng: Rng, kind: string, [q, a, wrong, pic]: [Key, Key, Key[], string], hint: Key): QuizQuestion {
  return {
    kind,
    prompt: t(q),
    hint: t(hint),
    art: bench(picture(pic, 90)),
    choices: withWrong(rng, t(a), wrong.map((w) => t(w)), 3),
    answer: t(a),
  };
}

function little(rng: Rng, i: number): QuizQuestion {
  const type = i % 3;
  if (type === 0) {
    const [a, b, c] = pick(rng, MIXES);
    const [x, y] = rng() < 0.5 ? [a, b] : [b, a];
    const choices = withWrong(rng, t(`col.${c}` as Key), ['orange', 'green', 'purple', 'red', 'blue'].map((k) => t(`col.${k}` as Key)), 3);
    const choiceArt: Record<string, string> = {};
    for (const k of Object.keys(COLORS)) choiceArt[t(`col.${k}` as Key)] = flask(COLORS[k], 56);
    return {
      kind: 'mix',
      prompt: t('sci.mix', { a: t(`col.${x}` as Key), b: t(`col.${y}` as Key) }),
      hint: t('sci.mixHint'),
      art: bench(`${flask(COLORS[x])}<span class="plus">+</span>${flask(COLORS[y])}<span class="plus">=</span>${flask('#eeeeee')}`),
      choices,
      answer: t(`col.${c}` as Key),
      choiceArt,
    };
  }
  if (type === 1) {
    const [thing, floats] = pick(rng, FLOATS);
    return {
      kind: 'float',
      prompt: t('sci.float', { thing: t(`thing.${thing}` as Key) }),
      hint: t('sci.floatHint'),
      art: artFrame(`<div class="art-row">${picture(thing, 100)}</div><div class="water"></div>`, '#e1f5fe'),
      choices: [t('sci.floats'), t('sci.sinks')],
      answer: floats ? t('sci.floats') : t('sci.sinks'),
    };
  }
  const alive = pick(rng, ALIVE);
  const others = shuffle(rng, NOT_ALIVE).slice(0, 2);
  const options = shuffle(rng, [alive, ...others]);
  const choiceArt: Record<string, string> = {};
  for (const o of options) choiceArt[t(`thing.${o}` as Key)] = picture(o, 64);
  return {
    kind: 'alive',
    prompt: t('sci.alive'),
    hint: t('sci.aliveHint'),
    art: bench(picture('beaker', 70)),
    choices: options.map((o) => t(`thing.${o}` as Key)),
    answer: t(`thing.${alive}` as Key),
    choiceArt,
  };
}

export function makePotionLab(tier: Tier, rng: Rng, count = 5): QuizQuestion[] {
  if (tier === 'little') return Array.from({ length: count }, (_, i) => little(rng, i));
  const bank = tier === 'junior' ? JUNIOR : SENIOR;
  return shuffle(rng, bank).slice(0, count).map((f) => factQuestion(rng, f[0], f, tier === 'junior' ? 'sci.jHint' : 'sci.sHint'));
}
