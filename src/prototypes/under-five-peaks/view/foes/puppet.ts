/** What the small foes share: cached shapes, facing, tilting on walls, a 12-a-second pose clock, falling down dead, bits flying off. */
import * as THREE from 'three';
import type { Action, Foe, FoeState, Frame } from '../../types';
import { Atlas, bindFx, Build, ease, newFx, seeded, type Fx } from '../kit';
import { paint, type Art } from './art';
import type { FoeModel, Lamp } from './model';

/** Yaw of a creature facing along the play plane: three-quarter to the camera. */
export const YAW = 1.01;
export const ELITE = 1.35;
export const clamp = (v: number, lo = 0, hi = 1): number => Math.max(lo, Math.min(hi, v));
export const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;
/** Quick to the pose, then almost still: how wind-ups are held. */
export const snap = (k: number): number => 1 - (1 - clamp(k)) ** 4;
export const smooth = (k: number): number => { const t = clamp(k); return t * t * (3 - 2 * t); };
export const clone = (geometry: THREE.BufferGeometry, atlas: Atlas): THREE.Mesh => new THREE.Mesh(geometry, atlas.material);

/** Creatures never go fully black: a little light of their own, more on upward faces, so they read against a dark cave. */
function rimmed(g: THREE.BufferGeometry): THREE.BufferGeometry {
  g.computeVertexNormals(); const tone = g.getAttribute('tone'), n = g.getAttribute('normal');
  for (let i = 0; i < tone.count; i++) tone.setW(i, Math.max(tone.getW(i), n.getY(i) > 0.5 ? 0.55 : 0.26));
  return g;
}
/** The atlas, and every shape built once: pooled creatures of a kind share geometry. */
export class FoeKit {
  readonly atlas = new Atlas(512, 41); readonly art: Art = paint(this.atlas);
  private readonly shapes = new Map<string, THREE.BufferGeometry>();
  shape(key: string, draw: (b: Build) => void): THREE.BufferGeometry {
    let g = this.shapes.get(key);
    if (!g) { const b = new Build(); draw(b); g = rimmed(b.geometry()); this.shapes.set(key, g); }
    return g;
  }
  mesh(key: string, draw: (b: Build) => void): THREE.Mesh { return clone(this.shape(key, draw), this.atlas); }
  dispose(): void { for (const g of this.shapes.values()) g.dispose(); this.shapes.clear(); this.atlas.dispose(); }
}

/** A part that comes off when its owner dies. */
interface Loose { node: THREE.Object3D; parent: THREE.Object3D; at: THREE.Vector3; turn: THREE.Quaternion; size: THREE.Vector3; from: THREE.Vector3; spin: THREE.Quaternion; axis: THREE.Vector3; v: THREE.Vector3; rest: number; force: number }
const scratch = new THREE.Quaternion();

export abstract class Puppet implements FoeModel {
  readonly root = new THREE.Group(); readonly fx: Fx = newFx();
  /** Pivot at the body's middle: wall angle, falling over. */ protected readonly tilt = new THREE.Group();
  /** Facing. */ protected readonly turn = new THREE.Group();
  /** Feet at its origin, facing +Z. Models hang everything here. */ protected readonly body = new THREE.Group();
  protected readonly size: number;
  /** Distance walked, in tiles of a normal-sized creature. */ protected stride = 0;
  /** Follows changes of speed late: tails, flags, beads. Along the creature's own forward. */ protected sway = 0;
  /** Seconds for idles, already offset per creature. */ protected t = 0;
  /** A share of the pose's own randomness, fixed per creature. */ protected salt = 0;
  /** Half-thickness lying down. */ protected lie = 0.3;
  /** Falls apart instead of falling over. */ protected shatters = false;
  protected flag: THREE.Object3D | null = null;
  private readonly loose: Loose[] = []; private off = false;
  private yaw = 0; private fall = 1; private swayV = 0; private lastV = 0; private tick = -1; private was: FoeState | null = null; private phase = ''; private bornId = -1;

