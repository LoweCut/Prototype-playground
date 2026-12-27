/**
 * The Dune Magistrate: a very tall jerboa in court dress. Ears first, then hat wings, then an awful lot of red.
 * Also plays his own sand clones, from `mind.c0`/`c1` (copies of the same figure, tinted), and lives under the sand when `mind.depth` says so.
 */
import * as THREE from 'three';
import type { Foe, Frame } from '../../types';
import { bindFx, newFx, type Fx, type V3 } from '../kit';
import type { Lamp } from '../foes/model';
import { BossBody, clamp, gait, lerp, num, smooth, type Beats, type Pose } from './body';
import { copy, Grains, reach } from './b-limbs';
import { ear, paintMagistrate, panel, staff, TONES } from './b-magistrate-parts';

const { SAND, SAND_D, PALE, CRIM_D, GILT, INK } = TONES;
const UPPER = 0.95, FORE = 1.0, SINK = 5.75, HIPS = 2.35;
/** The staff: where the right hand is (in the figure's space) and how it's tipped. +rx brings the head forward. */
const st = (x: number, y: number, z: number, rx = 0, rz = 0): Pose => ({ 'staff@': [x, y, z], staff: [rx, 0, rz] });
/** Both ears: pitch (+ forward), splay (+ apart). */
const ears = (x: number, z = 0, other = x): Pose => ({ earL: [x, 0, -z], earR: [other, 0, z] });
/** Hips dropped by `d` and shifted `dz`, legs folded to keep the feet down. */
const crouch = (d: number, dz = 0): Pose => ({ 'hips@': [0, -d, dz], thighL: [-d * 0.75, 0, 0], thighR: [-d * 0.75, 0, 0], shinL: [d * 1.35, 0, 0], shinR: [d * 1.35, 0, 0], footL: [-d * 0.6, 0,
  0], footR: [-d * 0.6, 0, 0] });
const both = (...p: Pose[]): Pose => Object.assign({}, ...p) as Pose;
/** ik: x = left hand on the haft, y = right hand on the haft. */
const hands = (l: number, r: number): Pose => ({ ik: [l, r, 0] });
const armL = (x: number, z: number, e = 0): Pose => ({ armL: [x, 0, z], foreL: [e, 0, 0] });
const armR = (x: number, z: number, e = 0): Pose => ({ armR: [x, 0, -z], foreR: [e, 0, 0] });

const HOLD = both(st(-1.65, 2.55, 0.45, -0.42, 0.1), hands(0, 1), armL(-0.35, 0.3, -1.2));
const IDLE: Pose = both(HOLD, { waist: [0.06, 0, 0], tail: [0, 0, 0] });

