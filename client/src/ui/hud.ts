import { sfx } from '../audio/sound';
import { HOUSE_COLORS, type House } from '../data/types';
import { t, tList, type Key } from '../i18n';
import type { Emote } from '../player/avatar';

export interface MenuItem {
  icon: string;
  label: string;
  onClick: () => void;
}

/** On-screen heads-up display: points, objective, settings, the action button and the menu. */
export class Hud {
  readonly el: HTMLElement;
  private pointsEl: HTMLElement;
  private objectiveEl: HTMLElement;
  private actionBtn: HTMLButtonElement;
  private toastEl: HTMLElement;
  private roomEl: HTMLElement;
  private menuEl: HTMLElement;
  private wheelEl: HTMLElement;
  private shown = 0;
  private target = 0;
  private actionKey = '';
  onAction: () => void = () => {};
  onSound: () => boolean = () => false;
  onVoice: () => boolean = () => true;
  onLeaveRoom: () => void = () => {};
  emoteSource: () => { emotes: Emote[]; phrases: string[] | null } = () => ({ emotes: ['wave', 'cheer'], phrases: null });
  onEmote: (e: Emote) => void = () => {};
  onSay: (index: number) => void = () => {};
  private menuItems: () => MenuItem[] = () => [];

  constructor(root: HTMLElement, isTouch: boolean) {
    const el = document.createElement('div');
    el.className = 'hud';
    el.innerHTML = `
      <div class="hud-top">
        <div class="badge name"><span class="house-dot"></span><span class="nick"></span></div>
        <div class="badge points"><span class="coin">★</span><span class="pts">0</span></div>
        <div class="hud-buttons">
          <button class="round sound" aria-label="${t('sound')}">🔊</button>
          <button class="round voice" aria-label="${t('voice')}">🗣️</button>
          <button class="round menu-btn" aria-label="${t('menu')}">☰</button>
        </div>
      </div>
      <div class="room-badge hidden"><span class="room-text"></span><button class="leave">✕</button></div>
      <div class="objective"></div>
      <div class="controls-hint">${isTouch ? t('tapHint') : t('keyHint')}</div>
      <button class="emote-btn" aria-label="${t('tog.moves')}">😀</button>
      <button class="action-btn hidden"></button>
      <div class="emote-wheel hidden"></div>
      <div class="menu-panel hidden"></div>
      <div class="toast"></div>`;
    root.appendChild(el);
    this.el = el;
    this.pointsEl = el.querySelector('.pts')!;
    this.objectiveEl = el.querySelector('.objective')!;
    this.actionBtn = el.querySelector('.action-btn')!;
    this.toastEl = el.querySelector('.toast')!;
    this.roomEl = el.querySelector('.room-badge')!;
    this.menuEl = el.querySelector('.menu-panel')!;
    this.wheelEl = el.querySelector('.emote-wheel')!;
    this.actionBtn.addEventListener('click', () => this.onAction());
    const sound = el.querySelector('.sound') as HTMLButtonElement;
    sound.addEventListener('click', () => { sound.textContent = this.onSound() ? '🔇' : '🔊'; });
    const voice = el.querySelector('.voice') as HTMLButtonElement;
    voice.addEventListener('click', () => { voice.classList.toggle('off', !this.onVoice()); });
    el.querySelector('.menu-btn')!.addEventListener('click', () => { sfx.click(); this.toggleMenu(); });
    el.querySelector('.emote-btn')!.addEventListener('click', () => { sfx.click(); this.toggleWheel(); });
    el.querySelector('.leave')!.addEventListener('click', () => { sfx.click(); this.onLeaveRoom(); });
    setTimeout(() => el.querySelector('.controls-hint')?.classList.add('fade'), 9000);
  }

  setPlayer(nickname: string, house: House): void {
    (this.el.querySelector('.nick') as HTMLElement).textContent = nickname;
    (this.el.querySelector('.house-dot') as HTMLElement).style.background = HOUSE_COLORS[house];
    (this.el.querySelector('.house-dot') as HTMLElement).title = t(`house.${house}` as Key);
  }

  setMenu(items: () => MenuItem[]): void {
    this.menuItems = items;
  }

  private toggleMenu(force?: boolean): void {
    const open = force ?? this.menuEl.classList.contains('hidden');
    this.wheelEl.classList.add('hidden');
    this.menuEl.classList.toggle('hidden', !open);
    if (!open) return;
    this.menuEl.innerHTML = this.menuItems().map((m, i) => `<button class="menu-item" data-i="${i}"><span>${m.icon}</span>${m.label}</button>`).join('');
    const items = this.menuItems();
    this.menuEl.querySelectorAll<HTMLButtonElement>('.menu-item').forEach((b) =>
      b.addEventListener('click', () => {
        sfx.click();
        this.toggleMenu(false);
        items[Number(b.dataset.i)].onClick();
      }),
    );
  }

  closePanels(): void {
    this.menuEl.classList.add('hidden');
    this.wheelEl.classList.add('hidden');
  }

