import * as THREE from 'three';
import type { AvatarLook } from '../core/save';
import { NameTag } from '../ui/hud';
import { Avatar, type AvatarExtras } from './avatar';

/** A character who stands in one place and turns to face you when you come close. */
export class Npc {
  readonly avatar: Avatar;
  readonly tag: NameTag;

  constructor(layer: HTMLElement, readonly name: string, look: AvatarLook, extras: AvatarExtras, readonly home: THREE.Vector3, readonly restYaw = 0) {
    this.avatar = new Avatar(look, extras);
    this.avatar.group.position.copy(home);
    this.avatar.group.rotation.y = restYaw;
    this.tag = new NameTag(layer, name, 'npc');
  }

  update(dt: number, player: THREE.Vector3): boolean {
    const to = player.clone().sub(this.avatar.group.position).setY(0);
    const near = to.length() < 3.6;
    const want = near ? Math.atan2(to.x, to.z) : this.restYaw;
    const cur = this.avatar.group.rotation.y;
    this.avatar.group.rotation.y = cur + Math.atan2(Math.sin(want - cur), Math.cos(want - cur)) * Math.min(1, dt * 4);
    this.avatar.update(dt, 0, 0);
    return near;
  }

  dispose(): void {
    this.avatar.group.removeFromParent();
    this.tag.remove();
  }
}
