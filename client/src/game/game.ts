import * as THREE from 'three';
import { runQuiz, type QuizHandle } from '../activities/quiz';
import { ACTIVITIES, DAY_SUBJECT_CLASS, SCHOOL_CLASSES } from '../activities/registry';
import type { ActivityId } from '../activities/types';
import { initAudio, setMuted, sfx, startMusic } from '../audio/sound';
import { setVoiceEnabled, speak, stopSpeaking } from '../audio/voice';
import { SEASON_EVENT } from '../config';
import { canInstall, promptInstall } from '../core/install';
import { makeRng } from '../core/rng';
import { dayKey, writeDevice, type DeviceData } from '../core/save';
import type { Backend, ChildState, Decor, Outfit } from '../data/types';
import { getLang, setLang, t, tList, type Key } from '../i18n';
import type { RoomTransport } from '../net/transport';
import type { Emote } from '../player/avatar';
import type { Npc } from '../player/npc';
import { burstConfetti } from '../ui/confetti';
import { Bubble, type Hud, type MenuItem } from '../ui/hud';
import { breakScreen, classPicker, decorPicker, houseCupPanel, languagePanel, playerCard, raceBoardPanel, storyPanel, togetherPanel } from '../ui/panels';
import { drawPostcard, framePhoto, showPicture } from '../ui/postcard';
import { openShop } from '../ui/shop';
import { buildCampus, type Campus, type PortalId } from '../worlds/campus';
import { makeGoldenStar } from '../worlds/effects';
import { buildHome, type Home } from '../worlds/home';
import { PALETTE } from '../worlds/materials';
import { buildOcean } from '../worlds/ocean';
import { buildSpace, type SpaceWorld } from '../worlds/space';
import { buildSports, RACE_FINISH_Z } from '../worlds/sports';
import type { World } from '../worlds/types';
import type { Engine } from './engine';
import { MakerMode } from './maker';
import { dayStep, isBedtime, RECESS_SECONDS, storyPieces, type DayStep } from './schedule';
import { Together } from './together';

export interface Session {
  backend: Backend;
  state: ChildState;
  device: DeviceData;
  /** Realtime rooms, for signed-in children. */
  transport: (() => RoomTransport) | null;
  /** Leave this child and return to the title screen. */
  onSwitch: () => void;
  /** Guests can start over; signed-in children switch player. */
  onStartOver: (() => void) | null;
}

const LOOKS = {
  teacher: { skin: '#e0ac69', hair: '#5d4037', shirt: '#ec407a', pants: '#6a1b9a' },
  shopkeeper: { skin: '#c68642', hair: '#212121', shirt: '#26a69a', pants: '#37474f' },
  principal: { skin: '#ffe0bd', hair: '#eceff1', shirt: '#3949ab', pants: '#283593' },
  captain: { skin: '#8d5524', hair: '#212121', shirt: '#7e57c2', pants: '#eceff1' },
  finn: { skin: '#f1c27d', hair: '#ffb300', shirt: '#29b6f6', pants: '#00897b' },
  coach: { skin: '#5c3a21', hair: '#212121', shirt: '#ff7043', pants: '#263238' },
};

/** The rules of Genius Kids: the school day, characters, classes, worlds and menus. */
export class Game {
  private s!: Session;
  private campus: Campus = buildCampus();
  private worlds: Partial<Record<'home' | 'space' | 'ocean' | 'sports', World>> = {};
  private together: Together | null = null;
  private lines: string[] = [];
  private lineIndex = 0;
  private afterTalk: (() => void) | null = null;
  private inClass: ActivityId | null = null;
  private quiz: QuizHandle | null = null;
  private recessStart = 0;
  private recessOver = false;
  private race: { start: number; running: boolean } | null = null;
  private maker: MakerMode | null = null;
  private breakEl: HTMLElement | null = null;
  private mySay: Bubble;
  private mySayT = 0;
  private teacherNpc: Npc | null = null;
  private stars: { id: string; obj: THREE.Object3D }[] = [];

  constructor(private engine: Engine, private hud: Hud) {
    this.mySay = new Bubble(engine.layer, '', false, 'say');
    engine.bubble.el.querySelector('.bubble-next')!.addEventListener('click', () => this.nextLine());
    hud.onAction = () => engine.useNearest();
    hud.onSound = () => this.toggleSound();
    hud.onVoice = () => this.toggleVoice();
    hud.onLeaveRoom = () => void this.together?.leave();
    hud.emoteSource = () => ({
      emotes: (['wave', 'cheer', 'dance', 'spin'] as Emote[]).filter((e) => this.state.inventory.includes(`emote-${e}`) || e === 'wave' || e === 'cheer'),
      phrases: this.together?.inRoom ? tList('phrases') : null,
    });
    hud.onEmote = (e) => (this.together?.inRoom ? this.together.emote(e) : engine.player.emote(e));
    hud.onSay = (i) => { this.together?.say(i, this.mySay); this.mySayT = 4; };
    hud.setMenu(() => this.menu());
    engine.onFrame = (dt) => this.frame(dt);
  }

