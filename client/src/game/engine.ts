import * as THREE from 'three';
import { sfx } from '../audio/sound';
import type { AvatarLook } from '../core/save';
import type { Outfit } from '../data/types';
import { Avatar, Pet, type AvatarExtras } from '../player/avatar';
import { PlayerBody } from '../player/controller';
import { FollowCamera } from '../player/followCamera';
import { Input, mountJoystick } from '../player/input';
import { Npc } from '../player/npc';
import { Bubble, NameTag } from '../ui/hud';
import { Guide, Puffs } from '../worlds/effects';
import type { World } from '../worlds/types';

/** Something you can walk up to and use: a teacher, a shop counter, a portal. */
export interface Interactable {
  id: string;
  pos: THREE.Vector3;
  radius: number;
  /** Button text, such as "💬 Talk". */
  label: () => string;
  action: () => void;
  enabled?: () => boolean;
  /** Triggers by itself when you step in (portals, gates). */
  auto?: boolean;
  /** Tapping this object walks you there and then uses it. */
  tapTarget?: THREE.Object3D;
}

/** Something collected by walking into it, such as a golden star. */
export interface Pickup {
  id: string;
  obj: THREE.Object3D;
  pos: THREE.Vector3;
  onCollect: () => void;
}

const DEFAULT_LOOK: AvatarLook = { skin: '#f1c27d', hair: '#3e2723', shirt: '#42a5f5', pants: '#283593' };

/** Rendering, the player, the camera and the current world. Game rules live in Game. */
export class Engine {
  readonly renderer: THREE.WebGLRenderer;
  readonly scene = new THREE.Scene();
  readonly camera = new THREE.PerspectiveCamera(50, 1, 0.1, 300);
  readonly sun = new THREE.DirectionalLight(0xfff4e0, 2.2);
  readonly hemi = new THREE.HemisphereLight(0xffffff, 0x8bc34a, 1.4);
  readonly follow: FollowCamera;
  readonly input: Input;
  readonly player: Avatar;
  readonly body = new PlayerBody();
  readonly puffs: Puffs;
  readonly guide: Guide;
  readonly playerTag: NameTag;
  readonly bubble: Bubble;
  readonly clock = new THREE.Clock();
  pet: Pet | null = null;
  world: World | null = null;
  npcs: Npc[] = [];
  interactables: Interactable[] = [];
  pickups: Pickup[] = [];
  mode: 'title' | 'play' = 'title';
  /** No walking while talking or in a class. */
  locked = false;
  maxSpeed = 6.2;
  goal: () => THREE.Vector3 | null = () => null;
  onFrame: (dt: number, time: number) => void = () => {};
  /** Lets a world (the Maker Lab) handle taps itself. Return true if handled. */
  tapOverride: ((ray: THREE.Raycaster) => boolean) | null = null;
  /** Taps checked in every world, such as tapping another player. */
  readonly tapHooks: ((ray: THREE.Raycaster) => boolean)[] = [];
  /** Who the speech bubble belongs to. */
  speaker: Npc | null = null;
  private tapTarget: THREE.Vector3 | null = null;
  private walkTo: Interactable | null = null;
  private inside = new Set<string>();
  private near: Interactable | null = null;
  private stepTimer = 0;
  private titleAngle = 0;
  private raycaster = new THREE.Raycaster();
  private ndc = new THREE.Vector2();
  private tmp = new THREE.Vector3();

  constructor(app: HTMLElement, readonly layer: HTMLElement, readonly isTouch: boolean) {
    const r = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance', preserveDrawingBuffer: false });
    r.setPixelRatio(Math.min(window.devicePixelRatio, 1.75));
    r.shadowMap.enabled = true;
    r.shadowMap.type = THREE.PCFShadowMap;
    r.outputColorSpace = THREE.SRGBColorSpace;
    app.appendChild(r.domElement);
    this.renderer = r;

    this.scene.add(this.hemi);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(1024, 1024);
    const sc = this.sun.shadow.camera;
    sc.left = -22; sc.right = 22; sc.top = 22; sc.bottom = -22; sc.near = 1; sc.far = 80;
    this.sun.shadow.bias = -0.0008;
    this.scene.add(this.sun, this.sun.target);
    this.scene.fog = new THREE.Fog(0xbfe6ff, 45, 110);

    this.player = new Avatar(DEFAULT_LOOK, { backpack: true });
    this.scene.add(this.player.group);
    this.playerTag = new NameTag(layer, '', 'me');
    this.bubble = new Bubble(layer, '');
    this.puffs = new Puffs(this.scene);
    this.guide = new Guide(this.scene);
    this.follow = new FollowCamera(this.camera, []);

    this.input = new Input(r.domElement, (x, y) => this.tap(x, y), (dx, dy) => this.follow.rotate(dx, dy), (d) => this.follow.zoom(d));
    if (isTouch) mountJoystick(layer, this.input);

    window.addEventListener('resize', () => this.fitView());
    this.fitView();
  }