const BEATS: Beats = {
  // Both hands, head back over his shoulders, one foot off the ground; then everything goes forward and down.
  gavel: {
    reach: 0.6,
    up: both(st(-0.55, 5.35, -0.45, -1.05), hands(1, 1), { waist: [-0.38, 0, 0], neck: [0.2, 0, 0], thighL: [-0.9, 0, 0], shinL: [1.3, 0, 0], 'all@': [0, 0.2, -0.3] }, ears(-0.5, 0.2)),
    hit: both(st(-0.45, 1.75, 2.35, 2.07), hands(1, 1), { waist: [0.82, 0, 0], neck: [-0.5, 0, 0], 'all@': [0, 0, 0.45], tail: [0.7, 0, 0] }, crouch(0.55, 0.2), ears(0.95, 0.1)),
  },
  // One-handed raps, accusing finger out between them.
  order: {
    up: both(st(-1.1, 4.8, 0.2, -0.45), hands(0, 1), armL(-1.55, 0.15, -0.05), { waist: [-0.12, 0, 0], head: [-0.15, 0, 0] }, ears(-0.2, 0.4)),
    hit: both(st(-0.6, 1.9, 2.3, 2.05), hands(0, 1), armL(0.9, 0.6, -0.4), { waist: [0.6, 0, 0], neck: [-0.35, 0, 0], tail: [0.5, 0, 0] }, crouch(0.4, 0.2), ears(0.6, 0.15)),
  },
  // Staff planted, hands folded over it, head down: the court is adjourned and he's open.
  adjourn: {
    up: both(st(-0.1, 2.85, 1.55, 3.1416), hands(1, 1), { waist: [0.3, 0, 0], neck: [0.3, 0, 0] }, ears(0.5, 0.6)),
    hit: both(st(-0.1, 2.8, 1.55, 3.1416), hands(1, 1), { waist: [0.36, 0, 0], neck: [0.34, 0, 0], head: [0.15, 0, 0] }, ears(0.9, 0.85)),
  },
  // Staff tucked away; a little gavel cocked right back behind the ears.
  throwgavel: {
    up: both(st(-1.45, 2.5, -0.5, -0.35), hands(0, 1), armL(2.55, 0.55, -0.9), { waist: [-0.3, -0.7, 0], head: [0, 0.6, 0], thighL: [-0.55, 0, 0], shinL: [0.8, 0, 0] }, ears(-0.45, 0.25)),
    hit: both(st(-1.35, 2.3, -0.4, -0.5), hands(0, 1), armL(-1.7, 0.1, -0.15), { waist: [0.38, 0.55, 0], head: [0, -0.4, 0] }, crouch(0.25, 0.15), ears(0.5, 0.2)),
  },
  hop: {
    reach: 0.5,
    up: both(HOLD, crouch(1.05), { waist: [0.45, 0, 0], neck: [-0.3, 0, 0], tail: [1.0, 0, 0] }, ears(-1.15, 0.15)),
    hit: both(st(-1.3, 3.0, -0.3, -1.25), hands(0, 1), armL(1.2, 1.1, -0.2), { waist: [0.25, 0, 0], thighL: [0.7, 0, 0], thighR: [0.9, 0, 0], shinL: [0.2, 0, 0], shinR: [0.35, 0, 0], footL: [0.6,
      0, 0], footR: [0.7, 0, 0], tail: [-0.3, 0, 0], 'all@': [0, 0.25, 0] }, ears(-0.8, 0.45)),
    left: both(HOLD, crouch(0.8), { waist: [0.3, 0, 0] }, ears(0.55, 0.3)),
  },
  // Sleeves as wide as they go and the staff across the sky.
  clones: {
    up: both(st(-0.85, 6.55, 0.25, 0, -1.5708), hands(1, 1), { armL: [-0.2, 0, 2.6], waist: [-0.2, 0, 0], head: [-0.25, 0, 0] }, ears(-0.1, 0.65)),
    hit: both(st(-1.9, 2.2, 0.9, 2.0, 0.3), hands(0, 1), armL(-0.9, 1.5, -0.2), { waist: [0.3, 0, 0] }, crouch(0.4), ears(0.3, 0.5)),
  },
  // Head down, ears folded together like a diver's arms.
  burrow: {
    reach: 0.4,
    up: both(st(-1.2, 3.6, 0.3, 0.1), hands(0, 1), armL(-2.6, -0.2, -0.3), crouch(0.7), { waist: [0.35, 0, 0], neck: [-0.2, 0, 0] }, ears(0.15, -0.25)),
    hit: both(st(-1.2, 3.6, 0.3, 0.1), hands(0, 1), armL(-2.6, -0.2, -0.3), ears(0.25, -0.12)),
  },
  erupt: {
    up: both(st(-1.2, 4.0, 0, 0), hands(0, 1), armL(-2.6, -0.2, -0.3), ears(0, -0.1)),
    hit: both(st(-1.75, 5.2, 0.2, -0.2, 0.95), hands(0, 1), armL(-0.2, 2.35, -0.1), { waist: [-0.18, 0, 0], head: [-0.15, 0, 0], thighL: [-0.8, 0, 0.3], shinL: [1.2, 0, 0], thighR: [0.4, 0,
      -0.3], footR: [0.7, 0, 0], tail: [-0.6, 0, 0], 'all@': [0, 0.3, 0] }, ears(-0.35, 0.6)),
    left: both(st(-1.5, 2.3, 1.3, 0.55), hands(1, 1), { waist: [0.62, 0, 0], neck: [0.1, 0.35, 0.2], head: [0.2, 0, 0.2] }, crouch(0.75), ears(0.55, 0.85, -0.25)),
  },
  // Underhand: the staff dragged back low behind him, then ripped up through the sand.
  blades: {
    up: both(st(-1.45, 1.9, -0.9, -2.0), hands(0, 1), armL(-1.3, 0.2, -0.3), crouch(0.65, -0.1), { waist: [0.42, -0.8, 0], head: [-0.2, 0.7, 0], tail: [0.8, 0.5, 0] }, ears(-0.75, 0.15)),
    hit: both(st(-0.9, 4.4, 1.7, 0.75), hands(0, 1), armL(1.2, 0.9, -0.3), { waist: [-0.1, 0.6, 0], head: [0, -0.4, 0], tail: [0.2, -0.6, 0] }, ears(0.45, 0.35)),
  },
  // Staff straight up, head thrown back: the whole court is standing.
  twisters: {
    reach: 0.6,
    up: both(st(-0.7, 5.9, 0.55, 0), hands(0, 1), armL(0.5, 1.5, -0.5), { waist: [-0.24, 0, 0], neck: [-0.2, 0, 0], head: [-0.15, 0, 0], 'all@': [0, 0.25, 0], tail: [-0.5, 0, 0] }, ears(-0.15,
      0.12)),
    hit: both(st(-0.7, 6.1, 0.4, 0), hands(0, 1), armL(0.3, 2.1, -0.2), { waist: [-0.2, 0, 0], head: [-0.25, 0, 0], 'all@': [0, 0.35, 0] }, ears(-0.3, 0.5)),
    left: both(HOLD, crouch(0.4), { waist: [0.3, 0, 0] }, ears(0.6, 0.45)),
  },
};

interface Clone { turn: THREE.Group; fig: THREE.Object3D; parts: Map<string, THREE.Object3D>; fx: Fx }

