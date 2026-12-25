/** The three captains: blank low-poly heads, inked faces, stubby limbs, and poses that snap at 12 fps. Feet at the origin, facing +Z. */
import * as THREE from 'three';
import type { CaptainId, FishId } from '../types';
import { eyeTexture, mouthTexture, type EyeKind, type MouthKind } from './faces';
import { Build } from './freight';
import { CREAM, INK, NAVY, decal, flatOwn, pixelTexture } from './kit';
import { fishSprite } from './sprites';

export type CaptainState = 'idle' | 'steer' | 'fast' | 'fish' | 'present' | 'hurt' | 'scared' | 'sunk' | 'cheer';

/** Seen from above, front first, turning toward +X. The flat cheeks beside the nose carry the eyes. */
const SKULL = [[-0.24, 1], [0.24, 1], [0.86, 0.6], [1, 0], [0.72, -0.8], [0.25, -1], [-0.25, -1], [-0.72, -0.8], [-1, 0], [-0.86, 0.6]] as const;

interface Look {
  head(b: Build): void;
  /** One ear, base at the origin, drawn for +X and mirrored. Null: none. */
  ear: { x: number; y: number; z: number; tilt: number; build(b: Build, side: 1 | -1): void } | null;
  body(b: Build): void;
  arm(b: Build): void;
  leg(b: Build): void;
  /** Tail segments from the root, each hanging off the last. */
  tail: readonly ((b: Build) => void)[];
  /** On the head: eye centre and size, mouth height and width. */
  eye: readonly [number, number, number]; mouth: readonly [number, number];
  rest: { eyes: EyeKind; mouth: MouthKind };
}

const CAT = '#ffdfae', GINGER = '#c9803f', BROWN = '#4a2f22', SLICKER = '#efb02c', SLICKER_DARK = '#c98a16';
const FUR = '#9a5a32', FUR_DARK = '#4a2a1e', COAT = '#2b3d66', GOLD = '#f2c14e';
const FROG = '#88a03a', FROG_DARK = '#66802c', BELLY = '#e6e2a6', TEAL = '#008583';

