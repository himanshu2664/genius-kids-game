import * as THREE from 'three';
import { sfx } from '../audio/sound';
import { speak } from '../audio/voice';
import type { Backend, ChildState, Creation } from '../data/types';
import { t, tList } from '../i18n';
import { burstConfetti } from '../ui/confetti';
import type { Hud } from '../ui/hud';
import { openPanel } from '../ui/panels';
import { applyTool, buildMaker, emptyCourse, LEVEL, type BuildWorld, type Tool } from '../worlds/build';
import type { Engine } from './engine';

const TOOLS: { id: Tool; icon: string; key: 'build.block' | 'build.erase' | 'build.start' | 'build.goal' }[] = [
  { id: 'block', icon: '🧱', key: 'build.block' },
  { id: 'erase', icon: '🧽', key: 'build.erase' },
  { id: 'start', icon: '🟢', key: 'build.start' },
  { id: 'goal', icon: '🏁', key: 'build.goal' },
];

/** Build Mode: tap the grid to stack blocks, then play your course. Friends' courses need a grown-up's OK first. */
export class MakerMode {
  private world: BuildWorld;
  private bar: HTMLElement;
  private tool: Tool = 'block';
  private playing = false;
  private current: Creation | null = null;
  private currentMine = false;
  private playStart = 0;
  private won = false;

  constructor(private engine: Engine, private hud: Hud, private backend: Backend, state: ChildState, private onExit: () => void) {
    this.world = buildMaker();
    engine.setWorld(this.world, this.world.startPos(), 0);
    engine.goal = () => null;
    engine.tapOverride = (ray) => this.tap(ray);
    this.bar = document.createElement('div');
    this.bar.className = 'build-bar';
    engine.layer.appendChild(this.bar);
    this.render();
    if (state.tier === 'little') speak(t('build.intro'));
  }

  get blockCount(): number {
    return this.world.data.blocks.length;
  }

  private render(): void {
    if (this.playing) {
      this.bar.innerHTML = `<button class="tool stop">🛠️ ${t('build.edit')}</button>`;
      this.bar.querySelector('.stop')!.addEventListener('click', () => this.stopPlay());
      return;
    }
    this.bar.innerHTML = `${TOOLS.map((tl) => `<button class="tool ${tl.id === this.tool ? 'sel' : ''}" data-t="${tl.id}">${tl.icon}<span>${t(tl.key)}</span></button>`).join('')}
      <button class="tool play">▶<span>${t('build.test')}</span></button>
      <button class="tool save">💾<span>${t('build.save')}</span></button>
      <button class="tool mine">📂<span>${t('build.mine')}</span></button>
      <button class="tool friends">👫<span>${t('build.friends')}</span></button>
      <button class="tool exit">🚪<span>${t('build.exit')}</span></button>`;
    this.bar.querySelectorAll<HTMLButtonElement>('[data-t]').forEach((b) => b.addEventListener('click', () => { sfx.click(); this.tool = b.dataset.t as Tool; this.render(); }));
    this.bar.querySelector('.play')!.addEventListener('click', () => this.startPlay());
    this.bar.querySelector('.save')!.addEventListener('click', () => void this.save());
    this.bar.querySelector('.mine')!.addEventListener('click', () => void this.openList('mine'));
    this.bar.querySelector('.friends')!.addEventListener('click', () => void this.openList('friends'));
    this.bar.querySelector('.exit')!.addEventListener('click', () => this.exit());
  }

  private tap(ray: THREE.Raycaster): boolean {
    if (this.playing) return false;
    const cell = this.world.cellAt(ray);
    if (!cell) return true;
    if (this.current && !this.currentMine) this.current = null;
    this.world.colorIndex = (this.world.colorIndex + 1) % 5;
    const next = applyTool(this.world.data, cell[0], cell[1], this.tool, this.world.colorIndex);
    this.world.setData(next);
    this.tool === 'erase' ? sfx.click() : sfx.pop();
    // Don't leave the builder stuck inside a block.
    const p = this.engine.body.pos;
    this.engine.body.pos.y = Math.max(p.y, this.heightUnder(p) );
    return true;
  }

