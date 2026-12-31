/**
 * Frames the stage. Each shot names the box that must be on screen at z = 0; the camera keeps a
 * fixed distance (so the fog stays put) and opens its lens until that box fits the aspect.
 */
import * as THREE from 'three';

export type Shot = 'wide' | 'battle' | 'hero' | 'boss';
interface Frame { x: number; half: number; bottom: number; top: number; dist: number }

const SHOTS: Record<Shot, Frame> = {
  wide: { x: 0.5, half: 3.9, bottom: -0.5, top: 4.3, dist: 10 },
  battle: { x: 0.68, half: 3.4, bottom: -0.45, top: 3.8, dist: 9 },
  hero: { x: -1.6, half: 1.35, bottom: -0.35, top: 2.55, dist: 7.6 },
  boss: { x: 0.65, half: 3.45, bottom: -0.45, top: 4.2, dist: 9.4 },
};
const PITCH = THREE.MathUtils.degToRad(11);
const KEYS = ['x', 'half', 'bottom', 'top', 'dist'] as const;

export class StageCamera {
  reduced = false;
  shakeOn = true;
  /** Slides the picture by a fraction of the frame, to leave room for a card over it. */
  slide = { x: 0, y: 0 };
  private aspect: number;
  private goal: Frame = SHOTS.wide;
  private now: Frame = { ...SHOTS.wide };
  private kickX = 0;
  private kickV = 0;
  private trauma = 0;

  constructor(private camera: THREE.PerspectiveCamera) {
    this.aspect = camera.aspect;
    this.apply(0, 0);
  }

  setAspect(a: number): void {
    this.aspect = a > 0 ? a : 1;
    this.apply(0, 0);
  }

  focus(shot: Shot, instant = false): void {
    this.goal = SHOTS[shot];
    if (instant || this.reduced) { this.now = { ...this.goal }; this.apply(0, 0); }
  }

  /** One shove along a blow, which springs back. strength 0..1. */
  kick(dirX: number, strength: number): void {
    if (this.reduced || !this.shakeOn) return;
    this.kickV += Math.sign(dirX || 1) * Math.min(1, strength) * 3;
  }

  /** For the big moments. Grows with the square and the strongest wins. */
  shake(strength: number): void {
    if (this.reduced || !this.shakeOn) return;
    this.trauma = Math.max(this.trauma, Math.min(1, strength));
  }

  update(dt: number, time: number): void {
    dt = Math.min(dt, 0.05);
    const follow = 1 - Math.exp(-dt / 0.16);
    for (const k of KEYS) this.now[k] += (this.goal[k] - this.now[k]) * follow;
    this.kickV += (-260 * this.kickX - 24 * this.kickV) * dt;
    this.kickX += this.kickV * dt;
    this.trauma = Math.max(0, this.trauma - dt / 0.3);

    const on = !this.reduced && this.shakeOn;
    const short = (this.now.top - this.now.bottom); // world units on the short side, near enough
    const amp = on ? this.trauma * this.trauma * short * 0.03 : 0;
    const kick = on ? this.kickX : 0;
    const sway = this.reduced ? 0 : Math.sin(time * 0.23) * 0.035;
    this.apply(kick + amp * Math.sin(time * 143), amp * Math.cos(time * 178), sway);
  }

  private apply(dx: number, dy: number, sway = 0): void {
    const f = this.now, cam = this.camera;
    const halfH = (f.top - f.bottom) / 2;
    const half = Math.max(f.half / this.aspect, halfH);
    // Spare height goes mostly above, where the floating labels are.
    const y = f.bottom + half - Math.max(0, half - halfH) * 0.35;
    cam.aspect = this.aspect;
    cam.fov = THREE.MathUtils.radToDeg(2 * Math.atan(half / f.dist));
    cam.position.set(f.x + dx + sway, y + dy + Math.sin(PITCH) * f.dist, Math.cos(PITCH) * f.dist);
    cam.lookAt(f.x + dx, y + dy, 0);
    if (this.slide.x || this.slide.y) cam.setViewOffset(1000, 1000, -this.slide.x * 1000, -this.slide.y * 1000, 1000, 1000);
    else cam.clearViewOffset();
    cam.aspect = this.aspect;
    cam.updateProjectionMatrix();
  }
}
