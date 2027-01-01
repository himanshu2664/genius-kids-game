import type { Outfit, Decor, Creation, House } from '../data/types';
import type { Lang } from '../i18n';
import type { LedgerEntry } from './points';
import type { Tier } from './tiers';

export interface AvatarLook {
  skin: string;
  hair: string;
  shirt: string;
  pants: string;
}

export interface ResultEntry {
  activity: string;
  stars: number;
  at: number;
}

/** Everything a guest player keeps in this browser. Signed-in players keep the same things in the database. */
export interface SaveData {
  version: 2;
  nickname: string;
  tier: Tier;
  look: AvatarLook;
  house: House;
  ledger: LedgerEntry[];
  results: ResultEntry[];
  starsFound: { day: string; ids: string[] };
  inventory: string[];
  outfit: Outfit;
  decor: Decor;
  creations: Creation[];
  raceTimes: number[];
  muted: boolean;
  voice: boolean;
  lang: Lang;
}

/** Settings and progress kept on this device for every player, signed in or not. */
export interface DeviceData {
  muted: boolean;
  voice: boolean;
  lang: Lang;
  /** Day keys on which each player visited home, so the school day can end. */
  homeVisits: Record<string, string>;
  storySeen: Record<string, number>;
}

const KEY_V1 = 'genius-kids-save-v1';
const KEY = 'genius-kids-save-v2';
const DEVICE_KEY = 'genius-kids-device';

export function dayKey(d = new Date()): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

interface SaveV1 {
  version: 1;
  nickname: string;
  tier: Tier;
  look: AvatarLook;
  ledger: LedgerEntry[];
  classStars: Record<string, number>;
  starsFound: string[];
  muted: boolean;
  voice: boolean;
}

export function newSave(nickname: string, tier: Tier, look: AvatarLook, house: House): SaveData {
  return {
    version: 2, nickname, tier, look, house, ledger: [], results: [], starsFound: { day: dayKey(), ids: [] },
    inventory: ['emote-wave', 'emote-cheer'], outfit: {}, decor: {}, creations: [], raceTimes: [], muted: false, voice: true, lang: 'en',
  };
}

/** Upgrades a save from the first prototype, keeping points and stars. */
export function migrate(v1: SaveV1): SaveData {
  const s = newSave(v1.nickname, v1.tier, v1.look, 'comet');
  s.ledger = v1.ledger;
  s.results = Object.entries(v1.classStars).map(([activity, stars]) => ({ activity, stars, at: 0 }));
  s.muted = v1.muted;
  s.voice = v1.voice;
  return s;
}

function read<T>(key: string): T | null {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

function write(key: string, value: unknown): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* storage may be full or blocked; the game keeps running */
  }
}

export function loadSave(): SaveData | null {
  const v2 = read<SaveData>(KEY);
  if (v2?.version === 2) return v2;
  const v1 = read<SaveV1>(KEY_V1);
  if (v1?.version === 1) {
    const s = migrate(v1);
    writeSave(s);
    return s;
  }
  return null;
}

export function writeSave(data: SaveData): void {
  write(KEY, data);
}

export function clearSave(): void {
  try {
    localStorage.removeItem(KEY);
    localStorage.removeItem(KEY_V1);
  } catch {
    /* ignore */
  }
}

export function loadDevice(): DeviceData {
  const d = read<DeviceData>(DEVICE_KEY);
  return { muted: false, voice: true, lang: guessLang(), homeVisits: {}, storySeen: {}, ...(d ?? {}) };
}

export function writeDevice(d: DeviceData): void {
  write(DEVICE_KEY, d);
}

function guessLang(): Lang {
  const l = typeof navigator !== 'undefined' ? navigator.language.slice(0, 2) : 'en';
  return l === 'hi' || l === 'es' ? l : 'en';
}
