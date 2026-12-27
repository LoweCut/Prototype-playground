/**
 * Madam Ninefold Loom: a moth-spider seamstress. Six spindle legs, a ninefold skirt, a painted bride's face, shears, and wings
 * whose eye-spots stay shut until the dark. `f.angle` turns her onto walls and ceiling; `mind.eye` opens the eyes.
 * The open eyes have their own `Fx`, so the rest of her can go dark around them.
 */
import * as THREE from 'three';
import type { Foe, Frame } from '../../types';
import { bindFx, newFx, type Fx, type V3 } from '../kit';
import type { Lamp } from '../foes/model';
import { BossBody, clamp, gait, lerp, num, smooth, type Beats, type Pose } from './body';
import { reach } from './b-limbs';
import { blade, FORE, GOLD, GOLD_L, HIND, INK, needleFan, paintLoom, PLUM, PLUM_D, RED, spool, wingCard } from './b-loom-parts';

const UPPER = 0.95, FOREARM = 1.05, THIGH = 2.3, SHIN = 2.75;
const both = (...p: Pose[]): Pose => Object.assign({}, ...p) as Pose;
/** The shears: where the pivot is, how they're pointed (+rx: tips down), how wide open. */
const sh = (y: number, z: number, rx: number, open: number, x = 0): Pose => ({ 'shears@': [x, y, z], shears: [rx, 0, 0], jawA: [-open, 0, 0], jawB: [open, 0, 0] });
/** ik: how much each hand stays on its handle. */
const hands = (k: number): Pose => ({ ik: [k, k, 0] });
/** Arms mirrored: forward is -x, out to the sides is +z. */
const arms = (x: number, z: number, e = 0, ey = 0): Pose => ({ armL: [x, 0, z], armR: [x, 0, -z], foreL: [e, 0, ey], foreR: [e, 0, -ey] });
/** Wings mirrored: raise (+ up), back (+ swept), and the same for the hind pair. */
const wings = (raise: number, back: number, low = raise * 0.3, lowBack = back): Pose => ({ wingL: [0, back, raise], wingR: [0, -back, -raise], hindL: [0, lowBack, low], hindR: [0, -lowBack,
  -low] });
/** All six feet: pulled `out` (or in), lifted `up`, shifted `z`. */
const feet = (out: number, up: number, z = 0): Pose => Object.fromEntries([0, 1, 2, 3, 4, 5].map((i) => [`f${i}@`, [(i < 3 ? 1 : -1) * out, up, z] as V3]));
/** The front pair only, raised to threaten. */
const paws = (out: number, up: number, z: number): Pose => ({ 'f0@': [out, up, z], 'f3@': [-out, up, z] });

const HELD = both(sh(1.55, 1.75, 0.4, 0.22), hands(1));
const STOWED = both(sh(2.7, -1.25, 1.5708, 0.3), hands(0));
const REST_WINGS = wings(0.12, 0.45, 0.05, 0.4);

