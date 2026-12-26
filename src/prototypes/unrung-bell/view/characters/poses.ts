/**
 * Procedural animation for every upright character. A pose is a flat array of channels (torso angles,
 * hand and foot targets, weapon direction) solved onto the rig with two-bone IK, so the same keys fit any
 * proportions: hands are measured in arm lengths, feet and hips in leg lengths.
 *
 * The Animator owns every joint except `rig.root`: place and turn a parent group (or the root), not the joints.
 * The weapon hangs on `rig.grip` pointing +Z. On two-handed holds the left hand sits about 0.55 arm lengths
 * behind the right, so the shaft needs to run back past it.
 */
import * as THREE from 'three';
import type { ActionView, FoeState, HeroState, StrikeAnim } from '../../types';
import type { Rig } from './rig';

export interface PoseInput {
  speed: number;
  /** Movement direction relative to facing, radians; positive is towards the character's left. */
  heading: number;
  state: HeroState | FoeState; time: number; length: number; action: ActionView | null;
  /** Head and upper body look offset. */
  lookYaw?: number; lookPitch?: number; charge?: number;
}
export interface PoseStyle {
  /** Two-handed staff, one blade, two-handed glaive, or bare hands. */
  hold: 'staff' | 'blade' | 'glaive' | 'empty';
  /** 0 light - 1 heavy: slower settling, wider stance, smaller bob. */
  weight: number;
  hunch?: number; armSpread?: number; float?: boolean;
  /** Radius in metres of a big head: hands are kept outside it. */
  head?: number;
}

// ---------------------------------------------------------------- channels

/** Hips offset, then torso angles (x leans forward, y turns left). */
const HX = 0, HY = 1, HZ = 2, HIPS = 3, SPINE = 6, CHEST = 9, HEAD = 12;
/** Right hand, weapon direction, right elbow pole, left hand, how much the left holds the shaft, its distance back, left elbow pole. */
const RH = 15, DIR = 18, RE = 21, LH = 24, ON = 27, SPREAD = 28, LE = 29;
/** Feet: x, height, z, yaw; pitch at the end. TURN spins hips and feet together. */
const FL = 32, FR = 36, FLP = 40, FRP = 41, TURN = 42;
const SIZE = 43;
type Pose = Float32Array;
type V3 = readonly [number, number, number];
interface Keys {
  hips?: V3; hipsR?: V3; spine?: V3; chest?: V3; head?: V3;
  r?: V3; dir?: V3; re?: V3; l?: V3; on?: number; spread?: number; le?: V3;
  /** x, height, z, and yaw. */
  fl?: readonly [number, number, number, number?]; fr?: readonly [number, number, number, number?];
  flp?: number; frp?: number; turn?: number;
}
const SLOTS: Record<keyof Keys, number> = { hips: HX, hipsR: HIPS, spine: SPINE, chest: CHEST, head: HEAD, r: RH, dir: DIR, re: RE, l: LH, on: ON, spread: SPREAD, le: LE, fl: FL, fr: FR, flp: FLP, frp: FRP, turn: TURN };

function make(base: Pose | null, keys: Keys): Pose {
  const p = base ? base.slice() : new Float32Array(SIZE);
  for (const name in keys) {
    const value = keys[name as keyof Keys]!;
    if (typeof value === 'number') p[SLOTS[name as keyof Keys]] = value;
    else for (let i = 0; i < value.length; i++) p[SLOTS[name as keyof Keys] + i] = value[i] ?? 0;
  }
  return p;
}
function mix(out: Pose, a: Pose, b: Pose, t: number): Pose {
  for (let i = 0; i < SIZE; i++) out[i]! = a[i]! + (b[i]! - a[i]!) * t;
  return out;
}

const clamp = THREE.MathUtils.clamp;
const smooth = (t: number): number => { const x = clamp(t, 0, 1); return x * x * (3 - 2 * x); };
const easeOut = (t: number): number => 1 - (1 - clamp(t, 0, 1)) ** 3;
const span = (t: number, a: number, b: number): number => clamp((t - a) / (b - a), 0, 1);

// ---------------------------------------------------------------- stances

const NEUTRAL = make(null, {
  r: [-0.45, -0.85, 0.18], dir: [-0.1, -0.35, 0.93], re: [-0.6, -0.3, -0.8], l: [0.45, -0.88, 0.1], le: [0.6, -0.3, -0.8],
  fl: [0.16, 0, 0.06, 0.12], fr: [-0.16, 0, -0.06, -0.18],
});

const STANCE: Record<PoseStyle['hold'], Pose> = {
  staff: make(NEUTRAL, {
    hips: [0, -0.07, 0], hipsR: [0, -0.22, 0], spine: [0.1, 0, 0], chest: [0.04, -0.08, 0], head: [-0.06, 0.28, 0],
    r: [-0.5, -0.56, 0.5], dir: [-0.56, 0.6, 0.57], re: [-0.9, -0.2, -0.35], on: 1, spread: 0.55, le: [0.7, -0.5, -0.4],
    fl: [0.2, 0, 0.2, 0.1], fr: [-0.2, 0, -0.16, -0.45],
  }),
  glaive: make(NEUTRAL, {
    hips: [0, -0.06, 0], hipsR: [0, -0.3, 0], spine: [0.1, 0, 0], head: [-0.05, 0.3, 0],
    r: [-0.45, -0.55, 0.45], dir: [-0.3, 0.75, 0.6], re: [-0.9, -0.2, -0.35], on: 1, spread: 0.55,
    fl: [0.2, 0, 0.22, 0.1], fr: [-0.2, 0, -0.18, -0.45],
  }),
  blade: make(NEUTRAL, {
    hips: [0, -0.06, 0], spine: [0.12, 0, 0], r: [-0.55, -0.62, 0.38], dir: [-0.2, 0.25, 0.95],
    l: [0.55, -0.7, 0.28], fl: [0.19, 0, 0.14, 0.15], fr: [-0.19, 0, -0.12, -0.3],
  }),
  empty: make(NEUTRAL, { hips: [0, -0.03, 0], r: [-0.48, -0.82, 0.2], l: [0.48, -0.82, 0.2] }),
};

// ---------------------------------------------------------------- strikes

/** Wind-up, two points along the swing, and where it ends. Keys are laid over the hold's stance. */
interface Strike { w: Keys; m: Keys; s: Keys; f: Keys }