export class Magistrate extends BossBody {
  protected readonly beats = BEATS;
  private readonly all: THREE.Group; private readonly hat: THREE.Group; private readonly staffNode: THREE.Group; private readonly ball: THREE.Object3D;
  private readonly sails: THREE.Object3D[] = []; private readonly flaps: THREE.Object3D[] = [];
  private readonly mound: THREE.Mesh; private readonly heap: THREE.Mesh; private readonly fallenHat: THREE.Object3D; private readonly fallenStaff: THREE.Object3D;
  private readonly grit: Grains; private readonly clones: Clone[] = []; private readonly rest = new Map<string, { p: THREE.Vector3 }>();
  private readonly v = new THREE.Vector3(); private readonly pole = new THREE.Vector3(); private hatOff = Infinity; private lastX = 0;

  constructor() {
    super(256); const A = paintMagistrate(this.atlas); this.depth(0.5, 0.55);
    const all = (this.all = this.joint('all', this.body, 0, 0, 0)); this.joint('hips', all, 0, HIPS, 0);
    // Stilts: thigh forward, shin back, and a very long foot.
    for (const [n, s] of [['L', 1], ['R', -1]] as const) {
      this.joint(`thigh${n}`, 'hips', s * 0.42, 0, -0.1); this.mesh(`thigh${n}`, (b) => { b.tube({ points: [[0, 0.1, 0], [s * 0.05, -0.75, 0.55]], radii: [0.26, 0.14], sides: 5,
        patch: A.fur }).box({ at: [0, -0.12, 0.08], rot: [-0.62, 0, 0], size: [0.34, 0.55, 0.4], taper: 0.7, patch: A.fur }); });
      this.joint(`shin${n}`, `thigh${n}`, s * 0.05, -0.75, 0.55); this.mesh(`shin${n}`, (b) => { b.tube({ points: [[0, 0, 0], [0, -1.05, -0.75]], radii: [0.13, 0.09], color: SAND }); });
      this.joint(`foot${n}`, `shin${n}`, 0, -1.05, -0.75); this.mesh(`foot${n}`, (b) => { b.tube({ points: [[0, 0, 0], [0, -0.45, 0.55]], radii: [0.11, 0.1], color: SAND_D }).box({ at: [0, -0.49,
        0.86], size: [0.28, 0.16, 0.75], taper: [0.7, 0.85], color: PALE }); });
    }
    // Skirt of the robe: four stiff panels that lag, then the hoop of a belt standing well clear of him.
    this.mesh('hips', (b) => { b.box({ at: [0, -0.02, 0], size: [1.2, 0.55, 0.85], taper: 0.95, patch: A.robe }); });
    this.flaps.push(this.loose('hips', [0, 0.05, 0.45], [-0.14, 0, 0], 0.9, 70, 7, (b) => { panel(b, A, 0.78, 1.45, 1.35); }));
    this.flaps.push(this.loose('hips', [0, 0.05, -0.46], [0.2, 0, 0], 1.3, 55, 6, (b) => { panel(b, A, 1.0, 1.55, 1.45); }));
    for (const s of [1, -1]) this.flaps.push(this.loose('hips', [s * 0.6, 0.05, 0], [0, 0, s * 0.24], 1, 65, 7, (b) => { b.box({ from: 'top', size: [0.14, 1.3, 0.85], taper: [1, 0.65],
      patch: A.robe }); }));
    this.joint('waist', 'hips', 0, 0.1, 0);
    this.mesh('waist', (b) => {
      b.box({ from: 'base', size: [1.16, 1.0, 0.82], taper: [1.28, 1], patch: A.robe, faces: { front: A.chest } }).box({ from: 'base', at: [0, 0.98, 0], size: [1.48, 0.75, 0.82], taper: [0.75,
        0.82], patch: A.robe, faces: { front: A.chest } });
      b.box({ from: 'base', at: [0, 1.66, 0.02], size: [0.62, 0.22, 0.56], color: '#e6dcc0' }).box({ from: 'base', at: [0, 1.83, 0.02], size: [0.5, 0.2, 0.46], patch: A.fur });
      // Shoulder boards and the hoop belt.
      for (const s of [1, -1]) b.box({ at: [s * 0.72, 1.55, 0], rot: [0, 0, -s * 0.18], size: [0.56, 0.2, 0.9], color: CRIM_D }).box({ at: [s * 0.98, 1.53, 0], rot: [0, 0, -s * 0.18],
        size: [0.14, 0.26, 0.94], color: GILT });
      const ring: V3[] = Array.from({ length: 11 }, (_, i) => { const a = (i / 10) * Math.PI * 2; return [Math.sin(a) * 1.02, 0.16 - Math.cos(a) * 0.14, Math.cos(a) * 0.74] as V3; });
      b.tube({ points: ring, radii: 0.11, color: INK });
      for (let i = 0; i < 5; i++) { const a = -1.1 + i * 0.55; b.box({ at: [Math.sin(a) * 1.04, 0.16 - Math.cos(a) * 0.14, Math.cos(a) * 0.76], rot: [0, a, 0], size: [0.24, 0.24, 0.14],
        color: GILT }); }
    });
    // Sails: nothing until the last phase, when the robe fills and streams out behind him.
    for (const k of [1, -1]) {
      const sail = this.loose('waist', [k * 0.2, k > 0 ? 1.55 : 0.85, -0.4], [1.1, 0, k * 0.2], 0.8, 40, 4, (b) => {
        b.box({ from: 'top', size: [1.2, 1.4, 0.16], taper: [0.65, 1], patch: A.robe }).box({ from: 'top', at: [0, -1.35, 0], rot: [0.25, 0, 0], size: [2.0, 1.1, 0.16], taper: [0.63, 1],
          patch: A.robe });
        for (const x of [-0.68, 0, 0.68]) b.box({ from: 'top', at: [x, -2.4, -0.3], rot: [0.45, 0, x * 0.3], size: [0.62, 0.6, 0.14], taper: 1.6, patch: A.robe });
      }); this.sails.push(sail); sail.visible = false;
    }
    // Arms: thin, in sleeves you could keep a family in.
    for (const [n, s] of [['L', 1], ['R', -1]] as const) {
      this.joint(`arm${n}`, 'waist', s * 0.82, 1.45, 0); this.mesh(`arm${n}`, (b) => { b.box({ from: 'top', at: [0, 0.14, 0], size: [0.4, UPPER + 0.14, 0.46], taper: 1.15, patch: A.robe }); });
      this.joint(`fore${n}`, `arm${n}`, 0, -UPPER, 0);
      this.mesh(`fore${n}`, (b) => { b.box({ from: 'top', at: [0, 0.08, 0], size: [0.6, FORE - 0.1, 0.6], taper: 0.62, patch: A.sleeve }).box({ at: [0, -FORE, 0], size: [0.3, 0.3, 0.32],
        patch: A.fur }).box({ at: [0, -FORE - 0.17, 0.08], size: [0.24, 0.1, 0.1], color: PALE }); });
      this.loose(`fore${n}`, [0, -0.62, -0.18], [0, 0, 0], 1.5, 45, 4.5, (b) => { b.box({ from: 'top', size: [0.46, 0.85, 0.16], taper: 0.55, patch: A.sleeve }); });
    }
    // The little gavel he has spare.
    this.ball = this.mesh('foreL', (b) => { b.box({ at: [0, -FORE - 0.05, 0.1], size: [0.16, 0.75, 0.16], color: '#5e4030' }).box({ at: [0, -FORE - 0.45, 0.1], size: [0.46, 0.46, 0.72],
      patch: A.stone, faces: { front: A.stoneEnd } }); });
    this.joint('neck', 'waist', 0, 1.9, 0.06); this.joint('head', 'neck', 0, 0, 0); this.node('head').scale.setScalar(1.16);
    this.mesh('head', (b) => {
      b.box({ from: 'base', at: [0, 0.02, 0.02], size: [1.02, 0.95, 0.86], taper: [0.88, 0.9], patch: A.fur, faces: { front: A.face, left: A.side, right: A.side } });
      b.box({ at: [0, 0.27, 0.55], size: [0.56, 0.38, 0.34], taper: [0.82, 0.8], color: PALE }).box({ at: [0, 0.4, 0.74], size: [0.2, 0.15, 0.1], color: '#a8605a' });
      for (const s of [1, -1]) {
        // Spectacles stand proud of the face: two little hoops.
        const hoop: V3[] = Array.from({ length: 7 }, (_, i) => { const a = (i / 6) * Math.PI * 2; return [s * 0.24 + Math.cos(a) * 0.17, 0.59 + Math.sin(a) * 0.15, 0.5] as V3; });
        b.tube({ points: hoop, radii: 0.04, color: GILT, sides: 3 }).box({ at: [s * 0.45, 0.2, 0.34], rot: [0, 0, -s * 0.5], size: [0.3, 0.24, 0.34], patch: A.fur });
      }
    });
    for (const s of [1, -1]) this.loose('head', [s * 0.24, 0.26, 0.66], [0, 0, 0], 0.7, 90, 6, (b) => { b.tube({ points: [[0, 0, 0], [s * 0.55, 0.08, 0.05], [s * 1.05, -0.2, -0.05], [s * 1.25,
      -0.75, -0.1]], radii: [0.045, 0.04, 0.036, 0.032], color: '#efe6cc', sides: 3 }).tube({ points: [[0, -0.08, 0], [s * 0.5, -0.2, 0.05], [s * 0.8, -0.6, 0]], radii: [0.04, 0.036, 0.03],
      color: '#efe6cc', sides: 3 }); });
    for (const [n, s] of [['L', 1], ['R', -1]] as const) {
      this.joint(`ear${n}`, 'head', s * 0.44, 0.82, -0.14);
      this.loose(`ear${n}`, [0, 0, 0], [0, 0, -s * 0.34], 0.45, 110, 9, (b) => { ear(b, A, s); }, true);
    }
    this.joint('hat', 'head', 0, 0.92, 0.08);
    this.hat = this.joint('lid', 'hat', 0, 0, 0);
    this.mesh('lid', (b) => {
      b.box({ from: 'base', at: [0, -0.04, 0.06], size: [1.0, 0.3, 0.82], patch: A.gauze }).box({ from: 'base', at: [0, 0.24, -0.02], size: [0.66, 0.34, 0.56], taper: 0.82,
        patch: A.gauze }).box({ at: [0, 0.14, 0.49], size: [0.2, 0.2, 0.08], color: '#3f7d6e' });
      b.box({ from: 'base', at: [0, -0.06, 0.06], size: [1.04, 0.08, 0.86], color: GILT });
    });
    for (const s of [1, -1]) this.loose('lid', [s * 0.45, 0.14, 0.05], [0, -s * 0.12, s * 0.06], 1.1, 60, 3.2, (b) => { b.box({ at: [s * 0.55, 0, 0], size: [1.15, 0.14, 0.14],
      color: INK }).box({ at: [s * 1.5, 0.02, 0], size: [0.85, 0.46, 0.12], taper: 0.85, patch: A.gauze }).box({ at: [s * 1.95, 0.02, 0], size: [0.12, 0.34, 0.14], color: INK }); });
    // The tail: long, and a tuft like a brush.
    this.joint('tail', 'hips', 0, -0.1, -0.45);
    this.mesh('tail', (b) => { b.tube({ points: [[0, 0, 0], [0, -0.55, -0.8], [0, -0.9, -1.65], [0, -0.75, -2.35]], radii: [0.22, 0.17, 0.14, 0.12], color: SAND }); });
    this.loose('tail', [0, -0.75, -2.35], [0, 0, 0], 1.2, 55, 4, (b) => { b.tube({ points: [[0, 0, 0], [0, 0.35, -0.35], [0, 0.75, -0.45]], radii: [0.12, 0.11, 0.1], color: SAND }).box({ at: [0,
      1.02, -0.45], rot: [-0.15, 0, 0], size: [0.34, 0.55, 0.34], taper: 1.45, color: INK }).box({ at: [0, 1.45, -0.52], rot: [-0.15, 0, 0], size: [0.5, 0.36, 0.5], taper: 0.3,
      color: '#f4ecd8' }); });
    this.staffNode = this.joint('staff', all, 0, 0, 0); this.mesh('staff', (b) => { staff(b, A); });
    this.joint('ik', all, 0, 0, 0);
    // Sand: a ripple over him when he's under, and what's left of him at the end.
    this.mound = this.mesh(this.root, (b) => { b.box({ from: 'base', size: [2.2, 0.35, 1.0], taper: 0.5, color: '#a37c4a' }).box({ from: 'base', at: [0.2, 0.2, 0], size: [1.1, 0.35, 0.8],
      taper: 0.45, color: '#b79158' }); for (const [x, s] of [[-1.35, 0.3], [1.3, 0.38], [1.7, 0.2], [-1.75, 0.18]] as const) b.box({ from: 'base', at: [x, 0, 0.2], rot: [0, x, 0], size: [s,
      s * 0.8, s], taper: 0.5, color: '#b79158' }); });
    this.mound.position.z = 0.75;
    this.heap = this.mesh(this.root, (b) => { b.box({ from: 'base', size: [3.6, 0.45, 1.3], taper: 0.7, color: '#a37c4a' }).box({ from: 'base', at: [-0.1, 0.43, 0], size: [2.4, 0.45, 1.0],
      taper: 0.65, color: '#b79158' }).box({ from: 'base', at: [0.1, 0.86, 0], size: [1.4, 0.4, 0.8], taper: 0.5, color: '#c4a066' }); });
    this.heap.position.z = 0.6;
    this.fallenHat = copy(this.hat, this.root); this.fallenStaff = copy(this.staffNode, this.root);
    this.grit = new Grains(this.root, this.atlas, 40, 0.16, '#c4a066');
    // Parts for copying: name every joint so a clone can find them again.
    for (const j of this.joints.values()) { j.node.name = j.name; this.rest.set(j.name, { p: j.node.position.clone() }); }
    for (let i = 0; i < 2; i++) {
      const turn = new THREE.Group(); turn.visible = false; this.root.add(turn); turn.scale.z = 0.5; turn.position.z = 0.45;
      const inner = new THREE.Group(); turn.add(inner); const fig = this.all.clone(true); inner.add(fig);
      const parts = new Map<string, THREE.Object3D>(); fig.traverse((n) => { if (n.name) parts.set(n.name, n); });
      this.clones.push({ turn, fig, parts, fx: newFx() });
    }
    this.ready(); for (const c of this.clones) bindFx(c.turn, c.fx);
  }