const LOOKS: Record<CaptainId, Look> = {
  cat: {
    head(b) {
      // Calico: patches follow the facets.
      b.loft([[0, 0.2, 0.17], [0.07, 0.38, 0.3], [0.22, 0.46, 0.37], [0.42, 0.43, 0.36], [0.6, 0.36, 0.31], [0.7, 0.22, 0.2]], SKULL, (x, y, z) => (x > 0.08 && y > 0.42 ? GINGER : z < -0.1 && x < 0.1 && y > 0.18 ? BROWN : CAT));
      b.box(0.07, 0.04, 0.03, INK, 0, 0.225, 0.37).box(0.03, 0.03, 0.03, INK, 0, 0.2, 0.37);
    },
    ear: { x: 0.25, y: 0.5, z: 0.0, tilt: -0.1, build(b, s) { b.loft([[-0.08, 0.17, 0.15], [0.08, 0.16, 0.12], [0.62, 0.008, 0.008]], 6, s > 0 ? GINGER : BROWN).loft([[0.06, 0.09, 0.03], [0.4, 0.004, 0.004]], 4, '#e58a8a', 0, 0.02, 0.1, -0.2); } },
    body(b) {
      b.loft([[0.12, 0.25, 0.2], [0.18, 0.24, 0.19], [0.5, 0.15, 0.13]], 8, (_, y) => (y < 0.17 ? SLICKER_DARK : SLICKER));
      b.loft([[0.42, 0.19, 0.15, -0.02], [0.52, 0.22, 0.19, -0.04], [0.56, 0.12, 0.1, -0.02]], 8, SLICKER_DARK).box(0.02, 0.26, 0.02, SLICKER_DARK, 0, 0.32, 0.17, -0.18);
      for (const y of [0.24, 0.34]) b.box(0.04, 0.04, 0.03, NAVY, 0.05, y, 0.2 - (y - 0.2) * 0.2);
    },
    arm(b) { b.loft([[-0.27, 0.075, 0.075], [-0.24, 0.085, 0.085], [0.02, 0.055, 0.055]], 6, SLICKER).ball(0.07, CAT, 0, -0.3, 0); },
    leg(b) { b.tube(0.075, 0.09, 0.2, 6, TEAL, 0, -0.08).box(0.16, 0.09, 0.26, TEAL, 0, -0.165, 0.05).box(0.17, 0.03, 0.27, '#0a5a5c', 0, -0.2, 0.05); },
    tail: [(b) => b.rod([0, 0, 0], [0, 0.06, -0.24], 0.05, CAT, 0.055), (b) => b.rod([0, 0, 0], [0, 0.2, -0.13], 0.055, GINGER, 0.055), (b) => b.rod([0, 0, 0], [0, 0.24, 0.02], 0.055, BROWN, 0.035)],
    eye: [0.225, 0.36, 0.27], mouth: [0.13, 0.34],
    rest: { eyes: 'happy', mouth: 'w' },
  },
  dog: {
    head(b) {
      const blaze = (x: number, y: number, z: number) => (z > 0 && (Math.abs(x) < 0.12 || y < 0.12) ? CREAM : y > 0.45 ? FUR : FUR);
      b.loft([[0, 0.18, 0.18], [0.08, 0.33, 0.3], [0.24, 0.4, 0.34], [0.44, 0.36, 0.33], [0.6, 0.24, 0.24]], SKULL, blaze);
      // Muzzle, nose, cheek tufts.
      b.loft([[0, 0.15, 0.15], [0.06, 0.18, 0.2], [0.16, 0.13, 0.17], [0.2, 0.08, 0.1]], 8, CREAM, 0, 0.03, 0.3).ball(0.065, INK, 0, 0.2, 0.47, 1.25, 0.8, 0.8);
      for (const s of [-1, 1]) b.tube(0, 0.13, 0.26, 4, CREAM, s * 0.42, 0.16, 0.02, 0, 0, s * -1.9).tube(0, 0.1, 0.2, 4, FUR, s * 0.42, 0.28, 0.0, 0, 0, s * -1.6);
      // A hat with more authority than he has.
      b.loft([[0, 0.17, 0.17], [0.07, 0.17, 0.17], [0.16, 0.23, 0.2], [0.2, 0.16, 0.14]], 8, (_, y) => (y < 0.07 ? GOLD : COAT), 0, 0.58, 0.0, 0.08).box(0.24, 0.025, 0.13, INK, 0, 0.6, 0.2, 0.25).ball(0.05, GOLD, 0, 0.71, 0.2, 1, 1.1, 0.5);
    },
    ear: { x: 0.27, y: 0.46, z: -0.03, tilt: -0.12, build(b) { b.loft([[-0.06, 0.09, 0.1], [0.2, 0.125, 0.08], [0.48, 0.09, 0.06], [0.7, 0.01, 0.01]], 6, (_, y) => (y > 0.4 ? FUR_DARK : FUR)).loft([[0, 0.05, 0.02], [0.2, 0.07, 0.02], [0.44, 0.01, 0.01]], 4, '#d99a7c', 0, 0.02, 0.075, -0.06); } },
    body(b) {
      b.loft([[0.12, 0.26, 0.21], [0.2, 0.23, 0.18], [0.36, 0.2, 0.17], [0.5, 0.18, 0.14]], 8, (_, y) => (y < 0.2 ? '#1c2a4a' : COAT)).loft([[0.4, 0.17, 0.12], [0.5, 0.2, 0.17], [0.56, 0.1, 0.1]], 8, CREAM);
      for (const s of [-1, 1]) { b.box(0.13, 0.04, 0.15, GOLD, s * 0.19, 0.48, 0, 0, 0, s * -0.25); for (const y of [0.22, 0.32]) b.box(0.04, 0.04, 0.03, GOLD, s * 0.07, y, 0.185); }
    },
    arm(b) { b.loft([[-0.27, 0.075, 0.075], [0.02, 0.06, 0.06]], 6, (_, y) => (y < -0.2 ? GOLD : COAT)).ball(0.075, CREAM, 0, -0.3, 0); },
    leg(b) { b.tube(0.08, 0.075, 0.18, 6, CREAM, 0, -0.08).box(0.15, 0.08, 0.24, FUR_DARK, 0, -0.17, 0.04); },
    tail: [(b) => b.rod([0, 0, 0], [0, 0.12, -0.2], 0.05, FUR, 0.085), (b) => b.rod([0, 0, 0], [0, 0.22, -0.1], 0.085, FUR, 0.095), (b) => b.rod([0, 0, 0], [0, 0.22, 0.06], 0.095, CREAM, 0.02)],
    eye: [0.2, 0.375, 0.235], mouth: [0.095, 0.27],
    rest: { eyes: 'happy', mouth: 'smile' },
  },
  frog: {
    head(b) {
      b.loft([[0, 0.26, 0.22], [0.08, 0.46, 0.36], [0.2, 0.53, 0.41], [0.36, 0.48, 0.38], [0.52, 0.33, 0.28]], SKULL, (_, y, z) => (y < 0.14 || (z > 0.3 && y < 0.1) ? BELLY : FROG));
      for (const s of [-1, 1]) b.ball(0.205, FROG, s * 0.29, 0.56, 0.13, 1, 1, 0.9).ball(0.05, FROG_DARK, s * 0.36, 0.3, -0.33, 1.4, 1, 0.5);
      b.box(0.025, 0.02, 0.02, INK, -0.05, 0.31, 0.39).box(0.025, 0.02, 0.02, INK, 0.05, 0.31, 0.39).ball(0.055, FROG_DARK, -0.1, 0.4, -0.35, 1.4, 1, 0.5);
      // Bucket hat, squashed on behind the eyes.
      b.loft([[0, 0.46, 0.36], [0.03, 0.45, 0.35], [0.12, 0.29, 0.25], [0.36, 0.23, 0.2], [0.38, 0.15, 0.13]], 10, (_, y) => (y > 0.1 && y < 0.2 ? CREAM : y < 0.04 ? '#a85a24' : '#d07a34'), 0, 0.54, -0.14, -0.2);
    },
    ear: null,
    body(b) { b.loft([[0.12, 0.23, 0.19], [0.2, 0.24, 0.2], [0.26, 0.22, 0.18], [0.32, 0.21, 0.17], [0.38, 0.19, 0.16], [0.44, 0.18, 0.15], [0.52, 0.16, 0.13]], 8, (_, y) => (y < 0.2 ? '#5a4030' : (y > 0.26 && y < 0.32) || (y > 0.38 && y < 0.44) ? TEAL : CREAM)); },
    arm(b) { b.loft([[-0.12, 0.085, 0.085], [0.02, 0.06, 0.06]], 6, TEAL).tube(0.05, 0.055, 0.18, 6, FROG, 0, -0.19).ball(0.08, FROG, 0, -0.3, 0, 1.2, 0.8, 1); },
    leg(b) { b.tube(0.065, 0.065, 0.18, 6, FROG, 0, -0.08).box(0.24, 0.06, 0.3, FROG_DARK, 0, -0.18, 0.07); },
    tail: [],
    eye: [0.29, 0.58, 0.3], mouth: [0.17, 0.5],
    rest: { eyes: 'happy', mouth: 'smile' },
  },
};