  get state(): ChildState {
    return this.s.state;
  }

  private get backend(): Backend {
    return this.s.backend;
  }

  /** The slowly turning view of the school behind the title screen. */
  titleScene(): void {
    this.engine.setWorld(this.campus);
    this.engine.mode = 'title';
  }

  // ---------- Start ----------
  async start(session: Session): Promise<void> {
    this.s = session;
    const st = session.state;
    initAudio();
    setMuted(session.device.muted);
    setVoiceEnabled(session.device.voice);
    startMusic();
    this.engine.maxSpeed = st.tier === 'little' ? 5.2 : 6.2;
    this.engine.setLook(st.look, st.outfit);
    this.engine.playerTag.setText(st.nickname);
    this.mySay.setName(st.nickname);
    this.hud.setPlayer(st.nickname, st.house);
    this.hud.setPoints(st.balance, true);
    this.hud.setSoundIcon(session.device.muted, session.device.voice);
    this.hud.el.classList.remove('hidden');

    if (session.transport) {
      this.together = new Together(this.engine, this.hud, this.backend, session.transport, () => ({
        id: st.id, nickname: st.nickname, look: st.look, outfit: st.outfit, house: st.house, world: this.engine.world?.id ?? 'campus', joinedAt: this.joinedAt,
      }));
      this.together.onFuel = () => this.quiz?.addShared(1);
      this.together.onReport = (id, name) => this.openPlayerCard(id, name);
      if (st.classCode) void this.together.join(`C${st.classCode}`).catch(() => {});
    }

    this.enterCampus();
    this.engine.mode = 'play';
    const step = this.step();
    if (step === 'maths') {
      this.campus.ringBell(2);
      sfx.bell();
      if (st.tier === 'little') speak(t('objGoToClass'));
    }
    this.checkLimits();
    window.setInterval(() => this.checkLimits(), 60000);
  }

  private joinedAt = Date.now();

  private doneToday(): Set<string> {
    return new Set(this.state.resultsToday.map((r) => r.activity));
  }

  private subjectClass(): ActivityId {
    return DAY_SUBJECT_CLASS[this.state.todaySubject] ?? 'potion-lab';
  }

  private visitedHomeToday(): boolean {
    return this.s.device.homeVisits[this.state.id] === dayKey();
  }

  step(): DayStep {
    return dayStep(this.doneToday(), this.subjectClass(), this.visitedHomeToday());
  }

  private subjectName(): string {
    return t(`subj.${this.state.todaySubject}` as Key);
  }

  private portalsOpen(): boolean {
    return (this.state.bestStars['pizza-cafe'] ?? 0) > 0 || this.doneToday().has('pizza-cafe');
  }

  // ---------- Dialogue ----------
  private talk(npc: Npc, lines: string[], then: (() => void) | null): void {
    this.lines = lines;
    this.lineIndex = 0;
    this.afterTalk = then;
    this.engine.locked = true;
    this.engine.speaker = npc;
    this.engine.bubble.setName(npc.name);
    this.hud.setAction(null);
    this.showLine();
  }

  private showLine(): void {
    const line = this.lines[this.lineIndex];
    this.engine.bubble.set(line);
    sfx.talk();
    speak(line, { pitch: 1.25 });
    this.engine.speaker?.avatar.wave();
  }

  private nextLine(): void {
    if (!this.engine.speaker) return;
    sfx.click();
    this.lineIndex++;
    if (this.lineIndex < this.lines.length) return this.showLine();
    this.engine.bubble.set(null);
    this.engine.speaker = null;
    this.engine.locked = false;
    stopSpeaking();
    const then = this.afterTalk;
    this.afterTalk = null;
    then?.();
  }

