import { sfx } from '../audio/sound';
import type { ActivityId } from '../activities/types';
import { HOUSE_COLORS, HOUSES, type House, type RaceEntry } from '../data/types';
import { LANGS, t, tList, type Key, type Lang } from '../i18n';
import { itemArt } from './shop';
import { itemById } from '../data/shop';

/** A centred card with a title and a close button. Returns the card body and a close function. */
export function openPanel(root: HTMLElement, title: string, body: string, onClose?: () => void, cls = ''): { el: HTMLElement; close: () => void } {
  const el = document.createElement('div');
  el.className = 'overlay panel-overlay';
  el.innerHTML = `<div class="panel pop-in ${cls}"><div class="panel-head"><h2>${title}</h2><button class="round close" aria-label="${t('close')}">✕</button></div><div class="panel-body">${body}</div></div>`;
  root.appendChild(el);
  const close = () => { el.remove(); onClose?.(); };
  el.querySelector('.close')!.addEventListener('click', () => { sfx.click(); close(); });
  return { el, close };
}

export function houseCupPanel(root: HTMLElement, scores: Record<House, number>, mine: House, guest: boolean, onClose: () => void): void {
  const max = Math.max(1, ...Object.values(scores));
  const rows = HOUSES.slice().sort((a, b) => scores[b] - scores[a]).map((h, i) => `
    <div class="cup-row ${h === mine ? 'mine' : ''}"><span class="rank">${i + 1}</span><span class="house-name" style="color:${HOUSE_COLORS[h]}">${t(`house.${h}` as Key)}</span>
    <div class="cup-bar"><i style="width:${(scores[h] / max) * 100}%;background:${HOUSE_COLORS[h]}"></i></div><b>${scores[h]}</b></div>`).join('');
  openPanel(root, `🏆 ${t('hc.title')}`, `<div class="small">${t('hc.week')}</div>${rows}<p>${t('hc.yours', { house: t(`house.${mine}` as Key) })}</p>${guest ? `<p class="small">${t('hc.guest')}</p>` : ''}`, onClose);
}

export function storyPanel(root: HTMLElement, pieces: { space: boolean; ocean: boolean; sports: boolean }, onClose: () => void): void {
  const row = (done: boolean, key: Key, icon: string) => `<div class="story-row ${done ? 'done' : ''}"><span class="story-icon">${icon}</span><span>${t(key)}</span><b>${done ? `✅ ${t('st.done')}` : t('st.todo')}</b></div>`;
  openPanel(root, `🔔 ${t('st.title')}`, row(pieces.space, 'st.space', '🚀') + row(pieces.ocean, 'st.ocean', '🐠') + row(pieces.sports, 'st.sports', '🏃'), onClose);
}

export function classPicker(root: HTMLElement, classes: ActivityId[], icons: Record<string, string>, best: Record<string, number>, onPick: (id: ActivityId | null) => void): void {
  const body = `<div class="class-grid">${classes.map((id) => `<button class="class-card" data-id="${id}"><span class="class-icon">${icons[id]}</span><span>${t(`act.${id}` as Key)}</span><span class="class-stars">${'★'.repeat(best[id] ?? 0)}${'☆'.repeat(3 - (best[id] ?? 0))}</span></button>`).join('')}</div><p class="small">${t('replayNote')}</p>`;
  let picked = false;
  const { el, close } = openPanel(root, t('pickClass'), body, () => { if (!picked) onPick(null); });
  el.querySelectorAll<HTMLButtonElement>('.class-card').forEach((b) => b.addEventListener('click', () => { sfx.click(); picked = true; close(); onPick(b.dataset.id as ActivityId); }));
}

export interface TogetherHooks {
  canPlay: boolean;
  inRoom: string | null;
  create: () => Promise<string>;
  join: (code: string) => Promise<void>;
  leave: () => void;
  startTag: () => void;
}