/** Angles in radians. Arms: forward-up, then out. Ears: 0 up to 1 flat. */
interface Pose { lean: number; roll: number; hx: number; hy: number; hz: number; l: readonly [number, number]; r: readonly [number, number]; reach: number; ears: number; y: number; eyes?: EyeKind; mouth?: MouthKind }
const POSES: Record<CaptainState, Pose> = {
  idle: { lean: 0, roll: 0, hx: 0, hy: 0, hz: 0.05, l: [0.1, 0.25], r: [0.1, 0.25], reach: 1, ears: 0, y: 0 },
  steer: { lean: 0.06, roll: 0, hx: -0.05, hy: 0, hz: 0, l: [-1.25, 0.12], r: [-1.25, 0.12], reach: 1.1, ears: 0.05, y: 0 },
  fast: { lean: 0.42, roll: 0, hx: -0.32, hy: 0, hz: 0, l: [-1.5, 0.2], r: [-1.5, 0.2], reach: 1.2, ears: 0.55, y: -0.03, eyes: 'focused', mouth: 'open' },
  fish: { lean: -0.12, roll: 0, hx: 0.16, hy: 0.0, hz: -0.06, l: [-1.15, -0.35], r: [-1.35, -0.15], reach: 1.1, ears: 0.1, y: 0, eyes: 'focused', mouth: 'line' },
  present: { lean: -0.1, roll: 0, hx: -0.12, hy: 0, hz: 0, l: [-2.95, 0.5], r: [-2.95, 0.5], reach: 3.1, ears: 0.5, y: 0.02, eyes: 'happy', mouth: 'open' },
  hurt: { lean: -0.3, roll: 0.2, hx: -0.25, hy: 0.2, hz: 0.2, l: [-0.9, 1.3], r: [-0.4, 1.5], reach: 1.1, ears: 0.9, y: -0.02, eyes: 'cross', mouth: 'grit' },
  scared: { lean: 0.12, roll: 0, hx: 0.1, hy: 0, hz: 0, l: [-1.5, -0.45], r: [-1.5, -0.45], reach: 0.9, ears: 1, y: -0.05, eyes: 'shock', mouth: 'squiggle' },
  sunk: { lean: -0.2, roll: 0, hx: -0.3, hy: 0, hz: 0.15, l: [-2.7, 0.6], r: [-2.4, 0.7], reach: 1.2, ears: 1, y: 0, eyes: 'dizzy', mouth: 'squiggle' },
  cheer: { lean: -0.1, roll: 0, hx: -0.2, hy: 0, hz: 0, l: [-2.7, 0.7], r: [-2.7, 0.7], reach: 1.5, ears: 0, y: 0, eyes: 'shut', mouth: 'open' },
};
type Channels = [lean: number, roll: number, hx: number, hy: number, hz: number, lx: number, lz: number, rx: number, rz: number, reach: number, ears: number, y: number];
const channels = (p: Pose): Channels => [p.lean, p.roll, p.hx, p.hy, p.hz, ...p.l, ...p.r, p.reach, p.ears, p.y];