  // ---------- Classes ----------
  private startClass(id: ActivityId): void {
    const def = ACTIVITIES[id];
    const isReplay = this.doneToday().has(id);
    const step = this.step();
    this.inClass = id;
    this.engine.locked = true;
    this.hud.dim(true);
    const tier = this.state.tier;
    this.quiz = runQuiz(this.engine.layer, {
      def,
      tier,
      isReplay,
      questions: def.questions(tier, makeRng(Date.now() ^ (Math.random() * 1e9))),
      finish: async (r) => {
        const o = await this.backend.completeClass(id, r.total, r.firstTry);
        this.state.balance = o.balance;
        return { points: o.points, stars: o.stars, capped: o.points === 0 };
      },
      onWrong: (q) => this.backend.logStat('wrong-answer', id, { kind: q.kind, tier }),
      onCorrect: () => { if (id === 'rocket-fuel') this.together?.fuel(); },
      onClose: (r, outcome) => {
        this.quiz = null;
        this.inClass = null;
        this.hud.dim(false);
        this.engine.locked = false;
        this.backend.logStat('class-done', id, { total: r.total, firstTry: r.firstTry, tier });
        this.state.resultsToday.push({ activity: id, stars: outcome.stars });
        this.state.bestStars[id] = Math.max(this.state.bestStars[id] ?? 0, outcome.stars);
        this.hud.setPoints(this.state.balance);
        this.engine.player.squash();
        this.afterClass(id, step);
      },
    });
  }

  private afterClass(id: ActivityId, stepBefore: DayStep): void {
    const teacher = this.teacherNpc;
    if (id === 'pizza-cafe' && stepBefore === 'maths' && teacher) {
      this.campus.setPortalsLocked(false);
      return this.talk(teacher, tList('tAfterMaths').map((l) => l.replace('{subject}', this.subjectName())), () => this.beginRecess());
    }
    if (id === this.subjectClass() && stepBefore === 'recess' && teacher) {
      return this.talk(teacher, [t('tAfterSubject')], () => this.startClass('star-challenge'));
    }
    if (id === 'star-challenge' && stepBefore === 'challenge' && teacher) {
      return this.talk(teacher, tList('tAfterChallenge'), () => this.updateObjective());
    }
    if (id === 'rocket-fuel') {
      (this.worlds.space as SpaceWorld | undefined)?.launch();
      sfx.rocket();
      this.storyToast('space');
    }
    if (id === 'reef-rescue') this.storyToast('ocean');
    this.updateObjective();
  }

  private storyToast(piece: 'space' | 'ocean' | 'sports'): void {
    const p = storyPieces(this.state.bestStars, this.state.inventory);
    const seenKey = `${this.state.id}:${piece}`;
    if (!p[piece] || this.s.device.storySeen[seenKey]) return;
    this.s.device.storySeen[seenKey] = 1;
    writeDevice(this.s.device);
    const n = [p.space, p.ocean, p.sports].filter(Boolean).length;
    setTimeout(() => { sfx.star(); this.hud.toast(`🔔 ${t('st.piece', { n })}`); }, 1500);
  }

  private beginRecess(): void {
    sfx.bell();
    this.campus.ringBell(1.5);
    this.recessStart = performance.now() / 1000;
    this.recessOver = false;
    this.addStars();
    this.updateObjective();
  }

  // ---------- Objective and guide ----------
  private updateObjective(): void {
    const w = this.engine.world?.id;
    const teacherName = t('teacherName');
    if (w === 'campus') {
      const step = this.step();
      const found = this.state.starsToday.length;
      const text: Record<DayStep, string> = {
        maths: `🔔 ${t('objGoToClass')}`,
        recess: this.recessOver ? `🔔 ${t('objRecessOver', { name: teacherName, subject: this.subjectName() })}` : `⭐ ${t('objRecess', { found: Math.min(found, 5), total: 5 })}`,
        challenge: `🌟 ${t('objChallenge', { name: teacherName })}`,
        home: `🏠 ${t('objGoHome')}`,
        free: `🎉 ${t('objFree')}`,
      };
      this.hud.setObjective(text[step]);
    } else if (w === 'home') this.hud.setObjective(`🏠 ${t('objHome')}`);
    else if (w === 'build') this.hud.setObjective(`🛠️ ${t('build.intro')}`);
    else if (w === 'space') this.hud.setObjective(this.state.bestStars['rocket-fuel'] ? `🚀 ${t('objWorldDone')}` : `🚀 ${t('objWorld', { world: t('portal.space'), name: t('spaceTeacher') })}`);
    else if (w === 'ocean') this.hud.setObjective(this.state.bestStars['reef-rescue'] ? `🐠 ${t('objWorldDone')}` : `🐠 ${t('objWorld', { world: t('portal.ocean'), name: t('oceanTeacher') })}`);
    else if (w === 'sports') this.hud.setObjective(`🏃 ${t('objWorld', { world: t('portal.sports'), name: t('sportsTeacher') })}`);
  }