export function togetherPanel(root: HTMLElement, hooks: TogetherHooks, onClose: () => void): void {
  if (!hooks.canPlay) {
    openPanel(root, `👫 ${t('tog.title')}`, `<p>${t('tog.guestOnly')}</p>`, onClose);
    return;
  }
  const inRoom = hooks.inRoom;
  const body = inRoom
    ? `<p>${t('tog.share')}</p><div class="room-code">${inRoom}</div><div class="row"><button class="primary tag">🏃 ${t('tag.start')}</button><button class="secondary leave">${t('tog.leave')}</button></div>`
    : `<button class="primary create">✨ ${t('tog.create')}</button><div class="or">—</div><label>${t('tog.enter')}</label><div class="row"><input class="code-input" maxlength="6" autocapitalize="characters" autocomplete="off" spellcheck="false"><button class="primary join">${t('tog.joinBtn')}</button></div><div class="msg"></div>`;
  const { el, close } = openPanel(root, `👫 ${t('tog.title')}`, body, onClose);
  const msg = (text: string) => { const m = el.querySelector('.msg'); if (m) m.textContent = text; };
  el.querySelector('.create')?.addEventListener('click', async () => {
    sfx.click();
    try {
      const code = await hooks.create();
      close();
      togetherPanel(root, { ...hooks, inRoom: code }, onClose);
    } catch (e) { msg(e instanceof Error ? e.message : t('oops')); }
  });
  el.querySelector('.join')?.addEventListener('click', async () => {
    sfx.click();
    const code = (el.querySelector('.code-input') as HTMLInputElement).value.trim().toUpperCase();
    if (code.length < 5) return;
    try { await hooks.join(code); close(); } catch (e) { msg(e instanceof Error ? e.message : t('oops')); }
  });
  el.querySelector('.leave')?.addEventListener('click', () => { sfx.click(); hooks.leave(); close(); });
  el.querySelector('.tag')?.addEventListener('click', () => { sfx.click(); hooks.startTag(); close(); });
}

/** Tapping another player: block them or report them. Reporting also blocks. */
export function playerCard(root: HTMLElement, name: string, onBlock: () => void, onReport: (reason: string) => void, onClose: () => void): void {
  const reasons = tList('card.reasons');
  const codes = ['mean', 'spam', 'cheating', 'other'];
  const body = `<div class="row"><button class="secondary block">🚫 ${t('card.block')}</button></div><p><b>${t('card.report')}:</b></p><div class="reasons">${reasons.map((r, i) => `<button class="secondary reason" data-r="${codes[i]}">${r}</button>`).join('')}</div>`;
  const { el, close } = openPanel(root, name, body, onClose);
  el.querySelector('.block')!.addEventListener('click', () => { sfx.click(); onBlock(); close(); });
  el.querySelectorAll<HTMLButtonElement>('.reason').forEach((b) => b.addEventListener('click', () => { sfx.click(); onReport(b.dataset.r!); close(); }));
}

export function raceBoardPanel(root: HTMLElement, entries: RaceEntry[], onClose: () => void): void {
  const rows = entries.length
    ? entries.map((e, i) => `<div class="cup-row ${e.me ? 'mine' : ''}"><span class="rank">${i + 1}</span><span class="house-name">${e.nickname}</span><b>${(e.ms / 1000).toFixed(2)} s</b></div>`).join('')
    : `<p>—</p>`;
  openPanel(root, `🏁 ${t('race.board')}`, rows, onClose);
}

export function decorPicker(root: HTMLElement, owned: string[], current: string | undefined, onPick: (id: string | null) => void): void {
  const decor = owned.filter((id) => itemById(id)?.kind === 'decor');
  const body = decor.length
    ? `<div class="shelf">${decor.map((id) => `<button class="item pick ${current === id ? 'wearing' : ''}" data-id="${id}">${itemArt(itemById(id)!)}<div class="item-name">${t(`item.${id}` as Key)}</div></button>`).join('')}</div>${current ? `<button class="secondary remove">${t('home.remove')}</button>` : ''}`
    : `<p>${t('home.nothing')}</p>`;
  let done = false;
  const { el, close } = openPanel(root, `🪴 ${t('home.pick')}`, body, () => { if (!done) onPick(current ?? null); });
  el.querySelectorAll<HTMLButtonElement>('.pick').forEach((b) => b.addEventListener('click', () => { sfx.pop(); done = true; close(); onPick(b.dataset.id!); }));
  el.querySelector('.remove')?.addEventListener('click', () => { sfx.click(); done = true; close(); onPick(null); });
}

export function languagePanel(root: HTMLElement, current: Lang, onPick: (l: Lang) => void): void {
  const body = `<div class="lang-list">${LANGS.map((l) => `<button class="secondary lang ${l.id === current ? 'sel' : ''}" data-l="${l.id}">${l.label}</button>`).join('')}</div>`;
  const { el, close } = openPanel(root, `🌐 ${t('language')}`, body);
  el.querySelectorAll<HTMLButtonElement>('.lang').forEach((b) => b.addEventListener('click', () => { sfx.click(); close(); onPick(b.dataset.l as Lang); }));
}

/** Blocks play when the daily limit is reached or it's bedtime. Only a grown-up changing the limit lifts it. */
export function breakScreen(root: HTMLElement, text: string): HTMLElement {
  const el = document.createElement('div');
  el.className = 'overlay break-screen';
  el.innerHTML = `<div class="panel pop-in"><div class="moon">🌙</div><h2>${t('lim.break')}</h2><p>${text}</p></div>`;
  root.appendChild(el);
  return el;
}