  protected override begin(f: Foe): void {
    this.hatOff = Infinity; this.lastX = f.x; this.hat.visible = true; this.staffNode.visible = true; this.all.scale.setScalar(1); this.body.position.y = 0;
    this.fallenHat.visible = this.fallenStaff.visible = this.heap.visible = this.mound.visible = false; this.grit.clear(); for (const c of this.clones) c.turn.visible = false;
  }

  protected idle(f: Foe): Pose {
    const breath = Math.sin(this.t * 1.8), moving = Math.abs(f.vx) > 0.4 && f.grounded && !f.action;
    if (!moving) return both(IDLE, { 'all@': [0, 0, 0], waist: [0.06 + breath * 0.025, 0, 0], head: [Math.sin(this.t * 0.7) * 0.06, Math.sin(this.t * 0.43) * 0.2, 0] }, ears(breath * 0.05, 0,
      Math.sin(this.t * 1.1) * 0.08), { tail: [0, Math.sin(this.t * 1.3) * 0.25, 0] });
    // A stalking walk: long strides, the knees very high, the staff used as a third leg.
    const g = gait(this.stride, 5.2);
    return both(IDLE, {
      'all@': [0, g.bob * 0.28, 0], waist: [0.22, g.l * 0.12, 0], neck: [-0.1, 0, 0], thighL: [-g.l * 0.6 - g.upL * 0.45, 0, 0], thighR: [-g.r * 0.6 - g.upR * 0.45, 0, 0],
      shinL: [g.upL * 1.05, 0, 0], shinR: [g.upR * 1.05, 0, 0], footL: [-g.upL * 0.4, 0, 0], footR: [-g.upR * 0.4, 0, 0], tail: [g.bob * 0.35, g.l * 0.3, 0],
      'staff@': [-1.65, 2.55 + Math.max(g.upR, 0) * 0.3, 0.45 + g.r * 0.4], staff: [-0.3 + g.r * 0.2, 0, 0.1],
    }, ears(-0.2 + g.bob * 0.15, 0.1));
  }

