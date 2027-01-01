import { pick, randInt, shuffle, type Rng } from '../core/rng';
import type { Tier } from '../core/tiers';
import { t, type Key } from '../i18n';
import { picture } from '../ui/pictures';
import { artFrame, numberChoices, withWrong } from './choices';
import { factQuestion } from './potionLab';
import type { QuizQuestion } from './types';

const SEA = '#b3e5fc';
const SIZES: [string, Key][] = [['whale', 'ans.whale'], ['dolphin', 'ans.dolphin'], ['octopus', 'ans.octopus'], ['crab', 'ans.crab'], ['clownfish', 'ans.clownfish'], ['shrimp', 'ans.shrimp']];
const LAND: [string, Key][] = [['cow', 'ans.cow'], ['bird', 'ans.bird'], ['dog', 'ans.dog']];
const SEA_ANIMALS: [string, Key][] = [['fish', 'ans.clownfish'], ['crab', 'ans.crab'], ['octopus', 'ans.octopus'], ['dolphin', 'ans.dolphin']];

export const REEF_JUNIOR: [Key, Key, Key[], string][] = [
  ['rr.j1', 'ans.dolphin', ['ans.shark', 'ans.tuna'], 'dolphin'],
  ['rr.j2', 'ans.octopus', [], 'octopus'],
  ['rr.j3', 'ans.gills', ['ans.noses', 'ans.fins'], 'fish'],
  ['rr.j4', 'ans.bin', ['ans.sand2', 'ans.throw'], 'turtle'],
  ['rr.j5', 'ans.hermit', ['ans.starfish', 'ans.seal'], 'crab'],
];
export const REEF_SENIOR: [Key, Key, Key[], string][] = [
  ['rr.s2', 'ans.polyps', ['ans.whales', 'ans.penguins'], 'reef'],
  ['rr.s3', 'ans.plankton', ['ans.seal2', 'ans.sharks'], 'fish'],
  ['rr.s4', 'ans.threeQuarters', ['ans.half', 'ans.tenth'], 'whale'],
  ['rr.s5', 'ans.jelly', ['ans.cold', 'ans.loud'], 'turtle'],
];

function fishes(n: number): string {
  return artFrame(`<div class="art-row wrap">${Array.from({ length: n }, (_, i) => `<span style="transform:scaleX(${i % 2 ? -1 : 1})">${picture('fish', 54)}</span>`).join('')}</div>`, SEA);
}

function little(rng: Rng, i: number): QuizQuestion {
  const type = i % 3;
  if (type === 0) {
    const n = randInt(rng, 2, 8);
    return { kind: 'count-fish', prompt: t('rr.count'), hint: t('rr.countHint'), art: fishes(n), choices: numberChoices(rng, n, 3, 1, 2), answer: String(n) };
  }
  const options = type === 1 ? shuffle(rng, SIZES).slice(0, 3) : shuffle(rng, [pick(rng, SEA_ANIMALS), ...shuffle(rng, LAND).slice(0, 2)]);
  const answer = type === 1 ? options.slice().sort((a, b) => SIZES.indexOf(a) - SIZES.indexOf(b))[0] : options.find((o) => SEA_ANIMALS.includes(o))!;
  const choiceArt: Record<string, string> = {};
  for (const [pic, key] of options) choiceArt[t(key)] = picture(pic, 60);
  return {
    kind: type === 1 ? 'biggest' : 'lives-in-sea',
    prompt: t(type === 1 ? 'rr.biggest' : 'rr.sea'),
    hint: t(type === 1 ? 'rr.biggestHint' : 'rr.seaHint'),
    art: artFrame(`<div class="art-row">${picture('reef', 90)}</div>`, SEA),
    choices: options.map(([, k]) => t(k)),
    answer: t(answer[1]),
    choiceArt,
  };
}

function junior(rng: Rng, i: number): QuizQuestion {
  const fact = REEF_JUNIOR[(i + randInt(rng, 0, 4)) % REEF_JUNIOR.length];
  if (fact[0] === 'rr.j2') {
    return { kind: 'rr.j2', prompt: t('rr.j2'), hint: t('rr.jHint'), art: artFrame(`<div class="art-row">${picture('octopus', 100)}</div>`, SEA), choices: numberChoices(rng, 8, 3, 2, 4), answer: '8' };
  }
  return factQuestion(rng, fact[0], fact, 'rr.jHint');
}

function senior(rng: Rng, i: number): QuizQuestion {
  if (i % 2 === 0) {
    const d = randInt(rng, 3, 9) * 5, u = randInt(rng, 1, d / 5 - 1) * 5;
    return {
      kind: 'depth',
      prompt: t('rr.s1', { d, u }),
      hint: t('rr.s1Hint', { d, u }),
      art: artFrame(`<div class="art-row"><div class="depth"><b>${d} m</b><span>↑ ${u} m</span></div></div>`, '#4fc3f7'),
      choices: withWrong(rng, String(d - u), [String(d + u), String(d - u + 5), String(Math.max(5, d - u - 5))], 3),
      answer: String(d - u),
    };
  }
  return factQuestion(rng, 'reef-fact', pick(rng, REEF_SENIOR), 'rr.sHint');
}

export function makeReefRescue(tier: Tier, rng: Rng, count = 5): QuizQuestion[] {
  const make = tier === 'little' ? little : tier === 'junior' ? junior : senior;
  const qs: QuizQuestion[] = [];
  for (let i = 0; qs.length < count && i < count * 4; i++) {
    const q = make(rng, i);
    // Skip exact repeats; the same kind of question with different animals is fine.
    const key = (o: QuizQuestion) => `${o.prompt}|${o.answer}|${o.choices.join()}`;
    if (!qs.some((o) => key(o) === key(q))) qs.push(q);
  }
  return qs;
}
