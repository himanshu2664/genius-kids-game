import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import type { AvatarLook } from '../core/save';
import { itemById } from '../data/shop';
import type { Outfit } from '../data/types';
import { toon } from '../worlds/materials';

export type Emote = 'wave' | 'cheer' | 'dance' | 'spin';

export interface AvatarExtras {
  bun?: boolean;
  glasses?: boolean;
  backpack?: boolean;
  scale?: number;
}

/** A blocky, toy-like character with a walk cycle, idle bob and squash-and-stretch jumps. */
export class Avatar {
  readonly group = new THREE.Group();
  private body = new THREE.Group();
  private head = new THREE.Group();
  private armL = new THREE.Group();
  private armR = new THREE.Group();
  private legL = new THREE.Group();
  private legR = new THREE.Group();
  private parts: Record<keyof AvatarLook, THREE.Mesh[]> = { skin: [], hair: [], shirt: [], pants: [] };
  private phase = 0;
  private squashT = 0;
  private waveT = 0;
  private emoteT = 0;
  private emoteKind: Emote | null = null;
  private time = Math.random() * 10;
  private look: AvatarLook;
  private gear = new THREE.Group();
  private headGear = new THREE.Group();
  private defaultPack: THREE.Mesh | null = null;

  constructor(look: AvatarLook, extras: AvatarExtras = {}) {
    this.look = { ...look };
    const g = this.group;
    g.add(this.body);
    const add = (parent: THREE.Object3D, geo: THREE.BufferGeometry, part: keyof AvatarLook | number, x: number, y: number, z: number) => {
      const m = new THREE.Mesh(geo, toon(typeof part === 'number' ? part : look[part]));
      m.position.set(x, y, z);
      m.castShadow = true;
      parent.add(m);
      if (typeof part !== 'number') this.parts[part].push(m);
      return m;
    };

    // Legs pivot at the hips.
    const legGeo = new RoundedBoxGeometry(0.32, 0.7, 0.34, 2, 0.08);
    for (const [leg, x] of [[this.legL, -0.18], [this.legR, 0.18]] as const) {
      leg.position.set(x, 0.75, 0);
      add(leg, legGeo, 'pants', 0, -0.35, 0);
      add(leg, new RoundedBoxGeometry(0.34, 0.14, 0.44, 2, 0.05), 0x37474f, 0, -0.68, 0.05);
      this.body.add(leg);
    }

    // Torso.
    add(this.body, new RoundedBoxGeometry(0.78, 0.78, 0.44, 3, 0.12), 'shirt', 0, 1.13, 0);

    // Arms pivot at the shoulders.
    const armGeo = new RoundedBoxGeometry(0.24, 0.66, 0.26, 2, 0.08);
    for (const [arm, x] of [[this.armL, -0.52], [this.armR, 0.52]] as const) {
      arm.position.set(x, 1.45, 0);
      add(arm, armGeo, 'shirt', 0, -0.26, 0);
      add(arm, new THREE.SphereGeometry(0.13, 10, 8), 'skin', 0, -0.62, 0);
      this.body.add(arm);
    }

    // Head with a friendly face.
    this.head.position.set(0, 1.55, 0);
    this.body.add(this.head);
    add(this.head, new RoundedBoxGeometry(0.72, 0.68, 0.66, 3, 0.18), 'skin', 0, 0.36, 0);
    const eyeGeo = new THREE.SphereGeometry(0.075, 10, 8);
    for (const x of [-0.15, 0.15]) {
      add(this.head, eyeGeo, 0x263238, x, 0.42, 0.33);
      add(this.head, new THREE.SphereGeometry(0.025, 6, 6), 0xffffff, x + 0.025, 0.45, 0.4);
    }
    const smile = new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.022, 6, 12, Math.PI), toon(0x6d2f2f));
    smile.rotation.z = Math.PI;
    smile.position.set(0, 0.27, 0.335);
    this.head.add(smile);
    for (const x of [-0.24, 0.24]) add(this.head, new THREE.CircleGeometry(0.06, 10), 0xff8a80, x, 0.3, 0.335);
    add(this.head, new RoundedBoxGeometry(0.78, 0.22, 0.72, 2, 0.1), 'hair', 0, 0.72, -0.02);
    add(this.head, new RoundedBoxGeometry(0.78, 0.45, 0.2, 2, 0.08), 'hair', 0, 0.52, -0.3);
    if (extras.bun) add(this.head, new THREE.SphereGeometry(0.2, 10, 8), 'hair', 0, 0.9, -0.2);
    if (extras.glasses) {
      for (const x of [-0.15, 0.15]) {
        const ring = new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.018, 6, 16), toon(0x4e342e));
        ring.position.set(x, 0.42, 0.35);
        this.head.add(ring);
      }
    }
    if (extras.backpack) this.defaultPack = add(this.body, new RoundedBoxGeometry(0.6, 0.6, 0.26, 2, 0.08), 0xffca28, 0, 1.15, -0.32);
    this.body.add(this.gear);
    this.head.add(this.headGear);

    // Soft blob shadow under the feet, so kids can judge jumps.
    const blob = new THREE.Mesh(new THREE.CircleGeometry(0.5, 16), new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.18, depthWrite: false }));
    blob.rotation.x = -Math.PI / 2;
    blob.position.y = 0.02;
    blob.name = 'blob';
    g.add(blob);

    g.scale.setScalar(extras.scale ?? 1);
  }

  setLook(look: AvatarLook, shirtOverride?: string | null): void {
    this.look = { ...look };
    for (const key of Object.keys(this.parts) as (keyof AvatarLook)[]) {
      const color = key === 'shirt' && shirtOverride ? shirtOverride : look[key];
      for (const m of this.parts[key]) m.material = toon(color);
    }
  }

  /** Puts on hats, bags and shirts from the School Shop. */
  setOutfit(outfit: Outfit): void {
    this.gear.clear();
    this.headGear.clear();
    const shirt = outfit.shirt ? itemById(outfit.shirt) : undefined;
    this.setLook(this.look, shirt?.color ?? null);
    if (shirt?.id === 'shirt-star') this.gear.add(part(new THREE.CircleGeometry(0.16, 5), 0xfff59d, 0, 1.2, 0.225));
    if (shirt?.id === 'friend-scarf') {
      const scarf = part(new THREE.TorusGeometry(0.3, 0.09, 6, 16), 0x26c6da, 0, 1.5, 0);
      scarf.rotation.x = Math.PI / 2;
      this.gear.add(scarf, part(new THREE.BoxGeometry(0.14, 0.4, 0.08), 0x26c6da, 0.15, 1.3, 0.24));
    }
    if (this.defaultPack) this.defaultPack.visible = !outfit.backpack;
    if (outfit.backpack) {
      const item = itemById(outfit.backpack);
      const pack = part(new RoundedBoxGeometry(0.6, 0.62, 0.28, 2, 0.08), item?.color ?? 0xffca28, 0, 1.15, -0.33);
      this.gear.add(pack);
      if (outfit.backpack === 'bag-rocket') {
        const fin = part(new THREE.ConeGeometry(0.18, 0.4, 8), 0xef5350, 0, 1.6, -0.33);
        const flame = part(new THREE.ConeGeometry(0.12, 0.3, 8), 0xffb300, 0, 0.7, -0.33);
        flame.rotation.x = Math.PI;
        this.gear.add(fin, flame);
      }
    }
    if (outfit.hat) this.headGear.add(makeHat(outfit.hat));
  }

  /** Plays a short move: wave, cheer, dance or spin. */
  emote(kind: Emote): void {
    if (kind === 'wave') return this.wave();
    this.emoteKind = kind;
    this.emoteT = kind === 'dance' ? 2.4 : kind === 'spin' ? 1 : 1.4;
  }

  /** Bounce when landing or celebrating. */
  squash(): void {
    this.squashT = 1;
  }

  wave(): void {
    this.waveT = 1.6;
  }

  /** speed: 0 = standing, 1 = full run. height: how far above the ground the feet are. */
  update(dt: number, speed: number, height = 0): void {
    this.time += dt;
    this.phase += dt * (4 + speed * 8) * (speed > 0.05 ? 1 : 0);
    const swing = Math.sin(this.phase) * 0.8 * Math.min(1, speed * 1.4);
    const air = height > 0.05;
    this.legL.rotation.x = air ? -0.5 : swing;
    this.legR.rotation.x = air ? 0.3 : -swing;
    this.armL.rotation.x = air ? -2.6 : -swing * 0.9;
    this.armR.rotation.x = air ? -2.6 : swing * 0.9;
    this.armL.rotation.z = air ? -0.3 : 0;
    this.armR.rotation.z = air ? 0.3 : 0;

    if (this.emoteT > 0 && this.emoteKind) {
      this.emoteT -= dt;
      const e = this.emoteT;
      if (this.emoteKind === 'cheer') {
        this.armL.rotation.x = this.armR.rotation.x = -2.9;
        this.armL.rotation.z = -0.5 + Math.sin(this.time * 12) * 0.2;
        this.armR.rotation.z = 0.5 - Math.sin(this.time * 12) * 0.2;
        this.body.position.y = Math.abs(Math.sin(e * 7)) * 0.35;
      } else if (this.emoteKind === 'dance') {
        this.body.rotation.y = Math.sin(this.time * 8) * 0.5;
        this.armL.rotation.x = -1.5 + Math.sin(this.time * 8) * 1;
        this.armR.rotation.x = -1.5 - Math.sin(this.time * 8) * 1;
        this.legL.rotation.x = Math.max(0, Math.sin(this.time * 8)) * 0.6;
        this.legR.rotation.x = Math.max(0, -Math.sin(this.time * 8)) * 0.6;
      } else if (this.emoteKind === 'spin') {
        this.body.rotation.y = (1 - e) * Math.PI * 2;
        this.armL.rotation.z = -1.3;
        this.armR.rotation.z = 1.3;
      }
      if (this.emoteT <= 0) { this.emoteKind = null; this.body.rotation.y = 0; }
    }

    if (this.waveT > 0) {
      this.waveT -= dt;
      this.armR.rotation.x = -2.8;
      this.armR.rotation.z = 0.4 + Math.sin(this.time * 14) * 0.35;
    }

    const bob = speed > 0.05 && !air ? Math.abs(Math.sin(this.phase)) * 0.08 : Math.sin(this.time * 2.2) * 0.015;
    if (!(this.emoteKind === 'cheer' && this.emoteT > 0)) this.body.position.y = bob;
    this.head.rotation.z = speed > 0.05 ? Math.sin(this.phase) * 0.05 : Math.sin(this.time * 1.3) * 0.03;

    if (this.squashT > 0) this.squashT = Math.max(0, this.squashT - dt * 4);
    const sq = Math.sin(this.squashT * Math.PI) * 0.22;
    this.body.scale.set(1 + sq * 0.6, 1 - sq, 1 + sq * 0.6);

    const blob = this.group.getObjectByName('blob') as THREE.Mesh;
    blob.position.y = 0.02 - height / this.group.scale.y;
    blob.scale.setScalar(Math.max(0.4, 1 - height * 0.3));
  }
}