const BEATS: Beats = {
  climb: {
    reach: 0.5,
    up: both(HELD, REST_WINGS, feet(0.35, 0, 0), { 'all@': [0, -0.55, 0], torso: [0.25, 0, 0], head: [-0.2, 0, 0] }),
    hit: both(HELD, wings(0.7, 0.2), feet(-1.0, -0.2), { 'all@': [0, 0.5, 0], torso: [-0.15, 0, 0] }),
  },
  // Arms wide as a loom, threads in both hands; then she yanks.
  threads: {
    up: both(STOWED, arms(-0.35, 2.2, -0.25), wings(0.5, 0.25), { torso: [-0.2, 0, 0], head: [-0.2, 0, 0], 'all@': [0, 0.3, 0] }),
    hit: both(STOWED, arms(-1.0, 0.1, -1.7, -0.7), wings(-0.15, 0.3), { torso: [0.45, 0, 0], head: [0.2, 0, 0], 'all@': [0, -0.3, 0] }),
    left: both(HELD, REST_WINGS, { torso: [0.2, 0, 0] }),
  },
  // Arms back behind her head, the needle fan flares; then everything goes forward.
  needles: {
    up: both(STOWED, arms(-2.7, 0.55, -1.5), wings(0.3, -0.45), { torso: [-0.4, 0, 0], head: [0.15, 0, 0], fan: [-0.1, 0, 0], 'fan@': [0, 0.15, 0.1] }),
    hit: both(STOWED, arms(-1.55, 0.25, -0.1), wings(-0.1, 0.9), { torso: [0.5, 0, 0], head: [-0.25, 0, 0], fan: [0.35, 0, 0], 'all@': [0, 0, 0.3] }),
  },
  // Drawn up into a knot, wings shut over her like a parasol; then all six legs open.
  pounce: {
    reach: 0.55,
    up: both(sh(3.0, 0.2, 1.45, 0.1), hands(1), feet(-1.55, 1.9), wings(1.35, 0.3, 0.9), { 'all@': [0, 0.4, 0], torso: [0.3, 0, 0], head: [0.35, 0, 0] }),
    hit: both(sh(1.5, 1.6, 1.35, 0.3), hands(1), feet(0.5, 0.7), wings(1.0, 0.1, 0.4), { core: [0.15, 0, 0] }),
    left: both(sh(1.2, 1.8, 0.7, 0.05), hands(1), feet(0.6, 0), REST_WINGS, { 'all@': [0, -0.75, 0], torso: [0.4, 0, 0] }),
  },
  // The shears opened as wide as she is, high over her shoulder; then shut on you.
  shears: {
    reach: 0.6,
    up: both(sh(4.9, -0.1, -0.85, 0.72), hands(1), wings(0.75, 0.2), paws(0, 0.8, 0.3), { torso: [-0.35, 0, 0], head: [0.1, 0, 0], 'all@': [0, 0.2, -0.45] }),
    hit: both(sh(1.85, 3.15, 0.12, 0.02), hands(1), wings(-0.2, 0.85), { torso: [0.55, 0, 0], head: [-0.3, 0, 0], 'all@': [0, -0.35, 1.05] }),
  },
  // Level, drawn back to the chest, half open: a straight line is coming.
  snip: {
    up: both(sh(2.55, 0.15, 0, 0.5), hands(1), wings(0.2, -0.35), { torso: [-0.25, 0.0, 0], head: [0.15, 0, 0], 'all@': [0, -0.2, -0.65] }),
    hit: both(sh(2.05, 3.4, 0.02, 0), hands(1), wings(0, 1.15), { torso: [0.62, 0, 0], head: [-0.35, 0, 0], 'all@': [0, -0.25, 1.35] }),
    left: both(sh(0.9, 2.9, 0.5, 0.1), hands(1), REST_WINGS, { torso: [0.6, 0, 0], head: [0.25, 0, 0], 'all@': [0, -0.6, 0.6] }),
  },
  // Holds a full round overhead, then casts it down both sides.
  cocoons: {
    up: both(STOWED, arms(-2.9, 0.75, -0.3, -0.8), wings(-0.2, -0.75), { torso: [-0.15, 0, 0], head: [-0.4, 0, 0], core: [-0.18, 0, 0], 'all@': [0, 0.35, 0] }),
    hit: both(STOWED, arms(-0.5, 1.55, -0.15), wings(0.4, 0.15), { torso: [0.35, 0, 0], 'all@': [0, -0.35, 0] }),
  },
  // Wings straight up in a tall V; then flat back as she comes through.
  swoop: {
    reach: 0.55,
    up: both(sh(4.4, -0.6, -0.5, 0.4), hands(1), wings(1.15, -0.1, 0.5), feet(-1.0, 1.1), { core: [-0.35, 0, 0], 'all@': [0, 0.3, 0] }),
    hit: both(sh(1.9, 3.0, 0.1, 0.35), hands(1), wings(0.15, 1.2, -0.35), feet(-1.2, 1.5, -0.9), { core: [0.75, 0, 0], head: [-0.6, 0, 0] }),
    left: both(HELD, wings(-0.35, 0.3), feet(0.5, 0), { 'all@': [0, -0.55, 0], torso: [0.45, 0, 0], head: [0.3, 0, 0] }),
  },
  // Everything out flat like a wheel, legs tucked.
  pinwheel: {
    reach: 0.55,
    up: both(STOWED, arms(-0.1, 1.65, 0), wings(0.45, 0, -0.55, 0), feet(-1.3, 1.4), { 'all@': [0, 0.3, 0], 'fan@': [0, 0.2, 0] }),
    hit: both(STOWED, arms(-0.1, 1.6, 0), wings(0.1, 0, -0.15, 0), feet(-0.7, 1.5)),
  },
};

