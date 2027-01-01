import type { AvatarLook } from '../core/save';
import type { Tier } from '../core/tiers';

export type House = 'comet' | 'coral' | 'ember' | 'grove';
export const HOUSES: readonly House[] = ['comet', 'coral', 'ember', 'grove'];
export const HOUSE_COLORS: Record<House, string> = { comet: '#5c6bc0', coral: '#ff7043', ember: '#e53935', grove: '#43a047' };

export type ItemKind = 'hat' | 'backpack' | 'pet' | 'decor' | 'emote' | 'shirt';
export interface ShopItem {
  id: string;
  name: string;
  kind: ItemKind;
  price: number;
  color: string | null;
  rewardOnly?: boolean;
}

/** What the child is wearing: item id per slot. */
export interface Outfit {
  hat?: string;
  backpack?: string;
  shirt?: string;
  pet?: string;
}
/** Home room decorations: item id per slot number. */
export type Decor = Record<string, string>;

export interface ChildState {
  id: string;
  nickname: string;
  tier: Tier;
  look: AvatarLook;
  outfit: Outfit;
  decor: Decor;
  house: House;
  balance: number;
  inventory: string[];
  starsToday: string[];
  resultsToday: { activity: string; stars: number }[];
  bestStars: Record<string, number>;
  minutesToday: number;
  dailyMinutes: number | null;
  bedtime: string | null;
  wakeTime: string | null;
  classCode: string | null;
  todaySubject: 'science' | 'reading' | 'coding';
  redeemedInvite: boolean;
}

export interface ClassOutcome { stars: number; points: number; replay: boolean; balance: number }
export interface StarOutcome { points: number; found: number; balance: number }
export interface Beat { minutesToday: number; dailyMinutes: number | null; bedtime: string | null; wakeTime: string | null; overLimit: boolean }
export interface Creation { id: string; name: string; data: BuildData; approved?: boolean; shareCode?: string | null; by?: string }
export interface BuildData { v: 1; blocks: [number, number, number, number][]; start: [number, number]; goal: [number, number] }
export interface RaceOutcome { best: number; newBest: boolean; firstFinish: boolean; balance: number }
export interface RaceEntry { nickname: string; ms: number; me: boolean }

/**
 * Everything the game needs from storage. Guests use the browser; signed-in players use the database,
 * where the same rules are enforced again so nothing can be faked.
 */
export interface Backend {
  readonly kind: 'guest' | 'online';
  state(): Promise<ChildState>;
  completeClass(activity: string, total: number, firstTry: number): Promise<ClassOutcome>;
  collectStar(id: string): Promise<StarOutcome>;
  buy(itemId: string): Promise<{ balance: number }>;
  equip(outfit: Outfit | null, decor: Decor | null, look: AvatarLook | null): Promise<void>;
  heartbeat(): Promise<Beat>;
  houseCup(): Promise<Record<House, number>>;
  logStat(kind: string, activity: string | null, data: Record<string, unknown>): void;
  submitRace(event: string, ms: number): Promise<RaceOutcome>;
  raceBoard(event: string): Promise<RaceEntry[]>;
  myCreations(): Promise<Creation[]>;
  friendCreations(): Promise<Creation[]>;
  saveCreation(id: string | null, name: string, data: BuildData): Promise<string>;
  createRoom(): Promise<string>;
  joinRoom(code: string): Promise<{ code: string; kind: string }>;
  report(childId: string, room: string, reason: 'mean' | 'spam' | 'cheating' | 'other'): Promise<void>;
  block(childId: string): Promise<void>;
}
