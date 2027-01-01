import { sfx } from '../audio/sound';
import { makeNickname } from '../core/nicknames';
import { makeRng } from '../core/rng';
import { TIER_AGES, TIERS, type Tier } from '../core/tiers';
import type { AdultInfo, Api } from '../data/api';
import { t, type Key } from '../i18n';
import { picsHtml, picturePad, randomPics } from './start';

/** What a dashboard hands back to the game: play as a child, open class login, or sign out. */
export type DashboardExit = { play: string } | { classLogin: string } | 'signout';

interface ChildSummary {
  id: string;
  nickname: string;
  tier: Tier;
  balance: number;
  dailyMinutes: number | null;
  bedtime: string | null;
  wakeTime: string | null;
  locked: boolean;
  minutesWeek: number;
  minutesToday: number;
  classesWeek: number;
  starsWeek: number;
  bySubject: Record<string, { plays: number; avgFirstTry: number }>;
  lastPlayed: string | null;
  pendingCreations: { id: string; name: string }[];
}

interface ClassInfo { id: string; name: string; code: string; todaySubject: string | null; children: ChildSummary[] }

interface AdminOverview {
  reports: { id: number; reason: string; room: string; at: string; reporter: string; reported: string }[];
  codes: { code: string; uses: number; max: number; expires: string | null }[];
  counts: { adults: number; children: number; classesPlayedWeek: number };
  activities: Record<string, { plays: number; avgFirstTry: number }>;
  stuck: { activity: string; tier: string | null; question: string; misses: number }[];
}

const esc = (s: string) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const act = (id: string) => { const k = `act.${id}` as Key; const v = t(k); return v === k ? id : v; };

function errorText(e: unknown): string {
  const m = e instanceof Error ? e.message : '';
  return m === 'offline' ? t('offline') : m || t('oops');
}