export class Loom extends BossBody {
  protected readonly beats = BEATS;
  private readonly all: THREE.Group; private readonly skeins: THREE.Object3D[] = [];
  private readonly eyes: THREE.Group[] = []; private readonly eyeFx: Fx = newFx(); private readonly petals: THREE.Object3D[] = [];
  private readonly thread: THREE.Mesh; private readonly cocoon: THREE.Group;
  private readonly v = new THREE.Vector3(); private readonly pole = new THREE.Vector3(); private spin = 0;

  constructor() {
    super(256); const A = paintLoom(this.atlas); this.depth(0.42, 0.55); this.middle = 2.2;
    const all = (this.all = this.joint('all', this.body, 0, 0, 0)); this.joint('core', all, 0, 1.95, 0);
    // Six spindle legs from under the skirt: knees high and out, points on the floor.
    const FEET: readonly V3[] = [[2.95, 0, 1.5], [3.75, 0, 0.1], [2.85, 0, -1.5]];
    for (let i = 0; i < 6; i++) {
      const s = i < 3 ? 1 : -1, at = FEET[i % 3]!;
      this.joint(`hip${i}`, all, s * 0.55, 1.6, at[2] * 0.3); this.joint(`knee${i}`, `hip${i}`, 0, -THIGH, 0); this.joint(`f${i}`, this.body, s * at[0], at[1], at[2]);
      this.mesh(`hip${i}`, (b) => { b.tube({ points: [[0, 0, 0], [0, -THIGH, 0]], radii: [0.18, 0.12], patch: A.leg }).box({ at: [0, -THIGH, 0], size: [0.3, 0.3, 0.3], color: GOLD }); });
      this.mesh(`knee${i}`, (b) => { b.tube({ points: [[0, 0, 0], [0, -SHIN * 0.55, 0], [0, -SHIN, 0]], radii: [0.13, 0.095, 0.035], patch: A.leg }).box({ at: [0, -SHIN * 0.72, 0], size: [0.24,
        0.16, 0.24], color: RED }); });
    }
    // Ninefold: three tiers of three, plum, sick gold, plum, each with a vermilion hem and pointed tabs that lag.
    const tier = (y0: number, y1: number, r0: number, r1: number, patch: ReturnType<typeof paintLoom>['brocade'], tabs: number, hem: string) => {
      this.mesh('core', (b) => { b.lathe({ profile: [[r0, y0], [(r0 + r1) * 0.53, (y0 + y1) / 2], [r1, y1]], sides: 7, squash: 0.85, patch }).lathe({ profile: [[r0 - 0.06, y0 - 0.02], [r0 + 0.03,
        y0 + 0.08]], sides: 7, squash: 0.85, color: hem }); });
      for (let i = 0; i < tabs; i++) {
        const a = ((i + 0.5) / tabs) * Math.PI * 2;
        this.petals.push(this.loose('core', [Math.sin(a) * r0, y0 + 0.02, Math.cos(a) * r0 * 0.85], [-Math.cos(a) * 0.3, 0, Math.sin(a) * 0.3], 0.8 + (i % 3) * 0.25, 70, 6, (b) => {
          b.box({ from: 'top', size: [0.36 * r0, 0.34, 0.09], taper: [3.2, 1], color: hem });
        }));
      }
    };
    tier(-0.65, -0.05, 1.42, 1.05, A.brocade, 7, RED); tier(-0.15, 0.5, 1.18, 0.8, A.goldCloth, 5, PLUM_D); tier(0.4, 1.0, 0.95, 0.5, A.brocade, 0, RED);
    // Her moth end, furred, out behind.
    this.mesh('core', (b) => { b.lathe({ at: [0, 0.2, -0.75], rot: [-1.95, 0, 0], profile: [[0.45, 0], [0.7, 0.5], [0.58, 1.05], [0.35, 1.45], [0.01, 1.75]], sides: 7, patch: A.fur,
      colors: ['#ffffff', '#c9b8d0', '#ffffff', '#c9b8d0'] }); });
    this.joint('torso', 'core', 0, 0.9, 0.05);
    this.mesh('torso', (b) => {
      b.box({ from: 'base', size: [0.75, 0.9, 0.55], taper: [1.45, 1.1], color: PLUM, faces: { front: A.bodice } });
      // The moth's ruff, standing round the neck.
      b.lathe({ at: [0, 0.78, -0.06], profile: [[0.45, -0.1], [0.66, 0.08], [0.3, 0.3]], sides: 6, squash: 0.75, patch: A.fur });
      for (const s of [1, -1]) b.box({ at: [s * 0.2, 1.08, -0.2], rot: [-0.25, 0, -s * 0.45], size: [0.34, 0.6, 0.1], taper: 1.5, color: GOLD });
    });
    this.joint('head', 'torso', 0, 1.02, 0.12); this.node('head').scale.setScalar(1.18);
    this.mesh('head', (b) => {
      b.box({ from: 'base', size: [0.82, 0.98, 0.62], taper: [1.18, 1], color: '#e8dfcc', faces: { front: A.face } });
      b.box({ from: 'base', at: [0, 0.84, -0.04], size: [1.12, 0.3, 0.72], taper: 0.85, patch: A.hair }).box({ at: [0, 0.55, -0.34], size: [1.1, 1.0, 0.24], patch: A.hair });
      for (const s of [1, -1]) b.box({ from: 'top', at: [s * 0.55, 0.95, 0.02], rot: [0, 0, s * 0.08], size: [0.2, 0.95, 0.5], taper: 1.35, patch: A.hair }).box({ at: [s * 0.61, 0.02, 0.16],
        size: [0.14, 0.14, 0.14], color: '#3f7d6e' });
      // A tall knot, three spools and a red cord through it.
      b.box({ from: 'base', at: [0, 1.1, -0.1], size: [0.56, 0.5, 0.46], taper: 0.7, patch: A.hair }).box({ at: [0, 1.22, -0.1], size: [0.66, 0.16, 0.54], color: RED }).box({ at: [0, 0.98, 0.35],
        size: [0.24, 0.24, 0.08], color: GOLD_L });
      spool(b, 0, 1.55, -0.1, 1.2, RED, 0); spool(b, 0.55, 1.08, 0, 1, GOLD, -0.6); spool(b, -0.55, 1.08, 0, 1, '#3f7d6e', 0.6);
    });
    for (const s of [1, -1]) this.loose('head', [s * 0.62, 0.85, 0.1], [0, 0, 0], 1.3, 40, 3.5, (b) => { b.box({ from: 'top', size: [0.06, 0.75, 0.06], color: RED }).box({ at: [0, -0.82, 0],
      size: [0.16, 0.22, 0.16], color: GOLD_L }).box({ from: 'top', at: [0, -0.92, 0], size: [0.13, 0.28, 0.1], taper: 1.8, color: RED }); });
    this.joint('fan', 'head', 0, 0.85, -0.45); this.mesh('fan', (b) => { needleFan(b); });
    for (const [n, s] of [['L', 1], ['R', -1]] as const) {
      this.joint(`arm${n}`, 'torso', s * 0.58, 0.74, 0); this.mesh(`arm${n}`, (b) => { b.box({ from: 'top', at: [0, 0.08, 0], size: [0.3, 0.42, 0.34], taper: 1.2,
        color: PLUM }).box({ from: 'top', at: [0, -0.3, 0], size: [0.14, UPPER - 0.3, 0.14], color: INK }); });
      this.joint(`fore${n}`, `arm${n}`, 0, -UPPER, 0);
      this.mesh(`fore${n}`, (b) => { b.box({ from: 'top', size: [0.13, FOREARM, 0.13], color: INK }).box({ from: 'top', at: [0, -0.22, 0], size: [0.24, 0.5, 0.26], taper: 0.75,
        color: GOLD }).box({ at: [0, -FOREARM, 0], size: [0.24, 0.26, 0.24], color: '#e8dfcc' }); });
      this.loose(`fore${n}`, [0, -0.5, -0.12], [0, 0, 0], 1.6, 40, 4, (b) => { b.box({ from: 'top', size: [0.12, 1.05, 0.5], taper: [1, 0.3], patch: A.goldCloth }); });
      // Threads run from her fingers when she sews.
      const skein = this.mesh(`fore${n}`, (b) => { for (const [x, z] of [[0.9, 0.4], [0.2, 1.0], [-0.55, 0.3]] as const) b.tube({ points: [[0, -FOREARM - 0.1, 0], [x * s * 0.5, -FOREARM - 0.95,
        z * 0.5], [x * s, -FOREARM - 2.1, z]], radii: [0.045, 0.04, 0.035], color: '#f3efe4', sides: 3, glow: 0.45 }); }); this.skeins.push(skein); skein.visible = false;
    }
    // The shears, each blade with its own handle.
    this.joint('shears', all, 0, 2, 1.5); this.joint('jawA', 'shears', 0.08, 0, 0); this.joint('jawB', 'shears', -0.08, 0, 0);
    this.mesh('jawA', (b) => { blade(b, 1); }); this.mesh('jawB', (b) => { blade(b, -1); }); this.mesh('shears', (b) => { b.box({ size: [0.36, 0.26, 0.26], color: GOLD_L }); });
    this.joint('ik', all, 0, 0, 0);
    // Wings last, so their eyes sit on top.
    for (const [n, s] of [['L', 1], ['R', -1]] as const) {
      for (const [kind, size, patch, open, y, z] of [['wing', FORE, A.fore, A.openFore, 0.5, -0.42], ['hind', HIND, A.hind, A.openHind, 0.35, -0.52]] as const) {
        const scale = kind === 'wing' ? 1.3 : 0.95, w = (size.w / 16) * scale, h = (size.h / 16) * scale, top = kind === 'hind';
        this.joint(`${kind}${n}`, 'torso', s * 0.18, y, z); this.mesh(`${kind}${n}`, (b) => { wingCard(b, patch, w, h, s, top); });
        const eye = new THREE.Group(); eye.position.set((s * size.ex * scale) / 16, ((top ? -size.ey : size.h - size.ey) * scale) / 16, 0); this.node(`${kind}${n}`).add(eye);
        const d = (open.w / 16) * scale; this.mesh(eye, (b) => { for (const k of [0.07, -0.07]) b.card({ at: [0, 0, k], size: [d, d], patch: open, glow: 1 }); }); this.eyes.push(eye);
          eye.visible = false;
      }
    }
    this.thread = this.mesh(this.root, (b) => { b.box({ from: 'base', size: [0.11, 1, 0.11], color: '#e8e2d2', glow: 0.35 }); }); this.thread.position.z = 0.4;
    this.cocoon = new THREE.Group(); this.root.add(this.cocoon); this.cocoon.position.z = 0.5;
    this.mesh(this.cocoon, (b) => {
      b.lathe({ profile: [[0.12, 0], [0.95, 0.45], [1.45, 1.5], [1.5, 2.3], [1.2, 3.4], [0.7, 4.1], [0.1, 4.6]], sides: 9, squash: 0.6, patch: A.silk });
      for (const [y, r, a] of [[1.0, 1.3, 0.25], [2.2, 1.52, -0.2], [3.3, 1.25, 0.3]] as const) b.lathe({ at: [0, y, 0], rot: [0, 0, a], profile: [[r, 0], [r + 0.02, 0.14]], sides: 9,
        squash: 0.62, color: '#b9b2a2' });
    });
    this.ready(); for (const e of this.eyes) bindFx(e, this.eyeFx);
  }

