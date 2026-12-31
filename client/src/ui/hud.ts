import { t } from '../i18n';

/** On-screen heads-up display: points, objective, settings and the talk button. */
export class Hud {
  readonly el: HTMLElement;
  private pointsEl: HTMLElement;
  private objectiveEl: HTMLElement;
  private talkBtn: HTMLButtonElement;
  private toastEl: HTMLElement;
  private shown = 0;
  private target = 0;

  constructor(root: HTMLElement, nickname: string, handlers: { onTalk: () => void; onSound: () => boolean; onVoice: () => boolean; onReset: () => void }, isTouch: boolean) {
    const el = document.createElement('div');
    el.className = 'hud';
    el.innerHTML = `
      <div class="hud-top">
        <div class="badge name">🎒 ${nickname}</div>
        <div class="badge points"><span class="coin">★</span><span class="pts">0</span></div>
        <div class="hud-buttons">
          <button class="round sound" aria-label="${t('sound')}">🔊</button>
          <button class="round voice" aria-label="${t('voice')}">🗣️</button>
          <button class="round reset" aria-label="${t('resetSave')}" title="${t('resetSave')}">↺</button>
        </div>
      </div>
      <div class="objective"></div>
      <div class="controls-hint">${isTouch ? t('tapHint') : t('keyHint')}</div>
      <button class="talk-btn hidden">💬 ${t('talk')}</button>
      <div class="toast"></div>`;
    root.appendChild(el);
    this.el = el;
    this.pointsEl = el.querySelector('.pts')!;
    this.objectiveEl = el.querySelector('.objective')!;
    this.talkBtn = el.querySelector('.talk-btn')!;
    this.toastEl = el.querySelector('.toast')!;
    this.talkBtn.addEventListener('click', handlers.onTalk);
    const sound = el.querySelector('.sound') as HTMLButtonElement;
    sound.addEventListener('click', () => { sound.textContent = handlers.onSound() ? '🔇' : '🔊'; });
    const voice = el.querySelector('.voice') as HTMLButtonElement;
    voice.addEventListener('click', () => { voice.classList.toggle('off', !handlers.onVoice()); });
    el.querySelector('.reset')!.addEventListener('click', handlers.onReset);
    setTimeout(() => el.querySelector('.controls-hint')?.classList.add('fade'), 9000);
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

  setObjective(text: string): void {
    if (this.objectiveEl.textContent === text) return;
    this.objectiveEl.textContent = text;
    this.objectiveEl.classList.remove('bump');
    void this.objectiveEl.offsetWidth;
    this.objectiveEl.classList.add('bump');
  }

  showTalk(show: boolean): void {
    this.talkBtn.classList.toggle('hidden', !show);
  }

  toast(text: string): void {
    this.toastEl.textContent = text;
    this.toastEl.classList.remove('show');
    void this.toastEl.offsetWidth;
    this.toastEl.classList.add('show');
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
  constructor(root: HTMLElement, name: string) {
    this.el = document.createElement('div');
    this.el.className = 'bubble hidden';
    this.el.innerHTML = `<div class="bubble-name">${name}</div><div class="bubble-text"></div><button class="bubble-next">${t('next')} ▶</button>`;
    root.appendChild(this.el);
  }
  set(text: string | null, showNext = true): void {
    this.el.classList.toggle('hidden', text === null);
    if (text !== null) {
      (this.el.querySelector('.bubble-text') as HTMLElement).textContent = text;
      (this.el.querySelector('.bubble-next') as HTMLElement).style.display = showNext ? '' : 'none';
    }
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
  place(x: number, y: number, visible: boolean): void {
    this.el.style.transform = `translate(${x}px, ${y}px) translate(-50%, -100%)`;
    this.el.style.visibility = visible ? 'visible' : 'hidden';
  }
}
