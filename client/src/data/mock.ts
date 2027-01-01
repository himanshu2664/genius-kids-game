/**
 * An offline stand-in for the server, used only with ?mock in the address (automated browser tests and demos).
 * It follows the same rules as the database functions, in a simplified form, and keeps its data in this browser.
 */
import { newSave, type SaveData } from '../core/save';
import type { Tier } from '../core/tiers';
import { LocalTransport } from '../net/transport';
import type { AdultInfo, Api } from './api';
import { GuestBackend } from './guest';
import { HOUSES, type Creation, type House } from './types';

interface MockChild {
  id: string;
  parent: string | null;
  save: SaveData;
  pics: string | null;
  dailyMinutes: number | null;
  bedtime: string | null;
  wakeTime: string | null;
  fails: number;
  minutes: Record<string, number>;
}

interface MockDb {
  users: { id: string; email: string; password: string }[];
  adults: Record<string, AdultInfo>;
  codes: Record<string, { max: number; uses: number; admin: boolean }>;
  children: Record<string, MockChild>;
  classes: { id: string; teacher: string; name: string; code: string; subject: string | null; members: string[] }[];
  sessions: Record<string, string>;
  invites: { code: string; from: string; redeemed: string | null }[];
  creations: (Creation & { child: string })[];
  reports: { id: number; reporter: string; reported: string; room: string; reason: string; open: boolean }[];
  rooms: Record<string, { kind: string; members: string[] }>;
  friends: [string, string][];
  blocks: [string, string][];
  stats: { kind: string; activity: string | null; data: Record<string, unknown> }[];
}

const DB_KEY = 'gk-mock-db';
const SESSION_KEY = 'gk-mock-session';
const uid = () => Math.random().toString(36).slice(2, 10);
const code = (n: number) => Array.from({ length: n }, () => 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[Math.floor(Math.random() * 32)]).join('');

function load(): MockDb {
  try {
    const raw = localStorage.getItem(DB_KEY);
    if (raw) return JSON.parse(raw) as MockDb;
  } catch { /* fresh */ }
  return {
    users: [], adults: {}, children: {}, classes: [], sessions: {}, invites: [], creations: [], reports: [], rooms: {}, friends: [], blocks: [], stats: [],
    codes: { PARENT1: { max: 99, uses: 0, admin: false }, TEACHER1: { max: 99, uses: 0, admin: false }, ADMIN1: { max: 99, uses: 0, admin: true } },
  };
}

function fail(message: string): never {
  throw new Error(message);
}