/** Grown-ups' area: a parent's family page or a teacher's classes, plus the admin tab for admins. */
export function showDashboard(root: HTMLElement, api: Api, adult: AdultInfo): Promise<DashboardExit> {
  return new Promise((resolve) => {
    const el = document.createElement('div');
    el.className = 'overlay dashboard';
    root.appendChild(el);
    let tab: 'main' | 'admin' = 'main';
    const exit = (v: DashboardExit) => { el.remove(); resolve(v); };
    const rng = makeRng(Date.now());
    /** Picture passwords are stored scrambled, so teachers can only print cards for ones made or reset in this visit. */
    const freshCards = new Map<string, { nickname: string; pics: string; code: string }>();

    const shell = (body: string) => {
      el.innerHTML = `<div class="dash">
        <header><div class="logo small-logo"><span>Genius</span><span class="logo-kids">Kids</span></div>
          <nav>${adult.is_admin ? `<button class="tabbtn ${tab === 'main' ? 'sel' : ''}" data-tab="main">${adult.role === 'teacher' ? t('td.title') : t('pd.title')}</button><button class="tabbtn ${tab === 'admin' ? 'sel' : ''}" data-tab="admin">${t('ad.title')}</button>` : `<h1>${adult.role === 'teacher' ? t('td.title') : t('pd.title')}</h1>`}</nav>
          <button class="secondary signout">${t('auth.signOut')}</button></header>
        <main>${body}</main></div>`;
      el.querySelector('.signout')!.addEventListener('click', async () => { sfx.click(); await api.signOut(); exit('signout'); });
      el.querySelectorAll<HTMLButtonElement>('.tabbtn').forEach((b) => b.addEventListener('click', () => { tab = b.dataset.tab as 'main' | 'admin'; void render(); }));
    };

    const render = async () => {
      shell(`<p>${t('loading')}</p>`);
      try {
        if (tab === 'admin') await renderAdmin();
        else if (adult.role === 'teacher') await renderTeacher();
        else await renderParent();
      } catch (e) {
        shell(`<p class="msg">${esc(errorText(e))}</p><button class="primary retry">↻</button>`);
        el.querySelector('.retry')?.addEventListener('click', () => void render());
      }
    };

    // ---------- Parents ----------
    const tierSelect = (cls: string, value: Tier = 'junior') => `<select class="${cls}">${TIERS.map((x) => `<option value="${x}" ${x === value ? 'selected' : ''}>${TIER_AGES[x]}</option>`).join('')}</select>`;
    const minutesSelect = (v: number | null) => `<select class="mins"><option value="">${t('pd.noLimit')}</option>${[15, 30, 45, 60, 90, 120].map((m) => `<option value="${m}" ${v === m ? 'selected' : ''}>${t('pd.minutes', { n: m })}</option>`).join('')}</select>`;

    const childCard = (c: ChildSummary) => `
      <section class="card child" data-id="${c.id}">
        <div class="card-head"><h2>${esc(c.nickname)}</h2><span class="pill">${TIER_AGES[c.tier]}</span><span class="pill gold">★ ${c.balance}</span>
          <button class="primary play">▶ ${t('pd.play')}</button></div>
        <div class="stats">
          <div><b>${t('pd.today')}</b> ${t('pd.minutes', { n: c.minutesToday })}</div>
          <div><b>${t('pd.week')}</b> ${t('pd.minutes', { n: c.minutesWeek })} · ${t('pd.classes', { n: c.classesWeek })} · ${t('pd.stars', { n: c.starsWeek })}</div>
          <div class="small">${t('pd.lastPlayed', { when: c.lastPlayed ? new Date(c.lastPlayed).toLocaleString() : t('pd.never') })}</div>
        </div>
        ${Object.keys(c.bySubject).length ? `<details><summary>${t('pd.subjects')}</summary><div class="bars">${Object.entries(c.bySubject).map(([k, v]) => `<div class="bar-row"><span>${esc(act(k))}</span><div class="bar"><i style="width:${Math.round(v.avgFirstTry * 100)}%"></i></div><b>${Math.round(v.avgFirstTry * 100)}%</b></div>`).join('')}</div></details>` : ''}
        <details><summary>${t('pd.limits')}</summary>
          <div class="form-grid"><label>${t('pd.daily')} ${minutesSelect(c.dailyMinutes)}</label>
          <label>${t('pd.bedtime')} <input type="time" class="bed" value="${c.bedtime?.slice(0, 5) ?? ''}"></label>
          <label>${t('pd.wake')} <input type="time" class="wake" value="${c.wakeTime?.slice(0, 5) ?? ''}"></label></div>
          <button class="secondary save-limits">${t('pd.saveLimits')}</button> <span class="ok"></span></details>
        ${c.pendingCreations.length ? `<div class="approvals"><b>${t('pd.approvals')}</b><p class="small">${t('pd.approveNote')}</p>${c.pendingCreations.map((k) => `<div class="row"><span>🧱 ${esc(k.name)}</span><button class="secondary approve" data-k="${k.id}">${t('pd.approve')}</button></div>`).join('')}</div>` : ''}
        <div class="row actions">
          <button class="secondary invite">🎁 ${t('pd.inviteFriend')}</button>
          ${c.locked ? `<button class="secondary unlock">🔓 ${t('pd.unlock')}</button>` : ''}
          <button class="link danger delete">${t('pd.delete')}</button>
        </div><div class="out"></div>
      </section>`;

    const renderParent = async () => {
      const kids = await api.rpc<ChildSummary[]>('parent_overview');
      shell(`${kids.length ? '' : `<p>${t('who.none')}</p>`}<h2 class="who">${t('who.title')}</h2>${kids.map(childCard).join('')}
        <section class="card add-child"><h2>➕ ${t('pd.addChild')}</h2>
          <label>${t('pd.nickname')}</label><div class="name-row"><div class="nickname">${makeNickname(rng)}</div><button class="secondary reroll">🎲 ${t('reroll')}</button></div>
          <label>${t('pd.age')} ${tierSelect('tier')}</label>
          <label>${t('pd.pics')}</label><div class="pad"></div>
          <label>${t('pd.invite')} <input class="friend-code" autocomplete="off" autocapitalize="characters"></label>
          <div class="msg"></div><button class="primary create">${t('pd.create')}</button></section>
        <p class="small privacy">🔒 ${t('auth.privacy')}</p>`);
      let pics: string | null = null;
      picturePad(el.querySelector('.pad')!, (p) => { pics = p; }, { keepLast: true });
      el.querySelector('.reroll')!.addEventListener('click', () => { sfx.pop(); el.querySelector('.add-child .nickname')!.textContent = makeNickname(rng); });
      el.querySelector('.create')!.addEventListener('click', async () => {
        sfx.click();
        const msg = el.querySelector('.add-child .msg')!;
        try {
          const nickname = el.querySelector('.add-child .nickname')!.textContent ?? '';
          const tier = (el.querySelector('.add-child .tier') as HTMLSelectElement).value;
          const id = await api.rpc<string>('create_child', { p_nickname: nickname, p_tier: tier, p_look: null, p_pics: pics });
          const code = (el.querySelector('.friend-code') as HTMLInputElement).value.trim();
          if (code) await api.rpc('redeem_invite', { p_code: code, p_child: id }).catch((e) => alert(errorText(e)));
          void render();
        } catch (e) { msg.textContent = errorText(e); }
      });
      for (const card of el.querySelectorAll<HTMLElement>('.card.child')) {
        const id = card.dataset.id!;
        const c = kids.find((k) => k.id === id)!;
        const out = card.querySelector('.out')!;
        card.querySelector('.play')!.addEventListener('click', () => { sfx.click(); exit({ play: id }); });
        card.querySelector('.save-limits')!.addEventListener('click', async () => {
          const mins = (card.querySelector('.mins') as HTMLSelectElement).value;
          const bed = (card.querySelector('.bed') as HTMLInputElement).value;
          const wake = (card.querySelector('.wake') as HTMLInputElement).value;
          try {
            await api.rpc('set_child_limits', { p_child: id, p_minutes: mins ? Number(mins) : null, p_bedtime: bed && wake ? bed : null, p_wake: bed && wake ? wake : null });
            card.querySelector('.ok')!.textContent = `✅ ${t('pd.saved')}`;
          } catch (e) { card.querySelector('.ok')!.textContent = errorText(e); }
        });
        card.querySelectorAll<HTMLButtonElement>('.approve').forEach((b) => b.addEventListener('click', async () => {
          try { await api.rpc('approve_creation', { p_creation: b.dataset.k }); b.closest('.row')?.remove(); } catch (e) { out.textContent = errorText(e); }
        }));
        card.querySelector('.invite')!.addEventListener('click', async () => {
          try {
            const code = await api.rpc<string>('create_invite', { p_child: id });
            out.innerHTML = `<p>${t('pd.inviteCode')}</p><div class="room-code">${esc(code)}</div>`;
          } catch (e) { out.textContent = errorText(e); }
        });
        card.querySelector('.unlock')?.addEventListener('click', async () => {
          try { await api.rpc('update_child', { p_child: id, p_tier: c.tier, p_pics: null }); void render(); } catch (e) { out.textContent = errorText(e); }
        });
        card.querySelector('.delete')!.addEventListener('click', async () => {
          if (!confirm(t('pd.deleteConfirm', { name: c.nickname }))) return;
          try { await api.rpc('delete_child', { p_child: id }); void render(); } catch (e) { out.textContent = errorText(e); }
        });
      }
    };

    // ---------- Teachers ----------
    const subjectSelect = (v: string | null) => `<select class="subject"><option value="">—</option>${(['science', 'reading', 'coding'] as const).map((s) => `<option value="${s}" ${v === s ? 'selected' : ''}>${t(`subj.${s}` as Key)}</option>`).join('')}</select>`;

    const renderTeacher = async () => {
      const classes = await api.rpc<ClassInfo[]>('teacher_classes');
      shell(`${classes.length ? '' : `<p>${t('td.noClasses')}</p>`}
        ${classes.map((k) => `<section class="card klass" data-id="${k.id}" data-code="${k.code}">
          <div class="card-head"><h2>${esc(k.name)}</h2><span class="pill big">${t('td.code', { code: k.code })}</span></div>
          <label>${t('td.subject')} ${subjectSelect(k.todaySubject)}</label>
          <h3>${t('td.students')} (${k.children.length})</h3>
          <table class="roster"><tbody>${k.children.map((c) => `<tr data-id="${c.id}" data-tier="${c.tier}"><td><b>${esc(c.nickname)}</b>${c.locked ? ' 🔒' : ''}</td><td>${TIER_AGES[c.tier]}</td><td>${t('pd.classes', { n: c.classesWeek })} · ${t('pd.stars', { n: c.starsWeek })}</td><td class="cardpics">${freshCards.has(c.id) ? picsHtml(freshCards.get(c.id)!.pics, 28) : ''}</td><td><button class="link reset">${t('pd.unlock')}</button></td></tr>`).join('')}</tbody></table>
          <div class="row"><div class="nickname">${makeNickname(rng)}</div><button class="secondary reroll">🎲</button>${tierSelect('tier')}<button class="primary add">➕ ${t('td.addStudent')}</button></div>
          <div class="row"><button class="secondary print">🖨️ ${t('td.print')}</button><button class="secondary open-login">🏫 ${t('td.openLogin')}</button></div>
          <div class="msg"></div></section>`).join('')}
        <section class="card"><h2>➕ ${t('td.newClass')}</h2><div class="row"><input class="class-name" placeholder="${t('td.className')}" maxlength="40"><button class="primary create-class">${t('td.create')}</button></div><div class="msg"></div></section>`);
      el.querySelector('.create-class')!.addEventListener('click', async () => {
        const name = (el.querySelector('.class-name') as HTMLInputElement).value.trim();
        if (!name) return;
        try { await api.rpc('create_class', { p_name: name }); void render(); } catch (e) { el.querySelector('.create-class')!.parentElement!.nextElementSibling!.textContent = errorText(e); }
      });
      for (const sec of el.querySelectorAll<HTMLElement>('.klass')) {
        const id = sec.dataset.id!;
        const code = sec.dataset.code!;
        const msg = sec.querySelector('.msg')!;
        sec.querySelector('.subject')!.addEventListener('change', async (ev) => {
          const v = (ev.target as HTMLSelectElement).value;
          if (v) await api.rpc('set_class_subject', { p_class: id, p_subject: v }).catch((e) => (msg.textContent = errorText(e)));
        });
        sec.querySelector('.reroll')!.addEventListener('click', () => { sec.querySelector('.row .nickname')!.textContent = makeNickname(rng); });
        sec.querySelector('.add')!.addEventListener('click', async () => {
          const nickname = sec.querySelector('.row .nickname')!.textContent ?? '';
          const tier = (sec.querySelector('.row .tier') as HTMLSelectElement).value;
          const pics = randomPics();
          try {
            const childId = await api.rpc<string>('add_class_child', { p_class: id, p_nickname: nickname, p_tier: tier, p_look: null, p_pics: pics });
            freshCards.set(childId, { nickname, pics, code });
            void render();
          } catch (e) { msg.textContent = errorText(e); }
        });
        sec.querySelectorAll<HTMLButtonElement>('.reset').forEach((b) => b.addEventListener('click', async () => {
          const tr = b.closest('tr')!;
          const pics = randomPics();
          try {
            await api.rpc('update_child', { p_child: tr.dataset.id, p_tier: tr.dataset.tier, p_pics: pics });
            freshCards.set(tr.dataset.id!, { nickname: tr.querySelector('b')!.textContent ?? '', pics, code });
            void render();
          } catch (e) { msg.textContent = errorText(e); }
        }));
        sec.querySelector('.print')!.addEventListener('click', () => {
          const cards = [...freshCards.values()].filter((c) => c.code === code);
          if (!cards.length) { msg.textContent = t('td.pics', { pics: '—' }); return; }
          printCards(cards);
        });
        sec.querySelector('.open-login')!.addEventListener('click', async () => {
          await api.signOut();
          exit({ classLogin: code });
        });
      }
    };

    // ---------- Admin ----------
    const renderAdmin = async () => {
      const o = await api.rpc<AdminOverview>('admin_overview');
      shell(`<section class="card"><p>${t('ad.counts', { adults: o.counts.adults, children: o.counts.children, plays: o.counts.classesPlayedWeek })}</p></section>
        <section class="card"><h2>${t('ad.make')}</h2><div class="row"><label>${t('ad.uses')} <input type="number" class="max" value="10" min="1" max="500"></label><label>${t('ad.days')} <input type="number" class="days" value="30" min="1" max="365"></label><button class="primary make">${t('ad.make')}</button></div><div class="new-code"></div>
          <h3>${t('ad.codes')}</h3><table><tbody>${o.codes.map((c) => `<tr><td><code>${esc(c.code)}</code></td><td>${c.uses}/${c.max}</td><td>${c.expires ? new Date(c.expires).toLocaleDateString() : ''}</td></tr>`).join('')}</tbody></table></section>
        <section class="card"><h2>${t('ad.reports')}</h2>${o.reports.length ? `<table><tbody>${o.reports.map((r) => `<tr><td>${new Date(r.at).toLocaleString()}</td><td>${esc(r.reporter ?? '?')} → <b>${esc(r.reported ?? '?')}</b></td><td>${esc(r.reason)}</td><td>${esc(r.room ?? '')}</td><td><button class="secondary resolve" data-id="${r.id}">${t('ad.resolve')}</button></td></tr>`).join('')}</tbody></table>` : `<p>${t('ad.noReports')}</p>`}</section>
        <section class="card"><h2>${t('ad.activities')}</h2><div class="bars">${Object.entries(o.activities).map(([k, v]) => `<div class="bar-row"><span>${esc(act(k))} (${v.plays})</span><div class="bar"><i style="width:${Math.round(v.avgFirstTry * 100)}%"></i></div><b>${Math.round(v.avgFirstTry * 100)}%</b></div>`).join('')}</div>
          <h3>${t('ad.stuck')}</h3><table><tbody>${o.stuck.map((s) => `<tr><td>${esc(act(s.activity))}</td><td>${esc(s.tier ?? '')}</td><td>${esc(s.question)}</td><td>${s.misses}</td></tr>`).join('')}</tbody></table></section>`);
      el.querySelector('.make')!.addEventListener('click', async () => {
        const max = Number((el.querySelector('.max') as HTMLInputElement).value);
        const days = Number((el.querySelector('.days') as HTMLInputElement).value);
        try {
          const code = await api.rpc<string>('admin_create_beta_code', { p_max: max, p_days: days });
          el.querySelector('.new-code')!.innerHTML = `<div class="room-code">${esc(code)}</div>`;
        } catch (e) { el.querySelector('.new-code')!.textContent = errorText(e); }
      });
      el.querySelectorAll<HTMLButtonElement>('.resolve').forEach((b) => b.addEventListener('click', async () => {
        await api.rpc('admin_resolve_report', { p_id: Number(b.dataset.id) }).catch(() => {});
        b.closest('tr')?.remove();
      }));
    };

    void render();
  });
}

/** Opens a printable sheet of login cards: class code, nickname and the three secret pictures. */
function printCards(cards: { nickname: string; pics: string; code: string }[]): void {
  const w = window.open('', '_blank');
  if (!w) return;
  w.document.write(`<!doctype html><meta charset="utf-8"><title>Genius Kids</title>
    <style>body{font-family:system-ui,sans-serif;display:flex;flex-wrap:wrap;gap:12px;padding:12px}
    .c{border:3px dashed #7986cb;border-radius:16px;padding:14px;width:300px;page-break-inside:avoid}
    h2{margin:0 0 6px;color:#3b2f63}.code{font-size:22px;font-weight:800;letter-spacing:2px;color:#5c6bc0}
    .p{display:flex;gap:8px;margin:8px 0}.n{font-size:12px;color:#555}</style>
    ${cards.map((c) => `<div class="c"><h2>${esc(c.nickname)}</h2><div class="code">${esc(c.code)}</div><div class="p">${picsHtml(c.pics, 64)}</div><div class="n">${t('td.cardHelp')}</div></div>`).join('')}
    <script>setTimeout(()=>print(),300)</script>`);
  w.document.close();
}
