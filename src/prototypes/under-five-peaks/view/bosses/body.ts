/**
 * What the four boss models share: named joints, poses written as plain tables, a 12-a-second pose clock, loose parts on
 * springs, pieces that break off, and puffs of smoke.
 *
 * Feet at the origin of `body`, facing +Z. Everything under `flat` is squeezed in depth: these are wider than the gap
 * between the back wall and the glass, and from the play camera nobody can tell.
 */
import * as THREE from 'three';
import type { Action, Foe, Frame } from '../../types';
import { Atlas, bindFx, Build, ease, newFx, seeded, type Fx, type V3 } from '../kit';
import type { FoeModel, Lamp } from '../foes/model';

export const clamp = (v: number, lo = 0, hi = 1): number => (v < lo ? lo : v > hi ? hi : v);
export const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;
export const smooth = (k: number): number => { const t = clamp(k); return t * t * (3 - 2 * t); };
/** Quick to the pose, then almost still: how a big thing holds a wind-up. */
export const snap = (k: number): number => 1 - (1 - clamp(k)) ** 4;
export const num = (f: Foe, key: string): number => f.mind[key] ?? 0;

/** Joint name → rotation in radians; `name@` → offset from where it was built, in tiles. Anything unsaid is at rest. */
export type Pose = Readonly<Record<string, V3>>;
/** The big shapes of a move: the held tell, the blow, and (if different from the blow) what he's left in. */
export interface Beat { up: Pose; hit: Pose; left?: Pose; /** share of the windup spent getting there */ reach?: number }
export type Beats = Readonly<Record<string, Beat>>;
const NONE: V3 = [0, 0, 0];
export const REST: Pose = {};

interface Joint { name: string; at: string; node: THREE.Group; base: V3; rot: [number, number, number]; off: [number, number, number] }
/** A part that lags behind: hems, ears, tassels, beads. `up` parts stand (+Y) instead of hanging. */
interface Spring { node: THREE.Object3D; rest: V3; gain: number; stiff: number; damp: number; up: number; x: number; vx: number; z: number; vz: number; px: number; py: number; fresh: boolean }
interface Bit { node: THREE.Object3D; parent: THREE.Object3D; at: THREE.Vector3; turn: THREE.Quaternion; size: THREE.Vector3; from: THREE.Vector3; spin: THREE.Quaternion; axis: THREE.Vector3; v: THREE.Vector3; rest: number }
const scratch = new THREE.Quaternion();

export abstract class BossBody implements FoeModel {
  readonly root = new THREE.Group(); readonly fx: Fx = newFx();
  protected readonly flat = new THREE.Group();
  /** Turns about the body's middle: walls and ceilings. */ protected readonly tilt = new THREE.Group();
  protected readonly turn = new THREE.Group(); protected readonly body = new THREE.Group();
  protected readonly atlas: Atlas;
  /** Yaw facing along the play plane; how fast it turns. */ protected yawTo = 1.0; protected yaw = 1; protected middle = 0;
  protected stride = 0; protected t = 0; protected dt = 0;
  protected readonly joints = new Map<string, Joint>();
  private readonly springs: Spring[] = []; private tick = -1; private mark = ''; private born = -1; protected gone = 0;