export function mockApi(): Api {
  const db = load();
  const persist = () => localStorage.setItem(DB_KEY, JSON.stringify(db));
  const me = () => localStorage.getItem(SESSION_KEY);
  const needMe = () => me() ?? fail('sign in first');

  const canActAs = (child: string) => {
    const u = needMe();
    const c = db.children[child] ?? fail('not allowed');
    return c.parent === u || db.sessions[u] === child || db.classes.some((k) => k.teacher === u && k.members.includes(child)) ? c : fail('You are not allowed to do that.');
  };
  const manages = (child: string) => {
    const u = needMe();
    const c = db.children[child] ?? fail('not allowed');
    return c.parent === u || db.classes.some((k) => k.teacher === u && k.members.includes(child)) ? c : fail('You are not allowed to do that.');
  };
  const backend = (c: MockChild) => new GuestBackend(c.save, c.id);
  const pickHouse = (): House => HOUSES[Object.keys(db.children).length % 4];
  const summary = (c: MockChild) => {
    const week = Date.now() - 7 * 86400000;
    const res = c.save.results.filter((r) => r.at > week);
    const by: Record<string, { plays: number; avgFirstTry: number }> = {};
    for (const r of res) by[r.activity] = { plays: (by[r.activity]?.plays ?? 0) + 1, avgFirstTry: r.stars / 3 };
    const today = new Date().toDateString();
    return {
      id: c.id, nickname: c.save.nickname, tier: c.save.tier, look: c.save.look, house: c.save.house,
      balance: c.save.ledger.reduce((a, e) => a + e.amount, 0), dailyMinutes: c.dailyMinutes, bedtime: c.bedtime, wakeTime: c.wakeTime, locked: c.fails >= 5,
      minutesWeek: Object.values(c.minutes).reduce((a, b) => a + b, 0), minutesToday: c.minutes[today] ?? 0,
      classesWeek: res.length, starsWeek: res.reduce((a, r) => a + r.stars, 0), bySubject: by,
      lastPlayed: c.save.results.length ? new Date(c.save.results[c.save.results.length - 1].at).toISOString() : null,
      pendingCreations: db.creations.filter((k) => k.child === c.id && !k.approved).map((k) => ({ id: k.id, name: k.name })),
    };
  };
  const newChild = (parent: string | null, nickname: string, tier: Tier, pics: string | null): MockChild => {
    const id = uid();
    const c: MockChild = { id, parent, save: newSave(nickname, tier, { skin: '#f1c27d', hair: '#3e2723', shirt: '#42a5f5', pants: '#283593' }, pickHouse()), pics, dailyMinutes: null, bedtime: null, wakeTime: null, fails: 0, minutes: {} };
    db.children[id] = c;
    return c;
  };

  const fns: Record<string, (a: Record<string, unknown>) => unknown> = {
    redeem_beta_code: (a) => {
      const u = needMe();
      if (db.adults[u]) return db.adults[u];
      const c = db.codes[String(a.p_code).toUpperCase().trim()];
      if (!c || c.uses >= c.max) fail('invite code not valid');
      c.uses++;
      db.adults[u] = { role: a.p_role as 'parent' | 'teacher', is_admin: c.admin };
      return db.adults[u];
    },
    create_child: (a) => {
      const u = needMe();
      if (db.adults[u]?.role !== 'parent') fail('parents only');
      return newChild(u, String(a.p_nickname), a.p_tier as Tier, (a.p_pics as string) ?? null).id;
    },
    delete_child: (a) => { manages(String(a.p_child)); delete db.children[String(a.p_child)]; },
    set_child_limits: (a) => {
      const c = manages(String(a.p_child));
      c.dailyMinutes = (a.p_minutes as number) ?? null;
      c.bedtime = (a.p_bedtime as string) ?? null;
      c.wakeTime = (a.p_wake as string) ?? null;
    },
    update_child: (a) => { const c = manages(String(a.p_child)); c.fails = 0; if (a.p_pics) c.pics = String(a.p_pics); },
    parent_overview: () => Object.values(db.children).filter((c) => c.parent === needMe()).map(summary),
    create_invite: (a) => { manages(String(a.p_child)); const k = 'F' + code(5); db.invites.push({ code: k, from: String(a.p_child), redeemed: null }); return k; },
    redeem_invite: (a) => {
      const inv = db.invites.find((i) => i.code === String(a.p_code).toUpperCase().trim() && !i.redeemed) ?? fail('invite code not valid');
      manages(String(a.p_child));
      inv.redeemed = String(a.p_child);
      db.friends.push([inv.from, inv.redeemed]);
      for (const id of [inv.from, inv.redeemed]) if (!db.children[id].save.inventory.includes('friend-scarf')) db.children[id].save.inventory.push('friend-scarf');
    },
    approve_creation: (a) => {
      const k = db.creations.find((x) => x.id === a.p_creation) ?? fail('not found');
      manages(k.child);
      k.approved = true;
      k.shareCode = k.shareCode ?? 'B' + code(5);
      return k.shareCode;
    },
    create_class: (a) => {
      const u = needMe();
      if (db.adults[u]?.role !== 'teacher') fail('teachers only');
      const k = { id: uid(), teacher: u, name: String(a.p_name), code: code(6), subject: null, members: [] };
      db.classes.push(k);
      db.rooms['C' + k.code] = { kind: 'class', members: [] };
      return { id: k.id, code: k.code };
    },
    add_class_child: (a) => {
      const k = db.classes.find((x) => x.id === a.p_class && x.teacher === needMe()) ?? fail('not your class');
      const c = newChild(null, String(a.p_nickname), a.p_tier as Tier, String(a.p_pics));
      k.members.push(c.id);
      return c.id;
    },
    set_class_subject: (a) => { const k = db.classes.find((x) => x.id === a.p_class && x.teacher === needMe()) ?? fail('not your class'); k.subject = String(a.p_subject); },
    teacher_classes: () => db.classes.filter((k) => k.teacher === needMe()).map((k) => ({ id: k.id, name: k.name, code: k.code, todaySubject: k.subject, children: k.members.map((m) => ({ ...summary(db.children[m]), pics: db.children[m].pics })) })),
    class_roster: (a) => {
      const k = db.classes.find((x) => x.code === String(a.p_code).toUpperCase().trim());
      return k ? k.members.map((m) => ({ id: m, nickname: db.children[m].save.nickname, look: db.children[m].save.look })) : [];
    },
    class_login: (a) => {
      const u = needMe();
      const c = db.children[String(a.p_child)] ?? fail('not found');
      if (c.fails >= 5) fail('locked, ask your teacher');
      if (c.pics !== a.p_pics) { c.fails++; return false; }
      c.fails = 0;
      db.sessions[u] = c.id;
      return true;
    },
    end_child_session: () => { delete db.sessions[needMe()]; },
    child_state: async (a) => {
      const c = canActAs(String(a.p_child));
      const s = await backend(c).state();
      const k = db.classes.find((x) => x.members.includes(c.id));
      return { ...s, dailyMinutes: c.dailyMinutes, bedtime: c.bedtime, wakeTime: c.wakeTime, classCode: k?.code ?? null, todaySubject: k?.subject ?? s.todaySubject, minutesToday: c.minutes[new Date().toDateString()] ?? 0 };
    },
    complete_class: (a) => backend(canActAs(String(a.p_child))).completeClass(String(a.p_activity), Number(a.p_total), Number(a.p_first)),
    collect_star: (a) => backend(canActAs(String(a.p_child))).collectStar(String(a.p_star)),
    buy_item: (a) => backend(canActAs(String(a.p_child))).buy(String(a.p_item)),
    equip: (a) => backend(canActAs(String(a.p_child))).equip(a.p_outfit as never, a.p_decor as never, a.p_look as never),
    heartbeat: (a) => {
      const c = canActAs(String(a.p_child));
      const d = new Date().toDateString();
      c.minutes[d] = (c.minutes[d] ?? 0) + 1;
      return { minutesToday: c.minutes[d], dailyMinutes: c.dailyMinutes, bedtime: c.bedtime, wakeTime: c.wakeTime, overLimit: c.dailyMinutes !== null && c.minutes[d] >= c.dailyMinutes };
    },
    house_cup: () => {
      const out: Record<string, number> = { comet: 0, coral: 0, ember: 0, grove: 0 };
      const week = Date.now() - 7 * 86400000;
      for (const c of Object.values(db.children)) out[c.save.house] += c.save.ledger.filter((e) => e.amount > 0 && e.at > week).reduce((x, e) => x + e.amount, 0);
      return out;
    },
    log_stat: (a) => { db.stats.push({ kind: String(a.p_kind), activity: (a.p_activity as string) ?? null, data: (a.p_data as Record<string, unknown>) ?? {} }); },
    submit_race: (a) => backend(canActAs(String(a.p_child))).submitRace(String(a.p_event), Number(a.p_ms)),
    race_board: (a) => {
      const me = String(a.p_child);
      canActAs(me);
      const friends = new Set(db.friends.filter((f) => f.includes(me)).flat());
      friends.add(me);
      return [...friends].map((id) => db.children[id]).filter((c) => c && c.save.raceTimes.length)
        .map((c) => ({ nickname: c.save.nickname, ms: Math.min(...c.save.raceTimes), me: c.id === me })).sort((x, y) => x.ms - y.ms);
    },
    my_creations: (a) => { canActAs(String(a.p_child)); return db.creations.filter((k) => k.child === a.p_child); },
    friend_creations: (a) => {
      const me = String(a.p_child);
      canActAs(me);
      const friends = new Set(db.friends.filter((f) => f.includes(me)).flat());
      friends.delete(me);
      return db.creations.filter((k) => k.approved && friends.has(k.child)).map((k) => ({ ...k, by: db.children[k.child]?.save.nickname }));
    },
    save_creation: (a) => {
      const child = String(a.p_child);
      canActAs(child);
      const existing = db.creations.find((k) => k.id === a.p_id && k.child === child);
      if (existing) { existing.name = String(a.p_name); existing.data = a.p_data as never; existing.approved = false; return existing.id; }
      const k = { id: uid(), child, name: String(a.p_name), data: a.p_data as never, approved: false, shareCode: null };
      db.creations.push(k);
      return k.id;
    },
    create_room: (a) => {
      canActAs(String(a.p_child));
      const k = 'P' + code(5);
      db.rooms[k] = { kind: 'playdate', members: [String(a.p_child)] };
      return k;
    },
    join_room: (a) => {
      const child = String(a.p_child);
      canActAs(child);
      const k = String(a.p_code).toUpperCase().trim();
      const room = db.rooms[k] ?? fail('room code not found');
      if (room.members.some((m) => db.blocks.some(([x, y]) => (x === m && y === child) || (x === child && y === m)))) fail('cannot join this room');
      if (!room.members.includes(child)) {
        if (room.members.length >= 6) fail('room is full');
        if (room.kind === 'playdate') for (const m of room.members) db.friends.push([m, child]);
        room.members.push(child);
      }
      return { code: k, kind: room.kind, max: 6 };
    },
    report_player: (a) => {
      canActAs(String(a.p_child));
      db.reports.push({ id: db.reports.length + 1, reporter: String(a.p_child), reported: String(a.p_reported), room: String(a.p_room), reason: String(a.p_reason), open: true });
      db.blocks.push([String(a.p_child), String(a.p_reported)]);
    },
    block_player: (a) => { canActAs(String(a.p_child)); db.blocks.push([String(a.p_child), String(a.p_blocked)]); },
    admin_overview: () => {
      if (!db.adults[needMe()]?.is_admin) fail('admins only');
      const acts: Record<string, { plays: number; avgFirstTry: number }> = {};
      for (const s of db.stats.filter((x) => x.kind === 'class-done')) {
        const a = (acts[s.activity ?? '?'] ??= { plays: 0, avgFirstTry: 0 });
        a.avgFirstTry = (a.avgFirstTry * a.plays + Number(s.data.firstTry) / Number(s.data.total)) / (a.plays + 1);
        a.plays++;
      }
      const misses = new Map<string, number>();
      for (const s of db.stats.filter((x) => x.kind === 'wrong-answer')) misses.set(`${s.activity}|${s.data.kind}`, (misses.get(`${s.activity}|${s.data.kind}`) ?? 0) + 1);
      return {
        reports: db.reports.filter((r) => r.open).map((r) => ({ id: r.id, reason: r.reason, room: r.room, at: new Date().toISOString(), reporter: db.children[r.reporter]?.save.nickname, reported: db.children[r.reported]?.save.nickname })),
        codes: Object.entries(db.codes).filter(([, c]) => !c.admin).map(([k, c]) => ({ code: k, uses: c.uses, max: c.max, expires: null })),
        counts: { adults: Object.keys(db.adults).length, children: Object.keys(db.children).length, classesPlayedWeek: Object.values(db.children).reduce((x, c) => x + c.save.results.length, 0) },
        activities: acts,
        stuck: [...misses.entries()].sort((x, y) => y[1] - x[1]).slice(0, 10).map(([k, n]) => ({ activity: k.split('|')[0], tier: null, question: k.split('|')[1], misses: n })),
      };
    },
    admin_create_beta_code: (a) => { if (!db.adults[needMe()]?.is_admin) fail('admins only'); const k = code(8); db.codes[k] = { max: Number(a.p_max), uses: 0, admin: false }; return k; },
    admin_resolve_report: (a) => { const r = db.reports.find((x) => x.id === a.p_id); if (r) r.open = false; },
  };

  return {
    kind: 'mock',
    async rpc<T>(fn: string, args: Record<string, unknown> = {}) {
      Object.assign(db, load()); // another tab may have changed it
      const f = fns[fn] ?? fail(`unknown function ${fn}`);
      const out = await f(args);
      persist();
      return JSON.parse(JSON.stringify(out ?? null)) as T;
    },
    async user() {
      const id = me();
      return id ? { id, anonymous: !db.users.some((u) => u.id === id) } : null;
    },
    async signIn(email, password) {
      Object.assign(db, load());
      const u = db.users.find((x) => x.email === email && x.password === password) ?? fail('auth');
      localStorage.setItem(SESSION_KEY, u.id);
    },
    async signUp(email, password) {
      if (db.users.some((x) => x.email === email)) fail('User already registered');
      const u = { id: uid(), email, password };
      db.users.push(u);
      persist();
      localStorage.setItem(SESSION_KEY, u.id);
      return false;
    },
    async signInAnonymously() {
      localStorage.setItem(SESSION_KEY, 'anon-' + uid());
    },
    async signOut() {
      localStorage.removeItem(SESSION_KEY);
    },
    async adult() {
      Object.assign(db, load());
      const id = me();
      return id ? db.adults[id] ?? null : null;
    },
    transport: () => new LocalTransport(),
  };
}
