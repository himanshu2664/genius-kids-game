import * as THREE from 'three';
import { itemById } from '../data/shop';
import type { Decor } from '../data/types';
import { box, type Box } from './colliders';
import { toon, toonUnique } from './materials';
import { makePad, makeTextPlane, mesh } from './props';
import type { World } from './types';

export interface Home extends World {
  slots: THREE.Vector3[];
  setDecor(decor: Decor): void;
  /** Glowing pads on empty slots while decorating. */
  showSlots(on: boolean): void;
}

/** Builds a piece of room furniture from the School Shop. */
export function makeDecor(id: string): THREE.Group {
  const g = new THREE.Group();
  const color = itemById(id)?.color ?? '#ffffff';
  const add = (geo: THREE.BufferGeometry, c: THREE.ColorRepresentation, x: number, y: number, z: number) => g.add(mesh(geo, toon(c), x, y, z));
  switch (id) {
    case 'decor-plant':
      add(new THREE.CylinderGeometry(0.35, 0.28, 0.6, 10), 0xff8a65, 0, 0.3, 0);
      for (let i = 0; i < 5; i++) add(new THREE.SphereGeometry(0.32, 8, 6), i % 2 ? 0x43a047 : 0x66bb6a, Math.cos(i) * 0.25, 0.9 + (i % 3) * 0.2, Math.sin(i) * 0.25);
      break;
    case 'decor-rug': {
      ['#ef5350', '#ffca28', '#66bb6a', '#42a5f5', '#ab47bc'].forEach((c, i) => {
        const ring = mesh(new THREE.CylinderGeometry(1.3 - i * 0.24, 1.3 - i * 0.24, 0.03, 24), toon(c), 0, 0.02 + i * 0.005, 0, false, true);
        g.add(ring);
      });
      break;
    }
    case 'decor-lamp':
      add(new THREE.CylinderGeometry(0.3, 0.35, 0.12, 12), 0x5c6bc0, 0, 0.06, 0);
      add(new THREE.CylinderGeometry(0.04, 0.04, 1.3, 6), 0x9fa8da, 0, 0.7, 0);
      g.add(mesh(new THREE.SphereGeometry(0.35, 14, 10), toon(color, { emissive: 0xfff59d }), 0, 1.5, 0));
      break;
    case 'decor-poster': {
      add(new THREE.BoxGeometry(1.4, 1.8, 0.1), 0x3949ab, 0, 1.3, 0);
      const planet = mesh(new THREE.CircleGeometry(0.35, 16), toon(0xff7043), 0, 1.4, 0.06, false, false);
      const ring = mesh(new THREE.RingGeometry(0.45, 0.55, 20), toon(0xffca28), 0, 1.4, 0.07, false, false);
      ring.rotation.z = 0.4;
      g.add(planet, ring);
      add(new THREE.BoxGeometry(0.1, 0.6, 0.1), 0x5d4037, -0.5, 0.3, 0);
      add(new THREE.BoxGeometry(0.1, 0.6, 0.1), 0x5d4037, 0.5, 0.3, 0);
      break;
    }
    case 'decor-fishtank': {
      add(new THREE.BoxGeometry(1.4, 0.5, 0.8), 0x795548, 0, 0.25, 0);
      const glass = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.9, 0.7), new THREE.MeshToonMaterial({ color: 0x4fc3f7, transparent: true, opacity: 0.45 }));
      glass.position.y = 0.95;
      g.add(glass);
      for (const [x, c] of [[-0.3, 0xff7043], [0.25, 0xffeb3b]] as const) add(new THREE.SphereGeometry(0.1, 8, 6), c, x, 1, 0);
      break;
    }
    case 'decor-trophy':
      add(new THREE.BoxGeometry(0.6, 0.6, 0.6), 0xeceff1, 0, 0.3, 0);
      add(new THREE.CylinderGeometry(0.28, 0.12, 0.5, 12), color, 0, 0.95, 0);
      add(new THREE.CylinderGeometry(0.15, 0.2, 0.15, 10), color, 0, 0.67, 0);
      break;
    case 'decor-beanbag': {
      const bag = mesh(new THREE.SphereGeometry(0.7, 14, 10), toon(color), 0, 0.45, 0);
      bag.scale.set(1, 0.65, 1);
      g.add(bag);
      break;
    }
    case 'sports-medal':
      add(new THREE.BoxGeometry(0.5, 1, 0.3), 0x8d6e63, 0, 0.5, 0);
      g.add(mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.06, 16), toon(color), 0, 1.25, 0).rotateX(Math.PI / 2));
      add(new THREE.BoxGeometry(0.12, 0.35, 0.02), 0xe53935, 0, 1.6, 0);
      break;
    default:
      add(new THREE.BoxGeometry(0.6, 0.6, 0.6), color, 0, 0.3, 0);
  }
  return g;
}