  protected override begin(): void { this.all.visible = true; this.cocoon.visible = false; this.spin = 0; this.yawTo = 0.55; this.yaw = this.yawTo * Math.sign(this.yaw || 1); }

  protected idle(f: Foe): Pose {
    const t = this.t, breath = Math.sin(t * 2), perch = num(f, 'perch');
    const calm = both(HELD, wings(0.12 + breath * 0.06, 0.45, 0.05 + breath * 0.03, 0.4), { 'all@': [0, breath * 0.07, 0], head: [Math.sin(t * 0.8) * 0.05, 0, Math.sin(t * 0.55) * 0.12] });
    // Hanging: legs drawn in, trying the air one at a time.
    if (perch === 1) return both(calm, wings(0.35 + breath * 0.12, 0.3), Object.fromEntries([0, 1, 2, 3, 4, 5].map((i) => [`f${i}@`, [(i < 3 ? -1 : 1) * 0.75,
      0.55 + Math.sin(t * 1.7 + i * 2.1) * 0.3, Math.cos(t * 1.3 + i) * 0.25] as V3])));
    if (perch > 1) return both(calm, feet(0.15 + breath * 0.04, 0));
    const moving = Math.abs(f.vx) > 0.4 && !f.action;
    if (!moving) return calm;
    // Three legs at a time, high and quick.
    const g = gait(this.stride, 3.2);
    return both(calm, { torso: [0.2, 0, 0], 'all@': [0, g.bob * 0.22, 0] }, Object.fromEntries([0, 1, 2, 3, 4, 5].map((i) => { const a = i % 2 === 0; return [`f${i}@`, [0,
      (a ? g.upL : g.upR) * 0.85, (a ? g.l : g.r) * 0.8] as V3]; })));
  }