  constructor(protected readonly kit: FoeKit, protected readonly elite: boolean, protected readonly tall: number) {
    this.size = elite ? ELITE : 1;
    this.root.add(this.tilt); this.tilt.add(this.turn); this.turn.add(this.body); this.turn.scale.setScalar(this.size);
  }
  /** Call at the end of a model's constructor. */
  protected ready(): void { bindFx(this.root, this.fx); }
  protected add(parent: THREE.Object3D, key: string, at: readonly [number, number, number], draw: (b: Build) => void): THREE.Mesh {
    const m = this.kit.mesh(`${key}${this.elite ? '+' : ''}`, draw); m.position.set(...at); parent.add(m); return m;
  }
  protected pivot(parent: THREE.Object3D, x: number, y: number, z: number): THREE.Group { const g = new THREE.Group(); g.position.set(x, y, z); parent.add(g); return g; }
  /** `rest`: height of its middle once on the ground. */
  protected comesOff(node: THREE.Object3D, rest = 0.1, force = 1): void {
    this.loose.push({ node, parent: node.parent!, at: node.position.clone(), turn: node.quaternion.clone(), size: node.scale.clone(), from: new THREE.Vector3(), spin: new THREE.Quaternion(), axis: new THREE.Vector3(), v: new THREE.Vector3(), rest, force });
  }
  /** Elites carry a pennant. */
  protected pennant(parent: THREE.Object3D, x: number, y: number, z: number, height = 1): void {
    if (!this.elite) return;
    const P = this.kit.art.pennant;
    this.flag = this.add(parent, `pennant${height}`, [x, y, z], (b) => { b.tube({ points: [[0, 0, 0], [0, height, 0]], radii: 0.045, color: '#3a2a22' }).box({ at: [0, height, 0], size: [0.14, 0.14, 0.14], color: '#b5382e' }).poly({ patch: P, points: [[0, height - 0.52, 0], [0, height - 0.52, -0.72], [0, height - 0.06, -0.72], [0, height - 0.06, 0]].map(([a, q, r]) => [a!, q!, r!] as const) }); });
  }

  /** Set every joint for this moment. k in action is continuous; `t` drives idles. */
  protected abstract pose(foe: Foe): void;
  /** Every frame, for what mustn't tick: worm segments, glow, lamps. */
  protected live(_foe: Foe, _frame: Frame, _lamp: Lamp): void {}

  /** Geometry and atlas belong to the kit. */ dispose(): void { this.root.removeFromParent(); }
  reset(foe: Foe): void { this.restore(); this.bornId = foe.id; this.salt = seeded(foe.id * 77 + 5)(); this.yaw = foe.facing * YAW; this.was = null; this.tick = -1; this.stride = this.salt * 4; this.sway = this.swayV = this.lastV = 0; this.tilt.scale.setScalar(1); this.body.scale.setScalar(1); this.body.visible = true; }

  update(foe: Foe, frame: Frame, lamp: Lamp): void {
    if (this.bornId !== foe.id) this.reset(foe);
    const dt = Math.min(frame.dt, 0.05), frozen = foe.state === 'bound' || foe.bound > 0, dying = foe.state === 'dying';
    if (foe.state !== this.was) {
      if (dying) { this.fall = Math.abs(foe.vx) > 0.4 ? Math.sign(foe.vx) : -foe.facing; this.release(foe); } else if (this.off) this.restore();
      this.tick = -1; this.was = foe.state;
    }
    const phase = foe.action?.phase ?? ''; if (phase !== this.phase) { this.phase = phase; this.tick = -1; }
    if (!frozen && !dying) {
      const along = foe.vx * foe.facing; this.stride += (Math.abs(foe.vx) * dt) / this.size;
      // A soft spring pushed by changes of speed.
      this.swayV += (clamp((this.lastV - along) * 0.5, -2, 2) * 6 - this.sway * 90 - this.swayV * 9) * dt + clamp((this.lastV - along) * 0.25, -1.5, 1.5); this.sway = clamp(this.sway + this.swayV * dt, -0.9, 0.9); this.lastV = along;
      this.yaw = ease(this.yaw, foe.facing * YAW, dt, 0.05);
    }
    this.t = frame.time + this.salt * 9;
    // Poses tick at 12 a second, the blow itself at 24. A change of state or phase shows at once.
    const tick = Math.floor(this.t * (phase === 'active' ? 24 : 12));
    if (tick !== this.tick && (!frozen || this.tick === -1)) { this.tick = tick; this.pose(foe); if (this.flag) { this.flag.rotation.x = -0.12 - this.sway * 0.5; this.flag.rotation.y = Math.sin(this.t * 5) * 0.14; } }
    this.stand(foe, dying);
    this.live(foe, frame, lamp);
  }

