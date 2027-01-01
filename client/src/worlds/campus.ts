import * as THREE from 'three';
import { HOUSE_COLORS, HOUSES, type House } from '../data/types';
import { box, type Box } from './colliders';
import { PALETTE, toon, toonUnique } from './materials';
import { makePad, makePortal, makeTextPlane, mesh, spinPortal } from './props';
import type { World } from './types';

export type PortalId = 'space' | 'ocean' | 'sports';

export interface Campus extends World {
  starSpots: { id: string; pos: THREE.Vector3 }[];
  portals: Record<PortalId, THREE.Group>;
  /** Shake the bell for this many seconds. */
  ringBell(seconds: number): void;
  setBellFixed(fixed: boolean): void;
  setPortalsLocked(locked: boolean): void;
  setHouseCup(scores: Record<House, number>): void;
}

const WALL_H = 3.2;
const WALL_T = 0.4;

export function buildCampus(): Campus {
  const root = new THREE.Group();
  const colliders: Box[] = [];
  const occluders: THREE.Mesh[] = [];
  const walkable: THREE.Object3D[] = [];
  const swings: THREE.Object3D[] = [];

  // ---------- Ground ----------
  const ground = mesh(new THREE.CircleGeometry(90, 48), toon(PALETTE.grass), 0, 0, 0, false, true);
  ground.rotation.x = -Math.PI / 2;
  root.add(ground);
  walkable.push(ground);

  // Grass tufts for texture.
  const tuftGeo = new THREE.ConeGeometry(0.12, 0.35, 4);
  const tufts = new THREE.InstancedMesh(tuftGeo, toon(PALETTE.grassDark), 260);
  const m4 = new THREE.Matrix4();
  let n = 0;
  for (let i = 0; i < 2000 && n < 260; i++) {
    const x = (Math.sin(i * 12.9898) * 43758.5453) % 1 * 60;
    const z = (Math.sin(i * 78.233) * 12543.123) % 1 * 50 + 10;
    if (Math.abs(x) < 3 && z < 40) continue; // keep the path clear
    if (z < 2) continue;
    m4.makeTranslation(x, 0.15, z);
    tufts.setMatrixAt(n++, m4);
  }
  tufts.count = n;
  root.add(tufts);

  // Path from gate to front door.
  const path = mesh(new THREE.BoxGeometry(4, 0.05, 38), toon(PALETTE.path), 0, 0.03, 19, false, true);
  root.add(path);
  walkable.push(path);
  for (let z = 2; z < 38; z += 2.2) {
    const stone = mesh(new THREE.CylinderGeometry(0.5, 0.5, 0.06, 8), toon(0xe8c98a), (z % 4.4 < 2.2 ? -0.9 : 0.9), 0.06, z, false, true);
    root.add(stone);
  }

  // ---------- School building ----------
  // Hallway: x -20..20, z -6..0. Classroom: x 0..16, z -20..-6. Library: x -16..0, z -20..-6 (locked).
  const floorHall = mesh(new THREE.BoxGeometry(40, 0.1, 6), toon(PALETTE.floorHall), 0, 0.05, -3, false, true);
  const floorClass = mesh(new THREE.BoxGeometry(16, 0.1, 14), toon(PALETTE.floorClass), 8, 0.05, -13, false, true);
  const floorLib = mesh(new THREE.BoxGeometry(16, 0.1, 14), toon(0xb0bec5), -8, 0.05, -13, false, true);
  root.add(floorHall, floorClass, floorLib);
  walkable.push(floorHall, floorClass, floorLib);

  // Checker tiles in the hall.
  const tileGeo = new THREE.BoxGeometry(1.9, 0.02, 1.9);
  const tileMat = toon(0xffe0b2);
  for (let x = -19; x < 20; x += 4) for (let z = -5; z < 0; z += 4) root.add(mesh(tileGeo, tileMat, x, 0.11, z, false, true));

  const wallMat = () => toonUnique(PALETTE.wall);
  /** A wall from (x1,z1) to (x2,z2), axis-aligned, with optional door gaps along its length. */
  function wall(x1: number, z1: number, x2: number, z2: number, gaps: [number, number][] = [], fade = true): void {
    const horizontal = z1 === z2;
    const start = horizontal ? Math.min(x1, x2) : Math.min(z1, z2);
    const end = horizontal ? Math.max(x1, x2) : Math.max(z1, z2);
    const pieces: [number, number][] = [];
    let cur = start;
    for (const [a, b] of gaps.sort((p, q) => p[0] - q[0])) {
      if (a > cur) pieces.push([cur, a]);
      cur = b;
    }
    if (cur < end) pieces.push([cur, end]);
    for (const [a, b] of pieces) {
      const len = b - a;
      const mid = (a + b) / 2;
      const geo = horizontal ? new THREE.BoxGeometry(len, WALL_H, WALL_T) : new THREE.BoxGeometry(WALL_T, WALL_H, len);
      const w = mesh(geo, wallMat(), horizontal ? mid : x1, WALL_H / 2, horizontal ? z1 : mid);
      root.add(w);
      if (fade) occluders.push(w);
      // Coloured trim along the top.
      const trimGeo = horizontal ? new THREE.BoxGeometry(len, 0.25, WALL_T + 0.08) : new THREE.BoxGeometry(WALL_T + 0.08, 0.25, len);
      const trim = mesh(trimGeo, toonUnique(PALETTE.wallTrim), 0, WALL_H / 2 + 0.12, 0, false, false);
      w.add(trim);
      colliders.push(horizontal ? box(mid, z1, len, WALL_T) : box(x1, mid, WALL_T, len));
    }
    for (const [a, b] of gaps) {
      // Door frame lintel above each gap.
      const len = b - a;
      const mid = (a + b) / 2;
      const geo = horizontal ? new THREE.BoxGeometry(len, 0.5, WALL_T) : new THREE.BoxGeometry(WALL_T, 0.5, len);
      const l = mesh(geo, toonUnique(PALETTE.roofTrim), horizontal ? mid : x1, WALL_H - 0.25, horizontal ? z1 : mid, false, false);
      root.add(l);
      if (fade) occluders.push(l);
    }
  }

  wall(-20, 0, 20, 0, [[-2, 2]]); // front, main entrance
  wall(-20, -6, 20, -6, [[9, 12], [-10, -7]]); // hallway back: classroom door, library door
  wall(-20, -6, -20, 0); // hallway ends
  wall(20, -6, 20, 0);
  wall(0, -20, 0, -6, [], true); // classroom / library divider
  wall(16, -20, 16, -6);
  wall(-16, -20, -16, -6);
  wall(-16, -20, 16, -20);

  // The old library is now the Maker Lab, where children build obstacle courses.
  const makerSign = makeTextPlane('MAKER LAB', 2.6, 0.6, '#ffca28', '#4e2a00');
  makerSign.position.set(-8.5, 2.6, -5.75);
  root.add(makerSign);
  const makerPad = makePad(0xffca28, 1.6);
  makerPad.position.set(-8, 0.13, -13);
  root.add(makerPad);
  for (let i = 0; i < 9; i++) {
    const h = 0.6 + (i % 3) * 0.6;
    root.add(mesh(new THREE.BoxGeometry(0.9, h, 0.9), toon(PALETTE.locker[i % 5]), -14 + (i % 3) * 1.1, h / 2, -18.5 + Math.floor(i / 3) * 1.1));
  }
  colliders.push(box(-12.9, -17.4, 3.3, 3.3));

  // School Shop counter at the west end of the hall.
  const shopShelf = mesh(new THREE.BoxGeometry(0.6, 2.4, 4.6), toon(PALETTE.wood), -19.5, 1.2, -3);
  root.add(shopShelf);
  for (let i = 0; i < 8; i++) root.add(mesh(new THREE.BoxGeometry(0.3, 0.3, 0.3), toon(PALETTE.locker[i % 5]), -19.1, 0.7 + Math.floor(i / 4) * 0.8, -4.6 + (i % 4) * 1.05, false, false));
  const counter = mesh(new THREE.BoxGeometry(1, 1, 3.4), toon(0xff8a65), -17.6, 0.5, -3);
  root.add(counter);
  colliders.push(box(-19.5, -3, 0.6, 4.6), box(-17.6, -3, 1, 3.4));
  const shopSign = makeTextPlane('SCHOOL SHOP', 3, 0.6, '#5c6bc0', '#ffffff');
  shopSign.position.set(-19.15, 2.7, -3);
  shopSign.rotation.y = Math.PI / 2;
  root.add(shopSign);

  // House Cup board on the inside of the front wall.
  const cupBoard = mesh(new THREE.BoxGeometry(4.2, 2.6, 0.15), toon(0x3949ab), 14, 1.7, -0.3, false, false);
  root.add(cupBoard);
  const cupTitle = makeTextPlane('HOUSE CUP', 3.6, 0.5, '#3949ab', '#ffd54f');
  cupTitle.position.set(14, 2.7, -0.39);
  cupTitle.rotation.y = Math.PI;
  root.add(cupTitle);
  const cupBars: THREE.Mesh[] = HOUSES.map((h, i) => {
    const bar = mesh(new THREE.BoxGeometry(0.6, 1, 0.1), toon(HOUSE_COLORS[h]), 15.35 - i * 0.9, 0.6, -0.42, false, false);
    bar.scale.y = 0.1;
    root.add(bar);
    return bar;
  });

  // Big school sign above the entrance.
  const signBoard = mesh(new THREE.BoxGeometry(9, 1.4, 0.4), toonUnique(PALETTE.roofTrim), 0, WALL_H + 0.9, 0.1);
  root.add(signBoard);
  const signFace = makeTextPlane('BRIGHTSIDE SCHOOL', 9, 1.2, '#5c6bc0', '#ffffff');
  (signFace.material as THREE.MeshBasicMaterial).transparent = true;
  signFace.position.set(0, WALL_H + 0.9, 0.32);
  root.add(signFace);
  occluders.push(signBoard, signFace);

  // The Multiverse Bell on the front wall. Season 1 starts with it cracked.
  const bell = new THREE.Group();
  const bellBody = mesh(new THREE.SphereGeometry(0.45, 12, 10, 0, Math.PI * 2, 0, Math.PI / 1.7), toonUnique(PALETTE.gold), 0, 0, 0);
  bell.add(bellBody);
  occluders.push(bellBody);
  const crack = mesh(new THREE.BoxGeometry(0.05, 0.5, 0.05), toon(0x3e2723), 0.1, -0.1, 0.43, false, false);
  crack.rotation.z = 0.5;
  bell.add(crack);
  bell.position.set(4, WALL_H + 0.9, 0.5);
  root.add(bell);

  // Lockers along the hallway's back wall.
  const lockerGeo = new THREE.BoxGeometry(0.9, 2.2, 0.5);
  const handleGeo = new THREE.BoxGeometry(0.06, 0.3, 0.06);
  let li = 0;
  for (let x = -19; x <= 19; x += 1) {
    if ((x > 8 && x < 13) || (x > -11 && x < -6)) continue;
    const l = mesh(lockerGeo, toon(PALETTE.locker[li++ % PALETTE.locker.length]), x, 1.1, -5.5);
    l.add(mesh(handleGeo, toon(0x37474f), 0.3, 0.1, 0.27, false, false));
    root.add(l);
  }
  colliders.push(box(-0.5, -5.5, 39, 0.6));

  // Noticeboard in the hall.
  const notice = makeTextPlane('Learn · Play · Explore!', 3, 1.4, '#fff8e1', '#5d4037');
  notice.position.set(-4, 1.8, -0.25);
  notice.rotation.y = Math.PI;
  root.add(notice);

  // ---------- Classroom ----------
  const board = mesh(new THREE.BoxGeometry(7, 2.2, 0.12), toon(PALETTE.board), 8, 1.8, -19.7, false, false);
  root.add(board);
  const boardText = makeTextPlane('Pizza Café  ½ + ¼ = ?', 6.4, 1.6, '#2e5d4b', '#f1f8e9');
  boardText.position.set(8, 1.8, -19.62);
  root.add(boardText);

  const teacherDesk = mesh(new THREE.BoxGeometry(3, 1, 1.2), toon(PALETTE.wood), 8, 0.5, -16.5);
  root.add(teacherDesk);
  colliders.push(box(8, -16.5, 3, 1.2));
  const apple = mesh(new THREE.SphereGeometry(0.18, 10, 8), toon(0xe53935), 9, 1.15, -16.5);
  root.add(apple);

  const deskGeo = new THREE.BoxGeometry(1.4, 0.8, 0.9);
  const chairGeo = new THREE.BoxGeometry(0.7, 0.5, 0.7);
  const chairBackGeo = new THREE.BoxGeometry(0.7, 0.8, 0.12);
  for (let r = 0; r < 3; r++) {
    for (let c = 0; c < 3; c++) {
      const x = 4 + c * 4;
      const z = -13 + r * 2.8;
      root.add(mesh(deskGeo, toon(PALETTE.woodLight), x, 0.4, z));
      const chair = mesh(chairGeo, toon(PALETTE.locker[(r + c) % 5]), x, 0.25, z + 0.9);
      chair.add(mesh(chairBackGeo, toon(PALETTE.locker[(r + c) % 5]), 0, 0.5, 0.32));
      root.add(chair);
      colliders.push(box(x, z + 0.3, 1.4, 1.9));
    }
  }

  // Windows on the classroom's side wall.
  for (let z = -18; z <= -9; z += 4) {
    const win = mesh(new THREE.BoxGeometry(0.1, 1.3, 2.2), toon(0x9be7ff, { emissive: 0x335566 }), 15.75, 1.9, z, false, false);
    root.add(win);
  }

  // Globe and bookshelf for character.
  const shelf = mesh(new THREE.BoxGeometry(0.6, 2, 3), toon(PALETTE.wood), 1, 1, -17);
  root.add(shelf);
  colliders.push(box(1, -17, 0.6, 3));
  for (let i = 0; i < 6; i++) {
    const book = mesh(new THREE.BoxGeometry(0.4, 0.5, 0.18), toon(PALETTE.locker[i % 5]), 1.35, 0.6 + Math.floor(i / 3) * 0.7, -18 + (i % 3) * 0.9, false, false);
    root.add(book);
  }

  // ---------- Yard ----------
  // Fence around the yard.
  const postGeo = new THREE.BoxGeometry(0.2, 1.2, 0.2);
  const railGeoX = new THREE.BoxGeometry(2, 0.12, 0.1);
  const railGeoZ = new THREE.BoxGeometry(0.1, 0.12, 2);
  const fenceMat = toon(PALETTE.fence);
  for (let x = -30; x <= 30; x += 2) {
    if (Math.abs(x) <= 2) continue; // gate
    root.add(mesh(postGeo, fenceMat, x, 0.6, 40));
    if (x < 30) root.add(mesh(railGeoX, fenceMat, x + 1, 0.8, 40), mesh(railGeoX, fenceMat, x + 1, 0.45, 40));
  }
  for (let z = 0; z <= 40; z += 2) {
    for (const x of [-30, 30]) {
      root.add(mesh(postGeo, fenceMat, x, 0.6, z));
      if (z < 40) root.add(mesh(railGeoZ, fenceMat, x, 0.8, z + 1), mesh(railGeoZ, fenceMat, x, 0.45, z + 1));
    }
  }
  colliders.push(box(-16, 40, 28, 0.4), box(16, 40, 28, 0.4), box(-30, 20, 0.4, 40), box(30, 20, 0.4, 40));
  // The building's outer sides and back keep you on campus.
  colliders.push(box(-25, -12, 10, 24), box(25, -12, 10, 24), box(-18, -13, 4, 14), box(18, -13, 4, 14), box(0, -23, 60, 6));
  // Gate arch: walk through it to go home.
  const archParts = [
    mesh(new THREE.BoxGeometry(5, 0.4, 0.4), toonUnique(PALETTE.roofTrim), 0, 3, 40),
    mesh(new THREE.BoxGeometry(0.4, 3, 0.4), toonUnique(PALETTE.roofTrim), -2.3, 1.5, 40),
    mesh(new THREE.BoxGeometry(0.4, 3, 0.4), toonUnique(PALETTE.roofTrim), 2.3, 1.5, 40),
  ];
  root.add(...archParts);
  occluders.push(...archParts);
  colliders.push(box(0, 40.4, 5, 0.4));

  // Trees.
  const trunkGeo = new THREE.CylinderGeometry(0.25, 0.35, 1.8, 7);
  const leafGeo = new THREE.IcosahedronGeometry(1.4, 0);
  const treeSpots: [number, number, number][] = [[-12, 8, 1.2], [-20, 22, 1], [-8, 32, 0.9], [14, 30, 1.1], [22, 12, 1], [-24, 6, 0.8], [25, 34, 0.9], [-26, 34, 1.2]];
  treeSpots.forEach(([x, z, s], i) => {
    const t = new THREE.Group();
    t.add(mesh(trunkGeo, toon(PALETTE.trunk), 0, 0.9, 0));
    const leaves = mesh(leafGeo, toon(PALETTE.leaf[i % 3]), 0, 2.6, 0);
    leaves.rotation.set(i, i * 2, 0);
    t.add(leaves);
    t.add(mesh(new THREE.IcosahedronGeometry(0.9, 0), toon(PALETTE.leaf[(i + 1) % 3]), 0.6, 3.3, 0.3));
    t.scale.setScalar(s * (i === 0 ? 1.6 : 1));
    t.position.set(x, 0, z);
    root.add(t);
    const cs = s * (i === 0 ? 1.6 : 1) * 0.8;
    colliders.push(box(x, z, cs, cs));
  });

  // Flowers.
  const flowerGeo = new THREE.SphereGeometry(0.14, 6, 5);
  const flowerColors = [0xff80ab, 0xffeb3b, 0xffffff, 0xb388ff];
  for (let i = 0; i < 70; i++) {
    const side = i % 2 ? 1 : -1;
    const x = side * (3.2 + ((i * 37) % 9) * 0.35);
    const z = 3 + ((i * 53) % 340) / 10;
    root.add(mesh(flowerGeo, toon(flowerColors[i % 4]), x, 0.2, z, false, false));
  }

  // Benches.
  for (const [x, z] of [[-6, 14], [6, 14], [-6, 24], [6, 24]] as const) {
    const b = new THREE.Group();
    b.add(mesh(new THREE.BoxGeometry(2.2, 0.15, 0.6), toon(PALETTE.wood), 0, 0.5, 0));
    b.add(mesh(new THREE.BoxGeometry(2.2, 0.5, 0.1), toon(PALETTE.wood), 0, 0.85, x < 0 ? -0.3 : 0.3));
    b.add(mesh(new THREE.BoxGeometry(0.1, 0.5, 0.5), toon(0x455a64), -0.9, 0.25, 0), mesh(new THREE.BoxGeometry(0.1, 0.5, 0.5), toon(0x455a64), 0.9, 0.25, 0));
    b.position.set(x, 0, z);
    b.rotation.y = Math.PI / 2;
    root.add(b);
    colliders.push(box(x, z, 0.7, 2.2));
  }

  // Playground: slide and swings.
  const slide = new THREE.Group();
  slide.add(mesh(new THREE.BoxGeometry(1.6, 2.2, 1.6), toon(0xff7043), 0, 1.1, 0));
  slide.add(mesh(new THREE.BoxGeometry(1.4, 0.15, 3.6), toon(0xffca28), 0, 1.1, 2.4));
  slide.children[1].rotation.x = 0.55;
  slide.add(mesh(new THREE.ConeGeometry(1.3, 1, 4), toon(0x42a5f5), 0, 2.7, 0));
  slide.children[2].rotation.y = Math.PI / 4;
  slide.position.set(-17, 0, 16);
  root.add(slide);
  colliders.push(box(-17, 16, 1.6, 1.6), box(-17, 18.2, 1.4, 2.4));

  const swingFrame = new THREE.Group();
  const legGeo = new THREE.CylinderGeometry(0.1, 0.1, 3.2, 6);
  for (const x of [-2, 2]) for (const z of [-0.6, 0.6]) {
    const leg = mesh(legGeo, toon(0x26a69a), x, 1.5, z);
    leg.rotation.x = z > 0 ? 0.2 : -0.2;
    swingFrame.add(leg);
  }
  swingFrame.add(mesh(new THREE.CylinderGeometry(0.1, 0.1, 4.4, 6), toon(0x26a69a), 0, 3.05, 0));
  (swingFrame.children[4] as THREE.Mesh).rotation.z = Math.PI / 2;
  for (const x of [-1, 1]) {
    const s = new THREE.Group();
    s.position.set(x, 3.0, 0);
    s.add(mesh(new THREE.BoxGeometry(0.03, 2.3, 0.03), toon(0x37474f), -0.3, -1.15, 0), mesh(new THREE.BoxGeometry(0.03, 2.3, 0.03), toon(0x37474f), 0.3, -1.15, 0));
    s.add(mesh(new THREE.BoxGeometry(0.8, 0.1, 0.4), toon(0xef5350), 0, -2.3, 0));
    swingFrame.add(s);
    swings.push(s);
  }
  swingFrame.position.set(18, 0, 20);
  root.add(swingFrame);
  colliders.push(box(16, 20, 0.4, 1.6), box(20, 20, 0.4, 1.6));

  // Flagpole.
  const flag = new THREE.Group();
  flag.add(mesh(new THREE.CylinderGeometry(0.08, 0.08, 6, 6), toon(0xeceff1), 0, 3, 0));
  const cloth = mesh(new THREE.PlaneGeometry(1.6, 1, 6, 1), new THREE.MeshToonMaterial({ color: 0xff7043, side: THREE.DoubleSide }), 0.8, 5.3, 0, false, false);
  flag.add(cloth);
  flag.position.set(5, 0, 6);
  root.add(flag);
  colliders.push(box(5, 6, 0.3, 0.3));

  // Clouds and distant hills for depth.
  const cloudMat = new THREE.MeshToonMaterial({ color: 0xffffff });
  for (let i = 0; i < 8; i++) {
    const c = new THREE.Group();
    for (let k = 0; k < 3; k++) c.add(mesh(new THREE.SphereGeometry(1.2 + k * 0.3, 8, 6), cloudMat, k * 1.4, (k % 2) * 0.4, 0, false, false));
    const a = (i / 8) * Math.PI * 2;
    c.position.set(Math.cos(a) * 55, 18 + (i % 3) * 3, Math.sin(a) * 55);
    c.userData.drift = 0.2 + (i % 3) * 0.1;
    c.name = 'cloud';
    root.add(c);
  }
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2;
    const hill = mesh(new THREE.SphereGeometry(10 + (i % 3) * 4, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), toon(i % 2 ? 0x8bc34a : 0x9ccc65), Math.cos(a) * 75, -2, Math.sin(a) * 75, false, true);
    root.add(hill);
  }

  const starSpots = [
    { id: 'oak', pos: new THREE.Vector3(-13.5, 0.9, 6.5) },
    { id: 'slide', pos: new THREE.Vector3(-17, 0.9, 21.2) },
    { id: 'swings', pos: new THREE.Vector3(18, 0.9, 22.5) },
    { id: 'lockers', pos: new THREE.Vector3(18.5, 0.9, -3) },
    { id: 'bookshelf', pos: new THREE.Vector3(2.2, 0.9, -18.8) },
  ];

  // Portals to the other schools.
  const portals = {
    space: makePortal(0x7e57c2, 'SPACE ACADEMY'),
    ocean: makePortal(0x29b6f6, 'OCEAN SCHOOL'),
    sports: makePortal(0xff7043, 'SPORTS FIELD'),
  } satisfies Record<PortalId, THREE.Group>;
  const portalSpots: Record<PortalId, [number, number, number]> = { space: [-14, 26, 0.5], ocean: [12, 24, -0.4], sports: [24, 26, -0.8] };
  for (const id of Object.keys(portals) as PortalId[]) {
    const [x, z, ry] = portalSpots[id];
    portals[id].position.set(x, 0, z);
    portals[id].rotation.y = ry;
    root.add(portals[id]);
  }
  let portalsLocked = true;
  let bellRing = 0;
  const flagCloth = flag.children[1] as THREE.Mesh;
  const clothPos = (flagCloth.geometry as THREE.PlaneGeometry).attributes.position as THREE.BufferAttribute;
  const clouds = root.children.filter((c) => c.name === 'cloud');

  return {
    id: 'campus',
    root,
    colliders,
    occluders,
    walkable,
    spawn: new THREE.Vector3(0, 0, 34),
    spawnYaw: 0,
    sky: PALETTE.sky,
    fog: [45, 110],
    hemi: [0xffffff, 0x8bc34a, 1.4],
    sun: 2.2,
    spots: {
      teacher: new THREE.Vector3(8, 0, -18.2),
      shop: new THREE.Vector3(-17, 0, -3),
      shopkeeper: new THREE.Vector3(-18.9, 0, -3),
      houseCup: new THREE.Vector3(14, 0, -1.8),
      principal: new THREE.Vector3(8, 0, 9),
      gate: new THREE.Vector3(0, 0, 38.6),
      maker: new THREE.Vector3(-8, 0, -13),
      space: new THREE.Vector3(-14, 0, 26),
      ocean: new THREE.Vector3(12, 0, 24),
      sports: new THREE.Vector3(24, 0, 26),
      fromPortal: new THREE.Vector3(0, 0, 24),
    },
    starSpots,
    portals,
    ringBell(seconds) {
      bellRing = seconds;
    },
    setBellFixed(fixed) {
      crack.visible = !fixed;
    },
    setPortalsLocked(locked) {
      portalsLocked = locked;
    },
    setHouseCup(scores) {
      const max = Math.max(1, ...Object.values(scores));
      HOUSES.forEach((h, i) => {
        const v = 0.1 + (scores[h] / max) * 1.6;
        cupBars[i].scale.y = v;
        cupBars[i].position.y = 0.45 + v / 2;
      });
    },
    update(dt, time) {
      for (let i = 0; i < clothPos.count; i++) {
        const x = clothPos.getX(i) + 0.8;
        clothPos.setZ(i, Math.sin(time * 4 + x * 3) * 0.12 * x);
      }
      clothPos.needsUpdate = true;
      swings.forEach((sw, i) => (sw.rotation.x = Math.sin(time * 1.6 + i * 1.3) * 0.25));
      for (const c of clouds) c.position.x += Math.sin(time * 0.1) * 0.01 * (c.userData.drift as number);
      if (bellRing > 0) {
        bellRing -= dt;
        bell.rotation.z = Math.sin(time * 30) * 0.4 * Math.min(1, bellRing);
      } else bell.rotation.z = 0;
      for (const p of Object.values(portals)) spinPortal(p, time, portalsLocked);
    },
  };
}

