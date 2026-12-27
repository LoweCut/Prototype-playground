/**
 * Every shape Abbot Cinderpaw holds, written facing right (his right arm is the near one). Positive x swings a limb back
 * and leans a trunk forward; the left arm goes out with +z, the right with -z.
 */
import type { V3 } from '../kit';
import type { Beats, Pose } from './body';
import { add } from './a-util';

/** Bend both legs by `a` radians and drop the hips to match. */
export const crouch = (a: number, splay = 0.06): Pose => ({
  legL: [-a, 0, splay], shinL: [a * 2, 0, 0], footL: [-a, 0, -splay], legR: [-a, 0, -splay], shinR: [a * 2, 0, 0], footR: [-a, 0, splay], 'hips@': [0, -1.55 * (1 - Math.cos(a)), 0],
});
const arms = (l: V3, r: V3, fl: V3 = [-0.3, 0, 0], fr: V3 = fl, pl: V3 = [0, 0, 0], pr: V3 = pl): Pose => ({ armL: l, armR: r, foreL: fl, foreR: fr, pawL: pl, pawR: pr });

export const IDLE: Pose = add(crouch(0.22), { chest: [0.32, 0, 0], head: [-0.2, 0, 0.07] }, arms([-0.28, 0, 0.2], [-0.28, 0, -0.2], [-0.32, 0, 0]));
/** Bell loose: he stands lower, one paw back on the rope. */
export const IDLE2: Pose = add(crouch(0.36), { chest: [0.5, 0, 0], head: [-0.36, 0, 0.09] }, arms([-0.45, 0, 0.3], [0.35, 0, -0.45], [-0.5, 0, 0], [-0.6, 0, 0]));

/** Flat on his back or curled: the roll. `tight` 0-1. */
const ball = (tight: number): Pose => ({
  'hips@': [0, -0.55 + 0.75 * tight, -0.1], hips: [0.55 * tight, 0, 0], chest: [0.85 + 0.45 * tight, 0, 0], 'chest@': [0, -0.2 * tight, -0.15 * tight], head: [0.7 + 0.35 * tight, 0, 0], 'head@': [0,
    -0.5 * tight, -0.3 * tight], jaw: [0, 0, 0],
  armL: [-1.1, 0, 0.1], armR: [-1.1, 0, -0.1], foreL: [-1.5 - 0.3 * tight, 0, -0.5], foreR: [-1.5 - 0.3 * tight, 0, 0.5], pawL: [-0.6, 0, 0], pawR: [-0.6, 0, 0],
  legL: [-1.5 - 0.4 * tight, 0, 0.15], legR: [-1.5 - 0.4 * tight, 0, -0.15], shinL: [1.9 + 0.2 * tight, 0, 0], shinR: [1.9 + 0.2 * tight, 0, 0], footL: [-0.3, 0, 0], footR: [-0.3, 0, 0],
});