  protected override special(f: Foe, k: number): Pose | null {
    const t = this.t;
    switch (f.state) {
      case 'intro':
        if (k < 0.62) return both(st(-1.3, 3.4, 0.4, 0), hands(0, 1), armL(-2.2, -0.15, -0.7), ears(0, -0.05));
        // Settles his spectacles, then raps once.
        if (k < 0.82) return both(HOLD, armL(-1.5, -0.3, -1.95), { waist: [-0.05, 0, 0], head: [0.2, -0.15, 0.1] }, ears(-0.1, 0.15, 0.5));
        return both(st(-0.8, 2.2, 1.7, 0.55), hands(0, 1), armL(0.5, 1.2, -0.3), { waist: [0.3, 0, 0], head: [-0.2, 0, 0] }, crouch(0.35), ears(0.2, 0.4));
      case 'shift':
        // Shudders the sand off and swells up; the slam of the sim lands just past half way.
        if (k < 0.55) return both(st(-1.5, 3.4, 0.2, -0.1, 0.35), hands(0, 1), armL(-0.4, 1.1, -1.6), { waist: [0.45, Math.sin(t * 34) * 0.14, 0], neck: [0.1, Math.sin(t * 40) * 0.25, 0],
          head: [0.2, 0, Math.sin(t * 31) * 0.18] }, crouch(0.6), ears(0.8, 0.5 + Math.sin(t * 37) * 0.3));
        return both(st(-0.8, 6.0, 0.5, 0), hands(0, 1), armL(0.2, 2.2, -0.2), { waist: [-0.28, 0, 0], head: [-0.4, 0, 0], 'all@': [0, 0.3, 0] }, ears(-0.2, 0.55));
      case 'stagger':
        // Sat down hard. One ear has given up.
        return both(st(-1.9, 1.15, 0.8, 1.65, 0.3), hands(0, 1), armL(-0.2, 0.7, -0.3), crouch(1.35, -0.1), { waist: [0.34 + Math.sin(t * 3) * 0.08, 0, Math.sin(t * 2.2) * 0.12], neck: [0.25, 0,
          0], head: [0.2, Math.sin(t * 2.6) * 0.4, 0.25], tail: [1.0, 0.4, 0], hat: [0.05, 0, 0.3] }, ears(1.1, 0.95, -0.35));
      case 'hurt': return both(HOLD, { waist: [-0.35, 0, 0], head: [-0.25, 0, 0.15], 'all@': [0, 0, -0.25] }, ears(-0.9, 0.3));
      case 'dying':
        if (num(f, 'left')) return both(HOLD, crouch(1), ears(-1, 0));
        if (k < 0.22) return both(st(-1.7, 3.2, 0.3, -0.2, 0.4), hands(0, 1), armL(-1.7, -0.35, -1.6), { waist: [-0.3, 0, 0], head: [-0.45, 0, 0.2] }, ears(-0.2, 0.7));
        { const d = smooth((k - 0.22) / 0.5); return both(st(-1.7, 3.0, 0.5, 0, 0.4), hands(0, 0), armL(0.2 - d * 0.6, 0.6, -0.3), armR(0.2, 0.5, -0.3), crouch(0.4 + d * 1.1),
          { waist: [0.2 + d * 0.8, 0, d * 0.2], neck: [0.1 + d * 0.5, 0, 0], head: [d * 0.3, 0, d * 0.3], tail: [0.5 + d, 0, 0] }, ears(0.3 + d * 1.6, 0.4 + d * 0.5)); }
      default: return null;
    }
  }

