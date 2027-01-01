import * as THREE from 'three';
import { box, type Box } from './colliders';
import { toon } from './materials';
import { makePortal, makeTextPlane, mesh, spinPortal } from './props';
import type { World } from './types';

export interface SpaceWorld extends World {
  /** Sends the rocket up, then brings it back for the next launch. */
  launch(): void;
}

/** Space Academy: a moon-base school with a launch pad. */
export function buildSpace(): SpaceWorld {
  const root = new THREE.Group();
  const colliders: Box[] = [];
  const ground = mesh(new THREE.CircleGeometry(60, 40), toon(0xb0bec5), 0, 0, 0, false, true);
  ground.rotation.x = -Math.PI / 2;
  root.add(ground);
  for (let i = 0; i < 26; i++) {
    const a = i * 2.4, r = 8 + (i * 7.3) % 34;
    const crater = mesh(new THREE.CylinderGeometry(1 + (i % 3) * 0.6, 1.4 + (i % 3) * 0.7, 0.12, 14), toon(0x90a4ae), Math.cos(a) * r, 0.03, Math.sin(a) * r, false, true);
    root.add(crater);
  }
  // Starry sky and a ringed planet.
  const starGeo = new THREE.BufferGeometry();
  const pts: number[] = [];
  for (let i = 0; i < 500; i++) {
    const a = Math.random() * Math.PI * 2, b = Math.random() * Math.PI * 0.45;
    pts.push(Math.cos(a) * Math.cos(b) * 120, Math.sin(b) * 120 + 5, Math.sin(a) * Math.cos(b) * 120);
  }
  starGeo.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
  root.add(new THREE.Points(starGeo, new THREE.PointsMaterial({ color: 0xffffff, size: 0.8, fog: false })));
  const planet = new THREE.Mesh(new THREE.SphereGeometry(14, 24, 16), new THREE.MeshBasicMaterial({ color: 0xff8a65, fog: false }));
  planet.position.set(-60, 45, -90);
  const ring = new THREE.Mesh(new THREE.RingGeometry(18, 24, 40), new THREE.MeshBasicMaterial({ color: 0xffcc80, side: THREE.DoubleSide, fog: false }));
  ring.rotation.set(1.2, 0.3, 0);
  planet.add(ring);
  root.add(planet);

  // Dome school building.
  const dome = mesh(new THREE.SphereGeometry(7, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), toon(0xeceff1), 0, 0, -16);
  root.add(dome);
  colliders.push(box(0, -16, 12, 12));
  const sign = makeTextPlane('SPACE ACADEMY', 7, 1, '#7e57c2', '#ffffff');
  sign.position.set(0, 5.5, -9.4);
  root.add(sign);
  for (let i = 0; i < 6; i++) root.add(mesh(new THREE.CircleGeometry(0.7, 16), toon(0x4fc3f7, { emissive: 0x01579b }), -5 + i * 2, 2.5, -9.6 + Math.abs(i - 2.5) * 0.35, false, false));

  // Launch pad and rocket.
  const pad = mesh(new THREE.CylinderGeometry(4, 4.4, 0.4, 24), toon(0x607d8b), 12, 0.2, -4);
  root.add(pad);
  const rocket = new THREE.Group();
  rocket.add(mesh(new THREE.CylinderGeometry(1.1, 1.3, 6, 16), toon(0xeceff1), 0, 3.4, 0));
  rocket.add(mesh(new THREE.ConeGeometry(1.1, 2.2, 16), toon(0xef5350), 0, 7.5, 0));
  rocket.add(mesh(new THREE.CircleGeometry(0.5, 16), toon(0x4fc3f7, { emissive: 0x01579b }), 0, 5, 1.16, false, false));
  for (let i = 0; i < 4; i++) {
    const fin = mesh(new THREE.BoxGeometry(0.2, 1.8, 1.4), toon(0xef5350), Math.cos((i * Math.PI) / 2) * 1.3, 1.2, Math.sin((i * Math.PI) / 2) * 1.3);
    fin.rotation.y = -(i * Math.PI) / 2;
    rocket.add(fin);
  }
  const flame = mesh(new THREE.ConeGeometry(0.9, 2.5, 12), toon(0xffb300, { emissive: 0xff6f00 }), 0, -0.8, 0, false, false);
  flame.rotation.x = Math.PI;
  flame.visible = false;
  rocket.add(flame);
  rocket.position.set(12, 0.4, -4);
  root.add(rocket);
  colliders.push(box(12, -4, 8, 8));

  // Little satellite dishes for character.
  for (const [x, z] of [[-14, 4], [-18, -6], [18, 10]] as const) {
    root.add(mesh(new THREE.CylinderGeometry(0.15, 0.15, 2, 6), toon(0x90a4ae), x, 1, z));
    const dish = mesh(new THREE.SphereGeometry(1.2, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2.5), toon(0xeceff1), x, 2.2, z);
    dish.rotation.x = Math.PI * 0.75;
    root.add(dish);
    colliders.push(box(x, z, 1, 1));
  }

  const portal = makePortal(0x7e57c2, 'BACK TO SCHOOL');
  portal.position.set(0, 0, 18);
  portal.rotation.y = Math.PI;
  root.add(portal);

  let launchT = -1;
  return {
    id: 'space',
    root,
    colliders,
    occluders: [],
    walkable: [ground],
    spawn: new THREE.Vector3(0, 0, 13),
    spawnYaw: 0,
    sky: 0x1a1446,
    fog: [60, 160],
    hemi: [0xb39ddb, 0x37474f, 1.3],
    sun: 1.8,
    spots: { teacher: new THREE.Vector3(6, 0, 1), portal: new THREE.Vector3(0, 0, 18.5) },
    launch() {
      launchT = 0;
    },
    update(dt, time) {
      spinPortal(portal, time);
      planet.rotation.y += dt * 0.05;
      if (launchT >= 0) {
        launchT += dt;
        flame.visible = true;
        flame.scale.setScalar(1 + Math.sin(time * 40) * 0.15);
        rocket.position.y = 0.4 + Math.max(0, launchT - 0.8) ** 2 * 4;
        rocket.rotation.y += dt * 0.5;
        if (launchT > 6) {
          launchT = -1;
          flame.visible = false;
          rocket.position.y = 0.4;
        }
      }
    },
  };
}