/** The child's own room: bed, desk, window and six spots to decorate. */
export function buildHome(): Home {
  const root = new THREE.Group();
  const colliders: Box[] = [];
  const occluders: THREE.Mesh[] = [];
  const W = 12, D = 10;

  const floor = mesh(new THREE.BoxGeometry(W, 0.1, D), toon(0xd7a46a), 0, -0.05, 0, false, true);
  root.add(floor);
  for (let x = -W / 2 + 1; x < W / 2; x += 2) root.add(mesh(new THREE.BoxGeometry(0.04, 0.01, D), toon(0xc4915a), x, 0.01, 0, false, true));
  const outside = mesh(new THREE.CircleGeometry(60, 24), toon(0x7ccf5b), 0, -0.1, 0, false, true);
  outside.rotation.x = -Math.PI / 2;
  root.add(outside);

  const wall = (w: number, d: number, x: number, z: number, color: number) => {
    const m = mesh(new THREE.BoxGeometry(w, 3.2, d), toonUnique(color), x, 1.6, z);
    root.add(m);
    occluders.push(m);
    colliders.push(box(x, z, w, d));
  };
  wall(W, 0.3, 0, -D / 2, 0xb39ddb);
  wall(0.3, D, -W / 2, 0, 0x9fa8da);
  wall(0.3, D, W / 2, 0, 0x9fa8da);
  // Front: a low wall with a door gap, so the camera can see in.
  for (const x of [-3.75, 3.75]) {
    const m = mesh(new THREE.BoxGeometry(4.5, 0.8, 0.3), toon(0x9fa8da), x, 0.4, D / 2);
    root.add(m);
    colliders.push(box(x, D / 2, 4.5, 0.3));
  }
  const door = mesh(new THREE.BoxGeometry(2.2, 0.08, 1.4), toon(0x5c6bc0, { emissive: 0x1a237e }), 0, 0.02, D / 2 + 0.7, false, false);
  root.add(door);

  // Bed, desk, window, bookshelf.
  root.add(mesh(new THREE.BoxGeometry(2.4, 0.5, 3.4), toon(0x5c6bc0), -4.5, 0.25, -3));
  root.add(mesh(new THREE.BoxGeometry(2.2, 0.2, 2.6), toon(0xffffff), -4.5, 0.6, -2.7));
  root.add(mesh(new THREE.BoxGeometry(1.2, 0.3, 0.6), toon(0xffcdd2), -4.5, 0.8, -4.1));
  colliders.push(box(-4.5, -3, 2.4, 3.4, 0.5));
  root.add(mesh(new THREE.BoxGeometry(2.4, 0.9, 1), toon(0xa1683a), 3.8, 0.45, -4.2));
  root.add(mesh(new THREE.BoxGeometry(0.6, 0.5, 0.4), toon(0x37474f), 3.8, 1.15, -4.4));
  colliders.push(box(3.8, -4.2, 2.4, 1));
  const win = mesh(new THREE.BoxGeometry(2.4, 1.4, 0.05), toon(0xb3e5fc, { emissive: 0x335566 }), 0, 1.9, -D / 2 + 0.17, false, false);
  root.add(win);
  const sign = makeTextPlane('MY ROOM', 2.4, 0.5, '#5c6bc0', '#ffffff');
  sign.position.set(0, 2.9, -D / 2 + 0.17);
  root.add(sign);

  const slots = [
    new THREE.Vector3(-3.5, 0, 1.5), new THREE.Vector3(0, 0, -2.5), new THREE.Vector3(3.5, 0, 1.5),
    new THREE.Vector3(-1.5, 0, 0.5), new THREE.Vector3(1.8, 0, -1.2), new THREE.Vector3(4.6, 0, -1.5),
  ];
  const pads = slots.map((p) => {
    const pad = makePad(0xffca28, 0.9);
    pad.position.set(p.x, 0.03, p.z);
    root.add(pad);
    return pad;
  });
  const placed = new THREE.Group();
  root.add(placed);
  let decorColliders: Box[] = [];

  const home: Home = {
    id: 'home',
    root,
    colliders,
    occluders,
    walkable: [floor],
    spawn: new THREE.Vector3(0, 0, 3.6),
    spawnYaw: 0,
    sky: 0xffe0b2,
    fog: [30, 80],
    hemi: [0xfff8e1, 0xd7a46a, 1.5],
    sun: 1.6,
    spots: { door: new THREE.Vector3(0, 0, D / 2 + 0.6) },
    slots,
    setDecor(decor) {
      placed.clear();
      for (const c of decorColliders) colliders.splice(colliders.indexOf(c), 1);
      decorColliders = [];
      slots.forEach((p, i) => {
        const id = decor[String(i)];
        pads[i].visible = !id;
        if (!id) return;
        const d = makeDecor(id);
        d.position.copy(p);
        placed.add(d);
        if (id !== 'decor-rug') {
          const c = box(p.x, p.z, 0.9, 0.9);
          decorColliders.push(c);
          colliders.push(c);
        }
      });
    },
    showSlots(on) {
      pads.forEach((pad, i) => (pad.visible = on || !placed.children.some((c) => c.position.equals(slots[i]))));
    },
    update(_dt, time) {
      for (const pad of pads) (pad.material as THREE.MeshBasicMaterial).opacity = 0.45 + Math.sin(time * 4) * 0.3;
    },
  };
  return home;
}
