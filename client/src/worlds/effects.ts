import * as THREE from 'three';
import { PALETTE, toon } from './materials';

/** A spinning golden star with a light beam, so kids can spot it from across the yard. */
export function makeGoldenStar(): THREE.Group {
  const shape = new THREE.Shape();
  for (let i = 0; i < 10; i++) {
    const r = i % 2 === 0 ? 0.5 : 0.22;
    const a = (i / 10) * Math.PI * 2 + Math.PI / 2;
    const x = Math.cos(a) * r;
    const y = Math.sin(a) * r;
    if (i === 0) shape.moveTo(x, y);
    else shape.lineTo(x, y);
  }
  const geo = new THREE.ExtrudeGeometry(shape, { depth: 0.16, bevelEnabled: true, bevelSize: 0.05, bevelThickness: 0.05, bevelSegments: 1 });
  geo.center();
  const star = new THREE.Mesh(geo, toon(PALETTE.gold, { emissive: 0x6b4f00 }));
  star.castShadow = true;
  star.name = 'star';
  const g = new THREE.Group();
  g.add(star);
  const beam = new THREE.Mesh(
    new THREE.CylinderGeometry(0.35, 0.6, 14, 12, 1, true),
    new THREE.MeshBasicMaterial({ color: 0xfff59d, transparent: true, opacity: 0.22, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending }),
  );
  beam.position.y = 6.5;
  beam.name = 'beam';
  g.add(beam);
  return g;
}

/** Pooled little puffs for footsteps, landings and pickups. */
export class Puffs {
  private pool: { mesh: THREE.Mesh; vel: THREE.Vector3; life: number; max: number }[] = [];
  private geo = new THREE.SphereGeometry(0.12, 6, 5);
  constructor(private scene: THREE.Scene) {}

  emit(pos: THREE.Vector3, count: number, color: THREE.ColorRepresentation = 0xffffff, speed = 1.5, up = 1.5): void {
    for (let i = 0; i < count; i++) {
      let p = this.pool.find((q) => q.life <= 0);
      if (!p) {
        const mesh = new THREE.Mesh(this.geo, new THREE.MeshBasicMaterial({ color, transparent: true }));
        this.scene.add(mesh);
        p = { mesh, vel: new THREE.Vector3(), life: 0, max: 1 };
        this.pool.push(p);
      }
      (p.mesh.material as THREE.MeshBasicMaterial).color.set(color);
      p.mesh.position.copy(pos);
      const a = Math.random() * Math.PI * 2;
      p.vel.set(Math.cos(a) * speed * Math.random(), up * (0.5 + Math.random()), Math.sin(a) * speed * Math.random());
      p.max = p.life = 0.5 + Math.random() * 0.4;
      p.mesh.visible = true;
    }
  }

  update(dt: number): void {
    for (const p of this.pool) {
      if (p.life <= 0) continue;
      p.life -= dt;
      p.vel.y -= 4 * dt;
      p.mesh.position.addScaledVector(p.vel, dt);
      const k = Math.max(0, p.life / p.max);
      p.mesh.scale.setScalar(0.4 + k);
      (p.mesh.material as THREE.MeshBasicMaterial).opacity = k;
      if (p.life <= 0) p.mesh.visible = false;
    }
  }
}

/** A bouncing arrow over the player that points at the current goal, plus a ring at the goal. */
export class Guide {
  readonly arrow = new THREE.Group();
  readonly ring: THREE.Mesh;
  private t = 0;
  constructor(scene: THREE.Scene) {
    const cone = new THREE.Mesh(new THREE.ConeGeometry(0.35, 0.8, 4), toon(0x00e676, { emissive: 0x004d1f }));
    cone.rotation.x = Math.PI / 2;
    cone.position.z = 0.4;
    this.arrow.add(cone);
    scene.add(this.arrow);
    this.ring = new THREE.Mesh(new THREE.TorusGeometry(1.1, 0.09, 6, 32), new THREE.MeshBasicMaterial({ color: 0x00e676, transparent: true, opacity: 0.8 }));
    this.ring.rotation.x = -Math.PI / 2;
    scene.add(this.ring);
  }
  update(dt: number, from: THREE.Vector3, to: THREE.Vector3 | null): void {
    this.t += dt;
    const show = !!to && from.distanceTo(to) > 2.2;
    this.arrow.visible = show;
    this.ring.visible = !!to;
    if (!to) return;
    this.ring.position.set(to.x, 0.12, to.z);
    this.ring.scale.setScalar(1 + Math.sin(this.t * 4) * 0.12);
    if (!show) return;
    const dir = to.clone().sub(from).setY(0).normalize();
    this.arrow.position.set(from.x + dir.x * 1.6, 2.9 + Math.sin(this.t * 5) * 0.15, from.z + dir.z * 1.6);
    this.arrow.lookAt(this.arrow.position.clone().add(dir));
  }
}
