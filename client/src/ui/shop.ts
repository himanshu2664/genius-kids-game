import { sfx } from '../audio/sound';
import { speak } from '../audio/voice';
import { itemById, KIND_ORDER, SHOP } from '../data/shop';
import type { ItemKind, Outfit, ShopItem } from '../data/types';
import { t, type Key } from '../i18n';
import { burstConfetti } from './confetti';

export interface ShopHooks {
  balance: () => number;
  owned: () => string[];
  outfit: () => Outfit;
  buy: (id: string) => Promise<void>;
  wear: (outfit: Outfit) => Promise<void>;
  onClose: () => void;
}

const SLOT: Partial<Record<ItemKind, keyof Outfit>> = { hat: 'hat', backpack: 'backpack', shirt: 'shirt', pet: 'pet' };
const ICON: Record<ItemKind, string> = { hat: '🎩', backpack: '🎒', shirt: '👕', pet: '🐾', decor: '🪴', emote: '💃' };

/** A simple flat drawing of an item for the shop shelf. */
export function itemArt(item: ShopItem): string {
  const c = item.color ?? '#90a4ae';
  const shapes: Record<ItemKind, string> = {
    hat: `<path d="M-30 14H30L22 6C22-24-22-24-22 6Z" fill="${c}"/><rect x="-34" y="10" width="68" height="8" rx="4" fill="${c}" opacity=".8"/>`,
    backpack: `<rect x="-22" y="-26" width="44" height="52" rx="12" fill="${c}"/><rect x="-14" y="2" width="28" height="16" rx="5" fill="#fff" opacity=".35"/>`,
    shirt: `<path d="M-14-28-34-16-26 0-18-6V28H18V-6L26 0 34-16 14-28C10-20-10-20-14-28Z" fill="${c}"/>`,
    pet: `<rect x="-26" y="-6" width="40" height="26" rx="10" fill="${c}" stroke="#8d6e63" stroke-width="2"/><rect x="4" y="-26" width="26" height="24" rx="8" fill="${c}" stroke="#8d6e63" stroke-width="2"/><circle cx="12" cy="-16" r="3" fill="#333"/><circle cx="22" cy="-16" r="3" fill="#333"/>`,
    decor: `<rect x="-24" y="-24" width="48" height="48" rx="10" fill="${c}"/><path d="M-10 4 0-8 10 4" stroke="#fff" stroke-width="4" fill="none" opacity=".6"/>`,
    emote: `<circle r="26" fill="#ffca28"/><circle cx="-9" cy="-6" r="4" fill="#5d4037"/><circle cx="9" cy="-6" r="4" fill="#5d4037"/><path d="M-12 8Q0 20 12 8" stroke="#5d4037" stroke-width="4" fill="none"/>`,
  };
  return `<svg viewBox="-40 -40 80 80" width="64" height="64" aria-hidden="true">${shapes[item.kind]}</svg>`;
}

/** The School Shop (mode "shop") or the child's own bag of items (mode "bag"). */
export function openShop(root: HTMLElement, mode: 'shop' | 'bag', hooks: ShopHooks): void {
  const el = document.createElement('div');
  el.className = 'overlay panel-overlay';
  root.appendChild(el);
  let kind: ItemKind = 'hat';
  let message = '';

  const close = () => { sfx.click(); el.remove(); hooks.onClose(); };

  const render = () => {
    const owned = new Set(hooks.owned());
    const outfit = hooks.outfit();
    const items = SHOP.filter((i) => i.kind === kind && (mode === 'shop' ? !i.rewardOnly || owned.has(i.id) : owned.has(i.id)));
    el.innerHTML = `
      <div class="panel shop pop-in">
        <div class="panel-head"><h2>${mode === 'shop' ? `🛒 ${t('shop.title')}` : `🎒 ${t('shop.bag')}`}</h2>
          <div class="badge points"><span class="coin">★</span>${hooks.balance()}</div>
          <button class="round close" aria-label="${t('close')}">✕</button></div>
        <div class="tabs">${KIND_ORDER.map((k) => `<button class="tab ${k === kind ? 'sel' : ''}" data-k="${k}">${ICON[k]} ${t(`kind.${k}` as Key)}</button>`).join('')}</div>
        <div class="msg">${message}</div>
        <div class="shelf">${items.length ? items.map((i) => {
          const slot = SLOT[i.kind];
          const wearing = slot && outfit[slot] === i.id;
          const have = owned.has(i.id);
          let btn = '';
          if (!have) btn = `<button class="buy ${hooks.balance() < i.price ? 'poor' : ''}" data-id="${i.id}">${t('shop.buy')} · ★${i.price}</button>`;
          else if (slot) btn = `<button class="wear ${wearing ? 'on' : ''}" data-id="${i.id}">${wearing ? t('shop.takeOff') : t('shop.wear')}</button>`;
          else btn = `<span class="owned">${t('shop.owned')}</span>`;
          return `<div class="item ${have ? 'have' : ''} ${wearing ? 'wearing' : ''}">${itemArt(i)}<div class="item-name">${t(`item.${i.id}` as Key)}</div>${i.rewardOnly ? `<div class="small">${t('shop.reward')}</div>` : ''}${btn}</div>`;
        }).join('') : `<div class="empty">${t('shop.empty')}</div>`}</div>
      </div>`;
    el.querySelector('.close')!.addEventListener('click', close);
    el.querySelectorAll<HTMLButtonElement>('.tab').forEach((b) => b.addEventListener('click', () => { sfx.click(); kind = b.dataset.k as ItemKind; message = ''; render(); }));
    el.querySelectorAll<HTMLButtonElement>('.buy').forEach((b) =>
      b.addEventListener('click', async () => {
        const item = itemById(b.dataset.id!)!;
        if (hooks.balance() < item.price) {
          sfx.wrong();
          message = t('shop.need', { n: item.price - hooks.balance() });
          speak(message);
          return render();
        }
        b.disabled = true;
        try {
          await hooks.buy(item.id);
          sfx.coin();
          message = t('shop.got', { item: t(`item.${item.id}` as Key) });
          speak(message);
          render();
          const card = [...el.querySelectorAll<HTMLElement>('.item')].find((c) => c.querySelector(`[data-id="${item.id}"]`));
          if (card) burstConfetti(card, 40);
        } catch (e) {
          message = e instanceof Error && e.message === 'offline' ? t('offline') : t('oops');
          render();
        }
      }),
    );
    el.querySelectorAll<HTMLButtonElement>('.wear').forEach((b) =>
      b.addEventListener('click', async () => {
        const item = itemById(b.dataset.id!)!;
        const slot = SLOT[item.kind]!;
        const next = { ...hooks.outfit() };
        if (next[slot] === item.id) delete next[slot];
        else next[slot] = item.id;
        sfx.pop();
        try {
          await hooks.wear(next);
        } catch {
          message = t('oops');
        }
        render();
      }),
    );
  };
  render();
}