  constructor(size = 256) {
    this.atlas = new Atlas(size, 23); this.root.add(this.flat); this.flat.add(this.tilt); this.tilt.add(this.turn); this.turn.add(this.body); this.depth(0.55, 0.55);
  }
  /** Squeeze and shift in depth. Underground parts must stay behind the glass at z = 1. */
  protected depth(scale: number, at: number): void { this.flat.scale.z = scale; this.flat.position.z = at; }
  protected joint(name: string, parent: string | THREE.Object3D, x: number, y: number, z: number): THREE.Group {
    const node = new THREE.Group(); node.position.set(x, y, z); (typeof parent === 'string' ? this.node(parent) : parent).add(node);
    this.joints.set(name, { name, at: `${name}@`, node, base: [x, y, z], rot: [0, 0, 0], off: [0, 0, 0] }); return node;
  }
  node(name: string): THREE.Group { const j = this.joints.get(name); if (!j) throw new Error(`No joint ${name}`); return j.node; }
  protected mesh(parent: string | THREE.Object3D, draw: (b: Build) => void): THREE.Mesh { const b = new Build(); draw(b); const m = b.mesh(this.atlas); (typeof parent === 'string' ? this.node(parent) : parent).add(m); return m; }
  /** A mesh on its own springy pivot. */
  protected loose(parent: string | THREE.Object3D, at: V3, rest: V3, gain: number, stiff: number, damp: number, draw: (b: Build) => void, up = false): THREE.Group {
    const node = new THREE.Group(); node.position.set(...at); node.rotation.set(...rest); (typeof parent === 'string' ? this.node(parent) : parent).add(node); this.mesh(node, draw);
    this.springs.push({ node, rest, gain, stiff, damp, up: up ? -1 : 1, x: 0, vx: 0, z: 0, vz: 0, px: 0, py: 0, fresh: true }); return node;
  }
  /** At the end of the constructor, and after adding anything. */
  protected ready(): void { bindFx(this.root, this.fx); }

  // ---------------------------------------------------------------- what each boss says about itself
  protected abstract readonly beats: Beats;
  /** Standing and walking. */ protected abstract idle(f: Foe): Pose;
  /** Poses for states that aren't moves: intro, shift, stagger, dying. Null: idle. */ protected special(_f: Foe, _k: number): Pose | null { return null; }
  /** Small motion on top, straight onto joints, each tick after the pose. */ protected flourish(_f: Foe): void {}
  /** Every frame: glows, smoke, lamps, parts in the world. */ protected live(_f: Foe, _frame: Frame, _lamp: Lamp): void {}
  protected begin(_f: Foe): void {}

