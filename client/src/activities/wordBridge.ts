import { pick, randInt, shuffle, type Rng } from '../core/rng';
import type { Tier } from '../core/tiers';
import { t } from '../i18n';
import { picture } from '../ui/pictures';
import { artFrame, withWrong } from './choices';
import type { QuizQuestion } from './types';

/** Words with pictures for the youngest readers. The words stay in English: this class teaches English reading. */
export const PICTURE_WORDS = ['cat', 'dog', 'sun', 'moon', 'star', 'tree', 'fish', 'car', 'apple', 'ball', 'duck', 'key', 'leaf', 'hat', 'cup', 'rock', 'sock'];
export const RHYMES: [string, string][] = [['cat', 'hat'], ['car', 'star'], ['key', 'tree'], ['rock', 'sock'], ['moon', 'spoon']];
/** Missing-letter words always come with their picture, so only one answer fits. */
export const MISSING = ['cat', 'dog', 'sun', 'fish', 'hat', 'cup', 'duck', 'leaf', 'tree', 'star', 'moon', 'ball', 'rock', 'sock', 'apple', 'car'];
export const OPPOSITES: [string, string][] = [['hot', 'cold'], ['big', 'small'], ['up', 'down'], ['happy', 'sad'], ['fast', 'slow'], ['day', 'night'], ['open', 'closed'], ['full', 'empty'], ['wet', 'dry'], ['loud', 'quiet']];
export const SYNONYMS: [string, string][] = [['happy', 'glad'], ['big', 'huge'], ['quick', 'fast'], ['small', 'tiny'], ['begin', 'start'], ['smart', 'clever'], ['shout', 'yell'], ['scared', 'afraid'], ['pretty', 'beautiful'], ['close', 'shut']];
export const SPELLING: [string, string, string][] = [
  ['because', 'becuase', 'becaus'], ['friend', 'freind', 'frend'], ['school', 'shcool', 'skool'], ['beautiful', 'beautifull', 'butiful'],
  ['favourite', 'favrite', 'faverite'], ['different', 'diffrent', 'diferent'], ['science', 'sience', 'scence'], ['library', 'libary', 'liberry'],
];
export const GAPS: [string, string, string[]][] = [
  ['We visited ___ grandma on Sunday.', 'our', ['are', 'hour']],
  ['The dog wagged ___ tail.', 'its', ["it's", 'is']],
  ['I have ___ pencils in my bag.', 'two', ['to', 'too']],
  ['Please put the books over ___.', 'there', ['their', "they're"]],
  ['She ___ a great story yesterday.', 'wrote', ['write', 'writes']],
  ['They ___ playing football now.', 'are', ['is', 'am']],
  ['He ran ___ than his brother.', 'faster', ['fastest', 'fast']],
  ['Can you ___ me with my homework?', 'help', ['helps', 'helped']],
];

const frame = (inner: string) => artFrame(`<div class="art-row">${inner}</div>`, '#e8f5e9');
const word = (w: string) => `<span class="big-word">${w}</span>`;

function little(rng: Rng, i: number): QuizQuestion {
  if (i % 2 === 0) {
    const w = pick(rng, PICTURE_WORDS);
    const first = w[0];
    const letters = shuffle(rng, 'abcdfhklmrst'.split('').filter((l) => l !== first)).slice(0, 2);
    return {
      kind: 'first-letter',
      prompt: t('wb.first'),
      hint: t('wb.firstHint'),
      art: frame(picture(w, 110)),
      choices: shuffle(rng, [first, ...letters]),
      answer: first,
    };
  }
  const [a, b] = pick(rng, RHYMES);
  const [base, rhyme] = rng() < 0.5 ? [a, b] : [b, a];
  const others = shuffle(rng, PICTURE_WORDS.filter((p) => p !== base && p !== rhyme)).slice(0, 2);
  const options = shuffle(rng, [rhyme, ...others]);
  const choiceArt: Record<string, string> = {};
  for (const o of options) choiceArt[o] = picture(o, 60);
  return {
    kind: 'rhyme',
    prompt: t('wb.rhyme', { word: base }),
    hint: t('wb.rhymeHint'),
    art: frame(`${picture(base, 100)}${word(base)}`),
    choices: options,
    answer: rhyme,
    choiceArt,
  };
}

function junior(rng: Rng, i: number): QuizQuestion {
  if (i % 2 === 0) {
    const w = pick(rng, MISSING);
    const at = randInt(rng, 0, w.length - 1);
    const letter = w[at];
    const vowels = 'aeiou'.includes(letter);
    const pool = (vowels ? 'aeiou' : 'bcdfglmnprst').split('').filter((l) => l !== letter && w.slice(0, at) + l + w.slice(at + 1) !== w);
    return {
      kind: 'missing-letter',
      prompt: t('wb.missing'),
      hint: t('wb.missingHint'),
      art: frame(`${picture(w, 90)}${word(`${w.slice(0, at)}_${w.slice(at + 1)}`)}`),
      choices: withWrong(rng, letter, pool, 3),
      answer: letter,
    };
  }
  const [a, b] = pick(rng, OPPOSITES);
  const [base, opp] = rng() < 0.5 ? [a, b] : [b, a];
  const pool = OPPOSITES.flat().filter((w) => w !== base && w !== opp);
  return {
    kind: 'opposite',
    prompt: t('wb.opposite', { word: base }),
    hint: t('wb.oppositeHint'),
    art: frame(word(base)),
    choices: withWrong(rng, opp, pool, 3),
    answer: opp,
  };
}

function senior(rng: Rng, i: number): QuizQuestion {
  const type = i % 3;
  if (type === 0) {
    const [base, syn] = pick(rng, SYNONYMS);
    const pool = [...OPPOSITES.flat(), ...SYNONYMS.map((s) => s[1])].filter((w) => w !== syn && !w.startsWith(base) && !base.startsWith(w));
    return { kind: 'synonym', prompt: t('wb.synonym', { word: base }), hint: t('wb.synonymHint', { word: base }), art: frame(word(base)), choices: withWrong(rng, syn, pool, 3), answer: syn };
  }
  if (type === 1) {
    const [right, ...wrong] = pick(rng, SPELLING);
    return { kind: 'spelling', prompt: t('wb.spell'), hint: t('wb.spellHint'), art: frame(word('Aa')), choices: shuffle(rng, [right, ...wrong]), answer: right };
  }
  const [sentence, right, wrong] = pick(rng, GAPS);
  return { kind: 'gap', prompt: t('wb.gap'), hint: t('wb.gapHint'), art: frame(`<span class="sentence">${sentence}</span>`), choices: shuffle(rng, [right, ...wrong]), answer: right };
}

export function makeWordBridge(tier: Tier, rng: Rng, count = 5): QuizQuestion[] {
  const make = tier === 'little' ? little : tier === 'junior' ? junior : senior;
  return Array.from({ length: count }, (_, i) => make(rng, i));
}