  private toggleWheel(): void {
    const open = this.wheelEl.classList.contains('hidden');
    this.menuEl.classList.add('hidden');
    this.wheelEl.classList.toggle('hidden', !open);
    if (!open) return;
    const { emotes, phrases } = this.emoteSource();
    const icons: Record<Emote, string> = { wave: '👋', cheer: '🙌', dance: '💃', spin: '🌀' };
    this.wheelEl.innerHTML = `<div class="wheel-row">${emotes.map((e) => `<button class="wheel-emote" data-e="${e}">${icons[e]}<small>${t(`item.emote-${e}` as Key)}</small></button>`).join('')}</div>` +
      (phrases ? `<div class="wheel-phrases">${phrases.map((p, i) => `<button class="phrase" data-i="${i}">${p}</button>`).join('')}</div>` : '');
    this.wheelEl.querySelectorAll<HTMLButtonElement>('.wheel-emote').forEach((b) => b.addEventListener('click', () => { this.wheelEl.classList.add('hidden'); this.onEmote(b.dataset.e as Emote); }));
    this.wheelEl.querySelectorAll<HTMLButtonElement>('.phrase').forEach((b) => b.addEventListener('click', () => { this.wheelEl.classList.add('hidden'); this.onSay(Number(b.dataset.i)); }));
  }

  setSoundIcon(muted: boolean, voiceOn: boolean): void {
    (this.el.querySelector('.sound') as HTMLElement).textContent = muted ? '🔇' : '🔊';
    this.el.querySelector('.voice')!.classList.toggle('off', !voiceOn);
  }

  setPoints(points: number, instant = false): void {
    this.target = points;
    if (instant) this.shown = points;
    this.pointsEl.textContent = String(Math.round(this.shown));
  }

  get points(): number {
    return this.target;
  }

  setObjective(text: string): void {
    if (this.objectiveEl.textContent === text) return;
    this.objectiveEl.textContent = text;
    this.objectiveEl.classList.remove('bump');
    void this.objectiveEl.offsetWidth;
    this.objectiveEl.classList.add('bump');
  }

  /** Shows the big green button, e.g. "💬 Talk" near a teacher or "🛒 School Shop" at the counter. */
  setAction(label: string | null): void {
    if (label === this.actionKey) return;
    this.actionKey = label ?? '';
    this.actionBtn.classList.toggle('hidden', !label);
    if (label) this.actionBtn.textContent = label;
  }

  setRoom(text: string | null): void {
    this.roomEl.classList.toggle('hidden', !text);
    (this.roomEl.querySelector('.room-text') as HTMLElement).textContent = text ?? '';
  }

  toast(text: string): void {
    this.toastEl.textContent = text;
    this.toastEl.classList.remove('show');
    void this.toastEl.offsetWidth;
    this.toastEl.classList.add('show');
  }

  dim(on: boolean): void {
    this.el.classList.toggle('dim', on);
    if (on) this.closePanels();
  }

  /** Counts the points display up smoothly. */
  tick(dt: number): void {
    if (Math.round(this.shown) === this.target) return;
    this.shown += (this.target - this.shown) * Math.min(1, dt * 6) + Math.sign(this.target - this.shown) * 0.5;
    if (Math.abs(this.target - this.shown) < 0.6) this.shown = this.target;
    this.pointsEl.textContent = String(Math.round(this.shown));
    this.pointsEl.parentElement!.classList.add('bump');
    setTimeout(() => this.pointsEl.parentElement!.classList.remove('bump'), 120);
  }
}

/** A speech bubble that sits above a character's head in screen space. */
export class Bubble {
  readonly el: HTMLElement;
  constructor(root: HTMLElement, name: string, withNext = true, cls = '') {
    this.el = document.createElement('div');
    this.el.className = `bubble hidden ${cls}`;
    this.el.innerHTML = `<div class="bubble-name">${name}</div><div class="bubble-text"></div>${withNext ? `<button class="bubble-next">${t('next')} ▶</button>` : ''}`;
    root.appendChild(this.el);
  }
  setName(name: string): void {
    (this.el.querySelector('.bubble-name') as HTMLElement).textContent = name;
  }
  set(text: string | null): void {
    this.el.classList.toggle('hidden', text === null);
    if (text !== null) (this.el.querySelector('.bubble-text') as HTMLElement).textContent = text;
  }
  get visible(): boolean {
    return !this.el.classList.contains('hidden');
  }
  place(x: number, y: number, visible: boolean): void {
    this.el.style.transform = `translate(${x}px, ${y}px) translate(-50%, -100%)`;
    this.el.style.visibility = visible ? 'visible' : 'hidden';
  }
}

export class NameTag {
  readonly el: HTMLElement;
  constructor(root: HTMLElement, text: string, cls = '') {
    this.el = document.createElement('div');
    this.el.className = `nametag ${cls}`;
    this.el.textContent = text;
    root.appendChild(this.el);
  }
  setText(text: string): void {
    this.el.textContent = text;
  }
  place(x: number, y: number, visible: boolean): void {
    this.el.style.transform = `translate(${x}px, ${y}px) translate(-50%, -100%)`;
    this.el.style.visibility = visible ? 'visible' : 'hidden';
  }
  remove(): void {
    this.el.remove();
  }
}

export function phrases(): string[] {
  return tList('phrases');
}
