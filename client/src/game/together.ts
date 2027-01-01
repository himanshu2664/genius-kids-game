import * as THREE from 'three';
import { sfx } from '../audio/sound';
import type { Backend } from '../data/types';
import { t } from '../i18n';
import { MoveSender, pickHost, RemoteMotion, type MoveMsg } from '../net/protocol';
import type { PresenceInfo, RoomTransport } from '../net/transport';
import { Avatar, type Emote } from '../player/avatar';
import { Bubble, NameTag, phrases, type Hud } from '../ui/hud';
import type { Engine } from './engine';

interface Remote {
  info: PresenceInfo;
  avatar: Avatar;
  motion: RemoteMotion;
  tag: NameTag;
  bubble: Bubble;
  bubbleT: number;
  world: string;
}

const TAG_ROUND = 60;
const TAG_COOLDOWN = 2;

/** A shared room of up to six players. Only made-up nicknames and preset phrases are ever shown. */
export class Together {
  code: string | null = null;
  private transport: RoomTransport | null = null;
  private remotes = new Map<string, Remote>();
  private sender = new MoveSender();
  private hostId: string | null = null;
  private tagIt: string | null = null;
  private tagUntil = 0;
  private lastTagChange = 0;
  private lastHitSent = 0;
  private blocked = new Set<string>();
  onFuel: () => void = () => {};
  onBlocked: (id: string, name: string) => void = () => {};
  onReport: (id: string, name: string) => void = () => {};

  constructor(private engine: Engine, private hud: Hud, private backend: Backend, private makeTransport: () => RoomTransport, private me: () => PresenceInfo) {
    engine.tapHooks.push((ray) => {
      for (const r of this.remotes.values()) {
        if (!r.avatar.group.visible) continue;
        if (ray.intersectObject(r.avatar.group, true).length) {
          this.onReport(r.info.id, r.info.nickname);
          return true;
        }
      }
      return false;
    });
  }

  get inRoom(): boolean {
    return this.code !== null;
  }

  get count(): number {
    return this.remotes.size + 1;
  }

  async create(): Promise<string> {
    const code = await this.backend.createRoom();
    await this.connect(code);
    return code;
  }

  async join(code: string): Promise<void> {
    const res = await this.backend.joinRoom(code);
    await this.connect(res.code);
  }

  private async connect(code: string): Promise<void> {
    await this.leave();
    this.transport = this.makeTransport();
    this.code = code;
    await this.transport.join(`room:${code}`, this.me(), (ev, p) => this.onEvent(ev, p), (list) => this.onPresence(list));
    this.updateBadge();
  }

  async leave(): Promise<void> {
    if (!this.transport) return;
    const tr = this.transport;
    this.transport = null;
    this.code = null;
    for (const r of this.remotes.values()) this.removeRemote(r);
    this.remotes.clear();
    this.tagIt = null;
    this.hud.setRoom(null);
    await tr.leave();
  }

  /** Tell others about a new outfit, look or world. */
  refreshMe(): void {
    this.transport?.update(this.me());
  }

  private updateBadge(): void {
    this.hud.setRoom(this.code ? t('tog.inRoom', { code: this.code, n: this.count }) : null);
  }

  private onPresence(list: PresenceInfo[]): void {
    const myId = this.me().id;
    const seen = new Set<string>();
    for (const info of list) {
      if (info.id === myId || this.blocked.has(info.id)) continue;
      seen.add(info.id);
      const existing = this.remotes.get(info.id);
      if (existing) {
        if (JSON.stringify(existing.info.outfit) !== JSON.stringify(info.outfit) || JSON.stringify(existing.info.look) !== JSON.stringify(info.look)) {
          existing.avatar.setLook(info.look);
          existing.avatar.setOutfit(info.outfit ?? {});
        }
        existing.info = info;
        existing.world = info.world;
        continue;
      }
      const avatar = new Avatar(info.look, { backpack: true });
      avatar.setOutfit(info.outfit ?? {});
      this.engine.scene.add(avatar.group);
      const r: Remote = { info, avatar, motion: new RemoteMotion(), tag: new NameTag(this.engine.layer, info.nickname, 'friend'), bubble: new Bubble(this.engine.layer, info.nickname, false, 'say'), bubbleT: 0, world: info.world };
      const spot = this.engine.world?.spawn ?? new THREE.Vector3();
      r.motion.apply({ x: spot.x + 1.5, z: spot.z, y: 0, vx: 0, vz: 0, f: Math.PI }, performance.now() / 1000);
      this.remotes.set(info.id, r);
      this.hud.toast(t('tog.joined', { name: info.nickname }));
      sfx.pop();
    }
    for (const [id, r] of this.remotes) {
      if (!seen.has(id)) {
        this.hud.toast(t('tog.left', { name: r.info.nickname }));
        this.removeRemote(r);
        this.remotes.delete(id);
      }
    }
    this.hostId = pickHost([this.me(), ...[...this.remotes.values()].map((r) => r.info)]);
    if (this.tagIt && !this.remotes.has(this.tagIt) && this.tagIt !== myId) this.tagIt = null;
    this.updateBadge();
  }

  private removeRemote(r: Remote): void {
    r.avatar.group.removeFromParent();
    r.tag.remove();
    r.bubble.el.remove();
  }