/** Print a decal on a head: a grid of points pushed back along Z until they touch it. */
function wrap(head: THREE.Mesh, cx: number, cy: number, w: number, h: number, mirror: boolean): THREE.BufferGeometry {
  const n = 10, g = new THREE.PlaneGeometry(w, h, n, n), p = g.getAttribute('position') as THREE.BufferAttribute, uv = g.getAttribute('uv') as THREE.BufferAttribute;
  const ray = new THREE.Raycaster(), back = new THREE.Vector3(0, 0, -1), from = new THREE.Vector3();
  let last = 0.2;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i) + cx, y = p.getY(i) + cy;
    ray.set(from.set(x, y, 3), back);
    last = ray.intersectObject(head, false)[0]?.point.z ?? last;
    p.setXYZ(i, x, y, last + 0.022);
    if (mirror) uv.setX(i, 1 - uv.getX(i));
  }
  return g;
}

export class Captain {
  readonly group = new THREE.Group();
  /** Set each frame by whoever is driving: turning (rad/s) drags ears and tail, `line` is where the fishing line meets the water, in this group's space. */
  turning = 0;
  readonly line = new THREE.Vector3(0.3, -0.5, 3);
  state: CaptainState = 'idle';
  private look: Look;
  private torso = new THREE.Group();
  private head = new THREE.Group();
  private arms: THREE.Mesh[];
  private legs: THREE.Mesh[];
  private ears: THREE.Group[] = [];
  private tail: THREE.Group[] = [];
  private eyes: THREE.MeshBasicMaterial;
  private mouth: THREE.MeshBasicMaterial;
  private rod = new THREE.Group();
  private string: THREE.Mesh;
  private float: THREE.Mesh;
  private tip = new THREE.Vector3(0, 1.12, 1.02);
  private catchMesh: THREE.Mesh;
  private catchKey = '';
  private now: Channels = channels(POSES.idle);
  private tick = 0;
  private frame = 0;
  private since = 0;
  private blink = 2;
  private squash = 0;
  private drag = 0;
  private dragSpeed = 0;
  private flop = 0;
  private flopSpeed = 0;
  private owned: THREE.Material[] = [];