  reset(f: Foe): void {
    this.born = f.id; this.tick = -1; this.mark = ''; this.yaw = f.facing * this.yawTo; this.stride = 0;
    for (const s of this.springs) { s.fresh = true; s.x = s.z = s.vx = s.vz = 0; }
    for (const j of this.joints.values()) { j.rot[0] = j.rot[1] = j.rot[2] = j.off[0] = j.off[1] = j.off[2] = 0; }
    this.begin(f);
  }
  update(f: Foe, frame: Frame, lamp: Lamp): void {
    if (this.born !== f.id) this.reset(f);
    this.dt = Math.min(frame.dt, 0.05); this.t = frame.time; const dt = this.dt, still = f.bound > 0;
    if (!still) { this.yaw = ease(this.yaw, f.facing * this.yawTo, dt, 0.09); if (f.grounded) this.stride += Math.abs(f.vx) * dt * Math.sign(f.vx * f.facing || 1); }
    const a = f.action, mark = `${f.state}${a?.move ?? ''}${a?.phase ?? ''}`; if (mark !== this.mark) { this.mark = mark; this.tick = -1; }
    // Poses tick at 12 a second, the blow itself at 24. A change of mind shows at once.
    const tick = Math.floor(this.t * (a?.phase === 'active' ? 24 : 12));
    if (tick !== this.tick && (!still || this.tick === -1)) { this.tick = tick; this.pose(f); this.flourish(f); }
    this.turn.rotation.y = this.yaw; this.turn.position.y = -this.middle; this.tilt.position.y = this.middle; this.tilt.rotation.z = f.angle;
    if (!still && dt > 0) this.swing(f, dt);
    this.live(f, frame, lamp);
  }
  private pose(f: Foe): void {
    const a = f.action, k = clamp(f.time / Math.max(0.01, f.length));
    if (a && this.beats[a.move]) {
      const b = this.beats[a.move]!, idle = this.idle(f), left = b.left ?? b.hit;
      if (a.phase === 'windup') { const held = snap(a.k / (b.reach ?? 0.7) + 0.1); this.blend(idle, b.up, held, 0.8, a.k * a.k * 0.03); }
      else if (a.phase === 'active') this.blend(b.up, b.hit, snap(a.k * 1.6 + 0.35), 0.92, 0);
      else this.blend(left, idle, smooth((a.k - 0.35) / 0.6), 0.6, 0);
      return;
    }
    const s = this.special(f, k); this.blend(s ?? this.idle(f), REST, 0, f.state === 'dying' ? 0.35 : 0.42, 0);
  }
  /** Set every joint between two poses. `pull`: how much of the way it goes this tick, so changes overlap. */
  private blend(a: Pose, b: Pose, k: number, pull: number, shake: number): void {
    const jig = shake ? Math.sin(this.t * 70) * shake : 0;
    for (const j of this.joints.values()) {
      const ra = a[j.name] ?? NONE, rb = b[j.name] ?? NONE, oa = a[j.at] ?? NONE, ob = b[j.at] ?? NONE;
      for (let i = 0; i < 3; i++) { j.rot[i]! += (lerp(ra[i]!, rb[i]!, k) - j.rot[i]!) * pull; j.off[i]! += (lerp(oa[i]!, ob[i]!, k) - j.off[i]!) * pull; }
      j.node.rotation.set(j.rot[0] + jig, j.rot[1], j.rot[2]); j.node.position.set(j.base[0] + j.off[0], j.base[1] + j.off[1], j.base[2] + j.off[2]);
    }
  }
  private swing(f: Foe, dt: number): void {
    this.root.updateWorldMatrix(false, true);
    for (const s of this.springs) {
      const e = s.node.matrixWorld.elements, x = e[12]!, y = e[13]!;
      if (s.fresh) { s.px = x; s.py = y; s.fresh = false; }
      const vx = clamp((x - s.px) / dt, -30, 30) * f.facing, vy = clamp((y - s.py) / dt, -30, 30); s.px = x; s.py = y;
      // Hanging things trail behind the way they're carried and fly up when they fall; standing ones lean back.
      const goalX = clamp(vx * s.gain * 0.06, -1.3, 1.3) * s.up - clamp(vy * s.gain * 0.035, -0.7, 0.7) * s.up, goalZ = Math.sin(this.t * 1.6 + s.gain * 9 + s.rest[1]) * 0.03 * s.gain;
      s.vx += ((goalX - s.x) * s.stiff - s.vx * s.damp) * dt; s.x = clamp(s.x + s.vx * dt, -1.6, 1.6); s.vz += ((goalZ - s.z) * s.stiff - s.vz * s.damp) * dt; s.z += s.vz * dt;
      s.node.rotation.set(s.rest[0] + s.x, s.rest[1], s.rest[2] + s.z);
    }
  }
  dispose(): void { this.root.traverse((n) => { if (n instanceof THREE.Mesh) n.geometry.dispose(); }); this.atlas.dispose(); this.root.removeFromParent(); }
}

/** How a walk goes: -1..1 swings for each side, and how high each foot is. */
export function gait(stride: number, length: number): { l: number; r: number; upL: number; upR: number; bob: number } {
  const p = (stride / length) * Math.PI * 2; G.l = Math.sin(p); G.r = -G.l; G.upL = Math.max(0, Math.cos(p)); G.upR = Math.max(0, -Math.cos(p)); G.bob = Math.abs(Math.cos(p)); return G;
}
const G = { l: 0, r: 0, upL: 0, upR: 0, bob: 0 };
export const phaseK = (a: Action | null, phase: Action['phase']): number => (a?.phase === phase ? a.k : 0);