  protected override special(f: Foe, k: number): Pose | null {
    const t = this.t;
    switch (f.state) {
      case 'intro':
        // Comes down folded up like a parcel, then opens.
        if (k < 0.6) return both(sh(2.4, 0.9, 1.5, 0.05), hands(1), wings(-0.5, 1.35, -0.6), feet(-1.6, 1.2), { head: [0.45, 0, 0] });
        return both(STOWED, arms(-0.3, 1.5, -0.3), wings(0.55, 0.05, 0.1), feet(-0.3, 0.2), { head: [-0.15, 0, 0.18], torso: [-0.1, 0, 0] });
      case 'shift':
        if (k < 0.5) return both(sh(2.3, 0.8, 1.55, 0.05), hands(1), wings(-0.45 + Math.sin(t * 38) * 0.1, 1.35, -0.55), feet(-1.2, 1.1), { head: [0.55, Math.sin(t * 29) * 0.12, 0], torso: [0.35,
          0, 0] });
        return both(STOWED, arms(-0.5, 2.0, -0.2), wings(0.55, -0.05, -0.1), feet(0.1, 0.4), { head: [-0.3, 0, 0], torso: [-0.2, 0, 0], 'fan@': [0, 0.3, 0], 'all@': [0, 0.35, 0] });
      case 'stagger':
        return both(sh(0.45, 1.9, 0.12, 0.6), hands(0), arms(0.25, 0.55, -0.2), wings(-0.65, 0.35, -0.45), feet(0.55, 0), { 'all@': [Math.sin(t * 2.4) * 0.15, -0.95, 0], core: [0, 0,
          Math.sin(t * 2.4) * 0.14], torso: [0.6, 0, 0], head: [0.35, 0, 0.3 + Math.sin(t * 3) * 0.15] });
      case 'hurt': return both(HELD, wings(0.6, 0.6), feet(0.2, 0), { 'all@': [0, -0.2, -0.35], torso: [-0.35, 0, 0], head: [-0.25, 0, 0.2] });
      case 'dying': {
        const w = smooth((k - 0.08) / 0.3), jerk = Math.sin(t * 33) * 0.12 * (1 - w);
        return both(sh(lerp(3.5, 1.2, w), 0.9, 1.55, 0.5 * (1 - w)), hands(0), arms(lerp(-2.6, -0.4, w), lerp(0.9, -0.2, w), -1.1 * w), wings(lerp(0.9, -1.45, w) + jerk, 0.5, lerp(0.3, -1.0, w)),
          feet(-2.2 * w, 1.6 * w), { head: [lerp(-0.45, 0.4, w), 0, jerk], torso: [jerk, 0, 0] });
      }
      default: return null;
    }
  }

