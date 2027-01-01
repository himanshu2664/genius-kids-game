import type { AvatarLook } from '../core/save';
import type { Api } from './api';
import type { Backend, Beat, BuildData, ChildState, ClassOutcome, Creation, Decor, House, Outfit, RaceEntry, RaceOutcome, StarOutcome } from './types';

/** A signed-in child: every change goes through the server's checked functions. */
export class OnlineBackend implements Backend {
  readonly kind = 'online' as const;

  constructor(private api: Api, readonly id: string) {}

  private call<T>(fn: string, args: Record<string, unknown> = {}): Promise<T> {
    return this.api.rpc<T>(fn, { p_child: this.id, ...args });
  }

  state(): Promise<ChildState> {
    return this.call<ChildState>('child_state');
  }

  completeClass(activity: string, total: number, firstTry: number): Promise<ClassOutcome> {
    return this.call('complete_class', { p_activity: activity, p_total: total, p_first: firstTry });
  }

  collectStar(id: string): Promise<StarOutcome> {
    return this.call('collect_star', { p_star: id });
  }

  buy(itemId: string): Promise<{ balance: number }> {
    return this.call('buy_item', { p_item: itemId });
  }

  equip(outfit: Outfit | null, decor: Decor | null, look: AvatarLook | null): Promise<void> {
    return this.call('equip', { p_outfit: outfit, p_decor: decor, p_look: look });
  }

  heartbeat(): Promise<Beat> {
    return this.call('heartbeat');
  }

  houseCup(): Promise<Record<House, number>> {
    return this.api.rpc('house_cup');
  }

  logStat(kind: string, activity: string | null, data: Record<string, unknown>): void {
    void this.api.rpc('log_stat', { p_kind: kind, p_activity: activity, p_tier: (data.tier as string | undefined) ?? null, p_data: data }).catch(() => {});
  }

  submitRace(event: string, ms: number): Promise<RaceOutcome> {
    return this.call('submit_race', { p_event: event, p_ms: Math.round(ms) });
  }

  raceBoard(event: string): Promise<RaceEntry[]> {
    return this.call('race_board', { p_event: event });
  }

  myCreations(): Promise<Creation[]> {
    return this.call('my_creations');
  }

  friendCreations(): Promise<Creation[]> {
    return this.call('friend_creations');
  }

  saveCreation(id: string | null, name: string, data: BuildData): Promise<string> {
    return this.call('save_creation', { p_id: id, p_name: name, p_data: data });
  }

  createRoom(): Promise<string> {
    return this.call('create_room');
  }

  joinRoom(code: string): Promise<{ code: string; kind: string }> {
    return this.call('join_room', { p_code: code });
  }

  report(childId: string, room: string, reason: string): Promise<void> {
    return this.call('report_player', { p_reported: childId, p_room: room, p_reason: reason });
  }

  block(childId: string): Promise<void> {
    return this.call('block_player', { p_blocked: childId });
  }
}
