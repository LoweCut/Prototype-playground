/** Two-legged foes: a small rigid skeleton, posed by blending lists of numbers. Hero-sized rigs live in rig.ts; these are lighter. */
import * as THREE from 'three';
import type { Anim, Foe } from '../../types';
import type { Build } from '../kit';
import { beat, clamp, lerp, Puppet, smooth, strain, type FoeKit } from './puppet';

/** Channels. x turns forward/back (arms and legs: negative swings forward), y twists, z spreads (positive: away from the body). */
const CH = ['crouch', 'stance', 'dz', 'hop', 'lean', 'twist', 'roll', 'hx', 'hy', 'hz', 'rx', 'ry', 'rz', 'rf', 'lx', 'ly', 'lz', 'lf', 'wx', 'wz', 'pitch', 'squash', 'extra'] as const;
export type Pose = Record<(typeof CH)[number], number>;
export type Key = Partial<Pose>;
const REST: Pose = { crouch: 0.15, stance: 0, dz: 0, hop: 0, lean: 0, twist: 0, roll: 0, hx: 0, hy: 0, hz: 0, rx: 0, ry: 0, rz: 0.12, rf: -0.3, lx: 0, ly: 0, lz: 0.12, lf: -0.3, wx: 0, wz: 0, pitch: 0, squash: 1, extra: 0 };

