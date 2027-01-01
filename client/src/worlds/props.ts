import * as THREE from 'three';
import { toon } from './materials';

/** Renders text to a canvas texture on a plane, for signs and boards. */
export function makeTextPlane(text: string, w: number, h: number, bg: string, fg: string): THREE.Mesh {
  const canvas = document.createElement('canvas');
  const scale = 128;
  canvas.width = Math.round(w * scale);
  canvas.height = Math.round(h * scale);
  const ctx = canvas.getContext('2d')!;
  if (bg !== 'transparent') {
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
  }
  ctx.fillStyle = fg;
  let size = canvas.height * 0.55;
  const font = (s: number) => `800 ${s}px "Baloo 2", "Trebuchet MS", system-ui, sans-serif`;
  ctx.font = font(size);
  while (ctx.measureText(text).width > canvas.width * 0.92 && size > 10) {
    size -= 2;
    ctx.font = font(size);
  }
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, canvas.width / 2, canvas.height / 2 + size * 0.05);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: tex, transparent: bg === 'transparent' }));
}

export function mesh(geo: THREE.BufferGeometry, mat: THREE.Material, x: number, y: number, z: number, cast = true, receive = true): THREE.Mesh {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.castShadow = cast;
  m.receiveShadow = receive;
  return m;
}

/** A glowing, swirling ring that leads to another world. */
export function makePortal(color: number, label: string): THREE.Group {
  const g = new THREE.Group();
  const ring = mesh(new THREE.TorusGeometry(1.6, 0.25, 10, 40), toon(color, { emissive: color }), 0, 2, 0);
  g.add(ring);
  const swirl = new THREE.Mesh(new THREE.CircleGeometry(1.45, 40), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.55, side: THREE.DoubleSide }));
  swirl.position.y = 2;
  swirl.name = 'swirl';
  g.add(swirl);
  const inner = new THREE.Mesh(new THREE.RingGeometry(0.4, 0.9, 5), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.5, side: THREE.DoubleSide }));
  inner.position.set(0, 2, 0.01);
  inner.name = 'inner';
  g.add(inner);
  const base = mesh(new THREE.CylinderGeometry(1.9, 2.1, 0.25, 24), toon(0xeceff1), 0, 0.12, 0);
  g.add(base);
  const sign = makeTextPlane(label, 3.6, 0.7, 'transparent', '#ffffff');
  sign.position.set(0, 4.1, 0);
  sign.name = 'sign';
  const signBg = new THREE.Mesh(new THREE.PlaneGeometry(3.8, 0.8), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.85 }));
  signBg.position.set(0, 4.1, -0.01);
  g.add(signBg, sign);
  return g;
}

export function spinPortal(g: THREE.Object3D, time: number, locked = false): void {
  const inner = g.getObjectByName('inner');
  const swirl = g.getObjectByName('swirl') as THREE.Mesh | undefined;
  if (inner) inner.rotation.z = time * 2;
  if (swirl) (swirl.material as THREE.MeshBasicMaterial).opacity = locked ? 0.15 : 0.45 + Math.sin(time * 3) * 0.15;
}

/** A glowing pad on the floor that marks something to interact with. */
export function makePad(color: number, r = 1.2): THREE.Mesh {
  const m = new THREE.Mesh(new THREE.RingGeometry(r * 0.75, r, 32), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.8, side: THREE.DoubleSide }));
  m.rotation.x = -Math.PI / 2;
  m.position.y = 0.13;
  return m;
}