const STRIKES: Record<StrikeAnim, Strike> = {
  // Cocked over the right shoulder, body wound right.
  slashR: {
    w: { hips: [-0.04, -0.12, -0.04], hipsR: [0, -0.5, 0], spine: [0.02, -0.3, -0.08], chest: [-0.08, -0.45, -0.06], head: [0, 0.95, 0], r: [-0.82, 0.12, -0.18], dir: [-0.65, 0.45, -0.62], re: [-1, -0.5, 0], spread: 0.4, l: [0.15, -0.3, 0.75], fr: [-0.22, 0, -0.22, -0.55] },
    m: { hips: [0, -0.13, 0.06], hipsR: [0, -0.15, 0], chest: [0.05, -0.15, 0], head: [0, 0.3, 0], r: [-0.72, -0.12, 0.58], dir: [-0.8, 0.05, 0.6], spread: 0.45 },
    s: { hips: [0.04, -0.15, 0.14], hipsR: [0, 0.2, 0], spine: [0.2, 0.15, 0], chest: [0.1, 0.25, 0], head: [0, -0.3, 0], r: [-0.1, -0.3, 0.85], dir: [0.15, -0.08, 1], spread: 0.45, l: [0.7, -0.5, -0.1], fl: [0.2, 0, 0.34, 0.1] },
    f: { hips: [0.07, -0.14, 0.14], hipsR: [0, 0.45, 0], spine: [0.16, 0.3, 0.06], chest: [0.08, 0.5, 0.05], head: [0, -0.9, 0], r: [0.28, -0.38, 0.5], dir: [0.95, -0.1, -0.28], re: [-0.3, -1, 0.1], spread: 0.3, l: [0.65, -0.55, -0.35], fl: [0.2, 0, 0.34, 0.1] },
  },
  // Backhand: wound up across the left shoulder, back half shown.
  slashL: {
    w: { hips: [0.04, -0.12, -0.02], hipsR: [0, 0.42, 0], spine: [0.04, 0.3, 0.08], chest: [-0.05, 0.5, 0.06], head: [0, -0.85, 0], r: [0.22, 0.02, 0.45], dir: [0.82, 0.45, -0.35], re: [-0.4, -0.6, 0.6], spread: 0.25, l: [0.75, -0.3, -0.1], fl: [0.22, 0, -0.1, 0.4], fr: [-0.2, 0, 0.16, -0.1] },
    m: { hips: [0, -0.13, 0.05], hipsR: [0, 0.1, 0], chest: [0.05, 0.1, 0], head: [0, -0.2, 0], r: [0.02, -0.12, 0.82], dir: [0.7, 0.02, 0.7], spread: 0.35 },
    s: { hips: [-0.04, -0.15, 0.12], hipsR: [0, -0.25, 0], spine: [0.18, -0.15, 0], chest: [0.08, -0.25, 0], head: [0, 0.35, 0], r: [-0.45, -0.24, 0.8], dir: [-0.25, -0.05, 0.97], spread: 0.45, fr: [-0.2, 0, 0.3, -0.1] },
    f: { hips: [-0.07, -0.13, 0.1], hipsR: [0, -0.5, 0], spine: [0.12, -0.3, -0.06], chest: [0.05, -0.5, -0.05], head: [0, 0.95, 0], r: [-0.88, -0.25, 0.1], dir: [-0.85, -0.05, -0.52], re: [-0.6, -1, 0.2], spread: 0.15, l: [0.5, -0.45, 0.45], fr: [-0.2, 0, 0.3, -0.1] },
  },
  // Coiled low, tip scraping behind; rips upwards.
  rise: {
    w: { hips: [-0.05, -0.4, -0.05], hipsR: [0, -0.4, 0], spine: [0.56, -0.2, 0], chest: [0.15, -0.25, -0.1], head: [-0.45, 0.6, 0], r: [-0.62, -0.82, -0.12], dir: [-0.3, -0.38, -0.88], re: [-0.8, 0, -0.6], spread: 0.2, l: [0.2, -0.65, 0.6], fl: [0.24, 0, 0.3, 0.1], fr: [-0.24, 0, -0.26, -0.6] },
    m: { hips: [0, -0.26, 0.06], hipsR: [0, -0.1, 0], spine: [0.35, 0, 0], head: [-0.3, 0.2, 0], r: [-0.55, -0.8, 0.5], dir: [-0.15, -0.55, 0.82], spread: 0.3 },
    s: { hips: [0, -0.07, 0.14], hipsR: [0, 0.15, 0], spine: [0, 0.1, 0], chest: [-0.1, 0.2, 0], head: [-0.1, -0.2, 0], r: [-0.3, -0.18, 0.82], dir: [0.02, 0.42, 0.9], spread: 0.45, fl: [0.2, 0, 0.32, 0.1] },
    f: { hips: [0, 0.035, 0.12], hipsR: [0, 0.3, 0], spine: [-0.2, 0.1, 0], chest: [-0.25, 0.25, 0.05], head: [-0.25, -0.45, 0], r: [-0.28, 0.6, 0.38], dir: [0.15, 0.85, -0.5], re: [-1, -0.2, 0.3], spread: 0.3, l: [0.65, -0.4, -0.35], fr: [-0.18, 0.04, -0.2, -0.3], frp: 0.5 },
  },
  // Hands over the head, staff hanging down the back, body arched.
  overhead: {
    w: { hips: [0, -0.02, -0.08], hipsR: [-0.1, -0.1, 0], spine: [-0.24, 0, 0], chest: [-0.28, 0, 0], head: [0.3, 0.1, 0], r: [-0.34, 0.76, 0.02], dir: [-0.14, 0.56, -0.82], re: [-1, 0.2, 0.35], le: [1, 0.2, 0.35], spread: 0.3, on: 1, l: [0.35, 0.65, 0.1], fl: [0.2, 0, 0.14, 0.15], fr: [-0.2, 0, -0.14, -0.35] },
    m: { hips: [0, -0.03, 0.04], spine: [0.05, 0, 0], chest: [0, 0, 0], head: [0, 0, 0], r: [-0.25, 0.68, 0.5], dir: [-0.05, 0.95, 0.3], re: [-1, -0.2, 0], le: [1, -0.2, 0], spread: 0.35, on: 1 },
    s: { hips: [0, -0.17, 0.16], hipsR: [0.1, 0, 0], spine: [0.38, 0, 0], chest: [0.22, 0, 0], head: [-0.35, 0, 0], r: [-0.14, -0.32, 0.86], dir: [0, -0.28, 0.96], spread: 0.45, on: 1, l: [0.2, -0.5, 0.6], fl: [0.2, 0, 0.38, 0.1] },
    f: { hips: [0, -0.24, 0.17], hipsR: [0.15, 0, 0], spine: [0.5, 0, 0], chest: [0.25, 0, 0], head: [-0.5, 0, 0], r: [-0.14, -0.7, 0.66], dir: [0, -0.5, 0.87], spread: 0.45, on: 1, l: [0.2, -0.8, 0.45], fl: [0.2, 0, 0.38, 0.1] },
  },
  // Drawn back level at the hip, tip on the target.
  thrust: {
    w: { hips: [-0.03, -0.18, -0.16], hipsR: [0, -0.7, 0], spine: [0.12, -0.15, 0], chest: [0.05, -0.2, 0], head: [-0.05, 0.95, 0], r: [-0.62, -0.42, -0.28], dir: [0.5, 0.03, 0.86], re: [-0.5, -0.1, -1], spread: -0.5, l: [0.05, -0.3, 0.8], fl: [0.18, 0, 0.3, 0], fr: [-0.24, 0, -0.26, -0.75] },
    m: { hips: [0, -0.2, 0.02], hipsR: [0, -0.3, 0], r: [-0.55, -0.35, 0.25], dir: [0.3, 0, 0.95], spread: -0.4 },
    s: { hips: [0.02, -0.24, 0.3], hipsR: [0, 0.3, 0], spine: [0.3, 0.15, 0], chest: [0.1, 0.25, 0], head: [-0.25, -0.6, 0], r: [-0.22, -0.16, 0.98], dir: [-0.12, 0, 1], spread: 0.45, l: [0.75, -0.4, -0.35], fl: [0.18, 0, 0.55, 0], fr: [-0.2, 0, -0.25, -0.5] },
    f: { hips: [0.02, -0.22, 0.27], hipsR: [0, 0.34, 0], spine: [0.28, 0.16, 0], chest: [0.1, 0.27, 0], head: [-0.25, -0.65, 0], r: [-0.2, -0.2, 0.95], dir: [-0.12, -0.03, 1], spread: 0.45, l: [0.75, -0.45, -0.3], fl: [0.18, 0, 0.55, 0], fr: [-0.2, 0, -0.25, -0.5] },
  },
  // Sinks to one side, staff laid along the ground.
  sweep: {
    w: { hips: [-0.12, -0.46, -0.05], hipsR: [0, -0.55, 0], spine: [0.52, -0.25, -0.14], chest: [0.1, -0.35, -0.1], head: [-0.35, 0.85, 0], r: [-0.85, -0.68, -0.05], dir: [-0.95, -0.12, -0.3], re: [-0.6, 0.2, -0.8], spread: 0.3, l: [0.2, -0.75, 0.6], fl: [0.3, 0, 0.18, 0.3], fr: [-0.36, 0, -0.16, -0.7] },
    m: { hips: [-0.04, -0.4, 0.05], hipsR: [0, -0.15, 0], spine: [0.42, 0, 0], head: [-0.35, 0.3, 0], r: [-0.6, -0.8, 0.55], dir: [-0.65, -0.3, 0.7], spread: 0.3 },
    s: { hips: [0, -0.4, 0.12], hipsR: [0, 0.25, 0], spine: [0.45, 0.15, 0], chest: [0.1, 0.2, 0], head: [-0.35, -0.3, 0], r: [-0.12, -0.72, 0.72], dir: [0.15, -0.12, 0.98], spread: 0.4, fl: [0.3, 0, 0.26, 0.3], fr: [-0.3, 0, -0.2, -0.5] },
    f: { hips: [0.08, -0.36, 0.1], hipsR: [0, 0.6, 0], spine: [0.4, 0.3, 0.1], chest: [0.1, 0.45, 0.08], head: [-0.3, -0.9, 0], r: [0.3, -0.68, 0.35], dir: [0.98, -0.1, -0.05], spread: 0.2, l: [0.7, -0.6, -0.2], fl: [0.3, 0, 0.26, 0.3], fr: [-0.3, 0, -0.2, -0.5] },
  },
  // Turns its back, weapon wrapped behind it, then whips right round.
  spin: {
    w: { hips: [0, -0.22, 0], hipsR: [0, -0.5, 0], spine: [0.2, -0.35, 0], chest: [0, -0.5, -0.1], head: [-0.1, 1.2, 0], turn: -0.9, r: [-0.6, -0.42, -0.5], dir: [0.92, 0.1, -0.38], re: [-1, 0, 0.3], on: 0, l: [0.3, -0.35, 0.65], fl: [0.22, 0, 0.1, 0.2], fr: [-0.22, 0, -0.1, -0.4] },
    m: { hips: [0, -0.2, 0], hipsR: [0, 0, 0], chest: [0, -0.2, 0], head: [-0.1, 0.3, 0], turn: 1.3, r: [-0.95, -0.22, 0.25], dir: [-0.95, 0, 0.3], on: 0, l: [0.85, -0.25, -0.2] },
    s: { hips: [0, -0.2, 0], chest: [0, 0.1, 0], head: [-0.1, 0, 0], turn: 4.2, r: [-0.92, -0.2, 0.35], dir: [-0.85, -0.03, 0.55], on: 0, l: [0.85, -0.25, -0.2] },
    f: { hips: [0, -0.22, 0], hipsR: [0, 0.3, 0], chest: [0.05, 0.35, 0], head: [-0.1, -0.5, 0], turn: Math.PI * 2, r: [-0.4, -0.35, 0.75], dir: [0.6, -0.05, 0.8], on: 0, l: [0.75, -0.45, -0.3] },
  },
  // Rears up tall with the weapon straight to the sky, then drives its point into the ground.
  slam: {
    w: { hips: [0, 0.04, -0.06], spine: [-0.18, 0, 0], chest: [-0.22, -0.1, 0], head: [-0.25, 0.1, 0], r: [-0.45, 0.68, 0.3], dir: [-0.05, 1, 0.02], re: [-1, -0.2, 0], le: [1, -0.2, 0], on: 1, spread: 0.3, l: [0.75, 0.45, 0.1], fl: [0.24, 0, 0.1, 0.25], fr: [-0.24, 0, -0.1, -0.35], flp: 0.35, frp: 0.35 },
    m: { hips: [0, 0, 0.02], spine: [0.05, 0, 0], r: [-0.35, 0.45, 0.65], dir: [0, 0.55, 0.83], on: 1, spread: 0.32 },
    s: { hips: [0, -0.32, 0.14], hipsR: [0.1, 0, 0], spine: [0.45, 0, 0], chest: [0.2, 0, 0], head: [-0.45, 0, 0], r: [-0.18, -0.52, 0.74], dir: [0, -0.82, 0.57], on: 1, spread: -0.28, l: [0.2, -0.6, 0.6], fl: [0.34, 0, 0.24, 0.4], fr: [-0.34, 0, -0.14, -0.55] },
    f: { hips: [0, -0.38, 0.15], hipsR: [0.12, 0, 0], spine: [0.52, 0, 0], chest: [0.22, 0, 0], head: [-0.55, 0, 0], r: [-0.18, -0.62, 0.7], dir: [0, -0.85, 0.52], on: 1, spread: -0.28, l: [0.2, -0.7, 0.55], fl: [0.34, 0, 0.24, 0.4], fr: [-0.34, 0, -0.14, -0.55] },
  },
  // Deep squat with arms swept back, into the air, lands with everything.
  leap: {
    w: { hips: [0, -0.4, -0.06], hipsR: [0.15, 0, 0], spine: [0.55, 0, 0], chest: [0.2, 0, 0], head: [-0.65, 0, 0], r: [-0.65, -0.65, -0.45], dir: [-0.25, -0.12, -0.96], re: [-0.8, 0, -0.6], on: 0, l: [0.65, -0.65, -0.45], fl: [0.22, 0, 0.06, 0.2], fr: [-0.22, 0, -0.14, -0.3] },
    m: { hips: [0, 0.6, 0.02], spine: [-0.15, 0, 0], chest: [-0.22, 0, 0], head: [0.15, 0, 0], r: [-0.34, 0.7, 0.05], dir: [-0.1, 0.25, -0.96], re: [-1, 0.2, 0.35], le: [1, 0.2, 0.35], on: 1, spread: 0.3, fl: [0.18, 0.75, -0.15, 0], fr: [-0.18, 0.6, -0.38, 0], flp: 0.6, frp: 0.8 },
    s: { hips: [0, -0.22, 0.14], spine: [0.4, 0, 0], chest: [0.2, 0, 0], head: [-0.35, 0, 0], r: [-0.14, -0.42, 0.82], dir: [0, -0.22, 0.97], on: 1, spread: 0.45, l: [0.2, -0.55, 0.6], fl: [0.24, 0, 0.36, 0.2], fr: [-0.24, 0, -0.2, -0.4] },
    f: { hips: [0, -0.34, 0.15], spine: [0.52, 0, 0], chest: [0.22, 0, 0], head: [-0.5, 0, 0], r: [-0.14, -0.72, 0.64], dir: [0, -0.3, 0.95], on: 1, spread: 0.45, l: [0.2, -0.8, 0.45], fl: [0.26, 0, 0.36, 0.2], fr: [-0.26, 0, -0.2, -0.4] },
  },
  // Head down, weapon couched under the arm, weight on the front foot; then runs in behind it.
  charge: {
    w: { hips: [0, -0.28, -0.12], hipsR: [0.15, -0.35, 0], spine: [0.45, -0.1, 0], chest: [0.2, -0.15, 0], head: [-0.6, 0.55, 0], r: [-0.6, -0.55, -0.15], dir: [0.3, -0.08, 0.95], re: [-0.5, 0.2, -1], on: 0, l: [0.45, -0.75, 0.55], fl: [0.18, 0, 0.3, 0], fr: [-0.2, 0.06, -0.5, -0.3], frp: 0.8 },
    m: { hips: [0, -0.2, 0.08], spine: [0.5, 0, 0], head: [-0.55, 0.1, 0], r: [-0.5, -0.45, 0.4], dir: [0.15, 0, 1], on: 0 },
    s: { hips: [0, -0.18, 0.22], spine: [0.55, 0, 0], chest: [0.2, 0.15, 0], head: [-0.6, -0.1, 0], r: [-0.35, -0.38, 0.8], dir: [0.02, 0, 1], on: 0, l: [0.65, -0.55, -0.45], fl: [0.18, 0.18, -0.4, 0], fr: [-0.18, 0, 0.45, 0], flp: 0.7 },
    f: { hips: [0, -0.24, 0.2], spine: [0.45, 0, 0], chest: [0.12, 0.2, 0], head: [-0.5, -0.2, 0], r: [-0.3, -0.42, 0.82], dir: [0.02, -0.05, 1], on: 0, l: [0.65, -0.55, -0.4], fl: [0.22, 0, 0.45, 0], fr: [-0.2, 0, -0.35, -0.3] },
  },
  // Knee up to the chest, then the sole goes out.
  kick: {
    w: { hips: [0.08, 0, -0.08], hipsR: [-0.12, 0.15, 0], spine: [0.02, 0, 0], chest: [0.05, -0.2, 0], head: [0, 0.1, 0], r: [-0.82, -0.42, -0.1], dir: [-0.5, 0.75, 0.45], on: 0, l: [0.8, -0.35, 0.3], fl: [0.1, 0, -0.02, 0.4], fr: [-0.12, 0.6, 0.18, 0], frp: 0.5 },
    m: { hips: [0.06, 0, 0.06], fr: [-0.11, 0.62, 0.55, 0], frp: 0 },
    s: { hips: [0.05, -0.03, 0.2], hipsR: [-0.3, 0.3, 0], spine: [-0.1, 0, 0], chest: [0.08, 0, 0], head: [0.2, -0.2, 0], r: [-0.85, -0.45, -0.3], dir: [-0.6, 0.65, 0.45], on: 0, l: [0.85, -0.3, -0.2], fl: [0.1, 0, -0.02, 0.6], fr: [-0.1, 0.66, 0.86, 0], frp: -0.6 },
    f: { hips: [0.04, -0.06, 0.22], hipsR: [-0.2, 0.25, 0], head: [0.1, -0.2, 0], r: [-0.8, -0.55, -0.2], dir: [-0.5, 0.65, 0.55], on: 0, l: [0.8, -0.45, -0.1], fr: [-0.11, 0.4, 0.8, 0], frp: -0.3, fl: [0.1, 0, -0.02, 0.6] },
  },
  // Side on, left arm straight out sighting down it.
  shoot: {
    w: { hips: [0, -0.14, -0.05], hipsR: [0, -0.55, 0], spine: [0.04, -0.2, 0], chest: [0, -0.35, 0], head: [0, 1.05, 0], r: [-0.66, -0.66, -0.2], dir: [-0.45, -0.25, -0.86], on: 0, l: [0.02, -0.04, 1], le: [0.6, -0.7, -0.2], fl: [0.2, 0, 0.24, 0], fr: [-0.22, 0, -0.2, -0.7] },
    m: { l: [0.02, -0.02, 1] },
    s: { hips: [0, -0.15, -0.14], spine: [-0.14, -0.2, 0], chest: [-0.12, -0.5, 0], head: [0.15, 1.1, 0], l: [0.18, 0.18, 0.66], r: [-0.72, -0.6, -0.32] },
    f: { hips: [0, -0.14, -0.1], spine: [-0.03, -0.2, 0], chest: [-0.03, -0.38, 0], l: [0.04, 0, 0.95] },
  },
  // Arm cocked far back behind the head, then pitched.
  throw: {
    w: { hips: [0, -0.12, -0.14], hipsR: [0, 0.55, 0], spine: [-0.12, 0.3, 0], chest: [-0.18, 0.45, 0], head: [0.05, -0.95, 0], r: [-0.6, -0.55, 0.45], dir: [-0.5, 0.3, 0.8], on: 0, l: [0.68, 0.45, -0.65], le: [1, 0, 0], fl: [0.18, 0, -0.2, 0.5], fr: [-0.2, 0, 0.28, 0] },
    m: { hipsR: [0, 0.1, 0], chest: [0, 0.1, 0], head: [0, -0.2, 0], l: [0.62, 0.65, 0.35] },
    s: { hips: [0, -0.18, 0.18], hipsR: [0, -0.35, 0], spine: [0.3, -0.2, 0], chest: [0.15, -0.4, 0], head: [-0.25, 0.7, 0], l: [0.05, -0.1, 0.98], r: [-0.75, -0.6, -0.15], fl: [0.18, 0, 0.1, 0.1], fr: [-0.2, 0, 0.3, 0] },
    f: { hips: [0, -0.2, 0.18], hipsR: [0, -0.5, 0], spine: [0.38, -0.3, 0], chest: [0.18, -0.45, 0], head: [-0.3, 0.9, 0], l: [-0.4, -0.65, 0.6], r: [-0.75, -0.6, -0.3] },
  },
  // Arms raised high and wide, then brought down to the front.
  cast: {
    w: { hips: [0, 0.01, -0.04], spine: [-0.14, 0, 0], chest: [-0.2, 0, 0], head: [-0.18, 0, 0], r: [-0.88, 0.42, 0.15], dir: [-0.12, 1, 0.05], re: [-0.3, -1, -0.2], on: 0, l: [0.88, 0.42, 0.15], le: [0.3, -1, -0.2], fl: [0.22, 0, 0.04, 0.3], fr: [-0.22, 0, -0.04, -0.3] },
    m: { r: [-0.8, 0.3, 0.55], l: [0.8, 0.3, 0.55], on: 0 },
    s: { hips: [0, -0.2, 0.1], spine: [0.22, 0, 0], chest: [0.1, 0, 0], head: [-0.15, 0, 0], r: [-0.42, -0.2, 0.9], dir: [-0.1, 0.95, 0.3], on: 0, l: [0.22, -0.1, 0.96], fl: [0.3, 0, 0.14, 0.3], fr: [-0.3, 0, -0.12, -0.4] },
    f: { hips: [0, -0.21, 0.1], spine: [0.25, 0, 0], r: [-0.45, -0.28, 0.85], dir: [-0.1, 0.9, 0.42], on: 0, l: [0.25, -0.18, 0.94] },
  },
  // Curls in, then flings the chest open and howls.
  roar: {
    w: { hips: [0, -0.26, -0.04], spine: [0.5, 0, 0], chest: [0.3, 0, 0], head: [0.35, 0, 0], r: [-0.18, -0.55, 0.55], dir: [-0.7, 0.3, 0.65], on: 0, l: [0.18, -0.55, 0.55], fl: [0.24, 0, 0.08, 0.3], fr: [-0.24, 0, -0.08, -0.4] },
    m: { spine: [0.05, 0, 0], head: [-0.1, 0, 0], r: [-0.85, -0.3, 0.2], l: [0.85, -0.3, 0.2], on: 0 },
    s: { hips: [0, -0.1, 0.06], hipsR: [-0.05, 0, 0], spine: [-0.22, 0, 0], chest: [-0.35, 0, 0], head: [-0.6, 0, 0], r: [-0.85, -0.42, -0.32], dir: [-0.8, 0.45, 0.4], re: [-0.2, 0, -1], on: 0, l: [0.85, -0.42, -0.32], le: [0.2, 0, -1], fl: [0.34, 0, 0.12, 0.35], fr: [-0.34, 0, -0.1, -0.45] },
    f: { hips: [0, -0.12, 0.06], spine: [-0.2, 0, 0], chest: [-0.32, 0, 0], head: [-0.55, 0.12, 0], r: [-0.86, -0.46, -0.28], on: 0, l: [0.86, -0.46, -0.28] },
  },
  // Arms wide open and low, then clapped shut.
  grab: {
    w: { hips: [0, -0.24, -0.1], spine: [0.25, 0, 0], chest: [-0.08, 0, 0], head: [-0.3, 0, 0], r: [-1, -0.05, 0.25], dir: [-0.85, 0.45, -0.25], re: [-0.2, -1, -0.4], on: 0, l: [1, -0.05, 0.25], le: [0.2, -1, -0.4], fl: [0.3, 0, 0.12, 0.3], fr: [-0.3, 0, -0.16, -0.4] },
    m: { r: [-0.75, -0.2, 0.7], l: [0.75, -0.2, 0.7], on: 0 },
    s: { hips: [0, -0.22, 0.26], spine: [0.4, 0, 0], chest: [0.15, 0, 0], head: [-0.4, 0, 0], r: [-0.08, -0.35, 0.82], dir: [0.3, 0.8, 0.5], on: 0, l: [0.08, -0.3, 0.84], fl: [0.24, 0, 0.45, 0.2], fr: [-0.26, 0, -0.2, -0.4] },
    f: { hips: [0, -0.24, 0.24], spine: [0.45, 0, 0], r: [0.02, -0.42, 0.72], on: 0, l: [-0.02, -0.38, 0.74] },
  },
};