  private onEvent(ev: string, p: Record<string, unknown>): void {
    const now = performance.now() / 1000;
    const id = p.id as string | undefined;
    if (id && this.blocked.has(id)) return;
    const r = id ? this.remotes.get(id) : undefined;
    if (ev === 'mv' && r) {
      const m = p as unknown as MoveMsg;
      r.world = m.w;
      r.motion.apply(m, now);
    } else if (ev === 'emote' && r) {
      r.avatar.emote(p.e as Emote);
    } else if (ev === 'say' && r) {
      const list = phrases();
      const i = Number(p.i);
      if (i >= 0 && i < list.length) {
        r.bubble.set(list[i]);
        r.bubbleT = 4;
        sfx.talk();
      }
    } else if (ev === 'fuel') {
      this.onFuel();
    } else if (ev === 'tagStart') {
      if (this.isHost()) this.startTagRound();
    } else if (ev === 'tagHit') {
      if (this.isHost()) this.hostHit(p.from as string, p.to as string, now);
    } else if (ev === 'tag') {
      this.applyTag(p.it as string | null, Number(p.until));
    }
  }

  private isHost(): boolean {
    return this.hostId === this.me().id;
  }

  // ---------- Tag ----------
  requestTag(): void {
    if (this.count < 2) { this.hud.toast(t('tag.need')); return; }
    if (this.isHost()) this.startTagRound();
    else this.transport?.send('tagStart', {});
  }

  private startTagRound(): void {
    const ids = [this.me().id, ...this.remotes.keys()];
    const it = ids[Math.floor(Math.random() * ids.length)];
    const until = Date.now() + TAG_ROUND * 1000;
    this.transport?.send('tag', { it, until });
    this.applyTag(it, until);
  }

  private hostHit(from: string, to: string, now: number): void {
    if (from !== this.tagIt || now - this.lastTagChange < TAG_COOLDOWN || Date.now() > this.tagUntil) return;
    this.transport?.send('tag', { it: to, until: this.tagUntil });
    this.applyTag(to, this.tagUntil);
  }

  private applyTag(it: string | null, until: number): void {
    this.tagIt = it;
    this.tagUntil = until;
    this.lastTagChange = performance.now() / 1000;
    if (!it) return;
    sfx.whistle();
    const name = it === this.me().id ? null : this.remotes.get(it)?.info.nickname ?? '?';
    this.hud.toast(name ? t('tag.itIs', { name }) : t('tag.youIt'));
  }

  tagStatus(): string | null {
    if (!this.tagIt) return null;
    const left = Math.max(0, Math.ceil((this.tagUntil - Date.now()) / 1000));
    const name = this.tagIt === this.me().id ? t('tag.youIt') : t('tag.itIs', { name: this.remotes.get(this.tagIt)?.info.nickname ?? '?' });
    return `🏃 ${name} · ${left}s`;
  }

  // ---------- Emotes and phrases ----------
  emote(e: Emote): void {
    this.engine.player.emote(e);
    this.transport?.send('emote', { id: this.me().id, e });
  }

  say(i: number, myBubble: Bubble): void {
    myBubble.set(phrases()[i]);
    this.transport?.send('say', { id: this.me().id, i });
  }

  fuel(): void {
    this.transport?.send('fuel', { id: this.me().id });
  }

  // ---------- Safety ----------
  block(id: string): void {
    this.blocked.add(id);
    const r = this.remotes.get(id);
    if (r) { this.removeRemote(r); this.remotes.delete(id); }
    this.updateBadge();
  }

  // ---------- Every frame ----------
  update(dt: number): void {
    if (!this.transport) return;
    const now = performance.now() / 1000;
    const e = this.engine;
    const myWorld = e.world?.id ?? 'campus';
    const b = e.body;
    const vx = Math.sin(b.facing) * b.speed * e.maxSpeed;
    const vz = Math.cos(b.facing) * b.speed * e.maxSpeed;
    const state = { x: +b.pos.x.toFixed(2), z: +b.pos.z.toFixed(2), y: +b.pos.y.toFixed(2), vx: +vx.toFixed(2), vz: +vz.toFixed(2), f: +b.facing.toFixed(2) };
    if (this.sender.shouldSend(now, state)) this.transport.send('mv', { id: this.me().id, w: myWorld, ...state });

    for (const r of this.remotes.values()) {
      const here = r.world === myWorld && e.mode === 'play';
      r.avatar.group.visible = here;
      const speed = r.motion.step(now, dt);
      r.avatar.group.position.set(r.motion.x, r.motion.y, r.motion.z);
      r.avatar.group.rotation.y = r.motion.f;
      r.avatar.update(dt, speed, r.motion.y > 0.05 ? 0.5 : 0);
      const p = e.project(r.avatar.group.position, 2.6);
      const show = here && p.visible && !e.locked;
      r.tag.place(p.x, p.y, show);
      r.tag.el.classList.toggle('it', this.tagIt === r.info.id);
      if (r.bubbleT > 0) {
        r.bubbleT -= dt;
        r.bubble.place(p.x, p.y - 24, show);
        if (r.bubbleT <= 0) r.bubble.set(null);
      }
    }

    // Tag: the player who is IT tags anyone close by.
    if (this.tagIt === this.me().id && Date.now() < this.tagUntil && now - this.lastHitSent > 0.5 && now - this.lastTagChange > TAG_COOLDOWN) {
      for (const r of this.remotes.values()) {
        if (!r.avatar.group.visible) continue;
        if (Math.hypot(r.motion.x - b.pos.x, r.motion.z - b.pos.z) < 1.4) {
          this.lastHitSent = now;
          if (this.isHost()) this.hostHit(this.me().id, r.info.id, now);
          else this.transport.send('tagHit', { from: this.me().id, to: r.info.id });
          break;
        }
      }
    }
    if (this.tagIt && Date.now() > this.tagUntil) {
      this.tagIt = null;
      this.hud.toast(t('tag.over'));
      sfx.fanfare();
    }
  }
}
