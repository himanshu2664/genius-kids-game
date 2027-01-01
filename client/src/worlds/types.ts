import type * as THREE from 'three';
import type { Box } from './colliders';

export type WorldId = 'campus' | 'home' | 'space' | 'ocean' | 'sports' | 'build';

/** A place you can walk around in. Game rules (who to talk to, what happens) live in the game, not here. */
export interface World {
  id: WorldId;
  root: THREE.Group;
  colliders: Box[];
  /** Meshes that fade out when they block the camera's view of the player. */
  occluders: THREE.Mesh[];
  /** Meshes you can tap to walk to. */
  walkable: THREE.Object3D[];
  spawn: THREE.Vector3;
  /** Camera direction on arrival. */
  spawnYaw: number;
  sky: number;
  fog: [number, number];
  /** Hemisphere light: sky colour, ground colour, strength. */
  hemi: [number, number, number];
  sun: number;
  /** Named places: where characters stand, portals, exits. */
  spots: Record<string, THREE.Vector3>;
  update(dt: number, time: number): void;
}