  private campusGoal(): THREE.Vector3 | null {
    const pos = this.engine.body.pos;
    const sp = this.campus.spots;
    const toTeacher = () => (pos.distanceTo(sp.teacher) < 3.4 ? null : sp.teacher.clone().add(new THREE.Vector3(0, 0, 2.2)));
    switch (this.step()) {
      case 'maths':
      case 'challenge':
        return toTeacher();
      case 'recess': {
        if (this.recessOver) return toTeacher();
        if (this.state.tier !== 'little') return null;
        const left = this.stars.filter((s) => s.obj.visible);
        left.sort((a, b) => a.obj.position.distanceTo(pos) - b.obj.position.distanceTo(pos));
        return left[0]?.obj.position ?? null;
      }
      case 'home':
        return sp.gate;
      default:
        return null;
    }
  }

  // ---------- Campus ----------
  private enterCampus(at?: THREE.Vector3, yaw?: number): void {
    const e = this.engine;
    const c = this.campus;
    e.setWorld(c, at, yaw);
    this.maker = null;
    this.race = null;
    const sp = c.spots;
    const teacher = e.addNpc(t('teacherName'), LOOKS.teacher, { bun: true, glasses: true, scale: 1.12 }, sp.teacher);
    this.teacherNpc = teacher;
    const shopkeeper = e.addNpc(t('shopkeeper'), LOOKS.shopkeeper, { scale: 1.05 }, sp.shopkeeper, Math.PI / 2);
    const principal = e.addNpc(t('principal'), LOOKS.principal, { glasses: true, scale: 1.15 }, sp.principal);
    e.interactables.push(
      { id: 'teacher', pos: sp.teacher, radius: 3.4, label: () => `💬 ${t('talk')}`, action: () => this.interactTeacher(), tapTarget: teacher.avatar.group },
      { id: 'shop', pos: sp.shop, radius: 2.6, label: () => `🛒 ${t('menuShop')}`, action: () => this.talk(shopkeeper, [t('shopGreet')], () => this.openShop('shop')), tapTarget: shopkeeper.avatar.group },
      { id: 'principal', pos: sp.principal, radius: 3, label: () => `💬 ${t('talk')}`, action: () => this.interactPrincipal(principal), tapTarget: principal.avatar.group },
      { id: 'housecup', pos: sp.houseCup, radius: 2.4, label: () => `🏆 ${t('hc.title')}`, action: () => this.openHouseCup() },
      { id: 'maker', pos: sp.maker, radius: 2, label: () => `🛠️ ${t('portal.maker')}`, action: () => this.enterMaker() },
      { id: 'gate', pos: sp.gate, radius: 2.4, auto: true, label: () => '', action: () => this.enterHome() },
    );
    for (const id of ['space', 'ocean', 'sports'] as PortalId[]) {
      e.interactables.push({ id: `portal-${id}`, pos: sp[id], radius: 1.8, auto: true, label: () => '', action: () => this.usePortal(id) });
    }
    c.setPortalsLocked(!this.portalsOpen());
    const pieces = storyPieces(this.state.bestStars, this.state.inventory);
    c.setBellFixed(pieces.space && pieces.ocean && pieces.sports);
    void this.backend.houseCup().then((s) => c.setHouseCup(s)).catch(() => {});
    if (this.step() !== 'maths') this.addStars();
    e.goal = () => this.campusGoal();
    this.together?.refreshMe();
    this.updateObjective();
  }

  private addStars(): void {
    const e = this.engine;
    for (const s of this.stars) s.obj.removeFromParent();
    this.stars = [];
    e.pickups = [];
    for (const spot of this.campus.starSpots) {
      const obj = makeGoldenStar();
      obj.position.copy(spot.pos);
      obj.visible = !this.state.starsToday.includes(spot.id);
      e.scene.add(obj);
      this.stars.push({ id: spot.id, obj });
      e.pickups.push({ id: spot.id, obj, pos: spot.pos, onCollect: () => this.collectStar(spot.id, obj) });
    }
  }

