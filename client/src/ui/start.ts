import { sfx } from '../audio/sound';
import { speak } from '../audio/voice';
import { makeNickname } from '../core/nicknames';
import { makeRng } from '../core/rng';
import { loadDevice, writeDevice, type AvatarLook, type SaveData } from '../core/save';
import { TIER_AGES, TIERS, type Tier } from '../core/tiers';
import type { AdultInfo, Api } from '../data/api';
import { getLang, LANGS, setLang, t, type Key, type Lang } from '../i18n';
import { PASSWORD_PICS, picture } from './pictures';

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

export type TitleChoice = 'guest' | 'grownups' | 'class';

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

/** A full-screen card on top of the slowly turning 3D school. */
function screen(root: HTMLElement): { el: HTMLElement; close: () => void } {
  const el = document.createElement('div');
  el.className = 'overlay start';
  root.appendChild(el);
  return { el, close: () => { el.classList.add('leaving'); setTimeout(() => el.remove(), 350); } };
}

const logo = () => `<div class="logo"><span>Genius</span><span class="logo-kids">Kids</span></div><div class="tagline">${t('tagline')}</div>`;

/** Title screen: play as a guest, class login on school devices, or the grown-ups' door. */
export function showTitle(root: HTMLElement, guestName: string | null): Promise<TitleChoice> {
  return new Promise((resolve) => {
    const { el, close } = screen(root);
    const lang = getLang();
    el.innerHTML = `<div class="start-panel welcome pop-in">${logo()}
      <button class="primary huge guest">▶ ${guestName ? t('continue') : t('play')}</button>
      ${guestName ? `<div class="small">${esc(guestName)}</div>` : `<div class="small">${t('guestNote')}</div>`}
      <div class="row two">
        <button class="secondary class">🏫 ${t('classLogin')}</button>
        <button class="secondary grown">👪 ${t('grownUps')}</button>
      </div>
      <div class="lang-row">🌐 ${LANGS.map((l) => `<button class="link lang ${l.id === lang ? 'sel' : ''}" data-l="${l.id}">${l.label}</button>`).join('')}</div>
    </div>`;
    const pick = (c: TitleChoice) => { sfx.click(); close(); resolve(c); };
    el.querySelector('.guest')!.addEventListener('click', () => pick('guest'));
    el.querySelector('.class')!.addEventListener('click', () => pick('class'));
    el.querySelector('.grown')!.addEventListener('click', () => pick('grownups'));
    el.querySelectorAll<HTMLButtonElement>('.lang').forEach((b) =>
      b.addEventListener('click', async () => {
        sfx.click();
        const l = b.dataset.l as Lang;
        await setLang(l);
        writeDevice({ ...loadDevice(), lang: l });
        location.reload();
      }),
    );
  });
}

/** Guests: "Continue" with the saved student, or make a new one with a safe nickname, age band and look. */
export function showGuestProfile(root: HTMLElement, existing: SaveData | null, onLook: (look: AvatarLook) => void): Promise<NewProfile | 'continue' | 'back'> {
  return new Promise((resolve) => {
    if (existing) {
      const { el, close } = screen(root);
      el.innerHTML = `<div class="start-panel welcome pop-in">${logo()}
        <button class="primary huge cont">▶ ${t('continue')}</button>
        <div class="small">${esc(existing.nickname)}</div>
        <button class="link new">${t('newStudent')}</button>
        <button class="link back">← ${t('back')}</button></div>`;
      el.querySelector('.cont')!.addEventListener('click', () => { sfx.click(); close(); resolve('continue'); });
      el.querySelector('.back')!.addEventListener('click', () => { sfx.click(); close(); resolve('back'); });
      el.querySelector('.new')!.addEventListener('click', () => { sfx.click(); close(); void makeProfile(root, onLook).then(resolve); });
    } else void makeProfile(root, onLook).then(resolve);
  });
}