// ---------------------------------------------------------------- state poses

/** Keys laid over the stance for the states that aren't strikes. */
const K = {
  guard: { hips: [0, -0.18, -0.05], hipsR: [0, -0.15, 0], spine: [0.2, 0, 0], chest: [0.08, 0, 0], head: [-0.16, 0.15, 0], r: [-0.55, -0.08, 0.72], dir: [0.88, 0.46, 0.1], re: [-0.9, -0.5, 0], spread: -0.62, on: 1, l: [0.4, -0.16, 0.68], le: [0.9, -0.5, 0], fl: [0.24, 0, 0.24, 0.15], fr: [-0.24, 0, -0.22, -0.5] },
  parryR: { hips: [-0.06, -0.16, 0.06], hipsR: [0, -0.45, 0], spine: [0.08, -0.2, -0.06], chest: [-0.1, -0.35, -0.08], head: [-0.05, 0.85, 0], r: [-0.72, 0.02, 0.62], dir: [0.3, 0.9, 0.3], re: [-0.8, -0.6, 0], spread: 0.45, on: 1, l: [0.1, -0.4, 0.7], fl: [0.2, 0, 0.3, 0.1], fr: [-0.26, 0, -0.24, -0.6] },
  parryL: { hips: [0.06, -0.16, 0.06], hipsR: [0, 0.3, 0], spine: [0.08, 0.2, 0.06], chest: [-0.1, 0.4, 0.08], head: [-0.05, -0.65, 0], r: [-0.06, 0.02, 0.78], dir: [0.5, 0.82, 0.28], re: [-0.8, -0.6, 0], spread: 0.45, on: 1, l: [0.6, -0.45, 0.5], fl: [0.26, 0, -0.14, 0.45], fr: [-0.2, 0, 0.26, -0.1] },
  // Tucked into a ball, staff held level across: the view tumbles the whole body.
  dodge: { hips: [0, -0.36, 0], spine: [0.55, 0, 0], chest: [0.45, 0, 0], head: [0.4, 0, 0], r: [-0.55, -0.42, 0.55], dir: [1, 0.05, 0.05], on: 1, spread: -0.5, l: [0.4, -0.45, 0.55], fl: [0.2, 0.34, 0.2, 0], fr: [-0.2, 0.34, 0.16, 0], flp: 0.6, frp: 0.6 },
  drink: { hips: [0, -0.04, -0.04], spine: [-0.12, 0, 0], chest: [-0.14, 0, 0], head: [-0.42, 0.1, -0.1], r: [-0.55, -0.82, 0.1], dir: [-0.25, -0.2, 0.95], on: 0, l: [0.14, 0.06, 0.62], le: [1, -0.6, 0] },
  drinkUp: { head: [-0.55, 0.1, -0.12], l: [0.12, 0.2, 0.56], chest: [-0.2, 0, 0] },
  seal: { hips: [0, -0.16, 0], hipsR: [0, -0.1, 0], spine: [0.12, 0, 0], chest: [0, 0.1, 0], head: [0.08, 0, 0], r: [-0.68, -0.6, -0.1], dir: [-0.3, 0.9, -0.3], on: 0, l: [0.05, -0.12, 0.62], le: [1, -0.7, 0] },
  sealOut: { hips: [0, -0.24, 0.12], spine: [0.25, 0, 0], chest: [0.1, -0.35, 0], head: [-0.2, 0.3, 0], l: [0.05, -0.02, 1], fl: [0.24, 0, 0.36, 0.1], fr: [-0.24, 0, -0.24, -0.6] },
  hurt: { hips: [-0.05, -0.14, -0.3], hipsR: [-0.28, 0.35, 0], spine: [-0.42, 0.2, 0.12], chest: [-0.36, 0.3, 0.14], head: [-0.28, -0.35, 0.3], r: [-0.92, 0.05, -0.2], dir: [-0.75, 0.55, -0.35], on: 0, l: [0.92, 0.12, 0.15], fl: [0.22, 0.24, 0.24, 0.3], fr: [-0.24, 0, -0.44, -0.5], flp: -0.4 },
  reelA: { hips: [-0.08, -0.16, -0.08], spine: [0.3, 0.12, -0.14], chest: [0.16, 0.1, -0.12], head: [0.35, 0.1, -0.3], r: [-0.55, -0.88, 0.15], dir: [-0.3, -0.7, 0.65], on: 0, l: [0.55, -0.85, 0.2], fl: [0.28, 0, 0.1, 0.3], fr: [-0.28, 0, -0.18, -0.4] },
  reelB: { hips: [0.08, -0.2, 0.04], spine: [0.38, -0.12, 0.14], chest: [0.16, -0.1, 0.12], head: [0.28, -0.1, 0.3] },
  kneel: { hips: [0, -0.5, -0.04], spine: [0.32, 0, 0], chest: [0.2, 0, 0.05], head: [0.35, 0.1, 0.1], r: [-0.5, -0.65, 0.55], dir: [-0.08, -0.6, 0.8], on: 0, l: [0.3, -0.92, 0.45], fl: [0.22, 0, 0.3, 0.1], fr: [-0.22, 0.02, -0.55, -0.2], frp: 1.3 },
  back: { hips: [0, -0.83, -0.2], hipsR: [-1.45, 0, 0], spine: [-0.06, 0, 0], chest: [0, 0, 0], head: [0.25, 0.3, 0], r: [-1, -0.1, -0.16], dir: [-0.6, 0.75, -0.2], re: [-0.5, -0.5, 1], on: 0, l: [0.95, 0.15, -0.14], le: [0.5, -0.5, 1], fl: [0.24, 0.02, 0.62, 0.15], fr: [-0.26, 0.16, 0.42, -0.15], flp: -0.7, frp: -0.2 },
  face: { hips: [0, -0.82, 0.06], hipsR: [1.4, 0.15, 0], spine: [0.08, 0, 0], chest: [0.05, 0, 0.05], head: [-0.3, 0.7, 0.2], r: [-0.78, 0.45, 0.16], dir: [-0.5, 0.85, 0], re: [-1, 0, -1], on: 0, l: [0.6, -0.5, 0.2], le: [1, 0, -1], fl: [0.2, 0.02, -0.75, 0.2], fr: [-0.22, 0.02, -0.68, -0.3], flp: 1.3, frp: 1.3 },
  sit: { hips: [0, -0.72, -0.05], hipsR: [-0.1, 0, 0], spine: [0.14, 0, 0], chest: [0.06, 0, 0], head: [0.04, 0.15, 0.06], r: [-0.46, -0.78, 0.38], dir: [0.88, 0.14, 0.45], on: 0, l: [0.4, -0.75, 0.48], fl: [0.14, 0.03, 0.42, -0.9], fr: [-0.14, 0.03, 0.46, 0.9] },
  aim: { hips: [0, -0.14, -0.04], hipsR: [0, -0.4, 0], spine: [0.08, -0.15, 0], chest: [0, -0.3, 0], head: [0, 0.85, 0], r: [-0.66, -0.68, -0.18], dir: [-0.45, -0.2, -0.87], on: 0, l: [0.02, -0.04, 0.99], le: [0.6, -0.7, -0.2], fl: [0.2, 0, 0.22, 0], fr: [-0.22, 0, -0.18, -0.6] },
  recoil: { spine: [-0.12, -0.15, 0], chest: [-0.12, -0.45, 0], head: [0.12, 0.95, 0], l: [0.18, 0.16, 0.66], hips: [0, -0.16, -0.14] },
  notice: { hips: [0, 0.02, -0.08], spine: [-0.15, 0, 0], chest: [-0.15, 0, 0], head: [-0.2, 0, 0.18] },
  fatalCrouch: { hips: [0, -0.36, -0.08], spine: [0.48, -0.1, 0], chest: [0.15, -0.3, 0], head: [-0.55, 0.3, 0], r: [-0.6, -0.55, -0.35], dir: [-0.1, 0.05, -1], on: 0, l: [0.4, -0.5, 0.65], fl: [0.22, 0, 0.22, 0.1], fr: [-0.22, 0, -0.3, -0.4] },
  fatalAir: { hips: [0, 0.62, 0.12], hipsR: [0.1, 0, 0], spine: [-0.1, 0, 0], chest: [-0.18, 0, 0], head: [0.35, 0, 0], r: [-0.28, 0.6, 0.38], dir: [0, -0.55, 0.83], re: [-1, -0.1, 0], le: [1, -0.1, 0], on: 1, spread: -0.3, fl: [0.18, 0.8, 0.2, 0], fr: [-0.18, 0.55, -0.35, 0], flp: 0.4, frp: 0.8 },
  fatalDrive: { hips: [0, -0.32, 0.22], spine: [0.5, 0, 0], chest: [0.2, 0, 0], head: [-0.35, 0, 0], r: [-0.18, -0.5, 0.74], dir: [0, -0.82, 0.57], on: 1, spread: -0.28, fl: [0.26, 0, 0.42, 0.2], fr: [-0.3, 0, -0.26, -0.5] },
} satisfies Record<string, Keys>;
type StateKey = keyof typeof K;