function part(geo: THREE.BufferGeometry, color: THREE.ColorRepresentation, x: number, y: number, z: number): THREE.Mesh {
  const m = new THREE.Mesh(geo, toon(color));
  m.position.set(x, y, z);
  m.castShadow = true;
  return m;
}

/** Hats are built from simple shapes, sitting on top of the head (head origin is at the neck). */
function makeHat(id: string): THREE.Group {
  const g = new THREE.Group();
  const color = itemById(id)?.color ?? '#ffffff';
  if (id.startsWith('cap-')) {
    g.add(part(new THREE.SphereGeometry(0.4, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), color, 0, 0.78, 0));
    g.add(part(new THREE.BoxGeometry(0.5, 0.05, 0.35), color, 0, 0.8, 0.38));
  } else if (id === 'flower-crown') {
    const ring = part(new THREE.TorusGeometry(0.38, 0.05, 6, 20), 0x66bb6a, 0, 0.86, 0);
    ring.rotation.x = Math.PI / 2;
    g.add(ring);
    const colors = [0xf48fb1, 0xffeb3b, 0xffffff, 0xce93d8];
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      g.add(part(new THREE.SphereGeometry(0.08, 6, 5), colors[i % 4], Math.cos(a) * 0.38, 0.9, Math.sin(a) * 0.38));
    }
  } else if (id === 'wizard-hat') {
    g.add(part(new THREE.CylinderGeometry(0.55, 0.55, 0.05, 16), color, 0, 0.82, 0));
    const cone = part(new THREE.ConeGeometry(0.36, 0.9, 16), color, 0, 1.28, 0);
    cone.rotation.z = 0.15;
    g.add(cone, part(new THREE.SphereGeometry(0.06, 6, 5), 0xffd54f, 0.08, 1.05, 0.33));
  } else if (id === 'crown') {
    g.add(part(new THREE.CylinderGeometry(0.34, 0.34, 0.22, 12, 1, true), color, 0, 0.92, 0));
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      g.add(part(new THREE.ConeGeometry(0.07, 0.2, 4), color, Math.cos(a) * 0.32, 1.12, Math.sin(a) * 0.32));
    }
    g.add(part(new THREE.SphereGeometry(0.06, 6, 5), 0xe53935, 0, 0.95, 0.35));
  } else if (id === 'space-helmet') {
    const glass = new THREE.Mesh(new THREE.SphereGeometry(0.62, 16, 12), new THREE.MeshToonMaterial({ color: 0xb3e5fc, transparent: true, opacity: 0.35 }));
    glass.position.y = 0.38;
    g.add(glass);
    const rim = part(new THREE.TorusGeometry(0.5, 0.07, 6, 20), color, 0, -0.05, 0);
    rim.rotation.x = Math.PI / 2;
    g.add(rim);
  }
  return g;
}