  /** Portrait phones see less to the sides, so pull the camera back and widen the view. */
  fitView(): void {
    const w = window.innerWidth, h = window.innerHeight;
    this.camera.aspect = w / h;
    const portrait = this.camera.aspect < 1;
    this.camera.fov = portrait ? 62 : 50;
    this.follow.distance = portrait ? 17 : 13;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  }

  setWorld(world: World, at?: THREE.Vector3, yaw?: number): void {
    for (const n of this.npcs) n.dispose();
    this.npcs = [];
    this.interactables = [];
    for (const p of this.pickups) p.obj.removeFromParent();
    this.pickups = [];
    this.inside.clear();
    this.tapOverride = null;
    this.speaker = null;
    this.bubble.set(null);
    if (this.world) this.scene.remove(this.world.root);
    this.world = world;
    this.scene.add(world.root);
    (this.scene.background as THREE.Color | null) = new THREE.Color(world.sky);
    const fog = this.scene.fog as THREE.Fog;
    fog.color.set(world.sky);
    fog.near = world.fog[0];
    fog.far = world.fog[1];
    this.hemi.color.set(world.hemi[0]);
    this.hemi.groundColor.set(world.hemi[1]);
    this.hemi.intensity = world.hemi[2];
    this.sun.intensity = world.sun;
    this.follow.setOccluders(world.occluders);
    const p = at ?? world.spawn;
    this.body.place(p.x, p.z);
    this.body.facing = (yaw ?? world.spawnYaw) + Math.PI;
    this.follow.yaw = yaw ?? world.spawnYaw;
    this.follow.snap(this.body.pos);
    this.tapTarget = null;
    this.walkTo = null;
    if (this.pet) this.pet.group.position.set(p.x + 1, 0, p.z + 1);
  }

  addNpc(name: string, look: AvatarLook, extras: AvatarExtras, spot: THREE.Vector3, restYaw = 0): Npc {
    const npc = new Npc(this.layer, name, look, extras, spot, restYaw);
    this.scene.add(npc.avatar.group);
    this.npcs.push(npc);
    return npc;
  }

  setLook(look: AvatarLook, outfit: Outfit): void {
    this.player.setLook(look);
    this.player.setOutfit(outfit);
    const petId = outfit.pet;
    if (this.pet?.kind !== petId) {
      this.pet?.group.removeFromParent();
      this.pet = petId ? new Pet(petId) : null;
      if (this.pet) {
        this.pet.group.position.copy(this.body.pos).add(new THREE.Vector3(1, 0, 1));
        this.scene.add(this.pet.group);
      }
    }
  }

  private tap(x: number, y: number): void {
    if (this.mode !== 'play' || this.locked) return;
    this.ndc.set((x / window.innerWidth) * 2 - 1, -(y / window.innerHeight) * 2 + 1);
    this.raycaster.setFromCamera(this.ndc, this.camera);
    if (this.tapOverride?.(this.raycaster)) return;
    for (const hook of this.tapHooks) if (hook(this.raycaster)) return;
    for (const it of this.interactables) {
      if (!it.tapTarget || (it.enabled && !it.enabled())) continue;
      if (this.raycaster.intersectObject(it.tapTarget, true).length) {
        this.walkTo = it;
        this.tapTarget = it.pos.clone();
        return;
      }
    }
    if (!this.world) return;
    const hit = this.raycaster.intersectObjects(this.world.walkable, false)[0];
    if (hit) {
      this.tapTarget = hit.point.clone().setY(0);
      this.walkTo = null;
      this.puffs.emit(this.tapTarget.clone().setY(0.2), 6, 0x00e676, 1.2, 1);
      sfx.click();
    }
  }

  /** Screen position above a point in the world. */
  project(obj: THREE.Vector3, yOffset: number): { x: number; y: number; visible: boolean } {
    const v = this.tmp.copy(obj).setY(obj.y + yOffset).project(this.camera);
    return { x: (v.x * 0.5 + 0.5) * window.innerWidth, y: (-v.y * 0.5 + 0.5) * window.innerHeight, visible: v.z < 1 && Math.abs(v.x) < 1.1 && Math.abs(v.y) < 1.1 };
  }

  /** The closest usable thing within reach, for the action button. */
  nearest(): Interactable | null {
    return this.near;
  }

  useNearest(): void {
    this.near?.action();
  }

  teleport(x: number, z: number): void {
    this.body.place(x, z);
    this.tapTarget = null;
  }

  /** Takes a picture of the 3D view (used for photos and postcards). */
  capture(): HTMLCanvasElement {
    this.renderer.render(this.scene, this.camera);
    const src = this.renderer.domElement;
    const c = document.createElement('canvas');
    c.width = src.width;
    c.height = src.height;
    c.getContext('2d')!.drawImage(src, 0, 0);
    return c;
  }

  start(): void {
    const loop = () => {
      this.frame();
      requestAnimationFrame(loop);
    };
    loop();
  }