export const BEATS: Beats = {
  // The great paw goes up behind his head: the tallest shape he makes on his near side.
  swipe: {
    up: add(crouch(0.3), { 'hips@': [0, 0, -0.35], chest: [-0.28, -0.45, -0.12], head: [0.2, 0.4, 0.05], jaw: [0.35, 0, 0], 'armR@': [-0.15, 0.35, -0.2] }, arms([-1.2, 0, 0.5], [-3.15, 0, -0.32],
      [-0.5, 0, 0], [-0.55, 0, 0], [0, 0, 0], [-0.5, 0, 0])),
    hit: add(crouch(0.6), { 'hips@': [0, 0, 0.7], chest: [0.55, 0.35, 0.1], head: [-0.4, -0.2, 0], jaw: [0.75, 0, 0], 'armR@': [0, -0.1, 0.9] }, arms([0.9, 0, 0.5], [-1.5, 0, -0.18], [-0.3, 0, 0],
      [0, 0, 0], [0, 0, 0], [0.15, 0, 0])),
  },
  // Then back the other way: crouched almost to the floor, paw wound under his chin, the other flung out behind.
  backswipe: {
    up: add(crouch(1.0, 0.3), { chest: [0.7, 0.65, 0.1], head: [-0.55, -0.45, 0], jaw: [0.2, 0, 0] }, arms([1.7, 0, 0.35], [-1.35, 0, 1.25], [-0.3, 0, 0], [-1.3, 0, 0])),
    hit: add(crouch(0.4), { 'hips@': [0, 0.1, 0.8], chest: [0.1, -0.5, -0.12], head: [-0.1, 0.35, 0], jaw: [0.65, 0, 0], 'armR@': [-0.4, 0.2, 0.3] }, arms([-1.5, 0, 0.3], [-1.9, 0, -1.3], [-0.5, 0,
      0], [0, 0, 0])),
  },
  // Coils right down, leaps spread like a falling door, lands on his belly.
  bellyslam: {
    up: add(crouch(1.15, 0.3), { 'hips@': [0, -0.1, -0.5], hips: [0.3, 0, 0], chest: [0.85, 0, 0], head: [-1.2, 0, 0], jaw: [0.5, 0, 0] }, arms([1.95, 0, 0.6], [1.95, 0, -0.6], [-0.2, 0, 0])),
    hit: { 'hips@': [0, 0.3, 0.3], hips: [0.55, 0, 0], chest: [0.35, 0, 0], head: [-0.95, 0, 0], jaw: [0.8, 0, 0], ...arms([-2.5, 0, 1.0], [-2.5, 0, -1.0], [-0.25, 0, 0]), legL: [0.7, 0, 0.5],
      legR: [0.7, 0, -0.5], shinL: [0.55, 0, 0], shinR: [0.55, 0, 0] },
    left: { 'hips@': [0, -0.85, 0.2], hips: [0.55, 0, 0], chest: [0.75, 0, 0], 'chest@': [0, -0.1, 0], head: [-0.95, 0, 0.1], jaw: [0.35, 0, 0], ...arms([-1.55, 0, 1.15], [-1.55, 0, -1.15], [-0.3,
      0, 0]), legL: [-1.0, 0, 0.85], legR: [-1.0, 0, -0.85], shinL: [1.5, 0, 0], shinR: [1.5, 0, 0] },
    reach: 0.6,
  },
  bellroll: {
    up: add(ball(0.35), { 'hips@': [0, 0, -0.4] }), hit: ball(1),
    left: add(crouch(1.1, 0.35), { chest: [-0.15, 0, 0.18], head: [0.45, 0.2, 0.3], jaw: [0.5, 0, 0] }, arms([0.35, 0, 0.7], [0.35, 0, -0.7], [-0.2, 0, 0])),
    reach: 0.75,
  },
  // Both paws far back behind his head, leaning off the weight of the bell.
  overhead: {
    up: add(crouch(0.25, 0.15), { 'hips@': [0, 0, -0.4], chest: [-0.55, 0, 0], head: [0.35, 0, 0], jaw: [0.5, 0, 0] }, arms([-3.5, 0, 0.25], [-3.5, 0, -0.25], [-0.55, 0, 0], [-0.55, 0, 0], [-0.3, 0,
      0])),
    hit: add(crouch(0.85, 0.15), { 'hips@': [0, 0, 0.6], chest: [1.0, 0, 0], head: [-0.75, 0, 0], jaw: [0.7, 0, 0] }, arms([-1.65, 0, 0.12], [-1.65, 0, -0.12], [-0.1, 0, 0])),
    reach: 0.6,
  },
  // Twisted right round, bell trailing low behind: the tell is how small and wound he gets.
  lowswing: {
    up: add(crouch(0.95, 0.25), { 'hips@': [0, 0, -0.35], chest: [0.45, -1.0, -0.2], head: [-0.25, 0.85, 0] }, arms([0.3, -0.3, -0.6], [0.75, 0, -0.9], [-1.0, 0, 0], [-0.2, 0, 0])),
    hit: add(crouch(0.6, 0.2), { 'hips@': [0, 0, 0.5], chest: [0.4, 0.95, 0.15], head: [-0.3, -0.7, 0], jaw: [0.6, 0, 0] }, arms([-1.4, 0.2, 0.6], [-1.55, 0.5, 0.3], [-0.3, 0, 0], [-0.1, 0, 0])),
  },
  // Rears up to his full height, arms wide as if to bless, mouth open.
  toll: {
    up: add(crouch(0.05, 0.12), { 'hips@': [0, 0.25, 0], chest: [-0.45, 0, 0], head: [-0.5, 0, 0], jaw: [1.1, 0, 0] }, arms([-0.6, 0, 2.35], [-0.6, 0, -2.35], [0, 0, 0.4], [0, 0, -0.4], [0, 0, 0.3],
      [0, 0, -0.3])),
    hit: add(crouch(0.4, 0.2), { chest: [0.3, 0, 0], head: [-0.45, 0, 0], jaw: [1.0, 0, 0] }, arms([-1.5, 0, 1.25], [-1.5, 0, -1.25], [-0.9, 0, 0])),
    reach: 0.65,
  },
};