const NO_FADE = new Set<string>(['hurt', 'parry']);

// ---------------------------------------------------------------- solving

const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _u = new THREE.Vector3(), _p = new THREE.Vector3(), _e = new THREE.Vector3();
const _x = new THREE.Vector3(), _y = new THREE.Vector3(), _z = new THREE.Vector3(), _t = new THREE.Vector3(), _d = new THREE.Vector3();
const _fore = new THREE.Vector3(), _pole = new THREE.Vector3();
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _qu = new THREE.Quaternion(), _qi = new THREE.Quaternion(), _qc = new THREE.Quaternion();
const _eu = new THREE.Euler(0, 0, 0, 'YXZ');

function frame(x: THREE.Vector3, down: THREE.Vector3, out: THREE.Quaternion): THREE.Quaternion {
  _y.copy(down).negate();
  _z.crossVectors(x, _y).normalize();
  _t.crossVectors(_y, _z);
  return out.setFromRotationMatrix(_m.makeBasis(_t, _y, _z));
}

/**
 * Point a two-bone limb from `upper` at `target` (in the upper joint's parent space), bending towards `pole`.
 * `sign` is 1 for elbows (bend with -x) and -1 for knees. Leaves the lower bone's direction in `_fore`.
 */
function limb(upper: THREE.Object3D, lower: THREE.Object3D, a: number, b: number, target: THREE.Vector3, pole: THREE.Vector3, sign: number): void {
  _u.subVectors(target, upper.position);
  const d = clamp(_u.length(), Math.abs(a - b) + 1e-4, (a + b) * 0.996);
  _u.normalize();
  _p.copy(pole).addScaledVector(_u, -pole.dot(_u));
  if (_p.lengthSq() < 1e-6) _p.set(0, 0, -sign).addScaledVector(_u, _u.z * sign);
  _p.normalize();
  const cos = clamp((a * a + d * d - b * b) / (2 * a * d), -1, 1);
  _e.copy(_u).multiplyScalar(cos).addScaledVector(_p, Math.sqrt(1 - cos * cos));
  _fore.copy(_u).multiplyScalar(d).addScaledVector(_e, -a).normalize();
  _x.crossVectors(_u, _p).multiplyScalar(sign).normalize();
  frame(_x, _e, upper.quaternion);
  frame(_x, _fore, _q);
  lower.quaternion.copy(upper.quaternion).invert().multiply(_q);
}

