import * as THREE from 'three';
import { groundAt, resolveCircle, type Box } from '../worlds/colliders';

export const GRAVITY = 22;
export const JUMP_SPEED = 7.5;
export const RADIUS = 0.45;

export interface StepEvents {
  jumped: boolean;
  /** Downward speed when landing, or 0. */
  landed: number;
}

/** Walking, jumping and landing for the player, including standing on low blocks. pos.y is the height of the feet. */
export class PlayerBody {
  readonly pos = new THREE.Vector3();
  vy = 0;
  facing = Math.PI;
  speed = 0;
  grounded = true;

  /**
   * wish: desired direction on the ground (length 0..1). maxSpeed in metres per second.
   * Returns what happened so the game can play sounds and puffs.
   */
  step(dt: number, wish: THREE.Vector3, jump: boolean, maxSpeed: number, boxes: readonly Box[]): StepEvents {
    const ev: StepEvents = { jumped: false, landed: 0 };
    const target = Math.min(1, wish.length());
    this.speed += (target - this.speed) * Math.min(1, dt * 10);
    if (wish.lengthSq() > 0.0001) {
      const want = Math.atan2(wish.x, wish.z);
      const diff = Math.atan2(Math.sin(want - this.facing), Math.cos(want - this.facing));
      this.facing += diff * Math.min(1, dt * 12);
    }
    this.pos.x += Math.sin(this.facing) * this.speed * maxSpeed * dt;
    this.pos.z += Math.cos(this.facing) * this.speed * maxSpeed * dt;
    const fixed = resolveCircle(this.pos.x, this.pos.z, RADIUS, boxes, this.pos.y);
    this.pos.x = fixed.x;
    this.pos.z = fixed.z;

    if (jump && this.grounded) {
      this.vy = JUMP_SPEED;
      this.grounded = false;
      ev.jumped = true;
    }
    const floor = groundAt(this.pos.x, this.pos.z, boxes, this.pos.y);
    if (!this.grounded || this.pos.y > floor + 0.001) {
      this.vy -= GRAVITY * dt;
      this.pos.y += this.vy * dt;
      this.grounded = false;
      if (this.pos.y <= floor) {
        ev.landed = -this.vy;
        this.pos.y = floor;
        this.vy = 0;
        this.grounded = true;
      }
    } else {
      // Walking up a small step snaps onto it.
      this.pos.y = floor;
    }
    return ev;
  }

  place(x: number, z: number, y = 0): void {
    this.pos.set(x, y, z);
    this.vy = 0;
    this.speed = 0;
    this.grounded = true;
  }
}
