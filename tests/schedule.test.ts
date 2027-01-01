import { describe, expect, it } from 'vitest';
import { dayStep, isBedtime, storyPieces } from '../client/src/game/schedule';
import { applyTool, emptyCourse, MAX_HEIGHT } from '../client/src/worlds/build';

describe('school day', () => {
  it('goes maths, recess, subject, challenge, home, free', () => {
    const done = new Set<string>();
    expect(dayStep(done, 'potion-lab', false)).toBe('maths');
    done.add('pizza-cafe');
    expect(dayStep(done, 'potion-lab', false)).toBe('recess');
    done.add('word-bridge');
    expect(dayStep(done, 'potion-lab', false)).toBe('recess');
    done.add('potion-lab');
    expect(dayStep(done, 'potion-lab', false)).toBe('challenge');
    done.add('star-challenge');
    expect(dayStep(done, 'potion-lab', false)).toBe('home');
    expect(dayStep(done, 'potion-lab', true)).toBe('free');
  });

  it('knows bedtime, also across midnight', () => {
    const at = (h: number, m = 0) => new Date(2027, 0, 1, h, m);
    expect(isBedtime(at(21), '20:30', '07:00')).toBe(true);
    expect(isBedtime(at(3), '20:30', '07:00')).toBe(true);
    expect(isBedtime(at(7, 1), '20:30', '07:00')).toBe(false);
    expect(isBedtime(at(14), '13:00', '15:00')).toBe(true);
    expect(isBedtime(at(12), null, null)).toBe(false);
  });

  it('counts bell pieces from progress', () => {
    expect(storyPieces({}, [])).toEqual({ space: false, ocean: false, sports: false });
    expect(storyPieces({ 'rocket-fuel': 2, 'reef-rescue': 0 }, ['sports-medal'])).toEqual({ space: true, ocean: false, sports: true });
  });
});

describe('Maker Lab', () => {
  it('stacks blocks up to the limit and erases one level at a time', () => {
    let d = emptyCourse();
    for (let i = 0; i < 5; i++) d = applyTool(d, 5, 5, 'block', 0);
    expect(d.blocks).toEqual([[5, 5, MAX_HEIGHT, 0]]);
    d = applyTool(d, 5, 5, 'erase', 0);
    expect(d.blocks[0][2]).toBe(MAX_HEIGHT - 1);
  });

  it('never builds on the start or the goal, and keeps them apart', () => {
    let d = emptyCourse();
    d = applyTool(d, d.start[0], d.start[1], 'block', 0);
    expect(d.blocks).toHaveLength(0);
    const goal = d.goal;
    d = applyTool(d, goal[0], goal[1], 'start', 0);
    expect(d.start).not.toEqual(goal);
  });
});