  protected override flourish(f: Foe): void {
    const a = f.action;
    if (a?.move === 'throwgavel' && a.phase === 'active') { const n = f.phase > 1 ? 3 : 2, c = (a.k * n) % 1; this.node('armL').rotation.x = lerp(2.5, -2.0, clamp(c * 2.2)); }
    // The staff goes round over his head while the twisters run.
    if (a?.move === 'twisters' && a.phase === 'active') { const s = this.staffNode; s.rotation.set(Math.sin(this.t * 16) * 0.55, 0, Math.cos(this.t * 16) * 0.55); }
    this.grip();
  }
  /** Hands go to the haft wherever the pose has put it. */
  private grip(): void {
    const k = this.node('ik').rotation; if (k.x < 0.02 && k.y < 0.02) return;
    this.all.updateWorldMatrix(true, true); const waist = this.node('waist');
    for (const [n, s, w, at] of [['L', 1, k.x, -0.75], ['R', -1, k.y, 0]] as const) {
      if (w < 0.02) continue;
      this.v.set(0, at, 0); this.staffNode.localToWorld(this.v); waist.worldToLocal(this.v);
      reach(this.node(`arm${n}`), this.node(`fore${n}`), this.v, UPPER, FORE, this.pole.set(s, -0.5, -0.5), clamp(w));
    }
  }