  private collectStar(id: string, obj: THREE.Object3D): void {
    obj.visible = false;
    this.engine.puffs.emit(obj.position, 24, PALETTE.gold, 3, 3);
    sfx.star();
    this.engine.player.squash();
    this.state.starsToday.push(id);
    void this.backend.collectStar(id).then((r) => {
      this.state.balance = r.balance;
      this.hud.setPoints(r.balance);
      if (r.points >= 25) {
        setTimeout(() => {
          sfx.fanfare();
          this.hud.toast(t('allStars', { points: 25 }));
          speak(t('allStars', { points: 25 }));
          burstConfetti(this.hud.el.querySelector('.points') as HTMLElement, 60);
        }, 900);
      } else if (r.points > 0) {
        this.hud.toast(t('starFound', { points: r.points }));
        if (this.state.tier === 'little') speak(`${r.found}!`);
      }
      this.updateObjective();
    }).catch(() => this.hud.toast(t('offline')));
    this.updateObjective();
  }

  private interactTeacher(): void {
    const teacher = this.teacherNpc!;
    const step = this.step();
    if (step === 'maths') {
      const first = !(this.state.bestStars['pizza-cafe'] > 0);
      return this.talk(teacher, first ? tList('tGreet') : [t('tMorning', { name: this.state.nickname })], () => this.startClass('pizza-cafe'));
    }
    if (step === 'recess') return this.talk(teacher, tList('tNextClass').map((l) => l.replace('{subject}', this.subjectName())), () => this.startClass(this.subjectClass()));
    if (step === 'challenge') return this.talk(teacher, [t('sc.intro')], () => this.startClass('star-challenge'));
    const idle = tList('tIdle');
    this.talk(teacher, [idle[Math.floor(Math.random() * idle.length)], t('tReplay')], () => {
      const icons = Object.fromEntries(SCHOOL_CLASSES.map((id) => [id, ACTIVITIES[id].icon]));
      classPicker(this.engine.layer, SCHOOL_CLASSES, icons, this.state.bestStars, (id) => { if (id) this.startClass(id); });
    });
  }

  private interactPrincipal(npc: Npc): void {
    const p = storyPieces(this.state.bestStars, this.state.inventory);
    const all = p.space && p.ocean && p.sports;
    const introKey = `${this.state.id}:intro`;
    const fixedKey = `${this.state.id}:fixed`;
    if (all && !this.s.device.storySeen[fixedKey]) {
      this.s.device.storySeen[fixedKey] = 1;
      writeDevice(this.s.device);
      return this.talk(npc, tList('st.fixed'), () => {
        this.campus.setBellFixed(true);
        this.campus.ringBell(3);
        sfx.bell();
        sfx.fanfare();
        burstConfetti(this.hud.el.querySelector('.objective') as HTMLElement, 100);
      });
    }
    if (!this.s.device.storySeen[introKey]) {
      this.s.device.storySeen[introKey] = 1;
      writeDevice(this.s.device);
      return this.talk(npc, tList('st.intro'), () => this.openStory());
    }
    this.talk(npc, [t('st.hello')], null);
  }

  private usePortal(id: PortalId): void {
    if (!this.portalsOpen()) {
      this.hud.toast(`🔒 ${t('portal.locked')}`);
      return;
    }
    sfx.star();
    this.enterWorld(id);
  }

  // ---------- Other worlds ----------
  private world<T extends World>(id: 'home' | 'space' | 'ocean' | 'sports'): T {
    if (!this.worlds[id]) this.worlds[id] = id === 'home' ? buildHome() : id === 'space' ? buildSpace() : id === 'ocean' ? buildOcean() : buildSports();
    return this.worlds[id] as T;
  }

  private backToCampus(from: PortalId | 'home' | 'maker'): void {
    const sp = this.campus.spots;
    if (from === 'home') return this.enterCampus(new THREE.Vector3(0, 0, 34.5), Math.PI);
    if (from === 'maker') return this.enterCampus(new THREE.Vector3(-8.5, 0, -3), Math.PI);
    const p = sp[from];
    const away = sp.fromPortal.clone().sub(p).setY(0).normalize().multiplyScalar(3.5);
    this.enterCampus(p.clone().add(away), Math.atan2(-away.x, -away.z));
  }

