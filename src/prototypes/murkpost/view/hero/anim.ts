/** Blot's key poses. Every field is an offset from standing still, so any pose blends into any other. */
import type { HeroAnim } from '../../types';

export const REST = {
  /** Body offset: forward and up. */
  x: 0, y: 0,
  /** Stretch (+) or squash (−), keeping volume. */
  sq: 0,
  /** Positive leans back. */
  lean: 0, yaw: 0,
  /** Right (weapon) and left (shield) hand. */
  rx: 0, ry: 0, rz: 0, lx: 0, ly: 0, lz: 0,
  /** Weapon angle: positive draws back, negative brings it down in front. */
  wz: 0,
  melt: 0, shut: 0, drink: 0,
};
export type Pose = typeof REST;
type Key = [t: number, pose: Partial<Pose>];
export interface Clip { contact: number; keys: Key[]; hold?: boolean }

export const CLIPS: Record<Exclude<HeroAnim, 'idle' | 'walk'>, Clip> = {
  swing: { contact: 0.28, keys: [
    [0.17, { x: -0.07, lean: 0.24, sq: 0.08, rx: -0.14, ry: 0.3, wz: 1.15, yaw: -0.2 }],
    [0.28, { x: 0.22, lean: -0.24, sq: -0.1, rx: 0.3, ry: 0.02, rz: -0.08, wz: -1.25, yaw: 0.3, shut: 0.35 }],
    [0.41, { x: 0.24, lean: -0.26, sq: -0.08, rx: 0.3, ry: -0.02, rz: -0.12, wz: -1.42, yaw: 0.34, shut: 0.35 }],
    [0.53, { x: 0.05, lean: 0.07, sq: 0.05, rx: 0.02, wz: 0.1 }],
    [0.68, {}],
  ] },
  smash: { contact: 0.43, keys: [
    [0.22, { x: -0.05, y: 0.06, lean: 0.18, sq: 0.17, rx: -0.04, ry: 0.42, lx: -0.06, ly: 0.2, wz: 0.95 }],
    [0.34, { x: 0.04, y: 0.17, lean: 0.24, sq: 0.2, rx: -0.06, ry: 0.5, ly: 0.25, wz: 1.2 }],
    [0.43, { x: 0.2, sq: -0.28, lean: -0.24, rx: 0.3, ry: 0, rz: -0.06, wz: -1.42, shut: 0.6 }],
    [0.6, { x: 0.2, sq: -0.2, lean: -0.22, rx: 0.3, ry: -0.01, rz: -0.06, wz: -1.47, shut: 0.45 }],
    [0.74, { x: 0.06, sq: 0.1, lean: 0.04, rx: 0.08, wz: -0.2 }],
    [0.88, {}],
  ] },
  thrust: { contact: 0.27, keys: [
    [0.16, { x: -0.14, lean: 0.14, sq: -0.06, rx: -0.24, ry: 0.06, wz: -1.1 }],
    [0.27, { x: 0.32, lean: -0.22, sq: -0.06, rx: 0.36, ry: 0.06, rz: -0.24, wz: -1.33, shut: 0.3 }],
    [0.4, { x: 0.34, lean: -0.23, rx: 0.37, ry: 0.06, rz: -0.24, wz: -1.33, shut: 0.3 }],
    [0.52, { x: 0.05, lean: 0.05, sq: 0.04, rx: 0.02, wz: -0.2 }],
    [0.64, {}],
  ] },
  shoot: { contact: 0.33, keys: [
    [0.2, { x: -0.04, lean: 0.08, sq: -0.06, rx: 0.14, ry: 0.17, rz: -0.12, lx: 0.02, ly: 0.18, lz: 0.22 }],
    [0.29, { x: -0.06, lean: 0.14, sq: -0.09, rx: 0.14, ry: 0.18, rz: -0.12, lx: -0.14, ly: 0.19, lz: 0.2, shut: 0.45 }],
    [0.36, { x: -0.15, lean: 0.26, sq: 0.06, rx: 0.1, ry: 0.2, rz: -0.12, lx: -0.28, ly: 0.2, lz: 0.12, wz: 0.25 }],
    [0.54, { x: -0.04, lean: 0.02, rx: 0.08, ry: 0.1, rz: -0.06, lx: -0.08, ly: 0.06 }],
    [0.7, {}],
  ] },
  guard: { contact: 0.14, keys: [
    [0.14, { x: -0.08, sq: -0.14, lean: 0.16, lx: 0.14, ly: 0.14, lz: 0.2, rx: -0.14, wz: 0.35, shut: 0.25 }],
    [0.42, { x: -0.07, sq: -0.11, lean: 0.13, lx: 0.14, ly: 0.14, lz: 0.2, rx: -0.14, wz: 0.35, shut: 0.25 }],
    [0.54, { sq: 0.05, lx: 0.02 }],
    [0.64, {}],
  ] },
  drink: { contact: 0.36, keys: [
    [0.18, { sq: -0.08, lx: 0.1, ly: 0.2, lz: 0.22, drink: 1 }],
    [0.36, { sq: 0.08, lean: 0.24, lx: 0.02, ly: 0.3, lz: 0.26, drink: 1, shut: 1 }],
    [0.6, { sq: 0.05, lean: 0.27, lx: 0.02, ly: 0.31, lz: 0.26, drink: 1, shut: 1 }],
    [0.74, { sq: 0.14, lx: 0.08, ly: 0.14, lz: 0.1, drink: 1 }],
    [0.9, {}],
  ] },
  hurt: { contact: 0.06, keys: [
    [0.06, { x: -0.2, lean: 0.4, sq: -0.2, shut: 0.85, ry: 0.14, ly: 0.18, wz: 0.5 }],
    [0.2, { x: -0.17, lean: 0.2, sq: 0.12, shut: 0.7, ry: 0.06, wz: 0.2 }],
    [0.36, { x: -0.06, lean: -0.08, sq: -0.05, shut: 0.2 }],
    [0.55, {}],
  ] },
  cheer: { contact: 0.26, keys: [
    [0.11, { sq: -0.22, shut: 0.3 }],
    [0.26, { y: 0.26, sq: 0.18, ry: 0.42, rz: 0.04, ly: 0.34, lz: -0.04, wz: 0.45, shut: 0.7 }],
    [0.4, { sq: -0.18, ry: 0.2, ly: 0.2, wz: 0.2 }],
    [0.56, { y: 0.2, sq: 0.12, ry: 0.44, ly: 0.36, wz: 0.5, yaw: 0.35, shut: 0.7 }],
    [0.72, { sq: -0.13, ry: 0.2, ly: 0.2 }],
    [0.9, {}],
  ] },
  die: { contact: 0.2, hold: true, keys: [
    [0.16, { x: -0.1, lean: 0.3, sq: 0.18, ry: 0.2, ly: 0.2 }],
    [0.34, { x: -0.04, lean: -0.14, sq: -0.14, shut: 0.5 }],
    [1.15, { melt: 1, shut: 0.75, rx: 0.1, ry: -0.3, rz: 0.12, lx: 0.1, ly: -0.3, lz: -0.12, wz: -1.07 }],
  ] },
};

const smooth = (t: number) => t * t * (3 - 2 * t);
/** Fills `out` with the pose at time t of a clip that started from `from`. */
export function sample(clip: Clip, from: Pose, t: number, out: Pose): void {
  let t0 = 0, a: Partial<Pose> = from;
  for (const [t1, b] of clip.keys) {
    if (t <= t1) {
      const u = (t - t0) / (t1 - t0);
      // Into the blow: quick. Everything else eases both ends.
      const k = t1 === clip.contact ? u * u : smooth(u);
      for (const key in REST) {
        const n = key as keyof Pose;
        const v0 = a[n] ?? 0, v1 = b[n] ?? 0;
        out[n] = v0 + (v1 - v0) * k;
      }
      return;
    }
    t0 = t1;
    a = b;
  }
  Object.assign(out, REST, a);
}
export const length = (clip: Clip) => clip.keys[clip.keys.length - 1]![0];