// ---------------------------------------------------------------- the animator

/** Seconds before the active phase that the weapon is already on its way. 0 for casts and shots, which have nothing to land. */
export function swingLead(action: ActionView): number {
  if (action.move === 'heavycharge' || action.anim === 'shoot' || action.anim === 'throw' || action.anim === 'cast' || action.anim === 'roar') return 0;
  const long = action.anim === 'spin' ? 0.2 : action.anim === 'leap' ? 0.24 : 0.1;
  return Math.min(long, action.duration * 0.45);
}

export class Animator {
  private swinging = false;
  private readonly from2 = new Float32Array(SIZE);
  private readonly rig: Rig;
  private readonly style: PoseStyle;
  private readonly stance: Pose;
  private readonly strikes = new Map<StrikeAnim, { w: Pose; m: Pose; s: Pose; f: Pose }>();
  private readonly keys = {} as Record<StateKey, Pose>;
  private readonly target: Pose = new Float32Array(SIZE);
  private readonly out: Pose = new Float32Array(SIZE);
  /** The blended pose before looking and springs are added, so they never pile up. */
  private readonly base: Pose = new Float32Array(SIZE);
  private readonly from: Pose = new Float32Array(SIZE);
  private readonly scratch: Pose = new Float32Array(SIZE);
  private readonly spring = new Float32Array(6);
  private readonly velocity = new Float32Array(6);
  private readonly arm: number;
  private readonly leg: number;
  private key = '';
  private lastTime = 0;
  private lastPhase = '';
  private fade = 0;
  private fadeFor = 0;
  private gait = 0;
  private clock = 0;
  private moving = 0;
  private parries = 0;
  private started = false;