  protected override live(f: Foe, _frame: Frame, lamp: Lamp): void {
    const depth = clamp(num(f, 'depth')), dying = f.state === 'dying' && !num(f, 'left'), k = clamp(f.time / Math.max(0.01, f.length)), dt = this.dt, a = f.action;
    // Under the sand: only the ears, and the ripple he pushes.
    this.body.position.y = -depth * SINK; if (depth > 0.01 || dying) this.depth(0.18, 0.4); else this.depth(0.5, 0.55); this.staffNode.visible = depth < 0.45 && !(dying && k > 0.3);
      this.ball.visible = a?.move === 'throwgavel' && a.phase !== 'recover';
    const erupting = a?.move === 'erupt' && a.phase === 'windup';
    if (depth > 0.99 && a?.move === 'burrow') for (const n of ['L', 'R']) this.node(`ear${n}`).rotation.x = clamp(Math.abs(f.vx) * 0.06, 0,
      0.6) * (f.vx * f.facing > 0 ? 1 : -1) + Math.sin(this.t * 9 + (n === 'L' ? 0 : 1.6)) * 0.07;
    this.mound.visible = depth > 0.25;
    if (this.mound.visible) { const swell = erupting ? 1 + a.k * 0.8 : 1; this.mound.scale.set(swell * (1 + Math.sin(this.t * 13) * 0.05),
      depth * (erupting ? 1 + a.k * 0.15 + Math.sin(this.t * 40) * 0.18 : 1), 1); }
    // The last phase: the hat goes, the robe fills.
    const windy = f.phase > 2; for (let i = 0; i < 2; i++) { const s = this.sails[i]!; s.visible = windy; if (windy) { s.scale.set(1 + Math.sin(this.t * 7 + i * 2) * 0.14, 1, 1);
      s.rotation.set((i ? 0.85 : 1.35) + Math.sin(this.t * 5 + i) * 0.22 - depth, 0, (i ? -1 : 1) * 0.25); } }
    if (windy) for (let i = 0; i < this.flaps.length; i++) { const p = this.flaps[i]!, flap = 0.28 + Math.sin(this.t * 8 + i * 1.7) * 0.16; if (i === 0) p.rotation.x = -flap;
      else if (i === 1) p.rotation.x = flap + 0.2; else p.rotation.z = (i === 2 ? 1 : -1) * (flap + 0.15); }
    if (windy && this.hatOff === Infinity && !dying) this.hatOff = f.state === 'shift' ? this.t + 0.35 : -100;
    const gone = this.t >= this.hatOff; this.hat.visible = !gone && depth < 0.6 && !(dying && k > 0.3); this.fallenHat.visible = false;
    if (gone && !dying && this.t - this.hatOff < 1.3) {
      const u = this.t - this.hatOff; this.fallenHat.visible = true; this.fallenHat.position.set(-f.facing * u * 3.5, 6.1 + u * 4 - u * u * 3, 0.9); this.fallenHat.rotation.set(u * 2, this.yaw,
        f.facing * u * 6);
    }
    this.heap.visible = dying && k > 0.18; this.fallenStaff.visible = false; this.all.scale.setScalar(1);
    if (dying) {
      const run = smooth((k - 0.3) / 0.45); this.body.position.y = -run * 4.6; this.all.scale.set(1 - run * 0.55, 1 - run * 0.45, 1 - run * 0.55); this.all.visible = run < 0.99;
      this.heap.scale.set(0.35 + smooth((k - 0.2) / 0.55) * 0.65, smooth((k - 0.18) / 0.6), 1);
      if (k > 0.3) {
        // The gavel topples; the hat comes down last and settles on top.
        const u = clamp((k - 0.3) / 0.22), F = f.facing; this.fallenStaff.visible = true; this.fallenStaff.position.set(F * lerp(1.2, 0.3, u), lerp(2.8, 0.42, u * u), 1.0);
          this.fallenStaff.rotation.set(0, 0, -F * lerp(0.1, 1.62, u * u));
        const h = smooth((k - 0.34) / 0.45); this.fallenHat.visible = true; this.fallenHat.position.set(-F * 0.2 + Math.sin(h * 9) * (1 - h) * 0.9, lerp(5.6, 1.35, h), 0.9);
          this.fallenHat.rotation.set(0.1, F * 0.5, Math.sin(h * 11) * (1 - h) * 0.6 + F * 0.12 * h);
      }
    } else this.all.visible = true;
    // Grit: pouring at the end, shaken off in a change of phase, thrown up when he dives or surfaces.
    const moved = f.x - this.lastX; this.lastX = f.x;
    const rate = dying ? (k < 0.75 ? 40 : 0) : f.state === 'shift' ? 24 : depth > 0.2 ? (Math.abs(moved) > 0.02 || erupting ? 26 : 8) : windy ? 7 : 0;
    this.grit.update(dt, rate, windy && !dying && depth < 0.2 ? -f.facing * 0.8 : 0, dying ? lerp(4, 1.4, k) : depth > 0.2 ? 0.2 : 3.6, 0.95, depth > 0.2 ? 2 : 1.4,
      depth > 0.2 || f.state === 'shift' ? 4 : 1);
    this.stepClones(f);
    // The court is dim and he's dark red: a little candle of his own, and more when he calls the wind.
    if (depth < 0.3 && !dying) lamp(f.x + f.facing * 1.6, f.y + 4.6, 2.2, 5.5, '#e8c08a', 0.34);
    if (a?.move === 'twisters' && a.phase !== 'recover') lamp(f.x, f.y + 7, 1, 4, '#e8c070', 0.45);
  }

