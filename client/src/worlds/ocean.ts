import * as THREE from 'three';
import { box, type Box } from './colliders';
import { toon } from './materials';
import { makePortal, makeTextPlane, mesh, spinPortal } from './props';
import type { World } from './types';

function fish(color: number): THREE.Group {
  const g = new THREE.Group();
  const bodyM = mesh(new THREE.SphereGeometry(0.5, 10, 8), toon(color), 0, 0, 0, false, false);
  bodyM.scale.set(0.6, 0.8, 1.3);
  const tail = mesh(new THREE.ConeGeometry(0.4, 0.6, 4), toon(color), 0, 0, -0.85, false, false);
  tail.rotation.x = Math.PI / 2;
  g.add(bodyM, tail);
  for (const x of [-0.22, 0.22]) g.add(mesh(new THREE.SphereGeometry(0.08, 6, 5), toon(0x212121), x, 0.12, 0.45, false, false));
  return g;
}

/** Ocean School: an underwater reef with a shell-shaped school. */
export function buildOcean(): World {
  const root = new THREE.Group();
  const colliders: Box[] = [];
  const sand = mesh(new THREE.CircleGeometry(60, 40), toon(0xffe0a3), 0, 0, 0, false, true);
  sand.rotation.x = -Math.PI / 2;
  root.add(sand);
  for (let i = 0; i < 40; i++) {
    const a = i * 1.7, r = 6 + (i * 5.9) % 36;
    root.add(mesh(new THREE.SphereGeometry(0.3 + (i % 3) * 0.15, 6, 5), toon(0xffcc80), Math.cos(a) * r, 0.05, Math.sin(a) * r, false, true));
  }

  // Coral clusters.
  const coralColors = [0xff7043, 0xf06292, 0xba68c8, 0xffca28, 0x4dd0e1];
  const spots: [number, number][] = [[-12, -4], [-16, 8], [14, 6], [10, -12], [-6, -14], [18, -6], [-20, -10]];
  spots.forEach(([x, z], i) => {
    const g = new THREE.Group();
    for (let k = 0; k < 5; k++) {
      const h = 1 + ((i + k) % 3) * 0.8;
      g.add(mesh(new THREE.CylinderGeometry(0.15, 0.3, h, 6), toon(coralColors[(i + k) % 5]), Math.cos(k * 1.3) * 0.7, h / 2, Math.sin(k * 1.3) * 0.7));
      g.add(mesh(new THREE.SphereGeometry(0.35, 8, 6), toon(coralColors[(i + k + 2) % 5]), Math.cos(k * 1.3) * 0.7, h, Math.sin(k * 1.3) * 0.7));
    }
    g.position.set(x, 0, z);
    root.add(g);
    colliders.push(box(x, z, 2, 2));
  });

  // Kelp that sways.
  const kelp: THREE.Mesh[] = [];
  for (let i = 0; i < 24; i++) {
    const a = i * 0.9, r = 20 + (i % 4) * 4;
    const k = mesh(new THREE.BoxGeometry(0.2, 5 + (i % 3) * 2, 0.5), toon(0x2e7d32), Math.cos(a) * r, 3, Math.sin(a) * r, false, false);
    k.userData.phase = i;
    kelp.push(k);
    root.add(k);
  }

  // Shell school.
  const shell = mesh(new THREE.SphereGeometry(6, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2), toon(0xf8bbd0), 0, 0, -18);
  shell.scale.set(1.3, 0.9, 1);
  root.add(shell);
  colliders.push(box(0, -18, 14, 11));
  const sign = makeTextPlane('OCEAN SCHOOL', 7, 1, '#0288d1', '#ffffff');
  sign.position.set(0, 4.8, -12.5);
  root.add(sign);

  // Fish that circle the reef.
  const school: THREE.Group[] = [];
  for (let i = 0; i < 14; i++) {
    const f = fish([0xff7043, 0xffeb3b, 0x4fc3f7, 0xab47bc][i % 4]);
    f.userData = { r: 6 + (i % 5) * 3, speed: 0.3 + (i % 3) * 0.15, y: 2 + (i % 4), phase: i * 0.8 };
    school.push(f);
    root.add(f);
  }

  // Bubbles.
  const bubbles: THREE.Mesh[] = [];
  const bubbleMat = new THREE.MeshBasicMaterial({ color: 0xe1f5fe, transparent: true, opacity: 0.6 });
  for (let i = 0; i < 40; i++) {
    const b = new THREE.Mesh(new THREE.SphereGeometry(0.12 + (i % 3) * 0.06, 6, 5), bubbleMat);
    b.position.set(((i * 13) % 40) - 20, (i * 0.7) % 12, ((i * 29) % 40) - 20);
    bubbles.push(b);
    root.add(b);
  }

  const portal = makePortal(0x29b6f6, 'BACK TO SCHOOL');
  portal.position.set(0, 0, 18);
  portal.rotation.y = Math.PI;
  root.add(portal);

  return {
    id: 'ocean',
    root,
    colliders,
    occluders: [],
    walkable: [sand],
    spawn: new THREE.Vector3(0, 0, 13),
    spawnYaw: 0,
    sky: 0x4fb3e8,
    fog: [18, 70],
    hemi: [0xb3e5fc, 0x0277bd, 1.5],
    sun: 1.4,
    spots: { teacher: new THREE.Vector3(-5, 0, 0), portal: new THREE.Vector3(0, 0, 18.5) },
    update(dt, time) {
      spinPortal(portal, time);
      for (const k of kelp) k.rotation.z = Math.sin(time * 1.2 + (k.userData.phase as number)) * 0.12;
      for (const f of school) {
        const { r, speed, y, phase } = f.userData as { r: number; speed: number; y: number; phase: number };
        const a = time * speed + phase;
        f.position.set(Math.cos(a) * r, y + Math.sin(time * 2 + phase) * 0.3, Math.sin(a) * r);
        f.rotation.y = -a;
      }
      for (const b of bubbles) {
        b.position.y += dt * 1.2;
        if (b.position.y > 14) b.position.y = 0;
      }
    },
  };
}