  private enterWorld(id: PortalId): void {
    const e = this.engine;
    const w = this.world<World>(id);
    e.setWorld(w);
    e.goal = () => null;
    const portalBack = { id: 'back', pos: w.spots.portal, radius: 1.8, auto: true, label: () => '', action: () => { sfx.star(); this.backToCampus(id); } };
    if (id === 'space') {
      const npc = e.addNpc(t('spaceTeacher'), LOOKS.captain, { glasses: true, scale: 1.1 }, w.spots.teacher, -0.6);
      e.interactables.push({ id: 'captain', pos: w.spots.teacher, radius: 3.2, label: () => `🚀 ${t('act.rocket-fuel')}`, tapTarget: npc.avatar.group, action: () => this.talk(npc, this.state.bestStars['rocket-fuel'] ? [t('spaceAgain')] : tList('spaceGreet'), () => this.startClass('rocket-fuel')) }, portalBack);
      if (this.together?.inRoom) this.hud.toast(t('rf.together'));
    } else if (id === 'ocean') {
      const npc = e.addNpc(t('oceanTeacher'), LOOKS.finn, { scale: 1.1 }, w.spots.teacher, 0.5);
      e.interactables.push({ id: 'finn', pos: w.spots.teacher, radius: 3.2, label: () => `🐠 ${t('act.reef-rescue')}`, tapTarget: npc.avatar.group, action: () => this.talk(npc, this.state.bestStars['reef-rescue'] ? [t('oceanAgain')] : tList('oceanGreet'), () => this.startClass('reef-rescue')) }, portalBack);
    } else {
      const npc = e.addNpc(t('sportsTeacher'), LOOKS.coach, { scale: 1.1 }, w.spots.teacher, -1.2);
      e.interactables.push(
        { id: 'coach', pos: w.spots.teacher, radius: 3.2, label: () => `🏁 ${t('race.start')}`, tapTarget: npc.avatar.group, action: () => this.talk(npc, tList('sportsGreet'), () => this.startRace()) },
        portalBack,
      );
    }
    this.together?.refreshMe();
    this.updateObjective();
  }

  private startRace(): void {
    const e = this.engine;
    const sports = this.worlds.sports!;
    e.teleport(sports.spots.start.x, sports.spots.start.z);
    e.body.facing = Math.PI;
    e.follow.yaw = 0;
    e.locked = true;
    this.race = { start: 0, running: false };
    let n = 3;
    const tick = () => {
      if (!this.race) return;
      if (n > 0) { this.hud.toast(String(n)); sfx.click(); n--; setTimeout(tick, 800); return; }
      this.hud.toast(t('race.go'));
      sfx.whistle();
      e.locked = false;
      this.race.start = performance.now();
      this.race.running = true;
    };
    tick();
  }

  private async finishRace(ms: number): Promise<void> {
    this.race = null;
    sfx.fanfare();
    burstConfetti(this.hud.el.querySelector('.objective') as HTMLElement, 60);
    const s = (ms / 1000).toFixed(2);
    try {
      const r = await this.backend.submitRace(SEASON_EVENT, ms);
      this.state.balance = r.balance;
      this.hud.setPoints(r.balance);
      if (r.firstFinish) {
        if (!this.state.inventory.includes('sports-medal')) this.state.inventory.push('sports-medal');
        this.hud.toast(`🏅 ${t('race.medal')}`);
        this.storyToast('sports');
      } else this.hud.toast(r.newBest ? `⭐ ${t('race.newBest')} ${s} s` : t('race.time', { s }));
      const board = await this.backend.raceBoard(SEASON_EVENT);
      raceBoardPanel(this.engine.layer, board, () => {});
    } catch (err) {
      this.hud.toast(err instanceof Error && /event/.test(err.message) ? t('race.noEvent') : t('race.time', { s }));
    }
    this.updateObjective();
  }

  private enterHome(): void {
    const e = this.engine;
    const home = this.world<Home>('home');
    e.setWorld(home);
    e.goal = () => null;
    home.setDecor(this.state.decor);
    home.slots.forEach((slot, i) => {
      e.interactables.push({
        id: `slot-${i}`, pos: slot, radius: 1.3, label: () => `🪴 ${t('home.pick')}`,
        action: () => decorPicker(e.layer, this.state.inventory, this.state.decor[String(i)], (id) => {
          const next: Decor = { ...this.state.decor };
          if (id) { for (const k of Object.keys(next)) if (next[k] === id) delete next[k]; next[String(i)] = id; } else delete next[String(i)];
          this.state.decor = next;
          home.setDecor(next);
          void this.backend.equip(null, next, null).catch(() => this.hud.toast(t('oops')));
        }),
      });
    });
    e.interactables.push({ id: 'door', pos: home.spots.door, radius: 1.4, auto: true, label: () => '', action: () => this.backToCampus('home') });
    if (this.step() === 'home') {
      this.s.device.homeVisits[this.state.id] = dayKey();
      writeDevice(this.s.device);
    }
    this.together?.refreshMe();
    this.updateObjective();
  }

  private enterMaker(): void {
    this.maker = new MakerMode(this.engine, this.hud, this.backend, this.state, () => { this.maker = null; this.backToCampus('maker'); });
    this.together?.refreshMe();
    this.updateObjective();
  }

