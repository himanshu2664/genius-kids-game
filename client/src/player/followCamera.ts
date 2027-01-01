import * as THREE from 'three';

/** A third-person camera that trails the player, can be turned, and fades walls in the way. */
export class FollowCamera {
  yaw = 0;
  pitch = 0.62;
  distance = 13;
  private focus = new THREE.Vector3();
  private ray = new THREE.Raycaster();
  private faded = new Set<THREE.Mesh>();

  constructor(readonly camera: THREE.PerspectiveCamera, private occluders: THREE.Mesh[]) {}

  /** Switches to a new world's walls, restoring any that were faded. */
  setOccluders(list: THREE.Mesh[]): void {
    for (const m of this.occluders) {
      for (const mat of [m.material, ...(m.children as THREE.Mesh[]).map((c) => c.material)] as THREE.Material[]) {
        mat.opacity = 1;
        mat.depthWrite = true;
      }
    }
    this.occluders = list;
    this.faded.clear();
  }

  rotate(dx: number, dy = 0): void {
    this.yaw -= dx;
    this.pitch = THREE.MathUtils.clamp(this.pitch + dy, 0.35, 1.25);
  }

  zoom(delta: number): void {
    this.distance = THREE.MathUtils.clamp(this.distance + delta, 7, 22);
  }

  snap(target: THREE.Vector3): void {
    this.focus.copy(target);
    this.update(target, 1);
  }

  update(target: THREE.Vector3, dt: number): void {
    this.focus.lerp(target, 1 - Math.pow(0.0005, dt));
    const h = Math.cos(this.pitch) * this.distance;
    this.camera.position.set(
      this.focus.x + Math.sin(this.yaw) * h,
      this.focus.y + Math.sin(this.pitch) * this.distance + 1,
      this.focus.z + Math.cos(this.yaw) * h,
    );
    this.camera.lookAt(this.focus.x, this.focus.y + 1.2, this.focus.z);

    // Fade any wall between the camera and the player.
    // Check lines to the feet, head and just above, so tall signs fade too.
    const hits = new Set<THREE.Mesh>();
    for (const up of [0.2, 1.4, 3]) {
      const point = new THREE.Vector3(target.x, target.y + up, target.z);
      const dir = point.sub(this.camera.position);
      const len = dir.length();
      this.ray.set(this.camera.position, dir.normalize());
      this.ray.far = len;
      for (const h of this.ray.intersectObjects(this.occluders, false)) hits.add(h.object as THREE.Mesh);
    }
    for (const m of this.occluders) {
      const want = hits.has(m) ? 0.18 : 1;
      const mats = [m.material, ...(m.children as THREE.Mesh[]).map((c) => c.material)] as THREE.Material[];
      for (const mat of mats) {
        mat.opacity += (want - mat.opacity) * Math.min(1, dt * 10);
        mat.depthWrite = mat.opacity > 0.95;
      }
      if (want < 1) this.faded.add(m);
    }
  }

  /** Unit vectors for "forward" and "right" on the ground, as seen by the camera. */
  groundAxes(): { forward: THREE.Vector3; right: THREE.Vector3 } {
    const forward = new THREE.Vector3(-Math.sin(this.yaw), 0, -Math.cos(this.yaw));
    const right = new THREE.Vector3(-forward.z, 0, forward.x);
    return { forward, right };
  }
}
