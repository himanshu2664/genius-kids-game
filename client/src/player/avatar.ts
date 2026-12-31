import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import type { AvatarLook } from '../core/save';
import { toon } from '../world/materials';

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
  private time = Math.random() * 10;

  constructor(look: AvatarLook, extras: AvatarExtras = {}) {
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
    if (extras.backpack) add(this.body, new RoundedBoxGeometry(0.6, 0.6, 0.26, 2, 0.08), 0xffca28, 0, 1.15, -0.32);

    // Soft blob shadow under the feet, so kids can judge jumps.
    const blob = new THREE.Mesh(new THREE.CircleGeometry(0.5, 16), new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.18, depthWrite: false }));
    blob.rotation.x = -Math.PI / 2;
    blob.position.y = 0.02;
    blob.name = 'blob';
    g.add(blob);

    g.scale.setScalar(extras.scale ?? 1);
  }

  setLook(look: AvatarLook): void {
    for (const key of Object.keys(this.parts) as (keyof AvatarLook)[]) {
      for (const m of this.parts[key]) m.material = toon(look[key]);
    }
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

    if (this.waveT > 0) {
      this.waveT -= dt;
      this.armR.rotation.x = -2.8;
      this.armR.rotation.z = 0.4 + Math.sin(this.time * 14) * 0.35;
    }

    const bob = speed > 0.05 && !air ? Math.abs(Math.sin(this.phase)) * 0.08 : Math.sin(this.time * 2.2) * 0.015;
    this.body.position.y = bob;
    this.head.rotation.z = speed > 0.05 ? Math.sin(this.phase) * 0.05 : Math.sin(this.time * 1.3) * 0.03;

    if (this.squashT > 0) this.squashT = Math.max(0, this.squashT - dt * 4);
    const sq = Math.sin(this.squashT * Math.PI) * 0.22;
    this.body.scale.set(1 + sq * 0.6, 1 - sq, 1 + sq * 0.6);

    const blob = this.group.getObjectByName('blob') as THREE.Mesh;
    blob.position.y = 0.02 - height / this.group.scale.y;
    blob.scale.setScalar(Math.max(0.4, 1 - height * 0.3));
  }
}
