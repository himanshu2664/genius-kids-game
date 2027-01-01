import { describe, expect, it } from 'vitest';
import { newSave } from '../client/src/core/save';
import { GuestBackend } from '../client/src/data/guest';

const fresh = () => new GuestBackend(newSave('Test Fox', 'junior', { skin: '#fff', hair: '#000', shirt: '#f00', pants: '#00f' }, 'ember'));

describe('guest rules match the server', () => {
  it('pays full points once a day per class, half for replays', async () => {
    const g = fresh();
    const first = await g.completeClass('pizza-cafe', 5, 5);
    const again = await g.completeClass('pizza-cafe', 5, 5);
    expect(first.points).toBeGreaterThan(0);
    expect(again.points).toBe(Math.floor(first.points / 2));
  });

  it('pays for each star once, with a bonus at the fifth', async () => {
    const g = fresh();
    const pay = [];
    for (const id of ['s1', 's2', 's3', 's4', 's5', 's1']) pay.push((await g.collectStar(id)).points);
    expect(pay[5]).toBe(0);
    expect(pay[4]).toBeGreaterThan(pay[0]);
  });

  it('will not spend more than you have, or wear what you do not own', async () => {
    const g = fresh();
    await expect(g.buy('wizard-hat')).rejects.toThrow();
    await expect(g.equip({ hat: 'wizard-hat' }, null, null)).rejects.toThrow();
    for (let i = 0; i < 4; i++) await g.completeClass(['pizza-cafe', 'potion-lab', 'word-bridge', 'robot-paths'][i], 5, 5);
    const { balance } = await g.buy('cap-red');
    expect(balance).toBe((await g.state()).balance);
    await g.equip({ hat: 'cap-red' }, null, null);
    expect((await g.state()).outfit.hat).toBe('cap-red');
  });

  it('gives the Sports Day medal once', async () => {
    const g = fresh();
    const a = await g.submitRace('sports-day-1', 30000);
    const b = await g.submitRace('sports-day-1', 25000);
    expect(a.firstFinish).toBe(true);
    expect(b.firstFinish).toBe(false);
    expect(b.newBest).toBe(true);
    expect((await g.state()).inventory.filter((i) => i === 'sports-medal')).toHaveLength(1);
  });
});