  protected override flourish(f: Foe): void {
    const a = f.action;
    if (a?.move === 'needles' && a.phase === 'active') { const c = (a.k * 2) % 1, x = lerp(-2.7, -1.4, clamp(c * 2.4)); this.node('armL').rotation.x = x; this.node('armR').rotation.x = x; }
    this.hold();
  }
  /** Feet to their marks, hands to the handles. */
  private hold(): void {
    this.all.updateWorldMatrix(true, true); this.body.updateWorldMatrix(false, false);
    for (let i = 0; i < 6; i++) {
      const s = i < 3 ? 1 : -1; this.node(`f${i}`).getWorldPosition(this.v); this.all.worldToLocal(this.v);
      reach(this.node(`hip${i}`), this.node(`knee${i}`), this.v, THIGH, SHIN, this.pole.set(s * 0.3, 1, 0));
    }
    const k = this.node('ik').rotation.x; if (k < 0.02) return;
    const torso = this.node('torso');
    for (const [n, s, jaw] of [['L', 1, 'jawA'], ['R', -1, 'jawB']] as const) {
      const j = this.node(jaw); j.updateWorldMatrix(false, false); this.v.set(0, -s * 0.3, -1.05); j.localToWorld(this.v); torso.worldToLocal(this.v);
      reach(this.node(`arm${n}`), this.node(`fore${n}`), this.v, UPPER, FOREARM, this.pole.set(s, -0.4, -0.4), clamp(k));
    }
  }