/** Wind-up and blow for each kind of strike, over whatever the idle is. Foes override the ones they care about. */
const STRIKES: Record<Anim, readonly [Key, Key]> = {
  slashA: [{ crouch: 0.35, stance: -0.3, lean: -0.22, twist: -0.6, rx: -2.9, rz: 0.35, rf: -0.9, lx: -0.9, lf: -0.5, wx: -0.6, hx: 0.15 }, { crouch: 0.55, stance: 0.6, dz: 0.3, lean: 0.5, twist: 0.5, rx: -0.5, rz: -0.1, rf: -0.1, lx: 0.9, lz: 0.4, wx: 0.5, hx: -0.3 }],
  slashB: [{ crouch: 0.5, stance: 0.3, lean: 0.15, twist: 0.8, rx: -0.9, ry: 0, rz: -0.6, rf: -0.6, lx: 0.5, lz: 0.5, wx: -0.4 }, { crouch: 0.3, stance: 0.6, dz: 0.35, lean: 0.1, twist: -0.8, rx: -1.7, rz: 0.7, rf: -0.1, lx: -0.6, lz: 0.6, wx: 0.2 }],
  slashC: [{ crouch: 0.8, stance: 0.2, lean: 0.4, twist: -0.6, rx: 0.9, rz: 0.4, rf: -0.2, lx: -0.8, wx: 0.6 }, { crouch: 0.1, stance: 0.5, dz: 0.3, lean: -0.2, twist: 0.3, rx: -2.4, rf: -0.1, lx: 0.4, wx: -0.2 }],
  spin: [{ crouch: 0.7, twist: -1.2, rx: -1.5, rz: 0.6, lx: -1.2, lz: 0.4 }, { crouch: 0.4, twist: 6.28, rx: -1.5, rz: 1.2, lx: -1.5, lz: 1.2 }],
  smash: [{ crouch: 0.2, stance: -0.4, lean: -0.35, rx: -3, rf: -0.6, lx: -2.8, lf: -0.6, wx: -0.5, hx: 0.2 }, { crouch: 0.9, stance: 0.5, dz: 0.3, lean: 0.75, rx: -0.9, rf: -0.1, lx: -0.9, lf: -0.1, hx: -0.5 }],
  slam: [{ crouch: 0.2, stance: -0.4, lean: -0.35, rx: -3, rf: -0.6, lx: -2.8, lf: -0.6, wx: -0.5, hx: 0.2 }, { crouch: 0.9, stance: 0.5, dz: 0.3, lean: 0.75, rx: -0.9, rf: -0.1, lx: -0.9, lf: -0.1, hx: -0.5 }],
  thrust: [{ crouch: 0.6, stance: -0.4, lean: -0.1, twist: -0.9, rx: 0.7, rf: -1.6, lx: -1.5, lf: 0, wx: 0.2 }, { crouch: 0.6, stance: 0.8, dz: 0.45, lean: 0.4, twist: 0.7, rx: -1.5, rf: 0, lx: 0.8, wx: 0 }],
  pillar: [{ crouch: 0.9, lean: 0.3, rx: -2, lx: -2 }, { crouch: 0, lean: 0, rx: -2.8, lx: -2.8, hop: 0.4 }],
  dig: [{ rx: -2.6, lean: -0.2 }, { rx: -0.6, lean: 0.5, crouch: 0.5 }],
  place: [{ rx: -1 }, { rx: -1.5, lean: 0.2 }],
  shoot: [{ crouch: 0.35, stance: 0.45, twist: 1.0, lx: -1.55, lf: 0, lz: 0, rx: -1.5, rz: 0.1, rf: -2.1 }, { crouch: 0.25, stance: 0.4, twist: 0.8, lx: -1.6, lf: 0, rx: -0.9, rz: 1.1, rf: -0.6, lean: -0.12 }],
  throw: [{ crouch: 0.4, stance: -0.4, lean: -0.35, twist: -0.8, rx: -2.8, rf: -0.9, lx: -1.5, lf: 0 }, { crouch: 0.5, stance: 0.6, dz: 0.2, lean: 0.5, twist: 0.6, rx: -0.8, rf: 0, lx: 0.8 }],
  cast: [{ crouch: 0.1, lean: -0.25, rx: -2.7, rz: 0.5, rf: -0.3, lx: -2.7, lz: 0.5, lf: -0.3, hx: -0.35, hop: 0.1 }, { crouch: 0.5, lean: 0.35, rx: -1.4, rz: 0.3, rf: 0, lx: -1.4, lz: 0.3, lf: 0, hx: 0.1 }],
  leap: [{ crouch: 1.15, stance: 0.35, lean: 0.55, rx: 0.9, rz: 0.4, lx: 0.9, lz: 0.4, hx: -0.5 }, { crouch: 0.3, stance: 0.9, lean: 0.35, rx: -2.2, rf: -0.4, lx: -1.6, lf: -0.4, hx: -0.2 }],
  charge: [{ crouch: 0.7, stance: -0.6, lean: 0.7, hx: -0.3, rx: 0.6, lx: 0.6 }, { crouch: 0.6, stance: 0.4, lean: 1, hx: -0.5, rx: 0.9, lx: 0.9 }],
  bite: [{ crouch: 0.6, lean: -0.3, hx: -0.5, rx: 0.4, lx: 0.4 }, { crouch: 0.6, dz: 0.35, lean: 0.8, hx: 0.1, rx: 0.8, lx: 0.8 }],
  dive: [{ crouch: 0.3, lean: -0.3, rz: 1.6, lz: 1.6 }, { crouch: 0.2, lean: 1.3, rx: 1, lx: 1 }],
  roar: [{ crouch: 0.7, lean: 0.5, hx: 0.4, rx: -0.6, rz: -0.3, lx: -0.6, lz: -0.3 }, { crouch: 0.3, lean: -0.35, hx: -0.5, rx: 0.4, rz: 1.1, lx: 0.4, lz: 1.1 }],
  guard: [{ crouch: 0.5, stance: 0.3, rx: -1.5, rf: -1, lx: -1.5, lf: -1 }, { crouch: 0.6, stance: 0.35, rx: -1.6, rf: -1.1, lx: -1.6, lf: -1.1 }],
};
const HURT: Key = { crouch: 0.5, stance: -0.3, dz: -0.15, lean: -0.55, hx: -0.4, hz: 0.25, rx: -0.9, rz: 0.9, rf: -0.4, lx: -0.7, lz: 0.9, lf: -0.4, squash: 0.92 };
const REEL: Key = { crouch: 0.75, lean: 0.55, hx: 0.5, rx: -0.5, rz: 0.1, rf: 0, lx: -0.5, lz: 0.1, lf: 0, wx: 0.6 };
const LIMP: Key = { crouch: 0.35, stance: 0.35, lean: -0.2, hx: -0.45, rx: -2.2, rz: 0.7, rf: -0.3, lx: -1.7, lz: 0.9, lf: -0.4 };

export interface Frame2 { /** hip joint height and half-width */ hip: number; hipX: number; shoulder: number; shoulderX: number; shoulderZ?: number; neck: number; neckZ: number; arm: number; thigh: number; shin: number }
export type Draw = (b: Build) => void;
export interface Limbs { torso: Draw; head: Draw; arm: Draw; fore: Draw; foreL?: Draw; thigh: Draw; shin: Draw }