/** Pieces that come off all at once: shells, hats, beads. Each has its own throw, the same every time. */
export class Scatter {
  private readonly bits: Bit[] = []; private off = false;
  constructor(private readonly root: THREE.Object3D, private readonly seed: number, private readonly force = 1) {}
  add(node: THREE.Object3D, rest = 0.2): void { this.bits.push({ node, parent: node.parent!, at: node.position.clone(), turn: node.quaternion.clone(), size: node.scale.clone(), from: new THREE.Vector3(), spin: new THREE.Quaternion(), axis: new THREE.Vector3(), v: new THREE.Vector3(), rest }); }
  /** `away`: -1 or 1, the way the blow went. */
  release(away: number): void {
    if (this.off) return; this.off = true; const random = seeded(this.seed); this.root.updateWorldMatrix(true, true);
    for (const b of this.bits) {
      this.root.attach(b.node); b.from.copy(b.node.position); b.spin.copy(b.node.quaternion);
      b.v.set((b.from.x * 1.6 + away * (1 + random() * 3)) * this.force, (4 + random() * 6) * this.force, (random() - 0.2) * 1.2); b.axis.set(random() - 0.5, random() - 0.5, -away * 1.4 - 0.1).normalize();
    }
  }
  /** Where they all are `a` seconds after. `sink`: 0-1 gone into the ground. */
  fly(a: number, sink = 0): void {
    if (!this.off) return; const g = 32;
    for (const b of this.bits) {
      const drop = Math.max(0, b.from.y - b.rest), land = (b.v.y + Math.sqrt(b.v.y * b.v.y + 2 * g * drop)) / g, t = Math.min(a, land), after = clamp((a - land) / 0.28);
      b.node.position.set(b.from.x + b.v.x * (t + smooth(after) * 0.1), b.from.y + b.v.y * t - 0.5 * g * t * t + Math.sin(after * Math.PI) * 0.25 - sink * (b.rest * 2 + 0.5), clamp(b.from.z + b.v.z * t, -0.6, 1.4));
      b.node.quaternion.copy(scratch.setFromAxisAngle(b.axis, t * 6 + after * 0.4)).multiply(b.spin);
    }
  }
  restore(): void { if (!this.off) return; this.off = false; for (const b of this.bits) { b.parent.add(b.node); b.node.position.copy(b.at); b.node.quaternion.copy(b.turn); b.node.scale.copy(b.size); } }
}

/** A few cubes of smoke going up from a point given in root space. */
export class Puffs {
  private readonly nodes: THREE.Mesh[] = []; private readonly age: number[] = []; private readonly from: THREE.Vector3[] = []; private due = 0; private next = 0;
  constructor(root: THREE.Object3D, atlas: Atlas, count: number, private readonly size: number, color: string, private readonly life = 1.8) {
    const g = new Build().box({ size: [1, 0.9, 0.7], taper: 0.85, color }).geometry();
    for (let i = 0; i < count; i++) { const m = new THREE.Mesh(g, atlas.material); m.visible = false; root.add(m); this.nodes.push(m); this.age.push(9); this.from.push(new THREE.Vector3()); }
  }
  clear(): void { this.age.fill(9); for (const n of this.nodes) n.visible = false; }
  /** `at` is a point in root space; `rate` puffs a second. The root moves: `dx` is how far it went, so smoke stays put in the world. */
  update(dt: number, at: THREE.Vector3, rate: number, dx: number, dy: number): void {
    this.due += dt * rate; if (this.due > 1) { this.due %= 1; const i = this.next++ % this.nodes.length; this.age[i] = 0; this.from[i]!.copy(at); }
    for (let i = 0; i < this.nodes.length; i++) {
      const n = this.nodes[i]!, a = (this.age[i]! += dt), k = a / this.life; n.visible = k < 1; if (k >= 1) continue; const f = this.from[i]!; f.x -= dx; f.y -= dy;
      const s = this.size * (0.45 + k * 0.9) * (k > 0.7 ? (1 - k) / 0.3 : 1); n.scale.setScalar(Math.max(0.01, s)); n.position.set(f.x + Math.sin(a * 2.4 + i) * 0.3 * k, f.y + a * 2.1, f.z); n.rotation.set(a * 0.7, i, a * 0.5 + i);
    }
  }
}
