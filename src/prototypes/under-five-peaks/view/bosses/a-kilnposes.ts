/** Every shape the Unfired King holds, written facing right. The giant's joints and the calf's (c...) share the tables. */
import type { V3 } from '../kit';
import type { Beats, Pose } from './body';
import { add } from './a-util';

/** Bend the giant's legs by `a` radians and drop him to match. */
export const stoop = (a: number, splay = 0.08): Pose => ({
  legL: [-a, 0, splay], shinL: [a * 2, 0, 0], footL: [-a, 0, -splay], legR: [-a, 0, -splay], shinR: [a * 2, 0, 0], footR: [-a, 0, splay], 'hips@': [0, -1.87 * (1 - Math.cos(a)), 0],
});
const arms = (l: V3, r: V3, fl: V3 = [-0.3, 0, 0], fr: V3 = fl, hl: V3 = [0, 0, 0], hr: V3 = hl): Pose => ({ armL: l, armR: r, foreL: fl, foreR: fr, fistL: hl, fistR: hr });

export const IDLE: Pose = add(stoop(0.2), { chest: [0.2, 0, 0], head: [-0.06, 0, 0] }, arms([-0.22, 0, 0.3], [-0.22, 0, -0.3], [-0.3, 0, 0]));

/** Down on his front knees: the calf's legs and neck by name. */
const limbs = (front: number, frontKnee: number, back: number, backKnee: number): Pose => ({ cfl: [front, 0, 0], cfr: [front, 0, 0], cfl2: [frontKnee, 0, 0], cfr2: [frontKnee, 0, 0], cbl: [back, 0,
  0], cbr: [back, 0, 0], cbl2: [backKnee, 0, 0], cbr2: [backKnee, 0, 0] });
export const CALF: Pose = add(limbs(0, 0, 0, 0), { cneck: [0, 0, 0], chead: [0.05, 0, 0] });