export abstract class Biped extends Puppet {
  protected readonly hips: THREE.Group; protected readonly torso: THREE.Group; protected readonly head: THREE.Group;
  protected readonly armR: THREE.Group; protected readonly foreR: THREE.Group; protected readonly armL: THREE.Group; protected readonly foreL: THREE.Group;
  protected readonly legs: { thigh: THREE.Group; shin: THREE.Group }[] = [];
  /** +Y runs to the weapon's tip, +Z is its edge. */ protected readonly grip: THREE.Group;
  protected readonly p: Pose = { ...REST };
  /** Standing about. */ protected idle: Pose = { ...REST };
  protected strikes: Partial<Record<Anim, readonly [Key, Key]>> = {};
  /** Leg swing, bounce, arm swing at speed; tiles per full stride. */ protected gait = { leg: 0.75, bob: 0.07, arm: 0.6, lean: 0.25, length: 2.2, roll: 0.05 };

  constructor(kit: FoeKit, elite: boolean, tall: number, name: string, private readonly d: Frame2, parts: Limbs) {
    super(kit, elite, tall);
    this.hips = this.pivot(this.body, 0, d.hip, 0); this.torso = this.pivot(this.hips, 0, 0, 0); this.head = this.pivot(this.torso, 0, d.neck, d.neckZ);
    this.add(this.torso, `${name}.torso`, [0, 0, 0], parts.torso); this.add(this.head, `${name}.head`, [0, 0, 0], parts.head);
    const arm = (s: 1 | -1) => { const a = this.pivot(this.torso, s * d.shoulderX, d.shoulder, d.shoulderZ ?? 0), f = this.pivot(a, 0, -d.arm, 0); this.add(a, `${name}.arm`, [0, 0, 0], parts.arm); this.add(f, s > 0 && parts.foreL ? `${name}.foreL` : `${name}.fore`, [0, 0, 0], s > 0 && parts.foreL ? parts.foreL : parts.fore); return [a, f] as const; };
    [this.armR, this.foreR] = arm(-1); [this.armL, this.foreL] = arm(1);
    for (const s of [-1, 1]) { const thigh = this.pivot(this.hips, s * d.hipX, 0, 0), shin = this.pivot(thigh, 0, -d.thigh, 0); this.add(thigh, `${name}.thigh`, [0, 0, 0], parts.thigh); this.add(shin, `${name}.shin`, [0, 0, 0], parts.shin); this.legs.push({ thigh, shin }); }
    this.grip = this.pivot(this.foreR, 0, -d.arm, 0.02); this.grip.rotation.x = Math.PI / 2;
  }
  /** Merge a stance into the resting pose. */
  protected stands(k: Key): void { Object.assign(this.idle, k); }

  private readonly wind: Pose = { ...REST }; private readonly blow: Pose = { ...REST };
  private over(out: Pose, k: Key): Pose { for (const c of CH) out[c] = k[c] ?? this.idle[c]; return out; }
  private toward(k: Pose, t: number): void { const p = this.p; for (const c of CH) p[c] = lerp(p[c], k[c], t); }

