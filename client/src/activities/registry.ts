import { makeLesson } from './pizzaCafe/logic';
import { drawVisual } from './pizzaCafe/visuals';
import { makePotionLab } from './potionLab';
import { makeReefRescue } from './reefRescue';
import { makeRobotPaths } from './robotPaths';
import { makeRocketFuel } from './rocketFuel';
import type { ActivityDef, ActivityId, DaySubject, QuizQuestion } from './types';
import { makeWordBridge } from './wordBridge';
import { shuffle, type Rng } from '../core/rng';
import type { Tier } from '../core/tiers';

function pizzaQuestions(tier: Tier, rng: Rng, count?: number): QuizQuestion[] {
  return makeLesson(tier, rng, count).map((q) => ({ kind: q.visual.kind, prompt: q.prompt, hint: q.hint, art: `<div class="art-frame cafe-art">${drawVisual(q.visual)}</div>`, choices: q.choices, answer: q.answer }));
}

/** The Star Challenge mixes a little of every subject. */
function starChallenge(tier: Tier, rng: Rng): QuizQuestion[] {
  return shuffle(rng, [
    ...pizzaQuestions(tier, rng, 2),
    ...makePotionLab(tier, rng, 2).slice(0, 1),
    ...makeWordBridge(tier, rng, 2).slice(0, 2),
    ...makeRobotPaths(tier, rng, 1),
  ]);
}

export const ACTIVITIES: Record<ActivityId, ActivityDef> = {
  'pizza-cafe': { id: 'pizza-cafe', subject: 'maths', icon: '🍕', theme: 'th-cafe', progress: 'pips', questions: (t, r) => pizzaQuestions(t, r) },
  'potion-lab': { id: 'potion-lab', subject: 'science', icon: '🧪', theme: 'th-potion', progress: 'pips', questions: (t, r) => makePotionLab(t, r) },
  'word-bridge': { id: 'word-bridge', subject: 'reading', icon: '🌉', theme: 'th-word', progress: 'bridge', questions: (t, r) => makeWordBridge(t, r) },
  'robot-paths': { id: 'robot-paths', subject: 'coding', icon: '🤖', theme: 'th-robot', progress: 'pips', questions: (t, r) => makeRobotPaths(t, r) },
  'star-challenge': { id: 'star-challenge', subject: 'mixed', icon: '⭐', theme: 'th-star', progress: 'pips', questions: starChallenge },
  'rocket-fuel': { id: 'rocket-fuel', subject: 'maths', icon: '🚀', theme: 'th-space', progress: 'fuel', questions: (t, r) => makeRocketFuel(t, r) },
  'reef-rescue': { id: 'reef-rescue', subject: 'science', icon: '🐠', theme: 'th-reef', progress: 'pips', questions: (t, r) => makeReefRescue(t, r) },
};

export const DAY_SUBJECT_CLASS: Record<DaySubject, ActivityId> = { science: 'potion-lab', reading: 'word-bridge', coding: 'robot-paths' };
export const SCHOOL_CLASSES: ActivityId[] = ['pizza-cafe', 'potion-lab', 'word-bridge', 'robot-paths', 'star-challenge'];