  private heightUnder(p: THREE.Vector3): number {
    let h = 0;
    for (const b of this.world.colliders) if (b.top !== undefined && p.x > b.minX && p.x < b.maxX && p.z > b.minZ && p.z < b.maxZ) h = Math.max(h, b.top);
    return h;
  }

  private startPlay(): void {
    const d = this.world.data;
    if (!d.start || !d.goal) { this.hud.toast(t('build.needGoal')); return; }
    sfx.whistle();
    this.playing = true;
    this.won = false;
    const s = this.world.startPos();
    this.engine.teleport(s.x, s.z);
    this.engine.body.pos.y = this.heightUnder(s);
    this.playStart = performance.now();
    this.hud.toast(t('race.go'));
    this.render();
  }

  private stopPlay(): void {
    sfx.click();
    this.playing = false;
    this.render();
    this.hud.setObjective(`🛠️ ${t('build.intro')}`);
  }

  private async save(): Promise<void> {
    sfx.click();
    const names = tList('build.names');
    const name = this.currentMine && this.current ? this.current.name : names[Math.floor(Math.random() * names.length)];
    try {
      const id = await this.backend.saveCreation(this.currentMine && this.current ? this.current.id : null, name, this.world.data);
      this.current = { id, name, data: this.world.data };
      this.currentMine = true;
      this.hud.toast(`💾 ${this.backend.kind === 'guest' ? t('build.savedGuest') : t('build.saved')}`);
    } catch (e) {
      this.hud.toast(e instanceof Error && /many|limit/.test(e.message) ? t('build.full') : t('oops'));
    }
  }

  private async openList(which: 'mine' | 'friends'): Promise<void> {
    sfx.click();
    let list: Creation[] = [];
    try {
      list = which === 'mine' ? await this.backend.myCreations() : await this.backend.friendCreations();
    } catch {
      this.hud.toast(t('offline'));
      return;
    }
    const body = list.length
      ? `<div class="course-list">${list.map((c, i) => `<button class="secondary course" data-i="${i}">${which === 'mine' ? '🧱' : '👫'} ${c.name}${c.by ? ` · ${t('build.by', { name: c.by })}` : ''}${which === 'mine' && c.approved === false && this.backend.kind !== 'guest' ? ` · ⏳ ${t('build.waiting')}` : ''}</button>`).join('')}</div>${which === 'mine' ? `<button class="primary new">✨ ${t('build.new')}</button>` : ''}`
      : `<p>${which === 'mine' ? t('build.noneMine') : t('build.noneFriends')}</p>${which === 'mine' ? `<button class="primary new">✨ ${t('build.new')}</button>` : ''}`;
    const { el, close } = openPanel(this.engine.layer, which === 'mine' ? `📂 ${t('build.mine')}` : `👫 ${t('build.friends')}`, body);
    el.querySelectorAll<HTMLButtonElement>('.course').forEach((b) =>
      b.addEventListener('click', () => {
        const c = list[Number(b.dataset.i)];
        this.current = c;
        this.currentMine = which === 'mine';
        this.world.setData(c.data);
        close();
        if (which === 'friends') this.startPlay();
        else { const s = this.world.startPos(); this.engine.teleport(s.x, s.z); }
      }),
    );
    el.querySelector('.new')?.addEventListener('click', () => {
      this.current = null;
      this.currentMine = false;
      this.world.setData(emptyCourse());
      close();
    });
  }

  private exit(): void {
    sfx.click();
    this.bar.remove();
    this.engine.tapOverride = null;
    this.onExit();
  }

  update(_dt: number): void {
    if (!this.playing || this.won) return;
    const p = this.engine.body.pos;
    const g = this.world.goalPos();
    const secs = (performance.now() - this.playStart) / 1000;
    this.hud.setObjective(`⏱️ ${secs.toFixed(1)} s`);
    if (Math.hypot(p.x - g.x, p.z - g.z) < 1 && Math.abs(p.y - g.y) < LEVEL) {
      this.won = true;
      sfx.fanfare();
      burstConfetti(this.hud.el.querySelector('.objective') as HTMLElement, 80);
      this.hud.toast(`🏁 ${t('build.reached')} ${t('race.time', { s: secs.toFixed(1) })}`);
      setTimeout(() => this.stopPlay(), 2500);
    }
  }
}