  private stand(foe: Foe, dying: boolean): void {
    const mid = (this.tall * this.size) / 2; this.turn.position.y = -mid; this.turn.rotation.y = this.yaw;
    let y = mid, z = foe.angle, x = 0;
    if (dying && !this.shatters) {
      // Thrown up and over, one bounce, then still.
      const a = foe.time, k = clamp(a / 0.42), over = this.fall * -(Math.PI / 2 + 0.12), from = Math.atan2(Math.sin(foe.angle), Math.cos(foe.angle)), b = clamp((a - 0.42) / 0.26);
      z = lerp(from, over, k * k * 0.4 + k * 0.6) + (b > 0 && b < 1 ? this.fall * Math.sin(b * Math.PI) * 0.22 : 0);
      if (b >= 1) z += this.fall * 0.12 * smooth((a - 0.68) / 0.2);
      y = lerp(mid, this.lie * this.size, k * k) + Math.sin(k * Math.PI) * 0.45 + Math.sin(b * Math.PI) * 0.14; x = this.fall * smooth(k) * mid * 0.5;
      const ash = smooth((a - 0.4) / 0.9) * 0.55; if (this.fx.tint[3] < ash) this.ash(ash);
    }
    this.tilt.position.set(x, y, 0); this.tilt.rotation.z = z;
    if (this.off) for (const l of this.loose) this.fly(l, foe.time);
    if (dying && this.shatters) { const ash = smooth((foe.time - 0.5) / 1) * 0.5; if (this.fx.tint[3] < ash) this.ash(ash); }
  }
  private ash(amount: number): void { const t = this.fx.tint; t[0] = 0.3; t[1] = 0.29; t[2] = 0.34; t[3] = amount; }

  /** Dying began: hand the loose parts to the root, each with its own throw. Same creature, same throw. */
  private release(foe: Foe): void {
    if (this.off) return; this.off = true; const random = seeded(foe.id * 31 + 7); this.root.updateWorldMatrix(true, true);
    for (const l of this.loose) {
      this.root.attach(l.node); l.from.copy(l.node.position); l.spin.copy(l.node.quaternion);
      const out = l.from.x * 1.4 + this.fall * (1.5 + random() * 2.5);
      l.v.set(out * l.force, (3.5 + random() * 4) * l.force, (random() - 0.35) * 1.6); l.axis.set(random() - 0.5, random() - 0.5, -this.fall * 1.5).normalize();
    }
  }
  private restore(): void {
    if (!this.off) return; this.off = false;
    for (const l of this.loose) { l.parent.add(l.node); l.node.position.copy(l.at); l.node.quaternion.copy(l.turn); l.node.scale.copy(l.size); }
  }
  private fly(l: Loose, a: number): void {
    const G = 30, fallTo = Math.max(0, l.from.y - l.rest), land = (l.v.y + Math.sqrt(l.v.y * l.v.y + 2 * G * fallTo)) / G, t = Math.min(a, land), after = clamp((a - land) / 0.24);
    l.node.position.set(l.from.x + l.v.x * (t + smooth(after) * 0.08), l.from.y + l.v.y * t - 0.5 * G * t * t + Math.sin(after * Math.PI) * 0.18, l.from.z + l.v.z * t);
    l.node.quaternion.copy(scratch.setFromAxisAngle(l.axis, t * 9 * l.force + after * 0.5)).multiply(l.spin);
  }

  /** Volume-keeping squash about the feet. */
  protected squash(s: number): void { const w = 1 / Math.sqrt(s); this.body.scale.set(w, s, w); }
}

/** How far into the wind-up (held), the blow and the recovery an action is, each 0-1, ready to blend with. */
export function beat(a: Action): { up: number; hit: number; back: number } {
  BEAT.up = a.phase === 'windup' ? snap(a.k * 1.5 + 0.12) : 1;
  BEAT.hit = a.phase === 'windup' ? 0 : a.phase === 'active' ? snap(a.k + 0.3) : 1;
  BEAT.back = a.phase === 'recover' ? smooth((a.k - 0.25) / 0.75) : 0;
  return BEAT;
}
const BEAT = { up: 0, hit: 0, back: 0 };
/** idle → wind-up → blow → idle, for a single number. */
export const arc = (b: { up: number; hit: number; back: number }, idle: number, wind: number, blow: number): number => lerp(lerp(lerp(idle, wind, b.up), blow, b.hit), idle, b.back);
/** A tremble that grows as a held wind-up runs out. */
export const strain = (a: Action, t: number): number => (a.phase === 'windup' ? Math.sin(t * 75) * a.k * a.k * 0.05 : 0);