  protected pose(foe: Foe): void {
    const p = this.p, t = this.t, a = foe.action, s = foe.state; Object.assign(p, this.idle);
    let legR = 0, legL = 0, kneeR = 0, kneeL = 0;
    const speed = clamp(Math.abs(foe.vx) / (4.5 * this.size)), air = !foe.grounded;
    // Breathing, a slow shift of weight, and now and then a look about.
    p.lean += Math.sin(t * 2.3) * 0.035; p.crouch += Math.sin(t * 2.3) * 0.04; p.roll += Math.sin(t * 0.9) * 0.03; p.lx += Math.sin(t * 2.3 + 1) * 0.05; p.rx -= Math.sin(t * 2.3 + 0.6) * 0.05;
    const look = (t * 0.31 + this.salt) % 1; if (speed < 0.1 && look > 0.72) { p.hy += Math.sin(smooth((look - 0.72) / 0.08) * smooth((1 - look) / 0.06) * 1.57) * (this.salt > 0.5 ? 0.6 : -0.5); p.hz += 0.12; }
    const walking = !a && speed > 0.06 && s !== 'hurt' && s !== 'stagger' && s !== 'dying';
    if (walking && !air) {
      const g = this.gait, w = (this.stride / g.length) * Math.PI * 2, sw = Math.sin(w), amp = g.leg * (0.5 + 0.5 * speed);
      legR = -sw * amp; legL = sw * amp; kneeR = Math.max(0, Math.cos(w)) * amp * 1.5; kneeL = Math.max(0, -Math.cos(w)) * amp * 1.5;
      p.hop += Math.abs(sw) * g.bob * (0.5 + speed); p.lean += g.lean * speed; p.twist += sw * 0.16; p.roll += Math.cos(w) * g.roll; p.rx += sw * g.arm * speed; p.lx -= sw * g.arm * speed; p.hx -= g.lean * speed * 0.6; p.hz -= Math.cos(w) * g.roll;
    }
    if (air && !a) { legR = -0.7; kneeR = 0.9; legL = 0.25; kneeL = 0.5; p.rz += 0.5; p.lz += 0.6; p.rx -= foe.vy < 0 ? 0.8 : 0; p.lx -= foe.vy < 0 ? 0.9 : 0; p.lean += foe.vy < 0 ? -0.1 : 0.15; }
    if (a) {
      const keys = this.strikes[a.anim] ?? STRIKES[a.anim], b = beat(a); this.toward(this.over(this.wind, keys[0]), b.up); this.toward(this.over(this.blow, keys[1]), b.hit);
      if (b.back) { this.over(this.wind, REST_NONE); this.toward(this.wind, b.back); }
      p.lean += strain(a, t); p.roll += strain(a, t + 0.3); if (a.phase === 'windup') p.squash *= 1 - 0.06 * Math.sin(clamp(a.k * 3) * Math.PI);
      if (a.phase === 'active') p.squash *= 1.06 - 0.06 * a.k;
    }
    if (s === 'hurt') { const k = 1 - smooth(foe.time / Math.max(0.12, foe.length || 0.25)) * 0.8; this.toward(this.over(this.wind, HURT), k); }
    if (s === 'stagger') { this.toward(this.over(this.wind, REEL), snapIn(foe.time)); p.roll += Math.sin(t * 5) * 0.16; p.hz += Math.sin(t * 5 + 0.9) * 0.35; p.dz += Math.sin(t * 2.5) * 0.08; }
    if (s === 'dying') { this.toward(this.over(this.wind, LIMP), clamp(foe.time / 0.15)); const flop = Math.max(0, 1 - foe.time / 0.8) * Math.sin(foe.time * 22) * 0.35; p.rx += flop; p.lx -= flop; legR = -0.3 + flop; legL = 0.35 - flop; p.hx += flop * 0.5; }
    this.act(foe, p);
    this.apply(p, legR, legL, kneeR, kneeL);
  }
  /** Last word on the pose, and tails, ears, plumes. */
  protected act(_foe: Foe, _p: Pose): void {}

  private apply(p: Pose, legR: number, legL: number, kneeR: number, kneeL: number): void {
    const d = this.d, c = clamp(p.crouch, 0, 1.3), [r, l] = this.legs as [{ thigh: THREE.Group; shin: THREE.Group }, { thigh: THREE.Group; shin: THREE.Group }];
    // Bent knees lower the hips by themselves, so feet stay on the floor.
    r.thigh.rotation.set(-c * 0.9 + p.stance + legR, 0, -0.06); r.shin.rotation.x = c * 1.7 - Math.min(0, p.stance) * 0.2 + kneeR; l.thigh.rotation.set(-c * 0.9 - p.stance + legL, 0, 0.06); l.shin.rotation.x = c * 1.7 + kneeL;
    const reach = (leg: { thigh: THREE.Group; shin: THREE.Group }) => Math.cos(leg.thigh.rotation.x) * d.thigh + Math.cos(leg.thigh.rotation.x + leg.shin.rotation.x) * d.shin;
    this.hips.position.set(0, d.hip - d.thigh - d.shin + Math.max(reach(r), reach(l)) + p.hop, p.dz); this.hips.rotation.set(p.pitch, p.twist * 0.35, p.roll);
    this.torso.rotation.set(p.lean, p.twist * 0.65, 0); this.head.rotation.set(p.hx - p.lean * 0.5, p.hy - p.twist * 0.7, p.hz);
    this.armR.rotation.set(p.rx, p.ry, -p.rz); this.foreR.rotation.x = p.rf; this.armL.rotation.set(p.lx, p.ly, p.lz); this.foreL.rotation.x = p.lf;
    this.grip.rotation.set(Math.PI / 2 + p.wx, 0, p.wz); this.squash(p.squash);
  }
}
const REST_NONE: Key = {};
const snapIn = (time: number): number => clamp(time / 0.12);
