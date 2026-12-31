import * as THREE from 'three';

/**
 * Collects keyboard, on-screen joystick and tap/click input.
 * A short tap means "walk there"; a drag turns the camera.
 */
export class Input {
  keys = new Set<string>();
  joy = new THREE.Vector2();
  jumpPressed = false;
  interactPressed = false;
  private drag: { id: number; x: number; y: number; moved: boolean } | null = null;

  constructor(
    canvas: HTMLCanvasElement,
    private onTap: (clientX: number, clientY: number) => void,
    private onDrag: (dx: number, dy: number) => void,
    private onZoom: (delta: number) => void,
  ) {
    window.addEventListener('keydown', (e) => {
      if ((e.target as HTMLElement)?.closest?.('.overlay')) return;
      const k = e.key.toLowerCase();
      this.keys.add(k);
      if (k === ' ') { this.jumpPressed = true; e.preventDefault(); }
      if (k === 'e' || k === 'enter') this.interactPressed = true;
    });
    window.addEventListener('keyup', (e) => this.keys.delete(e.key.toLowerCase()));
    window.addEventListener('blur', () => this.keys.clear());

    canvas.addEventListener('pointerdown', (e) => {
      canvas.setPointerCapture(e.pointerId);
      this.drag = { id: e.pointerId, x: e.clientX, y: e.clientY, moved: false };
    });
    canvas.addEventListener('pointermove', (e) => {
      const d = this.drag;
      if (!d || d.id !== e.pointerId) return;
      const dx = e.clientX - d.x;
      const dy = e.clientY - d.y;
      if (!d.moved && Math.hypot(dx, dy) < 10) return;
      d.moved = true;
      this.onDrag(dx * 0.006, dy * 0.004);
      d.x = e.clientX;
      d.y = e.clientY;
    });
    canvas.addEventListener('pointerup', (e) => {
      const d = this.drag;
      if (d && d.id === e.pointerId && !d.moved) this.onTap(e.clientX, e.clientY);
      this.drag = null;
    });
    canvas.addEventListener('pointercancel', () => (this.drag = null));
    canvas.addEventListener('wheel', (e) => { this.onZoom(Math.sign(e.deltaY) * 1.2); e.preventDefault(); }, { passive: false });
    canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  }

  /** Movement from keys and joystick, as (right, forward) in -1..1. */
  axes(): THREE.Vector2 {
    const k = this.keys;
    const v = new THREE.Vector2(
      (k.has('d') || k.has('arrowright') ? 1 : 0) - (k.has('a') || k.has('arrowleft') ? 1 : 0),
      (k.has('w') || k.has('arrowup') ? 1 : 0) - (k.has('s') || k.has('arrowdown') ? 1 : 0),
    );
    if (v.lengthSq() > 1) v.normalize();
    if (this.joy.lengthSq() > v.lengthSq()) v.copy(this.joy);
    return v;
  }

  turnKeys(): number {
    return (this.keys.has('q') ? 1 : 0) - (this.keys.has('r') ? 1 : 0);
  }

  consume(): { jump: boolean; interact: boolean } {
    const out = { jump: this.jumpPressed, interact: this.interactPressed };
    this.jumpPressed = false;
    this.interactPressed = false;
    return out;
  }
}

/** On-screen joystick for touch devices. */
export function mountJoystick(parent: HTMLElement, input: Input): HTMLElement {
  const base = document.createElement('div');
  base.className = 'joystick';
  const knob = document.createElement('div');
  knob.className = 'joystick-knob';
  base.appendChild(knob);
  parent.appendChild(base);
  let active: number | null = null;
  const R = 46;
  const set = (e: PointerEvent) => {
    const r = base.getBoundingClientRect();
    const dx = e.clientX - (r.left + r.width / 2);
    const dy = e.clientY - (r.top + r.height / 2);
    const len = Math.min(R, Math.hypot(dx, dy));
    const a = Math.atan2(dy, dx);
    const x = Math.cos(a) * len;
    const y = Math.sin(a) * len;
    knob.style.transform = `translate(${x}px, ${y}px)`;
    input.joy.set(x / R, -y / R);
  };
  base.addEventListener('pointerdown', (e) => { active = e.pointerId; base.setPointerCapture(e.pointerId); set(e); });
  base.addEventListener('pointermove', (e) => { if (e.pointerId === active) set(e); });
  const end = (e: PointerEvent) => {
    if (e.pointerId !== active) return;
    active = null;
    knob.style.transform = '';
    input.joy.set(0, 0);
  };
  base.addEventListener('pointerup', end);
  base.addEventListener('pointercancel', end);
  return base;
}
