import * as THREE from 'three';
import { box, type Box } from './colliders';
import { toon } from './materials';
import { makePortal, makeTextPlane, mesh, spinPortal } from './props';
import type { World } from './types';

export const RACE_START_Z = 26;
export const RACE_FINISH_Z = -30;

/** The Sports Field: an obstacle lane with hurdles and steps, from the start line to the finish arch. */
export function buildSports(): World {
  const root = new THREE.Group();
  const colliders: Box[] = [];
  const grass = mesh(new THREE.CircleGeometry(80, 40), toon(0x7ccf5b), 0, 0, 0, false, true);
  grass.rotation.x = -Math.PI / 2;
  root.add(grass);
  const lane = mesh(new THREE.BoxGeometry(5, 0.04, 62), toon(0xe57373), 0, 0.02, -2, false, true);
  root.add(lane);
  for (const x of [-1.25, 1.25]) root.add(mesh(new THREE.BoxGeometry(0.08, 0.05, 62), toon(0xffffff), x, 0.04, -2, false, false));

  // Lane fences keep runners on the course, so hurdles must be jumped.
  for (const x of [-2.7, 2.7]) {
    root.add(mesh(new THREE.BoxGeometry(0.2, 0.9, 58), toon(0xffffff), x, 0.45, -2));
    colliders.push(box(x, -2, 0.4, 58));
  }
  colliders.push(box(0, -33.5, 6, 1));

  // Hurdles and steps along the lane.
  const obstacles: [number, 'hurdle' | 'step'][] = [[18, 'hurdle'], [10, 'hurdle'], [2, 'step'], [-6, 'hurdle'], [-13, 'step'], [-20, 'hurdle'], [-25, 'hurdle']];
  for (const [z, kind] of obstacles) {
    if (kind === 'hurdle') {
      root.add(mesh(new THREE.BoxGeometry(5, 0.15, 0.3), toon(0xffffff), 0, 0.55, z));
      for (const x of [-2.3, 2.3]) root.add(mesh(new THREE.BoxGeometry(0.12, 0.6, 0.12), toon(0x455a64), x, 0.3, z));
      colliders.push(box(0, z, 5, 0.3, 0.62));
    } else {
      root.add(mesh(new THREE.BoxGeometry(5, 0.9, 2.5), toon(0x64b5f6), 0, 0.45, z));
      colliders.push(box(0, z, 5, 2.5, 0.9));
    }
  }

  const startLine = mesh(new THREE.BoxGeometry(5, 0.06, 0.3), toon(0xffffff), 0, 0.05, RACE_START_Z - 1, false, false);
  root.add(startLine);
  const arch = new THREE.Group();
  arch.add(mesh(new THREE.BoxGeometry(0.4, 4, 0.4), toon(0xffca28), -2.9, 2, 0), mesh(new THREE.BoxGeometry(0.4, 4, 0.4), toon(0xffca28), 2.9, 2, 0));
  const finishSign = makeTextPlane('FINISH', 6.2, 0.9, '#ff7043', '#ffffff');
  finishSign.position.set(0, 4.2, 0);
  arch.add(finishSign);
  const back = finishSign.clone();
  back.rotation.y = Math.PI;
  arch.add(back);
  arch.position.z = RACE_FINISH_Z;
  root.add(arch);
  const finishLine = mesh(new THREE.BoxGeometry(5, 0.06, 0.6), toon(0x212121), 0, 0.05, RACE_FINISH_Z, false, false);
  root.add(finishLine);

  // Stands with a cheering crowd of coloured blocks.
  for (const side of [-1, 1]) {
    for (let row = 0; row < 3; row++) {
      root.add(mesh(new THREE.BoxGeometry(2, 0.6 + row * 0.6, 40), toon(0x90a4ae), side * (9 + row * 2), 0.3 + row * 0.3, -2));
      for (let k = 0; k < 14; k++) root.add(mesh(new THREE.BoxGeometry(0.6, 0.8, 0.6), toon([0xef5350, 0x42a5f5, 0xffca28, 0x66bb6a][(k + row) % 4]), side * (9 + row * 2), 1 + row * 0.6, -20 + k * 3));
    }
    colliders.push(box(side * 11, -2, 6.5, 40));
  }
  for (let i = 0; i < 12; i++) root.add(mesh(new THREE.ConeGeometry(0.3, 0.7, 8), toon(0xff7043), i % 2 ? 4 : -4, 0.35, 30 - i * 5));

  const portal = makePortal(0xff7043, 'BACK TO SCHOOL');
  portal.position.set(-6, 0, 34);
  portal.rotation.y = Math.PI;
  root.add(portal);

  return {
    id: 'sports',
    root,
    colliders,
    occluders: [],
    walkable: [grass, lane],
    spawn: new THREE.Vector3(0, 0, 32),
    spawnYaw: 0,
    sky: 0xbfe6ff,
    fog: [50, 130],
    hemi: [0xffffff, 0x8bc34a, 1.4],
    sun: 2.2,
    spots: { teacher: new THREE.Vector3(4, 0, 29), start: new THREE.Vector3(0, 0, RACE_START_Z + 1), portal: new THREE.Vector3(-6, 0, 34.5) },
    update(_dt, time) {
      spinPortal(portal, time);
    },
  };
}