/** The character maker. Also used by parents when adding a child (with withLook = false it only asks name and age). */
export function makeProfile(root: HTMLElement, onLook: (look: AvatarLook) => void): Promise<NewProfile | 'back'> {
  return new Promise((resolve) => {
    const { el, close } = screen(root);
    const rng = makeRng(Date.now());
    const profile: NewProfile = {
      nickname: makeNickname(rng),
      tier: 'junior',
      look: { skin: LOOK_OPTIONS.skin[1], hair: LOOK_OPTIONS.hair[0], shirt: LOOK_OPTIONS.shirt[0], pants: LOOK_OPTIONS.pants[0] },
    };
    onLook(profile.look);
    const swatches = (part: keyof AvatarLook) =>
      LOOK_OPTIONS[part].map((c) => `<button class="swatch ${profile.look[part] === c ? 'sel' : ''}" data-part="${part}" data-c="${c}" style="background:${c}" aria-label="${t(part)} ${c}"></button>`).join('');
    el.innerHTML = `<div class="start-panel create pop-in">${logo()}
      <div class="field"><label>${t('pickName')}</label>
        <div class="name-row"><div class="nickname">${profile.nickname}</div><button class="secondary reroll">🎲 ${t('reroll')}</button></div></div>
      <div class="field"><label>${t('pickAge')}</label>
        <div class="tiers">${TIERS.map((tier) => `<button class="tier ${profile.tier === tier ? 'sel' : ''}" data-tier="${tier}"><span class="tier-icon">${tier === 'little' ? '🐣' : tier === 'junior' ? '🦊' : '🦅'}</span>${TIER_AGES[tier]}</button>`).join('')}</div></div>
      <div class="field"><label>${t('pickLook')}</label>
        ${(['skin', 'hair', 'shirt', 'pants'] as const).map((p) => `<div class="swatch-row"><span>${t(p)}</span>${swatches(p)}</div>`).join('')}</div>
      <button class="primary huge play">▶ ${t('play')}</button>
      <button class="link back">← ${t('back')}</button></div>`;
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
        if (profile.tier === 'little') speak(t('play'));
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
    el.querySelector('.play')!.addEventListener('click', () => { sfx.click(); close(); resolve(profile); });
    el.querySelector('.back')!.addEventListener('click', () => { sfx.click(); close(); resolve('back'); });
  });
}

/** A row of 9 pictures; tapping three in order makes a picture password like "cat-sun-fish". */
export function picturePad(host: HTMLElement, onDone: (pics: string) => void, opts: { keepLast?: boolean } = {}): { reset: () => void } {
  let chosen: string[] = [];
  const draw = () => {
    host.innerHTML = `<div class="pic-slots">${[0, 1, 2].map((i) => `<span class="pic-slot">${chosen[i] ? picture(chosen[i], 44) : ''}</span>`).join('')}</div>
      <div class="pic-grid">${PASSWORD_PICS.map((p) => `<button class="pic" data-p="${p}" aria-label="${t(`pic.${p}` as Key)}">${picture(p, 56)}</button>`).join('')}</div>`;
    host.querySelectorAll<HTMLButtonElement>('.pic').forEach((b) =>
      b.addEventListener('click', () => {
        if (chosen.length >= 3) return;
        sfx.pop();
        chosen.push(b.dataset.p!);
        speak(t(`pic.${b.dataset.p}` as Key));
        draw();
        if (chosen.length === 3) {
          const value = chosen.join('-');
          if (!opts.keepLast) setTimeout(() => { chosen = []; draw(); }, 600);
          onDone(value);
        }
      }),
    );
  };
  draw();
  return { reset: () => { chosen = []; draw(); } };
}

export function randomPics(): string {
  const r = () => PASSWORD_PICS[Math.floor(Math.random() * PASSWORD_PICS.length)];
  return [r(), r(), r()].join('-');
}

export function picsHtml(pics: string, size = 40): string {
  return pics.split('-').map((p) => picture(p, size)).join('');
}

function errorText(e: unknown): string {
  const m = e instanceof Error ? e.message : '';
  if (m === 'offline') return t('offline');
  if (m === 'auth') return t('auth.wrong');
  return m || t('oops');
}

