/**
 * Axis-aligned boxes on the ground plane (x, z), with an optional top height.
 * Boxes lower than the player's feet can be stood on; taller ones block.
 */
export interface Box {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  /** Height of the box's top. Walls are treated as endless. */
  top?: number;
}

export function box(cx: number, cz: number, w: number, d: number, top?: number): Box {
  return { minX: cx - w / 2, maxX: cx + w / 2, minZ: cz - d / 2, maxZ: cz + d / 2, top };
}

/** How high you can walk up without jumping (a kerb or low step). */
export const STEP_UP = 0.35;

/**
 * Pushes a circle (the player) out of every box it overlaps, ignoring boxes it is standing on top of.
 * Returns the corrected position; runs a few passes so corners resolve cleanly.
 */
export function resolveCircle(x: number, z: number, r: number, boxes: readonly Box[], feet = 0): { x: number; z: number } {
  for (let pass = 0; pass < 3; pass++) {
    let moved = false;
    for (const b of boxes) {
      if (b.top !== undefined && b.top <= feet + STEP_UP) continue;
      const nx = Math.max(b.minX, Math.min(x, b.maxX));
      const nz = Math.max(b.minZ, Math.min(z, b.maxZ));
      const dx = x - nx;
      const dz = z - nz;
      const d2 = dx * dx + dz * dz;
      if (d2 >= r * r) continue;
      if (d2 > 1e-9) {
        const d = Math.sqrt(d2);
        x = nx + (dx / d) * r;
        z = nz + (dz / d) * r;
      } else {
        // Centre is inside the box: leave by the nearest side.
        const left = x - b.minX, right = b.maxX - x, back = z - b.minZ, front = b.maxZ - z;
        const m = Math.min(left, right, back, front);
        if (m === left) x = b.minX - r;
        else if (m === right) x = b.maxX + r;
        else if (m === back) z = b.minZ - r;
        else z = b.maxZ + r;
      }
      moved = true;
    }
    if (!moved) break;
  }
  return { x, z };
}

/** The height of the floor under a point: the highest box top at or below the feet (plus a small step). */
export function groundAt(x: number, z: number, boxes: readonly Box[], feet: number): number {
  let g = 0;
  for (const b of boxes) {
    if (b.top === undefined || b.top > feet + STEP_UP) continue;
    if (x >= b.minX && x <= b.maxX && z >= b.minZ && z <= b.maxZ && b.top > g) g = b.top;
  }
  return g;
}
