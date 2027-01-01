/**
 * Movement sharing for small rooms on a free realtime plan.
 * Each message costs (1 + number of players) against the monthly budget, so players only send
 * when their movement changes, plus a slow heartbeat while moving. Other screens fill the gaps
 * by predicting motion from the last known velocity and gently correcting.
 */
export interface MotionState {
  x: number;
  z: number;
  y: number;
  vx: number;
  vz: number;
  f: number;
}

export interface MoveMsg extends MotionState {
  id: string;
  w: string;
}

export const MIN_INTERVAL = 0.3;
export const HEARTBEAT = 1;
export const IDLE_HEARTBEAT = 8;

function angleDiff(a: number, b: number): number {
  return Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));
}

/** Decides when my movement is worth sending. */
export class MoveSender {
  private last: MotionState | null = null;
  private lastAt = -Infinity;

  /** Returns true if a message should go out now. */
  shouldSend(now: number, s: MotionState): boolean {
    const l = this.last;
    const since = now - this.lastAt;
    if (!l) return this.mark(now, s);
    if (since < MIN_INTERVAL) return false;
    const speed = Math.hypot(s.vx, s.vz);
    const lastSpeed = Math.hypot(l.vx, l.vz);
    const moving = speed > 0.2;
    const started = moving !== lastSpeed > 0.2;
    const turned = moving && lastSpeed > 0.2 && angleDiff(Math.atan2(s.vx, s.vz), Math.atan2(l.vx, l.vz)) > 0.35;
    const speedChange = Math.abs(speed - lastSpeed) > 1.5;
    const jumped = Math.abs(s.y - l.y) > 0.5;
    const heartbeat = since > (moving ? HEARTBEAT : IDLE_HEARTBEAT);
    return started || turned || speedChange || jumped || heartbeat ? this.mark(now, s) : false;
  }

  private mark(now: number, s: MotionState): true {
    this.last = { ...s };
    this.lastAt = now;
    return true;
  }
}

/** Shows another player smoothly from sparse updates. */
export class RemoteMotion {
  x = 0;
  z = 0;
  y = 0;
  f = 0;
  private target: MotionState | null = null;
  private receivedAt = 0;

  apply(msg: MotionState, now: number): void {
    if (!this.target) {
      this.x = msg.x;
      this.z = msg.z;
      this.y = msg.y;
      this.f = msg.f;
    }
    this.target = { ...msg };
    this.receivedAt = now;
  }

  /** Advances the shown position; returns the current speed (for the walk animation). */
  step(now: number, dt: number): number {
    const t = this.target;
    if (!t) return 0;
    // Predict for at most 1.5 seconds, so a player who lost connection stops instead of walking off.
    const ahead = Math.min(now - this.receivedAt, 1.5);
    const px = t.x + t.vx * ahead;
    const pz = t.z + t.vz * ahead;
    const k = 1 - Math.exp(-dt * 8);
    const bx = this.x, bz = this.z;
    if (Math.hypot(px - this.x, pz - this.z) > 6) {
      this.x = px;
      this.z = pz;
    } else {
      this.x += (px - this.x) * k;
      this.z += (pz - this.z) * k;
    }
    this.y += (t.y - this.y) * Math.min(1, dt * 12);
    const moving = Math.hypot(t.vx, t.vz) > 0.2 && ahead < 1.5;
    if (moving) {
      const want = Math.atan2(t.vx, t.vz);
      this.f += Math.atan2(Math.sin(want - this.f), Math.cos(want - this.f)) * Math.min(1, dt * 10);
    } else {
      this.f += Math.atan2(Math.sin(t.f - this.f), Math.cos(t.f - this.f)) * Math.min(1, dt * 6);
    }
    return dt > 0 ? Math.min(1, Math.hypot(this.x - bx, this.z - bz) / dt / 6) : 0;
  }
}

/** The host is whoever joined first; if they leave, the next-oldest takes over. */
export function pickHost(players: { id: string; joinedAt: number }[]): string | null {
  if (!players.length) return null;
  return players.slice().sort((a, b) => a.joinedAt - b.joinedAt || a.id.localeCompare(b.id))[0].id;
}