  protected override live(f: Foe, _frame: Frame, lamp: Lamp): void {
    const a = f.action, dying = f.state === 'dying' && !num(f, 'left'), k = clamp(f.time / Math.max(0.01, f.length)), t = this.t;
    // Blows are aimed along the floor, so she turns side on to strike; otherwise she shows you her wings.
    this.yawTo = a && (a.move === 'shears' || a.move === 'snip' || a.move === 'swoop') ? 1.05 : a?.move === 'needles' ? 0.8 : num(f, 'perch') === 3 ? 0.15 : 0.55;
    if (Math.cos(f.angle) < -0.01) this.turn.rotation.y = -this.yaw;
    // Phase two, the wings open out.
    const open = f.phase > 1 ? (f.state === 'shift' && f.phase === 2 ? 1 + 0.22 * smooth((k - 0.5) * 3) : 1.22) : 1;
    for (const n of ['wingL', 'wingR', 'hindL', 'hindR']) { const w = this.node(n); w.scale.set(open, open, 1); }
    // The wheel.
    const wheel = a?.move === 'pinwheel' && a.phase === 'active';
    if (wheel) this.spin += this.dt * 17; else this.spin = 0;
    const core = this.node('core'); if (wheel) core.rotation.z = this.spin * f.facing;
    for (let i = 0; i < 2; i++) this.skeins[i]!.visible = !!a && (a.move === 'threads' || a.move === 'cocoons') && a.phase !== 'recover';
    this.eyesAndDark(f, k, lamp);
    // Enough to see her face by, until the dark.
    if (f.phase < 3 && !dying) lamp(f.x + f.facing * 1.2, f.y + 3.4, 2.2, 5.5, '#c9b4e0', 0.42);
    // Stowed behind her back: out of sight.
    this.node('shears').visible = this.node('shears').position.z > -0.8;
    // Her own thread, up to wherever she tied it.
    const ceil = num(f, 'ceil'), top = f.y + 4.3, hung = ceil > top && (dying ? k < 0.25 : num(f, 'perch') === 1);
    this.thread.visible = hung; if (hung) { this.thread.position.set(Math.sin(t * 1.7) * 0.05, 4.3, 0.35); this.thread.scale.y = ceil - top; }
    this.cocoon.visible = dying && k > 0.08; this.all.visible = true;
    if (dying) {
      const w = smooth((k - 0.08) / 0.36), landed = f.grounded && k > 0.3, roll = landed ? smooth((k - 0.62) / 0.2) : 0;
      this.all.visible = k < 0.44;
      this.cocoon.scale.set(0.55 + w * 0.45 + (landed ? 0.06 * (1 - roll) : 0), Math.max(0.05, w) * (landed ? 0.93 + Math.sin(Math.min(1, (k - 0.5) * 8) * Math.PI) * -0.05 : 1), 0.55 + w * 0.45);
      this.cocoon.rotation.set(0, 0, landed ? -f.facing * roll * 0.34 : Math.sin(t * 9) * 0.12 * (1 - smooth((k - 0.3) / 0.3))); this.cocoon.position.y = 0;
    }
  }
  private eyesAndDark(f: Foe, k: number, lamp: Lamp): void {
    const dying = f.state === 'dying', third = f.phase > 2, dusk = third ? (f.state === 'shift' ? smooth((k - 0.2) * 2) : 1) : 0, eye = clamp(num(f, 'eye'));
    const t = this.fx.tint; if (dusk && f.bound <= 0 && !dying) { t[0] = 0.12; t[1] = 0.09; t[2] = 0.19; t[3] = 0.8 * dusk; }
    const e = this.eyeFx; e.flash = this.fx.flash; e.fade = this.fx.fade;
    // Shut they're a thread of light; open, the brightest things in the hollow. The upper pair opens first.
    for (let i = 0; i < this.eyes.length; i++) {
      const node = this.eyes[i]!, o = clamp(eye * 1.25 - (i % 2) * 0.25); node.visible = third && dusk > 0.4 && !(dying && k > 0.12);
      node.scale.set(1 + o * 0.12, Math.max(0.1, o * 1.12), 1);
    }
    if (third && eye > 0.3 && !dying) lamp(f.x, f.y + 3.2, 1.2, 3.5, '#e8b44a', 0.35 * eye);
  }
}
