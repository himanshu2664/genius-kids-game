import * as THREE from 'three';

/** Toy-like cartoon shading: three bands of light instead of smooth gradients. */
let gradient: THREE.DataTexture | null = null;
function toonGradient(): THREE.DataTexture {
  if (gradient) return gradient;
  const data = new Uint8Array([110, 110, 110, 255, 190, 190, 190, 255, 255, 255, 255, 255]);
  gradient = new THREE.DataTexture(data, 3, 1, THREE.RGBAFormat);
  gradient.minFilter = THREE.NearestFilter;
  gradient.magFilter = THREE.NearestFilter;
  gradient.needsUpdate = true;
  return gradient;
}

const cache = new Map<string, THREE.MeshToonMaterial>();

export function toon(color: THREE.ColorRepresentation, opts: { emissive?: THREE.ColorRepresentation; key?: string } = {}): THREE.MeshToonMaterial {
  const key = opts.key ?? `${new THREE.Color(color).getHexString()}|${opts.emissive ?? ''}`;
  let m = cache.get(key);
  if (!m) {
    m = new THREE.MeshToonMaterial({ color, gradientMap: toonGradient() });
    if (opts.emissive) m.emissive = new THREE.Color(opts.emissive);
    cache.set(key, m);
  }
  return m;
}

/** A unique material (not shared) so it can fade on its own, e.g. walls between camera and player. */
export function toonUnique(color: THREE.ColorRepresentation): THREE.MeshToonMaterial {
  return new THREE.MeshToonMaterial({ color, gradientMap: toonGradient(), transparent: true });
}

export const PALETTE = {
  grass: 0x7ccf5b,
  grassDark: 0x5fb648,
  path: 0xf2d7a1,
  floorHall: 0xf4e9d8,
  floorClass: 0xd9a86c,
  wall: 0xfff3e0,
  wallTrim: 0xff8a65,
  roofTrim: 0x5c6bc0,
  locker: [0x4fc3f7, 0xffb74d, 0xe57373, 0x81c784, 0xba68c8],
  wood: 0xa1683a,
  woodLight: 0xd7a46a,
  board: 0x2e5d4b,
  leaf: [0x43a047, 0x66bb6a, 0x2e7d32],
  trunk: 0x8d5a3b,
  sky: 0xbfe6ff,
  gold: 0xffd54f,
  fence: 0xffffff,
} as const;
