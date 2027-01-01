import type { AvatarLook } from '../core/save';
import type { House, Outfit } from '../data/types';

/** What everyone in a room can see about each player. Only made-up nicknames, never real names. */
export interface PresenceInfo {
  id: string;
  nickname: string;
  look: AvatarLook;
  outfit: Outfit;
  house: House;
  world: string;
  joinedAt: number;
}

export type RoomEvent = (event: string, payload: Record<string, unknown>) => void;

/** A realtime room: shared presence plus small broadcast messages. */
export interface RoomTransport {
  join(topic: string, me: PresenceInfo, onEvent: RoomEvent, onPresence: (list: PresenceInfo[]) => void): Promise<void>;
  /** Updates what others see about me (for example after changing outfit or world). */
  update(me: PresenceInfo): void;
  send(event: string, payload: Record<string, unknown>): void;
  leave(): Promise<void>;
}

/**
 * A room that works between tabs of the same browser, with no server.
 * Used by the offline test mode, so multiplayer can be tested without the internet.
 */
export class LocalTransport implements RoomTransport {
  private bc: BroadcastChannel | null = null;
  private me: PresenceInfo | null = null;
  private peers = new Map<string, { info: PresenceInfo; seen: number }>();
  private timer = 0;
  private onPresence: (list: PresenceInfo[]) => void = () => {};

  async join(topic: string, me: PresenceInfo, onEvent: RoomEvent, onPresence: (list: PresenceInfo[]) => void): Promise<void> {
    this.me = me;
    this.onPresence = onPresence;
    this.bc = new BroadcastChannel(`gk-${topic}`);
    this.bc.onmessage = (e: MessageEvent) => {
      const { kind, event, payload, info } = e.data as { kind: string; event: string; payload: Record<string, unknown>; info: PresenceInfo };
      if (kind === 'hello') {
        const isNew = !this.peers.has(info.id);
        this.peers.set(info.id, { info, seen: Date.now() });
        if (isNew) { this.hello(); this.emit(); }
      } else if (kind === 'bye') {
        this.peers.delete(info.id);
        this.emit();
      } else if (kind === 'msg') onEvent(event, payload);
    };
    this.hello();
    this.emit();
    this.timer = window.setInterval(() => {
      this.hello();
      const now = Date.now();
      let changed = false;
      for (const [id, p] of this.peers) if (now - p.seen > 6000) { this.peers.delete(id); changed = true; }
      if (changed) this.emit();
    }, 2000);
  }

  private hello(): void {
    this.bc?.postMessage({ kind: 'hello', info: this.me });
  }

  private emit(): void {
    if (!this.me) return;
    this.onPresence([this.me, ...[...this.peers.values()].map((p) => p.info)]);
  }

  update(me: PresenceInfo): void {
    this.me = me;
    this.hello();
  }

  send(event: string, payload: Record<string, unknown>): void {
    this.bc?.postMessage({ kind: 'msg', event, payload });
  }

  async leave(): Promise<void> {
    clearInterval(this.timer);
    this.bc?.postMessage({ kind: 'bye', info: this.me });
    this.bc?.close();
    this.bc = null;
    this.peers.clear();
  }
}