/** Clutching his head while the bell goes round inside it. */
export const DAZED: Pose = add(crouch(0.75, 0.3), { chest: [0.22, 0, 0], head: [0.28, 0, 0], jaw: [0.6, 0, 0], 'armL@': [0, 0.35, 0.15], 'armR@': [0, 0.35, 0.15] }, arms([-1.75, 0, 0.55], [-1.75, 0,
  -0.55], [-1.9, 0, -0.6], [-1.9, 0, 0.6], [-0.3, 0, 0]));
export const ROAR: Pose = add(crouch(0.45, 0.25), { chest: [-0.2, 0, 0], head: [-0.55, 0, 0], jaw: [1.1, 0, 0] }, arms([0.25, 0, 1.25], [0.25, 0, -1.25], [-0.9, 0, 0]));
export const SLUMP: Pose = add(crouch(0.6), { chest: [0.85, 0, 0], head: [0.35, 0, 0] }, arms([-0.7, 0, 0.1], [-0.7, 0, -0.1], [-0.2, 0, 0]));
/** Dropping onto his backside, legs out in front, and staying there. */
export const SIT: Pose = {
  'hips@': [0, -0.98, -0.55], hips: [-0.15, 0, 0], chest: [0.02, 0, 0.03], head: [0.34, 0, 0.18], jaw: [0.14, 0, 0],
  legL: [-1.55, 0.5, 0], legR: [-1.55, -0.5, 0], 'legL@': [0.3, 0, 0.75], 'legR@': [-0.3, 0, 0.75], shinL: [0.05, 0, 0], shinR: [0.05, 0, 0], footL: [-0.15, 0, 0], footR: [-0.15, 0, 0],
  ...arms([0.3, 0, 0.6], [0.3, 0, -0.6], [-0.7, 0, -0.2], [-0.7, 0, 0.2], [-0.5, 0, 0]),
};
/** Falling in from off the screen. */
export const FALLING: Pose = { chest: [0.2, 0, 0], head: [-0.2, 0, 0], jaw: [0.8, 0, 0], ...arms([-2.8, 0, 0.6], [-2.8, 0, -0.6], [-0.4, 0, 0]), legL: [-0.9, 0, 0.2], legR: [-0.2, 0, -0.2],
  shinL: [1.4, 0, 0], shinR: [0.9, 0, 0] };
export const LANDED: Pose = add(crouch(1.15, 0.35), { chest: [0.75, 0, 0], head: [-0.5, 0, 0] }, arms([-0.9, 0, 0.75], [-0.9, 0, -0.75], [-0.4, 0, 0]));
