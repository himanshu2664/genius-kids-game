import * as THREE from 'three';
import type { BuildData } from '../data/types';
import { box, type Box } from './colliders';
import { toon } from './materials';
import { makePad, mesh } from './props';
import type { World } from './types';

export const GRID = 12;
export const CELL = 2;
export const MAX_HEIGHT = 3;
export type Tool = 'block' | 'erase' | 'start' | 'goal';
const COLORS = [0xef5350, 0xffca28, 0x66bb6a, 0x42a5f5, 0xab47bc];

export function emptyCourse(): BuildData {
  return { v: 1, blocks: [], start: [1, GRID - 2], goal: [GRID - 2, 1] };
}

/** Cell centre in world space. */
export function cellCenter(cx: number, cz: number): THREE.Vector3 {
  return new THREE.Vector3((cx - GRID / 2 + 0.5) * CELL, 0, (cz - GRID / 2 + 0.5) * CELL);
}

/** Applies a tool to a cell and returns the new course. Blocks stack up to MAX_HEIGHT levels. */
export function applyTool(data: BuildData, cx: number, cz: number, tool: Tool, color: number): BuildData {
  const blocks = data.blocks.filter((b) => !(b[0] === cx && b[1] === cz));
  const here = data.blocks.find((b) => b[0] === cx && b[1] === cz);
  const isStart = data.start[0] === cx && data.start[1] === cz;
  const isGoal = data.goal[0] === cx && data.goal[1] === cz;
  if (tool === 'block' && !isStart && !isGoal) blocks.push([cx, cz, Math.min(MAX_HEIGHT, (here?.[2] ?? 0) + 1), color]);
  else if (tool === 'block' && here) blocks.push(here);
  if (tool === 'start' && !isGoal) return { ...data, blocks, start: [cx, cz] };
  if (tool === 'goal' && !isStart) return { ...data, blocks, goal: [cx, cz] };
  if (tool === 'erase' && here && here[2] > 1) blocks.push([cx, cz, here[2] - 1, here[3]]);
  return { ...data, blocks };
}

/** Each block level is 0.9 m: one jump climbs one level. */
export const LEVEL = 0.9;

export interface BuildWorld extends World {
  data: BuildData;
  setData(data: BuildData): void;
  /** Which grid cell a tap hit, if any. */
  cellAt(ray: THREE.Raycaster): [number, number] | null;
  startPos(): THREE.Vector3;
  goalPos(): THREE.Vector3;
  colorIndex: number;
}

/** The Maker Lab: a floating island with a grid to build obstacle courses on. */
export function buildMaker(): BuildWorld {
  const root = new THREE.Group();
  const baseColliders: Box[] = [];
  const size = GRID * CELL;
  const plate = mesh(new THREE.BoxGeometry(size, 1, size), toon(0x9ccc65), 0, -0.5, 0, false, true);
  root.add(plate);
  const rim = mesh(new THREE.CylinderGeometry(size * 0.55, size * 0.3, 6, 8), toon(0x8d6e63), 0, -4, 0, false, false);
  root.add(rim);
  const lines = new THREE.Group();
  for (let i = 0; i <= GRID; i++) {
    const p = -size / 2 + i * CELL;
    lines.add(mesh(new THREE.BoxGeometry(size, 0.02, 0.05), toon(0x7cb342), 0, 0.01, p, false, false));
    lines.add(mesh(new THREE.BoxGeometry(0.05, 0.02, size), toon(0x7cb342), p, 0.01, 0, false, false));
  }
  root.add(lines);
  // Invisible walls at the island edge.
  const h = size / 2 + 0.5;
  baseColliders.push(box(0, -h, size + 2, 1), box(0, h, size + 2, 1), box(-h, 0, 1, size + 2), box(h, 0, 1, size + 2));
  for (let i = 0; i < 8; i++) {
    const c = new THREE.Group();
    for (let k = 0; k < 3; k++) c.add(mesh(new THREE.SphereGeometry(2 + k * 0.5, 8, 6), new THREE.MeshToonMaterial({ color: 0xffffff }), k * 2.5, (k % 2) * 0.6, 0, false, false));
    const a = (i / 8) * Math.PI * 2;
    c.position.set(Math.cos(a) * 40, -6 + (i % 3) * 4, Math.sin(a) * 40);
    root.add(c);
  }

  const blockGroup = new THREE.Group();
  root.add(blockGroup);
  const startPad = makePad(0x00e676, 0.9);
  const goal = new THREE.Group();
  goal.add(mesh(new THREE.CylinderGeometry(0.06, 0.06, 2.4, 6), toon(0xeceff1), 0, 1.2, 0));
  const flag = mesh(new THREE.BoxGeometry(0.9, 0.55, 0.05), toon(0xffca28, { emissive: 0x6d4c00 }), 0.45, 2.1, 0);
  goal.add(flag);
  root.add(startPad, goal);

  const colliders: Box[] = [...baseColliders];
  const heightAt = (d: BuildData, cx: number, cz: number) => d.blocks.find((b) => b[0] === cx && b[1] === cz)?.[2] ?? 0;

  const world: BuildWorld = {
    id: 'build',
    root,
    colliders,
    occluders: [],
    walkable: [plate],
    spawn: cellCenter(1, GRID - 2),
    spawnYaw: 0,
    sky: 0x9be7ff,
    fog: [50, 120],
    hemi: [0xffffff, 0x9ccc65, 1.5],
    sun: 2,
    spots: {},
    data: { v: 1, blocks: [], start: [1, GRID - 2], goal: [GRID - 2, 1] },
    colorIndex: 0,
    setData(d) {
      world.data = d;
      blockGroup.clear();
      colliders.length = 0;
      colliders.push(...baseColliders);
      for (const [cx, cz, hgt, color] of d.blocks) {
        const c = cellCenter(cx, cz);
        for (let lvl = 0; lvl < hgt; lvl++) {
          const m = mesh(new THREE.BoxGeometry(CELL * 0.98, LEVEL, CELL * 0.98), toon(COLORS[(color + lvl) % COLORS.length]), c.x, lvl * LEVEL + LEVEL / 2, c.z);
          blockGroup.add(m);
        }
        colliders.push(box(c.x, c.z, CELL, CELL, hgt * LEVEL));
      }
      const s = cellCenter(d.start[0], d.start[1]);
      startPad.position.set(s.x, 0.03 + heightAt(d, d.start[0], d.start[1]) * LEVEL, s.z);
      const g = cellCenter(d.goal[0], d.goal[1]);
      goal.position.set(g.x, heightAt(d, d.goal[0], d.goal[1]) * LEVEL, g.z);
      world.walkable = [plate, ...blockGroup.children];
    },
    cellAt(ray) {
      const hit = ray.intersectObjects([plate, ...blockGroup.children], false)[0];
      if (!hit) return null;
      const p = hit.point.clone().addScaledVector(ray.ray.direction, 0.01);
      const cx = Math.floor(p.x / CELL + GRID / 2), cz = Math.floor(p.z / CELL + GRID / 2);
      return cx >= 0 && cz >= 0 && cx < GRID && cz < GRID ? [cx, cz] : null;
    },
    startPos() {
      return cellCenter(world.data.start[0], world.data.start[1]);
    },
    goalPos() {
      return goal.position.clone();
    },
    update(_dt, time) {
      flag.rotation.y = Math.sin(time * 3) * 0.3;
      (startPad.material as THREE.MeshBasicMaterial).opacity = 0.5 + Math.sin(time * 4) * 0.3;
    },
  };
  world.setData(world.data);
  return world;
}