  constructor(rig: Rig, style: PoseStyle) {
    this.rig = rig;
    this.style = style;
    const s = rig.size;
    this.arm = s.upperArm + s.foreArm;
    this.leg = s.thigh + s.shin;
    // Heavy bodies stand wider.
    this.stance = STANCE[style.hold].slice();
    this.stance[FL]! *= 1 + style.weight * 0.6;
    this.stance[FR]! *= 1 + style.weight * 0.6;
    this.stance[HY]! -= style.weight * 0.04;
    for (const anim of Object.keys(STRIKES) as StrikeAnim[]) {
      const k = STRIKES[anim];
      const w = make(this.stance, k.w), m = make(w, k.m), sPose = make(m, k.s), f = make(sPose, k.f);
      // Wide bodies would hide their own chest side-on, so they wind up less far round (head with them).
      if (anim === 'slashR' || anim === 'sweep') for (const at of [HIPS, SPINE, CHEST, HEAD]) w[at + 1]! *= 1 - 0.4 * style.weight;
      // A short blade laid back over the head disappears behind it: stand it up and out to the side.
      if (anim === 'overhead' && style.hold === 'blade') { w.set([-0.5, 0.82, 0.05], RH); w.set([0.1, 0.9, -0.35], DIR); }
      this.strikes.set(anim, { w, m, s: sPose, f });
    }
    for (const name of Object.keys(K) as StateKey[]) this.keys[name] = make(this.stance, K[name]);
    this.keys.reelB = make(this.keys.reelA, K.reelB);
    this.keys.sealOut = make(this.keys.seal, K.sealOut);
    this.keys.drinkUp = make(this.keys.drink, K.drinkUp);
    this.keys.recoil = make(this.keys.aim, K.recoil);
    this.base.set(this.stance);
  }

  update(input: PoseInput, dt: number): void {
    // Held in place: the body simply stops where it was.
    if (input.state === 'held' && this.started) return;
    this.clock += dt;
    const action = input.action;
    const key = action ? `${input.state}:${action.move}:${action.anim}` : input.state;
    const restarted = input.time < this.lastTime - 1e-4 || (action?.phase === 'windup' && this.lastPhase !== '' && this.lastPhase !== 'windup');
    if (key !== this.key || restarted) {
      if (input.state === 'parry') this.parries++;
      this.from.set(this.base);
      this.fadeFor = !this.started || NO_FADE.has(input.state) ? 0 : input.state === 'move' || input.state === 'idle' ? 0.16 : 0.08;
      this.fade = this.fadeFor;
      this.key = key;
    }
    this.lastTime = input.time;
    this.lastPhase = action?.phase ?? '';

    const moving = Math.min(1, input.speed / 0.6);
    this.moving += (moving - this.moving) * (this.started ? 1 - Math.exp(-dt * 14) : 1);

    this.swinging = false;
    this.build(input, dt);

    if (this.fade > 0) {
      this.fade = Math.max(0, this.fade - dt);
      const t = smooth(1 - this.fade / this.fadeFor);
      // A finished spin must not unwind.
      this.from[TURN]! -= Math.round((this.from[TURN]! - this.target[TURN]!) / (Math.PI * 2)) * Math.PI * 2;
      mix(this.base, this.from, this.target, t);
    } else this.base.set(this.target);

    this.out.set(this.base);
    this.settle(input, dt);
    this.apply(this.out);
    this.started = true;
  }

  // ---------------- target pose

  private build(input: PoseInput, dt: number): void {
    const p = this.target;
    const { state, time } = input;
    const length = Number.isFinite(input.length) && input.length > 0 ? input.length : 1;
    const t = clamp(time / length, 0, 1);
    const k = this.keys;
    p.set(this.stance);

    if (input.action && state !== 'fatal' && state !== 'hurt') {
      this.strike(input.action, input, dt);
      return;
    }
    switch (state) {
      case 'move': case 'idle': case 'light': case 'heavy': case 'strike':
        this.locomotion(input, dt, 1);
        break;
      case 'guard':
        p.set(k.guard);
        this.locomotion(input, dt, 0.25);
        break;
      case 'parry': {
        const side = this.parries % 2 ? k.parryR : k.parryL;
        // Snaps past the guard at once, holds, then comes back to guard.
        const hit = time < 0.05 ? 1.12 - time * 2.4 : 1;
        mix(p, k.guard, side, hit * (1 - 0.55 * smooth(span(t, 0.6, 1))));
        this.locomotion(input, dt, 0.2);
        break;
      }
      case 'dodge': {
        const amount = Math.min(easeOut(t / 0.12), 1 - smooth(span(t, 0.7, 1)) * 0.85);
        mix(p, this.stance, k.dodge, amount);
        break;
      }
      case 'aim':
        p.set(k.aim);
        if (input.charge) { p[HY]! -= input.charge * 0.08; p[FL + 2]! += input.charge * 0.1; }
        this.locomotion(input, dt, 0.6);
        break;
      case 'shoot': {
        const kick = time < 0.05 ? time / 0.05 : 1 - smooth(span(t, 0.15, 0.8));
        mix(p, k.aim, k.recoil, kick * (1 + (input.charge ?? 0) * 0.5));
        this.locomotion(input, dt, 0.6);
        break;
      }
      case 'drink': {
        const up = smooth(span(t, 0, 0.28)) * (1 - smooth(span(t, 0.82, 1)));
        mix(this.scratch, k.drink, k.drinkUp, smooth(span(t, 0.35, 0.6)));
        mix(p, this.stance, this.scratch, up);
        this.locomotion(input, dt, 0.3);
        break;
      }
      case 'still':
        // Two fingers to the brow, then thrust out.
        mix(this.scratch, k.seal, k.sealOut, easeOut(span(t, 0.3, 0.45)));
        mix(p, this.stance, this.scratch, smooth(span(t, 0, 0.2)) * (1 - smooth(span(t, 0.75, 1))));
        break;
      case 'spirit': {
        const cast = this.strikes.get('cast')!;
        mix(this.scratch, cast.w, cast.s, easeOut(span(t, 0.45, 0.6)));
        mix(p, this.stance, this.scratch, easeOut(span(t, 0, 0.3)) * (1 - smooth(span(t, 0.75, 1))));
        break;
      }
      case 'fatal':
        if (t < 0.22) mix(p, this.stance, k.fatalCrouch, easeOut(t / 0.22));
        else if (t < 0.42) mix(p, k.fatalCrouch, k.fatalAir, easeOut(span(t, 0.22, 0.42)));
        else if (t < 0.52) mix(p, k.fatalAir, k.fatalDrive, span(t, 0.42, 0.52) ** 2);
        else mix(p, k.fatalDrive, this.stance, smooth(span(t, 0.76, 1)));
        break;
      case 'hurt': {
        const amount = time < 0.07 ? 1 : 1 - smooth(span(t, 0.2, 1));
        mix(p, this.stance, k.hurt, amount);
        break;
      }
      case 'down': {
        const fall = span(time, 0, Math.min(0.34, length * 0.35));
        const rise = span(t, 0.62, 1);
        if (rise <= 0) {
          mix(p, k.hurt, k.back, fall * fall);
          // A small bounce as the back meets the ground.
          p[HY]! += Math.sin(span(time, 0.34, 0.55) * Math.PI) * 0.07;
        } else if (rise < 0.55) mix(p, k.back, k.kneel, smooth(rise / 0.55));
        else mix(p, k.kneel, this.stance, smooth(span(rise, 0.55, 1)));
        break;
      }
      case 'broken': case 'reeling': {
        const sway = Math.sin(this.clock * (state === 'broken' ? 7 : 3.4)) * 0.5 + 0.5;
        mix(this.scratch, k.reelA, k.reelB, sway);
        const into = easeOut(time / 0.22);
        mix(p, this.stance, this.scratch, into * (1 - (Number.isFinite(input.length) ? smooth(span(t, 0.88, 1)) : 0)));
        break;
      }
      case 'toppled': {
        mix(p, k.reelA, k.kneel, easeOut(time / 0.38));
        const breath = Math.sin(this.clock * 4) * 0.035;
        p[SPINE]! += breath; p[HEAD]! += breath;
        if (Number.isFinite(input.length)) mix(p, p, this.stance, smooth(span(t, 0.86, 1)));
        break;
      }
      case 'rest': {
        p.set(k.sit);
        p[CHEST]! += Math.sin(this.clock * 1.7) * 0.025;
        p[HEAD + 1]! += Math.sin(this.clock * 0.37) * 0.25;
        break;
      }
      case 'dead': case 'dying': {
        if (time < 0.45) mix(p, k.hurt, k.kneel, smooth(time / 0.45));
        else {
          mix(p, k.kneel, k.face, smooth(span(time, 0.55, 1.05)) ** 1.4);
          p[HY]! += Math.sin(span(time, 1.05, 1.3) * Math.PI) * 0.04;
        }
        break;
      }
      case 'notice': {
        const hop = easeOut(time / 0.16) * (1 - smooth(span(t, 0.6, 1)));
        mix(p, this.stance, k.notice, hop);
        p[HY]! += Math.sin(span(time, 0, 0.22) * Math.PI) * 0.06;
        break;
      }
      case 'intro': case 'shift': {
        const roar = this.strikes.get('roar')!;
        if (t < 0.4) mix(p, state === 'shift' ? k.kneel : this.stance, roar.w, smooth(t / 0.4));
        else if (t < 0.52) mix(p, roar.w, roar.s, easeOut(span(t, 0.4, 0.52)));
        else if (t < 0.85) {
          p.set(roar.s);
          p[HEAD + 1]! += Math.sin(this.clock * 31) * 0.05; p[CHEST]! += Math.sin(this.clock * 27) * 0.02;
        } else mix(p, roar.s, this.stance, smooth(span(t, 0.85, 1)));
        break;
      }
      case 'held': break;
    }
  }

