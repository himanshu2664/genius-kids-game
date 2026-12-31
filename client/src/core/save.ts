import type { LedgerEntry } from './points';
import type { Tier } from './tiers';

export interface AvatarLook {
  skin: string;
  hair: string;
  shirt: string;
  pants: string;
}

export interface SaveData {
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

const KEY = 'genius-kids-save-v1';

export function loadSave(): SaveData | null {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return null;
    const data = JSON.parse(raw) as SaveData;
    return data.version === 1 ? data : null;
  } catch {
    return null;
  }
}

export function writeSave(data: SaveData): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(data));
  } catch {
    /* storage may be full or blocked; the game keeps running */
  }
}

export function clearSave(): void {
  try {
    localStorage.removeItem(KEY);
  } catch {
    /* ignore */
  }
}