export const BEATS: Beats = {
  fist: {
    up: add(stoop(0.3), { 'hips@': [0, 0, -0.4], chest: [-0.22, -0.55, -0.1], head: [0.1, 0.45, 0], jaw: [0.45, 0, 0] }, arms([-1.1, 0, 0.35], [-3.05, 0, -0.35], [-0.5, 0, 0], [-0.8, 0, 0], [0, 0,
      0], [-0.4, 0, 0])),
    hit: add(stoop(0.55), { 'hips@': [0, 0, 1.0], chest: [0.55, 0.45, 0.08], head: [-0.4, -0.3, 0], jaw: [0.7, 0, 0], 'armR@': [0, 0, 0.5] }, arms([0.6, 0, 0.4], [-1.25, 0, 0.05], [-0.4, 0, 0],
      [-0.05, 0, 0])),
  },
  otherfist: {
    up: add(stoop(0.35), { 'hips@': [0, 0, -0.2], chest: [-0.15, 0.7, 0.1], head: [0.05, -0.5, 0], jaw: [0.45, 0, 0] }, arms([-3.05, 0, 0.35], [-0.9, 0, -0.4], [-0.8, 0, 0], [-0.5, 0, 0], [-0.4, 0,
      0], [0, 0, 0])),
    hit: add(stoop(0.55), { 'hips@': [0, 0, 1.0], chest: [0.55, -0.45, -0.08], head: [-0.4, 0.3, 0], jaw: [0.7, 0, 0], 'armL@': [0, 0, 0.5] }, arms([-1.25, 0, -0.05], [0.6, 0, -0.4], [-0.05, 0, 0],
      [-0.4, 0, 0])),
  },
  bothfists: {
    up: add(stoop(0.06, 0.18), { 'hips@': [0, 0.15, -0.4], chest: [-0.5, 0, 0], head: [-0.15, 0, 0], jaw: [0.9, 0, 0] }, arms([-3.0, 0, 0.42], [-3.0, 0, -0.42], [-0.3, 0, -0.2], [-0.3, 0, 0.2])),
    hit: add(stoop(0.9, 0.2), { 'hips@': [0, 0, 0.7], chest: [0.95, 0, 0], head: [-0.75, 0, 0], jaw: [0.6, 0, 0] }, arms([-1.45, 0, 0.14], [-1.45, 0, -0.14], [-0.05, 0, 0])),
    reach: 0.6,
  },
  // Head back and the stacks up, as the crown boils over.
  drips: {
    up: add(stoop(0.45, 0.2), { chest: [-0.2, 0, 0], head: [-0.55, 0, 0], jaw: [1.0, 0, 0], 'crown@': [0, 0.25, 0] }, arms([0.15, 0, 1.15], [0.15, 0, -1.15], [-1.4, 0, 0])),
    hit: add(stoop(0.25, 0.2), { chest: [-0.32, 0, 0], head: [-0.7, 0, 0], jaw: [1.1, 0, 0], 'crown@': [0, 0.4, 0] }, arms([-0.2, 0, 1.4], [-0.2, 0, -1.4], [-0.9, 0, 0])),
  },
  // Arms dragged right back, belly out, door open.
  furnace: {
    up: add(stoop(0.4, 0.25), { 'hips@': [0, 0, 0.15], chest: [-0.34, 0, 0], head: [-0.1, 0, 0], jaw: [0.5, 0, 0] }, arms([0.75, 0, 1.3], [0.75, 0, -1.3], [-1.4, 0, 0])),
    hit: add(stoop(0.6, 0.25), { 'hips@': [0, 0, 0.45], chest: [-0.12, 0, 0], head: [0.15, 0, 0], jaw: [1.1, 0, 0] }, arms([1.1, 0, 1.15], [1.1, 0, -1.15], [-0.7, 0, 0])),
  },
  // Head down, one hoof scraping: everything says where he's going.
  charge: {
    up: add(stoop(0.6), { 'hips@': [0, 0, -0.6], chest: [0.75, 0, 0], head: [-0.2, 0, 0], 'head@': [0, -0.35, 0.65], legR: [1.0, 0, 0], shinR: [-0.3, 0, 0] }, arms([0.55, 0, 0.45], [0.55, 0, -0.45],
      [-1.1, 0, 0])),
    hit: add(stoop(0.35), { 'hips@': [0, 0, 0.6], chest: [0.85, 0, 0], head: [-0.3, 0, 0], 'head@': [0, -0.3, 0.35], legL: [-0.6, 0, 0], legR: [0.7, 0, 0] }, arms([0.9, 0, 0.35], [-1.0, 0, -0.35],
      [-1.0, 0, 0])),
    reach: 0.55,
  },
  reglaze: {
    up: add(stoop(0.5), { chest: [0.5, 0, 0], head: [0.35, 0, 0] }, arms([-1.1, 0, -0.35], [-1.1, 0, 0.35], [-1.6, 0, -0.5], [-1.6, 0, 0.5])),
    hit: add(stoop(0.1, 0.2), { chest: [-0.3, 0, 0], head: [-0.45, 0, 0], jaw: [1.0, 0, 0] }, arms([-0.4, 0, 1.7], [-0.4, 0, -1.7], [-0.2, 0, 0.3], [-0.2, 0, -0.3])),
  },
  // Fists to his own shoulders, elbows wide as a yoke; then both flung out at you.
  shards: {
    up: add(stoop(0.55, 0.2), { chest: [0.25, 0, 0], head: [0.3, 0, 0] }, arms([-0.5, 0, 1.75], [-0.5, 0, -1.75], [-1.2, 0, -2.0], [-1.2, 0, 2.0])),
    hit: add(stoop(0.25), { chest: [0.1, 0, 0], head: [-0.2, 0, 0], jaw: [0.6, 0, 0] }, arms([-1.6, 0, 0.75], [-1.6, 0, -0.75], [0, 0, 0.1], [0, 0, -0.1])),
  },
  leapback: {
    up: add(stoop(1.05, 0.2), { chest: [0.55, 0, 0], head: [-0.35, 0, 0] }, arms([0.9, 0, 0.45], [0.9, 0, -0.45], [-0.3, 0, 0])),
    hit: { chest: [-0.15, 0, 0], head: [0.2, 0, 0], jaw: [0.8, 0, 0], ...arms([-2.7, 0, 0.6], [-2.7, 0, -0.6], [-0.4, 0, 0]), legL: [-1.1, 0, 0.3], legR: [-1.1, 0, -0.3], shinL: [1.6, 0, 0],
      shinR: [1.6, 0, 0] },
    left: add(stoop(0.95, 0.25), { chest: [0.7, 0, 0], head: [-0.5, 0, 0] }, arms([-0.8, 0, 0.5], [-0.8, 0, -0.5], [-0.3, 0, 0])),
    reach: 0.8,
  },
  // ---------------------------------------------------------------- the calf
  butt: {
    up: add(limbs(0.55, -0.7, -0.5, 0.75), { 'cbody@': [0, -0.2, -0.35], cbody: [0.28, 0, 0], cneck: [0.85, 0, 0], chead: [-0.3, 0, 0] }),
    hit: add(limbs(-0.9, 0.2, 0.9, 0.1), { 'cbody@': [0, 0.1, 0.45], cbody: [0.08, 0, 0], cneck: [0.7, 0, 0], chead: [-0.4, 0, 0] }),
    reach: 0.55,
  },
  pant: {
    up: add(limbs(-0.3, 0.15, 0.3, -0.15), { 'cbody@': [0, -0.2, 0], cneck: [0.7, 0, 0], chead: [0.05, 0, 0] }),
    hit: add(limbs(-0.32, 0.18, 0.32, -0.18), { 'cbody@': [0, -0.25, 0], cneck: [0.8, 0, 0], chead: [0.05, 0, 0] }),
  },
  // Right up on the hind legs, then stamping.
  tantrum: {
    up: add(limbs(-1.3, 1.9, 0.95, -0.2), { 'cbody@': [0, 0.45, -0.25], cbody: [-0.95, 0, 0], cneck: [0.2, 0, 0], chead: [0.5, 0, 0] }),
    hit: add(limbs(-0.1, 0.1, 0.25, 0.2), { 'cbody@': [0, -0.28, 0.2], cbody: [0.22, 0, 0], cneck: [0.55, 0, 0], chead: [0.1, 0, 0] }),
  },
  bounce: {
    up: add(limbs(-0.9, 1.9, -0.9, 1.9), { 'cbody@': [0, -0.62, 0], cbody: [-0.1, 0, 0], cneck: [-0.1, 0, 0], chead: [0.2, 0, 0] }),
    hit: add(limbs(-1.2, 0.5, 1.15, 0.2), { cbody: [-0.15, 0, 0], cneck: [0.15, 0, 0] }),
    left: add(limbs(-0.5, 1.1, -0.5, 1.1), { 'cbody@': [0, -0.35, 0], cneck: [0.3, 0, 0] }),
  },
  // Throws its head back and bawls the last of the fire into the air.
  spill: {
    up: add(limbs(-0.2, 0.4, -0.7, 1.4), { 'cbody@': [0, -0.3, -0.2], cbody: [-0.35, 0, 0], cneck: [-0.55, 0, 0], chead: [-0.6, 0, 0] }),
    hit: add(limbs(-0.4, 0.1, 0.1, 0.1), { 'cbody@': [0, 0.1, 0.1], cbody: [-0.15, 0, 0], cneck: [-0.3, 0, 0], chead: [-0.9, 0, 0] }),
  },
};