  private strike(action: ActionView, input: PoseInput, dt: number): void {
    const p = this.target;
    const s = this.strikes.get(action.anim)!;
    const k = clamp(action.k, 0, 1);
    const charge = Math.max(action.charge, input.charge ?? 0);
    const lead = swingLead(action);
    if (action.phase === 'windup') {
      // Most of the way there early, then a slow creep: a delayed blow reads as held, not stuck.
      const reach = easeOut(k / 0.62) * 0.94 + span(k, 0.55, 1) * 0.14;
      mix(p, this.stance, s.w, reach * (1 + (action.fury ? 0.1 : 0) + charge * 0.08));
      const strain = (action.fury ? 0.6 : 0) + (charge > 0.95 ? 1 : charge * 0.4);
      p[HY]! -= (charge * 0.09 + (action.fury ? 0.05 : 0)) * reach;
      if (strain > 0 && k > 0.4) {
        const shake = Math.sin(this.clock * 55) * 0.016 * strain;
        p[CHEST + 2]! += shake; p[RH]! += shake; p[HEAD + 2]! -= shake;
      }
      // The blow lands the moment the sim turns active, so the swing itself is the tail of the wind-up.
      const left = (1 - k) * action.duration;
      if (left < lead) {
        this.swinging = true;
        const u = 1 - left / lead;
        this.from2.set(p);
        // A spin has to come all the way round to arrive in front.
        if (action.anim === 'spin') { if (u < 0.35) mix(p, this.from2, s.m, u / 0.35); else if (u < 0.7) mix(p, s.m, s.s, span(u, 0.35, 0.7)); else mix(p, s.s, s.f, span(u, 0.7, 1)); }
        else if (u < 0.5) mix(p, this.from2, s.m, (u / 0.5) ** 1.6); else mix(p, s.m, s.s, span(u, 0.5, 1));
      }
    } else if (action.phase === 'active') {
      if (lead > 0) {
        this.swinging = k < 0.4;
        // Held at full stretch for a beat, so the contact can be seen.
        mix(p, action.anim === 'spin' ? s.f : s.s, s.f, easeOut(span(k, 0.3, 1)));
      } else if (k < 0.18) mix(p, s.w, s.m, (k / 0.18) ** 1.5);
      else if (k < 0.4) mix(p, s.m, s.s, span(k, 0.18, 0.4));
      else mix(p, s.s, s.f, easeOut(span(k, 0.4, 1)));
      if (action.anim === 'charge' && input.speed > 0.5) this.locomotion(input, dt, 1, true);
    } else {
      const back = smooth(span(k, 0.34, 1));
      mix(p, s.f, this.stance, back);
      // The body settles a touch past the end of the swing before it comes back.
      const sink = Math.sin(span(k, 0, 0.45) * Math.PI);
      p[HY]! -= sink * 0.035 * (1 + this.style.weight);
      p[SPINE]! += sink * 0.04;
      p[TURN]! = s.f[TURN]!;
      if (back > 0.6) this.locomotion(input, dt, (back - 0.6) * 2.5 * this.moving);
    }
  }

  /** Walk and run, matched to the ground speed so feet don't slide. `amount` 0-1 lays it over the pose already there. */
  private locomotion(input: PoseInput, dt: number, amount: number, legsOnly = false): void {
    const p = this.target;
    const breath = Math.sin(this.clock * (2.4 - this.style.weight));
    if (this.style.float) {
      const sway = Math.sin(this.clock * 1.9);
      p[HY]! += 0.05 + sway * 0.045;
      for (const f of [FL, FR]) { p[f + 1]! += 0.16 + sway * 0.03; p[f + 2]! -= 0.1 + Math.min(0.3, input.speed * 0.06); }
      p[FLP]! = 0.9; p[FRP]! = 1.1;
      p[SPINE]! += Math.min(0.35, input.speed * 0.07) * Math.cos(input.heading);
      p[RH + 1]! += sway * 0.04; p[LH + 1]! -= sway * 0.04;
      return;
    }
    const moving = this.moving * amount;
    if (!legsOnly) {
      p[CHEST]! += breath * 0.022;
      p[HY]! += breath * 0.006 * (1 - moving);
      p[RH + 1]! += breath * 0.014; p[LH + 1]! += breath * 0.014; p[HEAD]! -= breath * 0.014;
    }
    const speed = Math.max(0, input.speed);
    const run = smooth(span(speed, 1.6, 3.6));
    const sideways = Math.abs(Math.sin(input.heading));
    /** Ground covered per full cycle, and the share of it each foot is planted. */
    const cycle = this.leg * (1.45 + run * 1.75) * (1 - 0.42 * sideways);
    const duty = 0.62 - run * 0.26;
    this.gait = (this.gait + (speed * dt) / cycle) % 1;
    if (moving <= 0.001) return;

    const stride = (cycle * duty) / this.leg;
    const dx = Math.sin(input.heading), dz = Math.cos(input.heading);
    const wide = this.rig.size.hipWidth / 2 / this.leg + sideways * 0.09 + this.style.weight * 0.05;
    for (let side = 0; side < 2; side++) {
      const foot = side ? FR : FL;
      const u = (this.gait + side * 0.5) % 1;
      let along: number, lift = 0, pitch = 0;
      if (u < duty) {
        const v = u / duty;
        along = stride * (0.5 - v);
        pitch = v > 0.7 ? (v - 0.7) * 1.6 : 0;
      } else {
        const v = (u - duty) / (1 - duty);
        along = stride * (-0.5 + v * v * (3 - 2 * v));
        lift = Math.sin(Math.PI * v) * (0.12 + run * 0.24);
        pitch = Math.sin(Math.PI * v) * (0.3 + run * 0.7) * (1 - v * 0.6);
      }
      const x = (side ? -wide : wide) + dx * along;
      const toe = clamp(Math.atan2(dx, Math.abs(dz) + 0.4), -0.7, 0.7) * (dz < -0.1 ? -1 : 1);
      p[foot]! += (x - p[foot]!) * moving;
      p[foot + 1]! += (lift - p[foot + 1]!) * moving;
      p[foot + 2]! += (dz * along - p[foot + 2]!) * moving;
      p[foot + 3]! += (toe - p[foot + 3]!) * moving * 0.8;
      const at = side ? FRP : FLP;
      p[at]! += (pitch - p[at]!) * moving;
    }
    const beat = Math.cos(this.gait * Math.PI * 4);
    const wave = Math.sin(this.gait * Math.PI * 2);
    const lean = (0.07 + run * 0.34) * moving;
    // Walking dips on the landing; running is highest between strides.
    p[HY]! += moving * (-0.03 - run * 0.05 + beat * (run > 0.5 ? -0.045 : 0.022) * (1 - this.style.weight * 0.6));
    p[HIPS + 1]! += moving * (-wave * (0.1 + run * 0.1) * dz + clamp(dx * dz, -0.5, 0.5) * 0.6 - p[HIPS + 1]! * 0.6);
    p[HIPS + 2]! += moving * wave * 0.035;
    if (legsOnly) return;
    p[SPINE]! += lean * dz;
    p[SPINE + 2]! -= lean * dx * 0.8;
    p[HEAD]! -= lean * dz * 0.7;
    p[CHEST + 1]! += moving * wave * (0.1 + run * 0.14);
    p[HEAD + 1]! += moving * (-p[HEAD + 1]! * 0.7 - wave * 0.06);
    if (amount < 0.9) return;

    // Running frees the left hand and carries the weapon back.
    const carry = run * moving;
    const hold = this.style.hold;
    if (hold === 'empty') {
      p[RH + 2]! += wave * (0.2 + run * 0.35) * moving; p[LH + 2]! -= wave * (0.2 + run * 0.35) * moving;
      p[RH + 1]! += run * 0.2 * moving; p[LH + 1]! += run * 0.2 * moving;
      return;
    }
    const long = hold !== 'blade';
    p[RH]! += carry * (-0.66 - p[RH]!);
    p[RH + 1]! += carry * (-0.62 + beat * 0.04 - p[RH + 1]!);
    p[RH + 2]! += carry * ((long ? 0.05 : -0.1) - wave * 0.16 - p[RH + 2]!);
    p[DIR]! += carry * (-0.42 - p[DIR]!);
    p[DIR + 1]! += carry * ((long ? 0.42 : -0.15) + beat * 0.05 - p[DIR + 1]!);
    p[DIR + 2]! += carry * (-0.82 - p[DIR + 2]!);
    p[ON]! *= 1 - moving * (0.35 + run * 0.65);
    p[LH]! += carry * (0.52 - p[LH]!);
    p[LH + 1]! += carry * (-0.58 + Math.abs(wave) * 0.16 - p[LH + 1]!);
    p[LH + 2]! += carry * (0.08 + wave * 0.62 - p[LH + 2]!);
  }