/** Sign in or create a grown-up account. New accounts must give an invite code during the private test. */
export function showGrownUps(root: HTMLElement, api: Api): Promise<AdultInfo | 'back'> {
  return new Promise((resolve) => {
    const { el, close } = screen(root);
    let mode: 'in' | 'up' | 'code' = 'in';
    let note = '';
    const finish = (v: AdultInfo | 'back') => { close(); resolve(v); };

    const render = () => {
      const codeForm = `
        <div class="field"><label>${t('auth.code')}</label><input class="code" autocomplete="off" autocapitalize="characters" spellcheck="false"></div>
        <div class="field"><label>${t('auth.role')}</label><div class="row two">
          <label class="radio"><input type="radio" name="role" value="parent" checked> 👪 ${t('auth.parent')}</label>
          <label class="radio"><input type="radio" name="role" value="teacher"> 🍎 ${t('auth.teacher')}</label></div></div>
        <div class="small">${t('auth.codeNote')}</div>`;
      el.innerHTML = `<div class="start-panel auth pop-in">
        <h2>👪 ${t('auth.title')}</h2>
        <p class="small">${t('auth.intro')}</p>
        <form class="auth-form">
          ${mode === 'code' ? '' : `
          <div class="field"><label>${t('auth.email')}</label><input class="email" type="email" autocomplete="email" required></div>
          <div class="field"><label>${t('auth.password')}</label><input class="pw" type="password" minlength="8" autocomplete="${mode === 'up' ? 'new-password' : 'current-password'}" required></div>`}
          ${mode !== 'in' ? codeForm : ''}
          <div class="msg">${note}</div>
          <button class="primary huge" type="submit">${mode === 'in' ? t('auth.signIn') : t('auth.signUp')}</button>
        </form>
        ${mode === 'code' ? '' : `<button class="link switch">${mode === 'in' ? t('auth.noAccount') : t('auth.haveAccount')}</button>`}
        <p class="small privacy">🔒 ${t('auth.privacy')}</p>
        <button class="link back">← ${t('back')}</button></div>`;
      el.querySelector('.back')!.addEventListener('click', () => {
        sfx.click();
        if (mode === 'code') void api.signOut();
        finish('back');
      });
      el.querySelector('.switch')?.addEventListener('click', () => { sfx.click(); mode = mode === 'in' ? 'up' : 'in'; note = ''; render(); });
      const form = el.querySelector('form')!;
      form.addEventListener('submit', async (ev) => {
        ev.preventDefault();
        sfx.click();
        const btn = form.querySelector<HTMLButtonElement>('button[type=submit]')!;
        btn.disabled = true;
        const email = (el.querySelector('.email') as HTMLInputElement | null)?.value.trim() ?? '';
        const pw = (el.querySelector('.pw') as HTMLInputElement | null)?.value ?? '';
        const code = (el.querySelector('.code') as HTMLInputElement | null)?.value.trim() ?? '';
        const role = (el.querySelector('input[name=role]:checked') as HTMLInputElement | null)?.value ?? 'parent';
        try {
          if (mode === 'in') {
            await api.signIn(email, pw);
            const adult = await api.adult();
            if (adult) return finish(adult);
            mode = 'code';
            note = t('auth.codeNote');
            return render();
          }
          if (mode === 'up') {
            if (!code) { note = t('auth.codeNote'); btn.disabled = false; return render(); }
            const needsConfirm = await api.signUp(email, pw);
            if (needsConfirm) {
              // The code is kept so it can be redeemed after the first sign-in.
              sessionStorage.setItem('gk-pending-code', JSON.stringify({ code, role }));
              mode = 'in';
              note = t('auth.checkEmail');
              return render();
            }
            // Signed in now: if the code is wrong, only the code needs asking again.
            mode = 'code';
          }
          const adult = await api.rpc<AdultInfo>('redeem_beta_code', { p_code: code, p_role: role });
          finish(adult);
        } catch (e) {
          note = errorText(e);
          render();
        }
      });
    };
    render();
  });
}

