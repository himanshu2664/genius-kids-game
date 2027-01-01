import { randInt, type Rng } from '../core/rng';
import type { Tier } from '../core/tiers';
import { t } from '../i18n';
import { artFrame, numberChoices } from './choices';
import type { QuizQuestion } from './types';

const SPACE_BG = '#1a237e';

function stars(n: number): string {
  let s = '';
  const cols = Math.min(5, n);
  for (let i = 0; i < n; i++) {
    const x = 40 + (i % cols) * 60, y = 40 + Math.floor(i / cols) * 60;
    s += `<path transform="translate(${x},${y})" d="M0-22 6-7 22-6 10 4 14 20 0 11-14 20-10 4-22-6-6-7Z" fill="#ffd54f" stroke="#fff59d" stroke-width="2"/>`;
  }
  const rows = Math.ceil(n / cols);
  return `<svg viewBox="0 0 ${cols * 60 + 20} ${rows * 60 + 20}" width="${cols * 60 + 20}" aria-hidden="true">${s}</svg>`;
}

const panel = (text: string) => artFrame(`<div class="space-sum">${text}</div>`, SPACE_BG);
const cells = (groups: number, each: number) =>
  artFrame(`<div class="cells">${Array.from({ length: groups }, () => `<div class="cell-group">${'<i></i>'.repeat(each)}</div>`).join('')}</div>`, SPACE_BG);

function little(rng: Rng, i: number): QuizQuestion {
  if (i % 2 === 0) {
    const n = randInt(rng, 2, 9);
    return { kind: 'count-stars', prompt: t('rf.count'), hint: t('rf.countHint'), art: artFrame(stars(n), SPACE_BG), choices: numberChoices(rng, n, 3, 1, 2), answer: String(n) };
  }
  const n = randInt(rng, 1, 9);
  return { kind: 'after', prompt: t('rf.after', { n }), hint: t('rf.afterHint', { n }), art: panel(`${n}, ?`), choices: numberChoices(rng, n + 1, 3, 1, 2), answer: String(n + 1) };
}

function junior(rng: Rng, i: number): QuizQuestion {
  if (i % 2 === 0) {
    const a = randInt(rng, 3, 15), b = randInt(rng, 2, 9);
    return { kind: 'add', prompt: t('rf.add', { a, b }), hint: t('rf.addHint', { a, b }), art: panel(`${a} + ${b}`), choices: numberChoices(rng, a + b, 4, 1), answer: String(a + b) };
  }
  const a = randInt(rng, 8, 20), b = randInt(rng, 2, Math.min(9, a - 1));
  return { kind: 'sub', prompt: t('rf.sub', { a, b }), hint: t('rf.subHint', { a, b }), art: panel(`${a} − ${b}`), choices: numberChoices(rng, a - b, 4, 0), answer: String(a - b) };
}

function senior(rng: Rng, i: number): QuizQuestion {
  const type = i % 3;
  if (type === 0) {
    const a = randInt(rng, 3, 9), b = randInt(rng, 3, 9);
    return { kind: 'mul', prompt: t('rf.mul', { a, b }), hint: t('rf.mulHint', { a, b }), art: cells(a, b), choices: numberChoices(rng, a * b, 4, 1, 8), answer: String(a * b) };
  }
  if (type === 1) {
    const b = randInt(rng, 2, 9), q = randInt(rng, 2, 9), a = b * q;
    return { kind: 'div', prompt: t('rf.div', { a, b }), hint: t('rf.divHint', { a, b }), art: panel(`${a} ÷ ${b}`), choices: numberChoices(rng, q, 4, 1), answer: String(q) };
  }
  // Three different digits, none of them 0, so every place has a different value.
  const digits = [randInt(rng, 1, 9), randInt(rng, 1, 9), randInt(rng, 1, 9)];
  while (digits[1] === digits[0]) digits[1] = randInt(rng, 1, 9);
  while (digits[2] === digits[0] || digits[2] === digits[1]) digits[2] = randInt(rng, 1, 9);
  const at = randInt(rng, 0, 2);
  const d = digits[at];
  const value = d * [100, 10, 1][at];
  const num = digits.join('');
  const wrong = [0, 1, 2].filter((k) => k !== at).map((k) => d * [100, 10, 1][k]);
  const choices = [...new Set([value, ...wrong, d * 1000])].slice(0, 3);
  return { kind: 'place-value', prompt: t('rf.place', { num, d }), hint: t('rf.placeHint', { d }), art: panel(num), choices: choices.sort(() => rng() - 0.5).map(String), answer: String(value) };
}

export function makeRocketFuel(tier: Tier, rng: Rng, count = 6): QuizQuestion[] {
  const make = tier === 'little' ? little : tier === 'junior' ? junior : senior;
  return Array.from({ length: count }, (_, i) => make(rng, i));
}