/** A small pet that trots after its owner. */
export class Pet {
  readonly group = new THREE.Group();
  private hop = 0;
  private body = new THREE.Group();

  constructor(readonly kind: string) {
    const color = itemById(kind)?.color ?? '#ffffff';
    const g = this.body;
    this.group.add(g);
    g.add(part(new RoundedBoxGeometry(0.5, 0.34, 0.7, 2, 0.1), color, 0, 0.35, 0));
    const head = part(new RoundedBoxGeometry(0.42, 0.38, 0.38, 2, 0.1), color, 0, 0.62, 0.36);
    g.add(head);
    for (const x of [-0.09, 0.09]) g.add(part(new THREE.SphereGeometry(0.04, 6, 5), 0x263238, x, 0.67, 0.56));
    for (const [x, z] of [[-0.16, 0.22], [0.16, 0.22], [-0.16, -0.22], [0.16, -0.22]]) g.add(part(new THREE.BoxGeometry(0.12, 0.2, 0.12), color, x, 0.1, z));
    if (kind === 'pet-bunny') {
      for (const x of [-0.1, 0.1]) g.add(part(new THREE.BoxGeometry(0.09, 0.36, 0.06), 0xffffff, x, 0.96, 0.32));
    } else if (kind === 'pet-kitten') {
      for (const x of [-0.13, 0.13]) g.add(part(new THREE.ConeGeometry(0.08, 0.16, 4), color, x, 0.86, 0.34));
      const tail = part(new THREE.CylinderGeometry(0.04, 0.04, 0.45), color, 0, 0.6, -0.42);
      tail.rotation.x = -0.6;
      g.add(tail);
    } else if (kind === 'pet-dino') {
      for (let i = 0; i < 4; i++) g.add(part(new THREE.ConeGeometry(0.07, 0.18, 4), 0x2e7d32, 0, 0.58 - i * 0.02, 0.15 - i * 0.18));
      const tail = part(new THREE.ConeGeometry(0.12, 0.5, 6), color, 0, 0.35, -0.55);
      tail.rotation.x = -Math.PI / 2;
      g.add(tail);
    } else {
      for (const x of [-0.2, 0.2]) g.add(part(new THREE.BoxGeometry(0.08, 0.22, 0.14), 0x8d6e63, x, 0.6, 0.36));
      g.add(part(new THREE.SphereGeometry(0.06, 6, 5), 0x263238, 0, 0.6, 0.56));
    }
    this.group.scale.setScalar(0.9);
  }

  /** Follows a point behind and beside the owner. */
  update(dt: number, owner: THREE.Vector3, facing: number): void {
    const target = new THREE.Vector3(owner.x - Math.sin(facing) * 1.3 + Math.cos(facing) * 0.9, 0, owner.z - Math.cos(facing) * 1.3 - Math.sin(facing) * 0.9);
    const to = target.sub(this.group.position).setY(0);
    const d = to.length();
    const moving = d > 0.3;
    if (d > 12) this.group.position.set(owner.x, 0, owner.z);
    else if (moving) this.group.position.addScaledVector(to.normalize(), Math.min(d, dt * (2 + d * 2.5)));
    if (moving) this.group.rotation.y = Math.atan2(to.x, to.z);
    this.hop += dt * (moving ? 12 : 3);
    this.body.position.y = moving ? Math.abs(Math.sin(this.hop)) * 0.15 : Math.sin(this.hop) * 0.02;
    this.group.position.y = owner.y;
  }
}