  private frame(): void {
    const dt = Math.min(this.clock.getDelta(), 0.05);
    const time = this.clock.elapsedTime;
    const body = this.body;
    const world = this.world;

    if (this.mode === 'title') {
      this.titleAngle += dt * 0.12;
      this.camera.position.set(body.pos.x + Math.sin(this.titleAngle) * 5.5, 2.6, body.pos.z + Math.cos(this.titleAngle) * 5.5);
      this.camera.lookAt(body.pos.x, 1.3, body.pos.z);
      this.player.group.position.copy(body.pos);
      this.player.group.rotation.y = 0;
      this.player.update(dt, 0, 0);
      this.playerTag.place(0, 0, false);
      for (const n of this.npcs) { n.update(dt, body.pos); n.tag.place(0, 0, false); }
    } else if (world) {
      const canMove = !this.locked;
      const { jump, interact } = this.input.consume();
      this.follow.rotate(this.input.turnKeys() * dt * 2);
      const ax = canMove ? this.input.axes() : new THREE.Vector2();
      const { forward, right } = this.follow.groundAxes();
      const wish = new THREE.Vector3().addScaledVector(right, ax.x).addScaledVector(forward, ax.y);
      if (wish.lengthSq() > 0.01) { this.tapTarget = null; this.walkTo = null; }
      else if (this.tapTarget && canMove) {
        const to = this.tapTarget.clone().sub(body.pos).setY(0);
        if (to.length() < (this.walkTo ? Math.min(1.6, this.walkTo.radius * 0.7) : 0.35)) this.tapTarget = null;
        else wish.copy(to.normalize());
      }
      const before = body.pos.clone();
      const ev = body.step(dt, canMove ? wish : new THREE.Vector3(), jump && canMove, this.maxSpeed, world.colliders);
      if (this.tapTarget && before.distanceTo(body.pos) < this.maxSpeed * dt * 0.1) { this.tapTarget = null; this.walkTo = null; }
      if (ev.jumped) { sfx.jump(); this.player.squash(); }
      if (ev.landed > 6) { sfx.land(); this.player.squash(); this.puffs.emit(body.pos.clone().setY(body.pos.y + 0.1), 8, 0xffffff, 2, 0.8); }

      this.stepTimer -= dt * body.speed;
      if (body.speed > 0.3 && body.grounded && this.stepTimer <= 0) {
        this.stepTimer = 0.32;
        sfx.step();
        if (Math.random() < 0.5) this.puffs.emit(body.pos.clone().setY(body.pos.y + 0.1), 1, 0xf5f5f5, 0.6, 0.6);
      }

      this.player.group.position.copy(body.pos);
      this.player.group.rotation.y = body.facing;
      this.player.update(dt, body.speed, body.grounded ? 0 : 0.5);
      this.follow.update(body.pos, dt);
      this.pet?.update(dt, body.pos, body.facing);

      for (const n of this.npcs) n.update(dt, body.pos);

      // Interactables: nearest one in reach drives the action button; auto ones trigger on entry.
      this.near = null;
      let best = Infinity;
      for (const it of this.interactables) {
        if (it.enabled && !it.enabled()) continue;
        const d = Math.hypot(body.pos.x - it.pos.x, body.pos.z - it.pos.z);
        const within = d < it.radius;
        if (it.auto) {
          if (within && !this.inside.has(it.id) && canMove) { this.inside.add(it.id); it.action(); }
          else if (!within) this.inside.delete(it.id);
          continue;
        }
        if (within && d < best) { best = d; this.near = it; }
      }
      if (canMove && this.walkTo && this.near === this.walkTo) { const it = this.walkTo; this.walkTo = null; this.tapTarget = null; it.action(); }
      else if (canMove && interact && this.near) this.near.action();
      else if (interact && this.speaker) this.bubble.el.querySelector<HTMLButtonElement>('.bubble-next')?.click();

      for (const p of this.pickups) {
        if (!p.obj.visible) continue;
        const star = p.obj.getObjectByName('star');
        if (star) { star.rotation.y += dt * 2.5; star.position.y = Math.sin(time * 3 + p.pos.x) * 0.15; }
        if (canMove && Math.hypot(body.pos.x - p.pos.x, body.pos.z - p.pos.z) < 1.4 && Math.abs(body.pos.y - (p.pos.y - 0.9)) < 1.6) p.onCollect();
      }

      this.guide.update(dt, body.pos, this.goal());

      const pp = this.project(this.player.group.position, 2.6);
      this.playerTag.place(pp.x, pp.y, pp.visible && !this.locked);
      for (const n of this.npcs) {
        const tp = this.project(n.avatar.group.position, 2.9);
        const talking = this.speaker === n && this.bubble.visible;
        n.tag.place(tp.x, tp.y, tp.visible && n.avatar.group.position.distanceTo(body.pos) < 22 && !talking && !this.locked);
        if (talking) this.bubble.place(tp.x, tp.y, tp.visible);
      }
    }

    if (world) {
      this.sun.position.set(body.pos.x + 12, 25, body.pos.z + 10);
      this.sun.target.position.set(body.pos.x, 0, body.pos.z);
      world.update(dt, time);
    }
    this.onFrame(dt, time);
    this.puffs.update(dt);
    this.renderer.render(this.scene, this.camera);
  }
}