  // ---------- Shop, menus and panels ----------
  private openShop(mode: 'shop' | 'bag'): void {
    this.engine.locked = true;
    openShop(this.engine.layer, mode, {
      balance: () => this.state.balance,
      owned: () => this.state.inventory,
      outfit: () => this.state.outfit,
      buy: async (id) => {
        const r = await this.backend.buy(id);
        this.state.balance = r.balance;
        this.state.inventory.push(id);
        this.hud.setPoints(r.balance);
      },
      wear: async (outfit: Outfit) => {
        await this.backend.equip(outfit, null, null);
        this.state.outfit = outfit;
        this.engine.setLook(this.state.look, outfit);
        this.together?.refreshMe();
      },
      onClose: () => { this.engine.locked = false; },
    });
  }

  private openHouseCup(): void {
    void this.backend.houseCup().then((scores) => houseCupPanel(this.engine.layer, scores, this.state.house, this.backend.kind === 'guest', () => {})).catch(() => this.hud.toast(t('offline')));
  }

  private openStory(): void {
    storyPanel(this.engine.layer, storyPieces(this.state.bestStars, this.state.inventory), () => {});
  }

  private openPlayerCard(id: string, name: string): void {
    playerCard(this.engine.layer, name,
      () => { void this.backend.block(id).catch(() => {}); this.together?.block(id); this.hud.toast(t('card.blocked', { name })); },
      (reason) => { void this.backend.report(id, this.together?.code ?? '', reason as 'mean').catch(() => {}); this.together?.block(id); this.hud.toast(t('card.reported', { name })); },
      () => {},
    );
  }

  private menu(): MenuItem[] {
    const items: MenuItem[] = [
      { icon: '🏠', label: t('menuHome'), onClick: () => { if (!this.busy()) this.enterHome(); } },
      { icon: '🎒', label: t('menuBag'), onClick: () => this.openShop('bag') },
      { icon: '👫', label: t('menuTogether'), onClick: () => this.openTogether() },
      { icon: '🏆', label: t('menuHouseCup'), onClick: () => this.openHouseCup() },
      { icon: '🔔', label: t('menuStory'), onClick: () => this.openStory() },
      { icon: '📮', label: t('menuPostcard'), onClick: () => this.postcard() },
      { icon: '📸', label: t('menuPhoto'), onClick: () => this.photo() },
      { icon: '🌐', label: t('language'), onClick: () => languagePanel(this.engine.layer, getLang(), (l) => { this.s.device.lang = l; writeDevice(this.s.device); void setLang(l).then(() => location.reload()); }) },
      { icon: '🔄', label: t('menuSwitch'), onClick: () => this.s.onSwitch() },
    ];
    if (canInstall()) items.push({ icon: '📲', label: t('install'), onClick: () => void promptInstall() });
    if (this.s.onStartOver) items.push({ icon: '↺', label: t('menuStartOver'), onClick: () => { if (confirm(t('startOverConfirm'))) this.s.onStartOver!(); } });
    return items;
  }

  private busy(): boolean {
    return this.engine.locked || !!this.race;
  }

  private openTogether(): void {
    const tg = this.together;
    togetherPanel(this.engine.layer, {
      canPlay: !!tg,
      inRoom: tg?.code ?? null,
      create: async () => { try { return await tg!.create(); } catch (e) { throw new Error(this.errorText(e)); } },
      join: async (code) => { try { await tg!.join(code); } catch (e) { throw new Error(this.errorText(e)); } },
      leave: () => void tg?.leave(),
      startTag: () => tg?.requestTag(),
    }, () => {});
  }

  private errorText(e: unknown): string {
    const m = e instanceof Error ? e.message : '';
    return m === 'offline' ? t('offline') : m || t('oops');
  }

  private postcard(): void {
    const e = this.engine;
    const cam = e.camera;
    const saved = { pos: cam.position.clone(), quat: cam.quaternion.clone() };
    const p = e.body.pos;
    const f = e.body.facing;
    cam.position.set(p.x + Math.sin(f) * 3.2, p.y + 2, p.z + Math.cos(f) * 3.2);
    cam.lookAt(p.x, p.y + 1.3, p.z);
    e.player.emote('cheer');
    const shot = e.capture();
    cam.position.copy(saved.pos);
    cam.quaternion.copy(saved.quat);
    const card = drawPostcard(shot, { nickname: this.state.nickname, house: this.state.house, points: this.state.balance, bestStars: this.state.bestStars, classes: [...SCHOOL_CLASSES, 'rocket-fuel', 'reef-rescue'] });
    showPicture(e.layer, card, `📮 ${t('pc.title')}`, 'genius-kids-postcard.png');
  }

