import type { ActivityId } from '../activities/types';

/**
 * The school day: maths first, recess, the teacher's subject of the day, the Star Challenge, then home.
 * After that the day is free play. Each step is worked out from what was finished today.
 */
export type DayStep = 'maths' | 'recess' | 'challenge' | 'home' | 'free';

export function dayStep(doneToday: ReadonlySet<string>, subjectClass: ActivityId, visitedHomeToday: boolean): DayStep {
  if (!doneToday.has('pizza-cafe')) return 'maths';
  if (!doneToday.has(subjectClass)) return 'recess';
  if (!doneToday.has('star-challenge')) return 'challenge';
  if (!visitedHomeToday) return 'home';
  return 'free';
}

/** Recess lasts three minutes before the bell calls everyone back. */
export const RECESS_SECONDS = 180;

function minutes(hhmm: string): number {
  const [h, m] = hhmm.split(':').map(Number);
  return h * 60 + (m || 0);
}

/** True between bedtime and wake-up time (which may cross midnight). */
export function isBedtime(now: Date, bedtime: string | null, wake: string | null): boolean {
  if (!bedtime || !wake) return false;
  const n = now.getHours() * 60 + now.getMinutes();
  const b = minutes(bedtime), w = minutes(wake);
  return b > w ? n >= b || n < w : n >= b && n < w;
}

/** Story pieces of Season 1, worked out from progress already saved. */
export function storyPieces(bestStars: Record<string, number>, inventory: readonly string[]): { space: boolean; ocean: boolean; sports: boolean } {
  return { space: (bestStars['rocket-fuel'] ?? 0) > 0, ocean: (bestStars['reef-rescue'] ?? 0) > 0, sports: inventory.includes('sports-medal') };
}
