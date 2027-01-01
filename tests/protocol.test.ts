import { describe, expect, it } from 'vitest';
import { MoveSender, pickHost, RemoteMotion } from '../client/src/net/protocol';

const still = { x: 0, z: 0, y: 0, vx: 0, vz: 0, f: 0 };

describe('movement messages', () => {
  it('sends little: on change, at most every 0.3 s, and a slow heartbeat when idle', () => {
    const s = new MoveSender();
    let sent = 0;
    for (let t = 0; t < 20; t += 0.05) if (s.shouldSend(t, still)) sent++;
    expect(sent).toBeLessThanOrEqual(4);
    const m = new MoveSender();
    sent = 0;
    for (let t = 0; t < 10; t += 0.05) if (m.shouldSend(t, { ...still, x: t * 5, vx: 5 })) sent++;
    expect(sent).toBeGreaterThanOrEqual(8);
    expect(sent).toBeLessThanOrEqual(12);
  });

  it('smoothly follows and predicts other players', () => {
    const r = new RemoteMotion();
    r.apply({ ...still }, 0);
    r.apply({ ...still, x: 1, vx: 4 }, 1);
    let t = 1;
    for (let i = 0; i < 30; i++) { t += 1 / 60; r.step(t, 1 / 60); }
    expect(r.x).toBeGreaterThan(1.5);
    expect(r.x).toBeLessThan(4);
    r.apply({ ...still, x: 50 }, t);
    r.step(t + 0.016, 0.016);
    expect(r.x).toBeCloseTo(50, 0);
  });

  it('picks the earliest player as the host, the same on every screen', () => {
    const players = [{ id: 'b', joinedAt: 5 }, { id: 'a', joinedAt: 5 }, { id: 'c', joinedAt: 9 }];
    expect(pickHost(players)).toBe(pickHost([...players].reverse()));
    expect(pickHost([])).toBeNull();
  });
});
