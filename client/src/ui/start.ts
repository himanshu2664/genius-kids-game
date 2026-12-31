import { sfx } from '../audio/sound';
import { speak } from '../audio/voice';
import { makeNickname } from '../core/nicknames';
import { makeRng } from '../core/rng';
import type { AvatarLook, SaveData } from '../core/save';
import { TIER_AGES, TIERS, type Tier } from '../core/tiers';
import { t } from '../i18n';

export const LOOK_OPTIONS: Record<keyof AvatarLook, string[]> = {
  skin: ['#ffe0bd', '#f1c27d', '#e0ac69', '#c68642', '#8d5524', '#5c3a21'],
  hair: ['#3e2723', '#6d4c41', '#212121', '#ffb300', '#e64a19', '#7e57c2'],
  shirt: ['#42a5f5', '#ef5350', '#66bb6a', '#ffca28', '#ab47bc', '#ff7043'],
  pants: ['#283593', '#37474f', '#5d4037', '#00897b', '#ad1457', '#546e7a'],
};

export interface NewProfile {
  nickname: string;
  tier: Tier;
  look: AvatarLook;
}

/**
 * The title screen. Returning players get "Continue"; new ones pick a nickname from safe lists,
 * their age band and a look. onLook lets the 3D avatar preview update live.
 */
export function showStart(root: HTMLElement, existing: SaveData | null, onLook: (look: AvatarLook) => void): Promise<NewProfile | 'continue'> {
  return new Promise((resolve) => {
    const rng = makeRng(Date.now());
    const profile: NewProfile = {
      nickname: makeNickname(rng),
      tier: 'junior',
      look: { skin: LOOK_OPTIONS.skin[1], hair: LOOK_OPTIONS.hair[0], shirt: LOOK_OPTIONS.shirt[0], pants: LOOK_OPTIONS.pants[0] },
    };
    const el = document.createElement('div');
    el.className = 'overlay start';
    root.appendChild(el);
    const close = (value: NewProfile | 'continue') => {
      el.classList.add('leaving');
      setTimeout(() => el.remove(), 350);
      resolve(value);
    };

    const title = `
      <div class="logo"><span>Genius</span><span class="logo-kids">Kids</span></div>
      <div class="tagline">${t('tagline')}</div>`;

    const showWelcome = () => {
      el.innerHTML = `<div class="start-panel welcome pop-in">${title}
        <button class="primary huge cont">▶ ${t('continue')}</button>
        <div class="small">${existing!.nickname}</div>
        <button class="link new">${t('newStudent')}</button></div>`;
      el.querySelector('.cont')!.addEventListener('click', () => { sfx.click(); close('continue'); });
      el.querySelector('.new')!.addEventListener('click', () => { sfx.click(); showCreate(); });
    };

    const showCreate = () => {
      onLook(profile.look);
      const swatches = (part: keyof AvatarLook) =>
        LOOK_OPTIONS[part].map((c) => `<button class="swatch ${profile.look[part] === c ? 'sel' : ''}" data-part="${part}" data-c="${c}" style="background:${c}" aria-label="${part} ${c}"></button>`).join('');
      el.innerHTML = `<div class="start-panel create pop-in">${title}
        <div class="field"><label>${t('pickName')}</label>
          <div class="name-row"><div class="nickname">${profile.nickname}</div><button class="secondary reroll">🎲 ${t('reroll')}</button></div></div>
        <div class="field"><label>${t('pickAge')}</label>
          <div class="tiers">${TIERS.map((tier) => `<button class="tier ${profile.tier === tier ? 'sel' : ''}" data-tier="${tier}"><span class="tier-icon">${tier === 'little' ? '🐣' : tier === 'junior' ? '🦊' : '🦅'}</span>${TIER_AGES[tier]}</button>`).join('')}</div></div>
        <div class="field"><label>${t('pickLook')}</label>
          ${(['skin', 'hair', 'shirt', 'pants'] as const).map((p) => `<div class="swatch-row"><span>${t(p)}</span>${swatches(p)}</div>`).join('')}</div>
        <button class="primary huge play">▶ ${t('play')}</button></div>`;
      el.querySelector('.reroll')!.addEventListener('click', () => {
        sfx.pop();
        profile.nickname = makeNickname(rng);
        el.querySelector('.nickname')!.textContent = profile.nickname;
      });
      el.querySelectorAll<HTMLButtonElement>('.tier').forEach((b) =>
        b.addEventListener('click', () => {
          sfx.click();
          profile.tier = b.dataset.tier as Tier;
          el.querySelectorAll('.tier').forEach((o) => o.classList.toggle('sel', o === b));
          if (profile.tier === 'little') speak('Hello! Tap the big play button!');
        }),
      );
      el.querySelectorAll<HTMLButtonElement>('.swatch').forEach((b) =>
        b.addEventListener('click', () => {
          sfx.pop();
          const part = b.dataset.part as keyof AvatarLook;
          profile.look[part] = b.dataset.c!;
          el.querySelectorAll(`.swatch[data-part="${part}"]`).forEach((o) => o.classList.toggle('sel', o === b));
          onLook(profile.look);
        }),
      );
      el.querySelector('.play')!.addEventListener('click', () => { sfx.click(); close(profile); });
    };

    if (existing) showWelcome();
    else showCreate();
  });
}