  /** Looking and carriage, then chest and head lag and overshoot a little so stops and swings carry through. */
  private settle(input: PoseInput, dt: number): void {
    const out = this.out;
    const look = clamp(input.lookYaw ?? 0, -1.3, 1.3), pitch = clamp(input.lookPitch ?? 0, -0.6, 0.6);
    out[CHEST + 1]! += look * 0.35; out[HEAD + 1]! += look * 0.55;
    out[CHEST]! -= pitch * 0.35; out[HEAD]! -= pitch * 0.55;
    const hunch = this.style.hunch ?? 0;
    out[SPINE]! += hunch * 0.3; out[CHEST]! += hunch * 0.3; out[HEAD]! -= hunch * 0.5;
    out[RH]! -= this.style.armSpread ?? 0; out[LH]! += this.style.armSpread ?? 0;

    const stiff = 34 - this.style.weight * 18;
    const snap = !this.started || input.state === 'hurt' || input.state === 'parry' || this.swinging;
    for (let i = 0; i < 6; i++) {
      const at = i < 3 ? CHEST + i : HEAD + i - 3;
      if (snap) { this.spring[i]! = out[at]!; this.velocity[i]! = 0; continue; }
      // Small fixed steps keep a stiff spring stable on a slow frame.
      for (let left = Math.min(dt, 0.1); left > 1e-6; left -= 1 / 120) {
        const h = Math.min(left, 1 / 120);
        this.velocity[i]! += ((out[at]! - this.spring[i]!) * stiff * stiff - this.velocity[i]! * 2 * 0.68 * stiff) * h;
        this.spring[i]! += this.velocity[i]! * h;
      }
      out[at]! = this.spring[i]!;
    }
  }

  // ---------------- onto the rig

  private apply(p: Pose): void {
    const { joints: j, size: s, hipHeight } = this.rig;
    const leg = this.leg, arm = this.arm;
    const turn = p[TURN]!, ct = Math.cos(turn), st = Math.sin(turn);

    const hx = p[HX]! * leg, hz = p[HZ]! * leg;
    j.hips.position.set(hx * ct + hz * st, hipHeight + p[HY]! * leg, hz * ct - hx * st);
    j.hips.rotation.set(p[HIPS]!, p[HIPS + 1]! + turn, p[HIPS + 2]!);
    j.spine.rotation.set(p[SPINE]!, p[SPINE + 1]!, p[SPINE + 2]!);
    j.chest.rotation.set(p[CHEST]!, p[CHEST + 1]!, p[CHEST + 2]!);
    // The head turns to the front however far the body is wound, within reason.
    const headYaw = clamp(p[HEAD + 1]!, -1.5, 1.5);
    j.neck.rotation.set(p[HEAD]! * 0.4, headYaw * 0.4, p[HEAD + 2]! * 0.4);
    j.head.rotation.set(p[HEAD]! * 0.6, headYaw * 0.6, p[HEAD + 2]! * 0.6);

    // Legs: targets are on the ground in the character's space.
    _qi.copy(j.hips.quaternion).invert();
    for (let side = 0; side < 2; side++) {
      const at = side ? FR : FL;
      const upper = side ? j.legR : j.legL, lower = side ? j.shinR : j.shinL, foot = side ? j.footR : j.footL;
      const fx = p[at]! * leg, fz = p[at + 2]! * leg;
      _a.set(fx * ct + fz * st, s.ankle + Math.max(0, p[at + 1]!) * leg, fz * ct - fx * st).sub(j.hips.position).applyQuaternion(_qi);
      const yaw = p[at + 3]! + turn;
      _pole.set(Math.sin(yaw) + (side ? -0.12 : 0.12), 0, Math.cos(yaw)).applyQuaternion(_qi);
      // Lying down, knees point to the sky rather than along the ground.
      if (Math.abs(p[HIPS]!) > 0.8) _pole.set(side ? -0.2 : 0.2, 0, 1);
      limb(upper, lower, s.thigh, s.shin, _a, _pole, -1);
      _qc.copy(j.hips.quaternion).multiply(upper.quaternion).multiply(lower.quaternion).invert();
      foot.quaternion.copy(_qc).multiply(_q.setFromEuler(_eu.set(p[side ? FRP : FLP]!, yaw, 0)));
    }

    // Arms: targets are in the chest's space, measured from between the shoulders.
    _d.set(p[DIR]!, p[DIR + 1]!, p[DIR + 2]!).normalize();
    _a.set(p[RH]! * arm, s.shoulderUp + p[RH + 1]! * arm, p[RH + 2]! * arm);
    this.clearHead(_a);
    _pole.set(p[RE]!, p[RE + 1]!, p[RE + 2]!);
    limb(j.armR, j.foreR, s.upperArm, s.foreArm, _a, _pole, 1);
    this.hand(j.handR, j.armR.quaternion, j.foreR.quaternion, _d);

    const long = this.style.hold === 'staff' || this.style.hold === 'glaive';
    const on = long ? clamp(p[ON]!, 0, 1) : 0;
    _b.set(p[LH]! * arm, s.shoulderUp + p[LH + 1]! * arm, p[LH + 2]! * arm);
    if (on > 0.001) {
      // Slide along the shaft until it's within reach of the left shoulder.
      let spread = p[SPREAD]! * arm;
      for (let i = 0; i < 5; i++) {
        _t.copy(_a).addScaledVector(_d, -spread);
        if (_t.distanceTo(j.armL.position) <= arm * 0.97) break;
        spread *= 0.6;
      }
      _b.lerp(_t, on);
    }
    this.clearHead(_b);
    _pole.set(p[LE]!, p[LE + 1]!, p[LE + 2]!);
    limb(j.armL, j.foreL, s.upperArm, s.foreArm, _b, _pole, 1);
    if (on > 0.5) this.hand(j.handL, j.armL.quaternion, j.foreL.quaternion, _d);
    else j.handL.rotation.set(-0.12, 0, 0);
  }

  private clearHead(hand: THREE.Vector3): void {
    const radius = this.style.head;
    if (!radius) return;
    const s = this.rig.size;
    _t.set(0, s.chestToNeck + s.neckToHead + radius * 0.8, 0);
    _e.subVectors(hand, _t);
    const d = _e.length(), least = radius + 0.045;
    if (d < least) hand.copy(_t).addScaledVector(d > 1e-4 ? _e.divideScalar(d) : _e.set(-1, 0, 0), least);
  }

  /** Turn a hand so its +Z (and the weapon's) points along `dir`, keeping the wrist in line with the forearm. */
  private hand(hand: THREE.Object3D, upper: THREE.Quaternion, lower: THREE.Quaternion, dir: THREE.Vector3): void {
    _qu.copy(upper).multiply(lower);
    _z.copy(dir);
    _y.set(0, 1, 0).applyQuaternion(_qu);
    _y.addScaledVector(_z, -_y.dot(_z));
    if (_y.lengthSq() < 0.02) { _y.set(0, 0, -1).applyQuaternion(_qu); _y.addScaledVector(_z, -_y.dot(_z)); }
    _y.normalize();
    _x.crossVectors(_y, _z);
    _q.setFromRotationMatrix(_m.makeBasis(_x, _y, _z));
    hand.quaternion.copy(_qu.invert()).multiply(_q);
  }
}