export const DAZED: Pose = add(stoop(1.0, 0.25), { chest: [0.55, 0, 0], head: [0.45, 0, 0.25], jaw: [0.7, 0, 0] }, arms([-0.7, 0, 0.55], [-0.7, 0, -0.55], [-0.25, 0, 0]));
export const COLD: Pose = add(stoop(1.1, 0.3), { chest: [0.45, 0, 0], head: [0.55, 0, 0.12] }, arms([-0.55, 0, 0.2], [-0.55, 0, -0.2], [-0.1, 0, 0]));
export const ASLEEP: Pose = add(stoop(0.95, 0.2), { chest: [0.4, 0, 0], head: [0.45, 0, 0] }, arms([-0.6, 0, 0.1], [-0.6, 0, -0.1], [-0.2, 0, 0]));
export const ROUSED: Pose = add(stoop(0.15, 0.2), { chest: [-0.32, 0, 0], head: [-0.4, 0, 0], jaw: [1.1, 0, 0] }, arms([0.2, 0, 1.3], [0.2, 0, -1.3], [-1.1, 0, 0]));
/** The calf sat on its haunches, head hanging. */
export const SAT: Pose = add(limbs(-0.15, 0.05, -1.35, 2.3), { 'cbody@': [0, -0.55, -0.1], cbody: [-0.5, 0, 0], cneck: [0.55, 0, 0.1], chead: [0.55, 0, 0.18] });
export const LYING: Pose = add(limbs(-1.45, 2.2, -1.3, 2.4), { 'cbody@': [0, -0.72, 0], cbody: [0, 0, 0.08], cneck: [0.55, 0, 0.1], chead: [-0.2, 0, 0.3] });
export const BAWL: Pose = add(limbs(-0.3, 0.2, 0.2, 0.2), { cbody: [-0.2, 0, 0], cneck: [-0.5, 0, 0], chead: [-0.6, 0, 0] });