  /** Pass a vertex-coloured material to share it (for a hurt flash, say). */
  constructor(readonly id: CaptainId, material?: THREE.Material) {
    const look = (this.look = LOOKS[id]);
    const skin = material ?? flatOwn('#ffffff', { vertexColors: true });
    if (!material) this.owned.push(skin);
    const mesh = (work: (b: Build) => void) => { const b = new Build(); work(b); return new THREE.Mesh(b.geometry(), skin); };

    const skull = mesh(look.head);
    this.eyes = decal(eyeTexture(look.rest.eyes)) as THREE.MeshBasicMaterial;
    this.mouth = decal(mouthTexture(look.rest.mouth)) as THREE.MeshBasicMaterial;
    this.owned.push(this.eyes, this.mouth);
    skull.updateMatrixWorld();
    const [ex, ey, es] = look.eye, [my, mw] = look.mouth;
    for (const s of [-1, 1]) this.head.add(new THREE.Mesh(wrap(skull, s * ex, ey, es, es * 1.06, s > 0), this.eyes));
    this.head.add(skull, new THREE.Mesh(wrap(skull, 0, my, mw, mw * 0.58, false), this.mouth));
    this.head.position.y = 0.5;
    if (look.ear) for (const s of [-1, 1] as const) {
      const ear = new THREE.Group(), e = look.ear;
      ear.position.set(s * e.x, e.y, e.z);
      ear.add(mesh((b) => e.build(b, s)));
      this.ears.push(ear); this.head.add(ear);
    }
    this.arms = [-1, 1].map((s) => { const m = mesh(look.arm); m.position.set(s * 0.17, 0.45, 0.02); return m; });
    this.legs = [-1, 1].map((s) => { const m = mesh(look.leg); m.position.set(s * 0.11, 0.21, 0); return m; });
    this.torso.add(mesh(look.body), this.head, ...this.arms);
    let root: THREE.Object3D = this.torso, at: readonly [number, number, number] = [0, 0.2, -0.16];
    const ends: Record<CaptainId, readonly (readonly [number, number, number])[]> = { cat: [[0, 0.06, -0.24], [0, 0.2, -0.13]], dog: [[0, 0.12, -0.2], [0, 0.22, -0.1]], frog: [] };
    look.tail.forEach((build, i) => { const g = new THREE.Group(); g.add(mesh((b) => void build(b))); g.position.set(...at); root.add(g); root = g; at = ends[id][i] ?? at; this.tail.push(g); });

    this.rod.add(mesh((b) => void b.rod([0, -0.12, -0.1], [0, 0.3, 0.36], 0.035, '#6a4420', 0.028).rod([0, 0.3, 0.36], [0, 0.72, 0.62], 0.028, '#6a4420', 0.018).rod([0, 0.72, 0.62], [0, 1.12, 1.02], 0.018, '#a06a38', 0.01).tube(0.07, 0.07, 0.06, 7, '#a49d9c', 0.04, 0.05, 0.08, 0, 0, Math.PI / 2)));
    this.rod.position.set(0.06, 0.4, 0.34);
    this.string = mesh((b) => void b.box(0.014, 0.014, 1, CREAM, 0, 0, 0.5));
    this.float = mesh((b) => void b.ball(0.09, (_, y) => (y > 0 ? '#c54400' : CREAM)));
    this.rod.visible = this.string.visible = this.float.visible = false;
    this.catchMesh = new THREE.Mesh(new THREE.PlaneGeometry(1.8, 1.2));
    this.catchMesh.position.set(0, 1.62, 0.3);
    this.catchMesh.visible = false;
    this.torso.add(this.rod);
    this.group.add(this.torso, ...this.legs, this.string, this.float, this.catchMesh);
  }

  pose(state: CaptainState): void {
    if (state === this.state) return;
    this.state = state;
    this.since = 0;
    this.squash = state === 'present' || state === 'cheer' ? -0.22 : 0.16;
    this.flopSpeed += state === 'fast' ? 5 : 3;
  }
  /** What `present` lifts. */
  hold(fish: FishId, aberrant: boolean): void {
    const key = fish + aberrant;
    if (key === this.catchKey) return;
    this.catchKey = key;
    const old = this.catchMesh.material as THREE.MeshBasicMaterial;
    old.map?.dispose(); old.dispose();
    this.catchMesh.material = decal(pixelTexture(fishSprite(fish, aberrant)));
  }

