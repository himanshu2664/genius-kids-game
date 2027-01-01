import type { Rng } from '../core/rng';
import type { Tier } from '../core/tiers';

export type ActivityId = 'pizza-cafe' | 'potion-lab' | 'word-bridge' | 'robot-paths' | 'star-challenge' | 'rocket-fuel' | 'reef-rescue';
export type Subject = 'maths' | 'science' | 'reading' | 'coding' | 'mixed';
export type DaySubject = 'science' | 'reading' | 'coding';

/** One multiple-choice question. Text is already translated; art is an SVG/HTML drawing. */
export interface QuizQuestion {
  /** A short label for statistics ("which kind of question do children miss?"). */
  kind: string;
  prompt: string;
  hint: string;
  art: string;
  choices: string[];
  answer: string;
  /** Optional drawing shown on each choice button, keyed by choice text. */
  choiceArt?: Record<string, string>;
}

export interface ActivityDef {
  id: ActivityId;
  subject: Subject;
  icon: string;
  /** CSS theme for the overlay. */
  theme: string;
  /** How progress is shown while playing. */
  progress: 'pips' | 'fuel' | 'bridge';
  questions(tier: Tier, rng: Rng): QuizQuestion[];
}