  private photo(): void {
    this.hud.toast(`📸 ${t('photo.cheese')}`);
    this.hud.onEmote('cheer');
    setTimeout(() => showPicture(this.engine.layer, framePhoto(this.engine.capture()), `📸 ${t('menuPhoto')}`, 'genius-kids-photo.png'), 700);
  }

  private toggleSound(): boolean {
    this.s.device.muted = !this.s.device.muted;
    setMuted(this.s.device.muted);
    writeDevice(this.s.device);
    return this.s.device.muted;
  }

  private toggleVoice(): boolean {
    this.s.device.voice = !this.s.device.voice;
    setVoiceEnabled(this.s.device.voice);
    writeDevice(this.s.device);
    return this.s.device.voice;
  }

  // ---------- Limits set by grown-ups ----------
  private async checkLimits(): Promise<void> {
    try {
      const beat = await this.backend.heartbeat();
      const bed = isBedtime(new Date(), beat.bedtime, beat.wakeTime);
      const blocked = beat.overLimit || bed;
      if (blocked && !this.breakEl) {
        this.breakEl = breakScreen(this.engine.layer, bed ? t('lim.bedtime') : t('lim.breakText', { n: beat.minutesToday }));
        this.engine.locked = true;
        void this.together?.leave();
      } else if (!blocked && this.breakEl) {
        this.breakEl.remove();
        this.breakEl = null;
        this.engine.locked = false;
      }
      if (beat.dailyMinutes !== null && beat.dailyMinutes - beat.minutesToday === 5) this.hud.toast(`⏰ ${t('lim.warn')}`);
    } catch {
      /* offline: try again next minute */
    }
  }

  // ---------- Every frame ----------
  private frame(dt: number): void {
    if (this.engine.mode !== 'play') return;
    const e = this.engine;
    const near = e.nearest();
    this.hud.setAction(near && !e.locked ? near.label() : null);
    this.hud.tick(dt);
    this.together?.update(dt);
    this.maker?.update(dt);

    if (e.world?.id === 'campus' && this.step() === 'recess' && !this.recessOver && this.recessStart && performance.now() / 1000 - this.recessStart > RECESS_SECONDS) {
      this.recessOver = true;
      sfx.bell();
      this.campus.ringBell(2);
      this.hud.toast(`🔔 ${t('tRecessOver')}`);
      this.updateObjective();
    }

    if (this.race?.running) {
      const ms = performance.now() - this.race.start;
      this.hud.setObjective(`⏱️ ${(ms / 1000).toFixed(1)} s`);
      if (e.body.pos.z < RACE_FINISH_Z) void this.finishRace(ms);
    }
    const tag = this.together?.tagStatus();
    if (tag && !this.race) this.hud.setObjective(tag);
    else if (!this.race && this.together && this.hud.el.querySelector('.objective')?.textContent?.startsWith('🏃')) this.updateObjective();

    if (this.mySayT > 0) {
      this.mySayT -= dt;
      const p = e.project(e.player.group.position, 2.6);
      this.mySay.place(p.x, p.y - 24, p.visible);
      if (this.mySayT <= 0) this.mySay.set(null);
    }
  }

  /** For automated browser tests. */
  testHook(): object {
    const game = this;
    const e = this.engine;
    return {
      get stage() { return game.inClass ? 'class' : e.world?.id === 'campus' ? game.step() : e.world?.id; },
      get world() { return e.world?.id; },
      get pos() { return { x: e.body.pos.x, y: e.body.pos.y, z: e.body.pos.z }; },
      get points() { return game.state.balance; },
      get state() { return game.state; },
      teleport(x: number, z: number) { e.teleport(x, z); },
      use() { e.useNearest(); },
      endRecess() { game.recessStart = 1; },
      goto(id: 'space' | 'ocean' | 'sports' | 'home' | 'maker' | 'campus') {
        if (id === 'campus') game.enterCampus();
        else if (id === 'home') game.enterHome();
        else if (id === 'maker') game.enterMaker();
        else game.enterWorld(id);
      },
      get room() { return game.together?.code ?? null; },
      get blocks() { return game.maker?.blockCount ?? 0; },
      starSpot(i: number) { const p = game.campus.starSpots[i].pos; return { x: p.x, z: p.z }; },
      get players() { return game.together?.count ?? 1; },
    };
  }
}
