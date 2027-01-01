import { describe, expect, it } from 'vitest';
import { box, resolveCircle } from '../client/src/worlds/colliders';
import { isSafeNickname, makeNickname } from '../client/src/core/nicknames';
import { makeRng } from '../client/src/core/rng';

describe('collisions', () => {
  const wall = box(0, 0, 10, 1);
  it('leaves a free circle alone', () => {
    expect(resolveCircle(0, 5, 0.5, [wall])).toEqual({ x: 0, z: 5 });
  });
  it('pushes a circle out of a wall', () => {
    const p = resolveCircle(0, 0.8, 0.5, [wall]);
    expect(p.z).toBeCloseTo(1.0);
  });
  it('pushes out a centre that is inside the box', () => {
    const p = resolveCircle(0, 0.1, 0.5, [wall]);
    expect(Math.abs(p.z)).toBeGreaterThanOrEqual(0.99);
  });
});

describe('nicknames', () => {
  it('only produces names from the safe lists', () => {
    const rng = makeRng(7);
    for (let i = 0; i < 200; i++) expect(isSafeNickname(makeNickname(rng))).toBe(true);
    expect(isSafeNickname('Real Person Name')).toBe(false);
  });
});
