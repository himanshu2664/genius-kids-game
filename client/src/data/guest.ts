import { ALL_STARS_BONUS, balance, classPoints, earn, spend, STAR_FIND_POINTS, starsFor } from '../core/points';
import { dayKey, writeSave, type AvatarLook, type SaveData } from '../core/save';
import { itemById } from './shop';
import type { Backend, Beat, BuildData, ChildState, ClassOutcome, Creation, Decor, House, Outfit, RaceEntry, RaceOutcome, StarOutcome } from './types';

const DAILY_CLASS_CAP = 15;
const MAX_STARS_PER_DAY = 8;
const RACE_EVENT_END = new Date('2027-03-31T23:59:59').getTime();

function startOfDay(): number {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  return d.getTime();
}

/** Guest play: the same rules as the server, kept in this browser. */
export class GuestBackend implements Backend {
  readonly kind = 'guest' as const;
  private minutes = 0;
  private lastBeat = 0;

  constructor(readonly save: SaveData, readonly id = 'guest') {}

  private persist(): void {
    writeSave(this.save);
  }

  private todayStars(): string[] {
    if (this.save.starsFound.day !== dayKey()) this.save.starsFound = { day: dayKey(), ids: [] };
    return this.save.starsFound.ids;
  }

  async state(): Promise<ChildState> {
    const s = this.save;
    const today = startOfDay();
    const best: Record<string, number> = {};
    for (const r of s.results) best[r.activity] = Math.max(best[r.activity] ?? 0, r.stars);
    const day = Math.floor(Date.now() / 86400000);
    return {
      id: this.id, nickname: s.nickname, tier: s.tier, look: s.look, outfit: s.outfit, decor: s.decor, house: s.house,
      balance: balance(s.ledger), inventory: s.inventory, starsToday: this.todayStars().slice(),
      resultsToday: s.results.filter((r) => r.at >= today).map((r) => ({ activity: r.activity, stars: r.stars })),
      bestStars: best, minutesToday: this.minutes, dailyMinutes: null, bedtime: null, wakeTime: null, classCode: null,
      todaySubject: (['science', 'reading', 'coding'] as const)[day % 3], redeemedInvite: false,
    };
  }

  async completeClass(activity: string, total: number, firstTry: number): Promise<ClassOutcome> {
    const s = this.save;
    const today = startOfDay();
    const todays = s.results.filter((r) => r.at >= today);
    const replay = todays.some((r) => r.activity === activity);
    const stars = starsFor({ total, firstTry });
    const points = todays.length >= DAILY_CLASS_CAP ? 0 : classPoints({ total, firstTry }, replay);
    s.results.push({ activity, stars, at: Date.now() });
    if (points > 0) earn(s.ledger, points, replay ? `${activity}-replay` : activity);
    this.persist();
    return { stars, points, replay, balance: balance(s.ledger) };
  }

  async collectStar(id: string): Promise<StarOutcome> {
    const ids = this.todayStars();
    if (ids.length >= MAX_STARS_PER_DAY || ids.includes(id)) return { points: 0, found: ids.length, balance: balance(this.save.ledger) };
    ids.push(id);
    let points = STAR_FIND_POINTS;
    earn(this.save.ledger, STAR_FIND_POINTS, `star-${id}`);
    if (ids.length === 5) {
      earn(this.save.ledger, ALL_STARS_BONUS, 'all-stars');
      points += ALL_STARS_BONUS;
    }
    this.persist();
    return { points, found: ids.length, balance: balance(this.save.ledger) };
  }

  async buy(itemId: string): Promise<{ balance: number }> {
    const item = itemById(itemId);
    if (!item || item.rewardOnly) throw new Error('not for sale');
    if (this.save.inventory.includes(itemId)) throw new Error('already yours');
    if (balance(this.save.ledger) < item.price) throw new Error('not enough points');
    if (item.price > 0) spend(this.save.ledger, item.price, `buy-${itemId}`);
    this.save.inventory.push(itemId);
    this.persist();
    return { balance: balance(this.save.ledger) };
  }

  async equip(outfit: Outfit | null, decor: Decor | null, look: AvatarLook | null): Promise<void> {
    const owned = (id: string | undefined) => !id || this.save.inventory.includes(id);
    if (outfit && !Object.values(outfit).every(owned)) throw new Error('item not owned');
    if (decor && !Object.values(decor).every(owned)) throw new Error('item not owned');
    if (outfit) this.save.outfit = outfit;
    if (decor) this.save.decor = decor;
    if (look) this.save.look = look;
    this.persist();
  }

  async heartbeat(): Promise<Beat> {
    if (Date.now() - this.lastBeat > 50000) {
      this.minutes++;
      this.lastBeat = Date.now();
    }
    return { minutesToday: this.minutes, dailyMinutes: null, bedtime: null, wakeTime: null, overLimit: false };
  }

  async houseCup(): Promise<Record<House, number>> {
    const week = Date.now() - 7 * 86400000;
    const mine = this.save.ledger.filter((e) => e.amount > 0 && e.at > week).reduce((a, e) => a + e.amount, 0);
    return { comet: 0, coral: 0, ember: 0, grove: 0, [this.save.house]: mine };
  }

  logStat(): void {
    /* Guests send nothing anywhere. */
  }

  async submitRace(_event: string, ms: number): Promise<RaceOutcome> {
    if (Date.now() > RACE_EVENT_END) throw new Error('event not running');
    const first = this.save.raceTimes.length === 0;
    const best = first ? ms : Math.min(...this.save.raceTimes);
    this.save.raceTimes.push(ms);
    if (first) {
      earn(this.save.ledger, 20, 'race-sports-day-1');
      if (!this.save.inventory.includes('sports-medal')) this.save.inventory.push('sports-medal');
    }
    this.persist();
    return { best: Math.min(best, ms), newBest: first || ms < best, firstFinish: first, balance: balance(this.save.ledger) };
  }

  async raceBoard(): Promise<RaceEntry[]> {
    return this.save.raceTimes.length ? [{ nickname: this.save.nickname, ms: Math.min(...this.save.raceTimes), me: true }] : [];
  }

  async myCreations(): Promise<Creation[]> {
    return this.save.creations;
  }

  async friendCreations(): Promise<Creation[]> {
    return [];
  }

  async saveCreation(id: string | null, name: string, data: BuildData): Promise<string> {
    if (id) {
      const c = this.save.creations.find((x) => x.id === id);
      if (c) { c.name = name; c.data = data; }
    } else {
      if (this.save.creations.length >= 10) throw new Error('too many creations');
      id = `local-${Date.now().toString(36)}`;
      this.save.creations.push({ id, name, data, approved: true });
    }
    this.persist();
    return id;
  }

  async createRoom(): Promise<string> {
    throw new Error('guest');
  }

  async joinRoom(): Promise<{ code: string; kind: string }> {
    throw new Error('guest');
  }

  async report(): Promise<void> {}

  async block(): Promise<void> {}
}