  /** The clones: up out of the sand with the gavel raised, one blow, then grit. */
  private stepClones(f: Foe): void {
    const raised = BEATS.gavel!.up, struck = BEATS.gavel!.hit;
    for (let i = 0; i < 2; i++) {
      const c = this.clones[i]!, age = num(f, `c${i}`); c.turn.visible = age > 0 && f.state !== 'dying'; if (!c.turn.visible) continue;
      const hit = smooth((age - 1.14) / 0.08), rise = smooth(age / 0.55), crumble = smooth((age - 1.45) / 0.65), dir = num(f, `c${i}f`) || 1;
      c.turn.position.set(num(f, `c${i}x`) - f.x, num(f, `c${i}y`) - f.y - (1 - rise) * 5.5 - crumble * 2.6, 0.4); c.turn.rotation.y = dir * this.yawTo;
        const thin = rise < 1 || crumble > 0 ? 0.18 : 0.5; c.turn.position.z = rise < 1 || crumble > 0 ? 0.35 : 0.45; c.turn.scale.set(1 + crumble * 0.35, 1 - crumble * 0.65, thin);
      for (const [name, node] of c.parts) {
        const base = this.rest.get(name); if (!base) continue; const ra = raised[name], rb = struck[name], oa = raised[`${name}@`], ob = struck[`${name}@`];
        node.rotation.set(lerp(ra?.[0] ?? 0, rb?.[0] ?? 0, hit), lerp(ra?.[1] ?? 0, rb?.[1] ?? 0, hit), lerp(ra?.[2] ?? 0, rb?.[2] ?? 0, hit));
        node.position.set(base.p.x + lerp(oa?.[0] ?? 0, ob?.[0] ?? 0, hit), base.p.y + lerp(oa?.[1] ?? 0, ob?.[1] ?? 0, hit), base.p.z + lerp(oa?.[2] ?? 0, ob?.[2] ?? 0, hit));
      }
      c.fig.updateWorldMatrix(true, true); const waist = c.parts.get('waist')!, haft = c.parts.get('staff')!;
      for (const [n, s, at] of [['L', 1, -0.75], ['R', -1, 0]] as const) { this.v.set(0, at, 0); haft.localToWorld(this.v); waist.worldToLocal(this.v); reach(c.parts.get(`arm${n}`)!,
        c.parts.get(`fore${n}`)!, this.v, UPPER, FORE, this.pole.set(s, -0.5, -0.5)); }
      // Hat and robe are his; the colour says he isn't.
      const fx = c.fx; fx.tint[0] = 0.92; fx.tint[1] = 0.74; fx.tint[2] = 0.44; fx.tint[3] = 0.72; fx.fade = 1 - crumble * 0.85; fx.flash = age > 1.45 && age < 1.52 ? 0.6 : 0;
    }
  }
}