  update(dt: number, time: number): void {
    this.since += dt;
    // Ears and tail are the only smooth things: springs that lag the turn and every change of pose.
    this.dragSpeed += ((-this.turning * 0.35 - this.drag) * 90 - this.dragSpeed * 7) * dt;
    this.drag += this.dragSpeed * dt;
    this.flopSpeed += (-this.flop * 160 - this.flopSpeed * 9) * dt;
    this.flop += this.flopSpeed * dt;
    this.tick += dt;
    let steps = Math.min(4, Math.floor(this.tick * 12));
    this.tick -= Math.floor(this.tick * 12) / 12;
    if (dt > 0 && steps) this.frame++;
    const want = channels(POSES[this.state]);
    for (; steps > 0; steps--) { for (let i = 0; i < want.length; i++) this.now[i]! += (want[i]! - this.now[i]!) * 0.6; this.squash *= -0.55; }
    this.apply(Math.floor(time * 12) / 12, time);
    this.blink -= dt;
    if (this.blink < -0.1) this.blink = 1.8 + ((this.frame * 7) % 13) * 0.25;
  }
  private apply(beat: number, time: number): void {
    const { state } = this, [lean, roll, hx, hy, hz, lx, lz, rx, rz, reach, ears, y] = this.now;
    const p = POSES[state], rest = this.look.rest;
    const shiver = state === 'scared' ? ((this.frame % 2) - 0.5) * 0.05 : 0;
    const bounce = state === 'cheer' ? Math.abs(Math.sin(beat * 9)) : 0, breath = Math.sin(beat * 2.6);
    const flail = state === 'sunk' ? Math.sin(beat * 14) * 0.5 : state === 'cheer' ? Math.sin(beat * 18) * 0.25 : 0;
    const tug = state === 'fish' ? Math.max(0, Math.sin(beat * 5)) * 0.1 : 0;
    const lift = bounce * 0.22 + y;
    this.torso.position.set(shiver, lift, 0);
    this.torso.rotation.set(lean - tug, 0, roll + this.drag * 0.12);
    this.torso.scale.set(1 + this.squash * 0.5, 1 - this.squash + breath * 0.012, 1 + this.squash * 0.5);
    this.head.rotation.set(hx + tug * 0.7 + (state === 'steer' ? Math.sin(beat * 3) * 0.025 : 0), hy + this.turning * 0.22, hz * (state === 'idle' ? Math.sin(beat * 0.9) : 1) + this.drag * 0.1 + shiver);
    this.arms[0]!.rotation.set(lx - tug * 2 + flail + breath * 0.03, 0, -lz);
    this.arms[1]!.rotation.set(rx - tug * 2 - flail - breath * 0.03, 0, rz);
    for (const a of this.arms) a.scale.y = reach;
    for (const [i, l] of this.legs.entries()) { l.position.y = 0.21 + bounce * 0.22 + (state === 'cheer' ? 0 : 0); l.rotation.x = bounce * (i ? 0.7 : -0.7) + (state === 'hurt' && i ? -0.8 : 0); }
    for (const [i, e] of this.ears.entries()) { const s = i ? 1 : -1; e.rotation.set(this.flop * 0.25 - ears * 0.75, 0, s * (this.look.ear!.tilt - ears * 0.75) + this.drag * 0.45); }
    const wag = state === 'present' || state === 'cheer' || (state === 'idle' && this.id === 'dog') ? Math.sin(time * 14) * 0.5 : Math.sin(time * 2.1) * 0.16;
    for (const [i, t] of this.tail.entries()) t.rotation.set((state === 'scared' ? -0.9 : 0) * (i ? 0.6 : 1) + this.flop * 0.2, (this.drag * 0.8 + wag) * (1 + i * 0.35), 0);

    const eyes = this.blink < 0 && p.eyes !== 'cross' && p.eyes !== 'dizzy' ? 'shut' : (p.eyes ?? rest.eyes);
    this.eyes.map = eyeTexture(eyes);
    this.mouth.map = mouthTexture(p.mouth ?? rest.mouth);

    const fishing = state === 'fish';
    this.rod.visible = this.string.visible = this.float.visible = fishing;
    if (fishing) {
      this.rod.rotation.x = 0.28 - tug * 2.2;
      this.torso.updateMatrix(); this.rod.updateMatrix();
      const tip = this.string.position.copy(this.tip).applyMatrix4(this.rod.matrix).applyMatrix4(this.torso.matrix);
      this.float.position.copy(this.line).setY(this.line.y - tug * 0.8);
      // `lookAt` works in world space, so aim by hand.
      const d = this.float.position.clone().sub(tip), l = d.length();
      this.string.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), d.divideScalar(l));
      this.string.scale.z = l;
    }
    const up = state === 'present' && this.catchKey !== '';
    this.catchMesh.visible = up;
    if (up) {
      const k = Math.min(1, this.since / 0.28);
      this.catchMesh.scale.setScalar(k * (1 + Math.sin(k * Math.PI) * 0.35));
      this.catchMesh.position.y = 1.0 + 0.88 * k + Math.sin(beat * 8) * 0.02;
      this.catchMesh.rotation.z = Math.sin(beat * 7) * 0.07;
    }
  }
  dispose(): void {
    this.group.traverse((o) => (o as THREE.Mesh).geometry?.dispose());
    const m = this.catchMesh.material as THREE.MeshBasicMaterial;
    m.map?.dispose(); m.dispose();
    for (const o of this.owned) o.dispose();
  }
}