/** After signing in, redeem an invite code saved before email confirmation. */
export async function redeemPendingCode(api: Api): Promise<AdultInfo | null> {
  const raw = sessionStorage.getItem('gk-pending-code');
  if (!raw) return null;
  sessionStorage.removeItem('gk-pending-code');
  const { code, role } = JSON.parse(raw) as { code: string; role: string };
  try {
    return await api.rpc<AdultInfo>('redeem_beta_code', { p_code: code, p_role: role });
  } catch {
    return null;
  }
}

interface RosterKid { id: string; nickname: string }

/** School devices: class code, then tap your name, then your three secret pictures. No typing for children. */
export function showClassLogin(root: HTMLElement, api: Api): Promise<string | 'back'> {
  return new Promise((resolve) => {
    const { el, close } = screen(root);
    const saved = localStorage.getItem('gk-class-code') ?? '';
    const done = (v: string | 'back') => { close(); resolve(v); };

    const askCode = (note = '') => {
      el.innerHTML = `<div class="start-panel class-login pop-in"><h2>🏫 ${t('classLogin')}</h2>
        <form><div class="field"><label>${t('cl.code')}</label><input class="code big-input" maxlength="8" autocomplete="off" autocapitalize="characters" spellcheck="false" value="${esc(saved)}"></div>
        <div class="msg">${note}</div><button class="primary huge" type="submit">${t('cl.go')}</button></form>
        <button class="link back">← ${t('back')}</button></div>`;
      el.querySelector('.back')!.addEventListener('click', () => { sfx.click(); done('back'); });
      el.querySelector('form')!.addEventListener('submit', async (ev) => {
        ev.preventDefault();
        sfx.click();
        const code = (el.querySelector('.code') as HTMLInputElement).value.trim().toUpperCase();
        if (!code) return;
        try {
          const user = await api.user();
          if (!user) await api.signInAnonymously();
          else if (!user.anonymous) { await api.signOut(); await api.signInAnonymously(); }
          const kids = await api.rpc<RosterKid[]>('class_roster', { p_code: code });
          if (!kids.length) return askCode(t('cl.noClass'));
          localStorage.setItem('gk-class-code', code);
          pickName(code, kids);
        } catch (e) {
          askCode(e instanceof Error && e.message === 'anon' ? t('cl.needSetup') : errorText(e));
        }
      });
    };

    const pickName = (code: string, kids: RosterKid[]) => {
      el.innerHTML = `<div class="start-panel class-login pop-in"><h2>${t('cl.pickName')}</h2>
        <div class="name-tiles">${kids.map((k) => `<button class="name-tile" data-id="${k.id}">${esc(k.nickname)}</button>`).join('')}</div>
        <button class="link back">← ${t('back')}</button></div>`;
      speak(t('cl.pickName'));
      el.querySelector('.back')!.addEventListener('click', () => { sfx.click(); askCode(); });
      el.querySelectorAll<HTMLButtonElement>('.name-tile').forEach((b) => b.addEventListener('click', () => { sfx.click(); pickPics(code, kids, b.dataset.id!, b.textContent ?? ''); }));
    };

    const pickPics = (code: string, kids: RosterKid[], id: string, name: string) => {
      el.innerHTML = `<div class="start-panel class-login pop-in"><h2>${esc(name)}</h2><p>${t('cl.pickPics')}</p><div class="pad"></div><div class="msg"></div>
        <button class="link back">← ${t('back')}</button></div>`;
      speak(t('cl.pickPics'));
      el.querySelector('.back')!.addEventListener('click', () => { sfx.click(); pickName(code, kids); });
      picturePad(el.querySelector('.pad')!, async (pics) => {
        const msg = el.querySelector('.msg')!;
        try {
          const ok = await api.rpc<boolean>('class_login', { p_code: code, p_child: id, p_pics: pics });
          if (ok) { sfx.fanfare(); return done(id); }
          sfx.wrong();
          msg.textContent = t('cl.wrong');
          speak(t('cl.wrong'));
        } catch (e) {
          msg.textContent = e instanceof Error && /locked/.test(e.message) ? t('cl.locked') : errorText(e);
        }
      });
    };

    askCode();
  });
}
