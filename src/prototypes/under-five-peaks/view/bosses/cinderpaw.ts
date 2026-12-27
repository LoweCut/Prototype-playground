/**
 * Abbot Cinderpaw: a burnt temple bear in what's left of his cassock, prayer beads as big as fists, and the bronze bell
 * on his back. Below half health the bell comes off and he swings it on its rope; the sim says where it is (mind.bx, by, ba).
 */
import * as THREE from 'three';
import type { Foe, Frame } from '../../types';
import { bindFx, type Build, type V3 } from '../kit';
import type { Lamp } from '../foes/model';
import { BossBody, clamp, gait, lerp, num, smooth, type Beats, type Pose } from './body';
import { add, mirrorBeats, mirrored, stretch } from './a-util';
import { paintCinder, type CinderArt } from './a-cinderart';
import { ballShape, bellShape, ringShape, ropeShape } from './a-cinderrig';
import { BEATS, crouch, DAZED, FALLING, IDLE, IDLE2, LANDED, ROAR, SIT, SLUMP } from './a-cinderposes';

const BEATS_L = mirrorBeats(BEATS);
const BALL = 2.0;
const at = new THREE.Vector3(), loopAt = new THREE.Vector3();

export class Cinderpaw extends BossBody {
  private readonly art: CinderArt = paintCinder(this.atlas);
  /** Which way he faces decides which arm is the near one. */ private near = 1;
  protected get beats(): Beats { return this.near > 0 ? BEATS : BEATS_L; }
  private readonly holder = new THREE.Group(); private readonly bell: THREE.Group; private readonly crack: THREE.Mesh; private readonly ropes: THREE.Mesh[] = [];
    private readonly rings: THREE.Mesh[] = [];
  private readonly whole: THREE.Object3D[] = []; private readonly torn: THREE.Object3D[] = [];
  private readonly ball: THREE.Group; private curled = false; private rang = 9;

  constructor() {
    super(512);
    this.legs(); this.trunk(); this.head(); this.arms(); this.dress();
    const b = bellShape(this.atlas, this.art); this.bell = b.whole; this.crack = b.crack;
    this.holder.add(this.bell); this.root.add(this.holder);
    this.ball = ballShape(this.atlas, this.art); this.root.add(this.ball);
    for (let i = 0; i < 4; i++) { const r = ropeShape(this.atlas, this.art); this.root.add(r); this.ropes.push(r); }
    for (let i = 0; i < 2; i++) { const r = ringShape(this.atlas, i ? '#e8c87a' : '#fff0c0'); this.root.add(r); this.rings.push(r); }
    this.ready();
  }

  // ---------------------------------------------------------------- the bear
  private legs(): void {
    const A = this.art;
    this.joint('hips', this.body, 0, 1.75, 0);
    this.mesh('hips', (b) => { b.box({ at: [0, 0.2, -0.05], size: [2.25, 1.0, 1.55], taper: 1.08, patch: A.fur }).box({ at: [0, 0.25, -0.86], rot: [0.5, 0, 0], size: [0.55, 0.45, 0.45],
      patch: A.furDark }); });
    for (const [s, S] of [[1, 'L'], [-1, 'R']] as const) {
      this.joint(`leg${S}`, 'hips', s * 0.78, 0, 0); this.mesh(`leg${S}`, (b) => { b.box({ from: 'top', at: [s * 0.04, 0.3, 0], size: [0.98, 1.15, 1.08], taper: 1.1, patch: A.fur }); });
      this.joint(`shin${S}`, `leg${S}`, 0, -0.8, 0); this.mesh(`shin${S}`, (b) => { b.box({ from: 'top', at: [0, 0.08, 0], size: [0.8, 0.86, 0.9], taper: 1.08, patch: A.furDark }); });
      this.joint(`foot${S}`, `shin${S}`, 0, -0.75, 0); this.mesh(`foot${S}`, (b) => {
        b.box({ from: 'base', at: [0, -0.2, 0.18], size: [1.0, 0.42, 1.3], taper: [0.86, 0.8], lean: [0, -0.1], patch: A.furDark, faces: { bottom: A.pad } });
        for (const x of [-0.3, 0, 0.3]) b.box({ at: [x, -0.13, 0.92], rot: [0.3, 0, 0], size: [0.14, 0.15, 0.32], taper: [0.6, 0.4], patch: A.claw });
      });
    }
  }
  private trunk(): void {
    const A = this.art;
    this.joint('chest', 'hips', 0, 0.35, 0);
    this.mesh('chest', (b) => {
      b.box({ from: 'base', size: [2.55, 1.35, 1.85], taper: [1.14, 1.02], patch: A.fur, faces: { front: A.belly } });
      b.box({ from: 'base', at: [0, 1.25, -0.02], size: [3.0, 1.1, 1.8], taper: [0.82, 0.76], lean: [0, 0.06], patch: A.fur });
      // The hump and the ash-tipped ruff round the neck.
      b.box({ at: [0, 2.45, -0.25], rot: [-0.15, 0, 0], size: [2.1, 0.6, 1.25], taper: 0.66, patch: A.furAsh });
      for (const s of [1, -1]) b.box({ at: [s * 0.82, 2.15, 0.45], rot: [0.2, 0, -s * 0.55], size: [0.85, 0.55, 0.75], taper: 0.7, patch: A.furAsh }).box({ at: [s * 1.45, 2.05, -0.1], rot: [0, 0,
        -s * 0.6], size: [0.55, 0.45, 0.9], taper: 0.55, patch: A.furAsh });
      b.box({ at: [0, 1.6, 0.8], rot: [0.12, 0, 0], size: [1.2, 0.7, 0.3], taper: 1.3, patch: A.furAsh });
    });
  }
  private head(): void {
    const A = this.art;
    this.joint('head', 'chest', 0, 2.25, 0.98).scale.setScalar(1.13);
    this.mesh('head', (b) => {
      b.box({ at: [0, 0.34, 0], size: [1.55, 1.2, 1.15], taper: [0.82, 0.85], patch: A.fur, faces: { front: A.face } });
      // Heavy brow, sagging on one side, and cheek tufts.
      b.box({ at: [0.34, 0.66, 0.54], rot: [0, 0, 0.14], size: [0.6, 0.17, 0.24], patch: A.furDark }).box({ at: [-0.34, 0.58, 0.54], rot: [0, 0, -0.28], size: [0.6, 0.19, 0.24], patch: A.furDark });
      for (const s of [1, -1]) b.box({ at: [s * 0.78, -0.04, 0.02], rot: [0, 0, s * 0.55], size: [0.46, 0.52, 0.72], taper: 0.5, patch: A.furAsh });
      b.box({ at: [0, 0.12, 0.75], size: [0.74, 0.46, 0.55], taper: [0.82, 0.8], patch: A.muzzle }).box({ at: [0, 0.28, 1.05], size: [0.34, 0.24, 0.14], color: '#ffffff', patch: A.nose });
    });
    this.joint('jaw', 'head', 0, -0.08, 0.45);
    this.mesh('jaw', (b) => { b.box({ at: [0, -0.1, 0.27], size: [0.66, 0.24, 0.6], taper: 1.08, patch: A.muzzle, faces: { top: '#5a1c1c' } }).box({ at: [0, 0.04, 0.5], size: [0.56, 0.1, 0.08],
      patch: A.teeth }).box({ at: [0, -0.14, 0.2], size: [0.6, 0.2, 0.42], patch: A.furDark }); });
    for (const s of [1, -1]) this.loose('head', [s * 0.6, 0.86, -0.1], [0, 0, -s * 0.3], 0.25, 140, 9, (b) => { b.box({ from: 'base', size: [0.46, 0.46, 0.26], taper: 0.6,
      patch: A.furDark }).box({ at: [0, 0.2, 0.14], size: [0.22, 0.22, 0.04], color: '#6a4a42' }); }, true);
  }
  private arms(): void {
    const A = this.art;
    for (const [s, S] of [[1, 'L'], [-1, 'R']] as const) {
      this.joint(`arm${S}`, 'chest', s * 1.55, 1.85, 0.05); this.mesh(`arm${S}`, (b) => { b.box({ at: [s * 0.02, 0.02, 0], size: [0.95, 0.8, 1.05], taper: 0.72, patch: A.furAsh }).box({ from: 'top',
        at: [0, 0.05, 0], size: [0.86, 1.35, 0.95], taper: 1.14, patch: A.fur }); });
      this.joint(`fore${S}`, `arm${S}`, s * 0.04, -1.18, 0); this.mesh(`fore${S}`, (b) => { b.box({ from: 'top', at: [0, 0.14, 0], size: [0.98, 1.22, 1.02], taper: 0.84,
        patch: A.furDark }).box({ at: [s * 0.3, -0.1, -0.36], rot: [0.4, 0, -s * 0.3], size: [0.38, 0.55, 0.3], taper: 0.3, patch: A.furAsh }); });
      this.joint(`paw${S}`, `fore${S}`, 0, -1.1, 0.04); this.mesh(`paw${S}`, (b) => {
        b.box({ from: 'top', at: [0, 0.14, 0.06], size: [1.14, 0.78, 1.15], taper: 0.86, patch: A.furDark, faces: { bottom: A.pad } }).box({ at: [-s * 0.56, -0.2, 0.3], rot: [0, 0, -s * 0.3],
          size: [0.28, 0.46, 0.38], patch: A.furDark });
        for (let i = 0; i < 4; i++) b.box({ at: [(i - 1.5) * 0.27, -0.66, 0.66], rot: [0.55, 0, 0], size: [0.18, 0.46, 0.2], taper: [1.3, 1.3], patch: A.claw });
      });
    }
  }
  /** Cassock, beads and ropes: the whole set and what's left of it in the second phase. */
  private dress(): void {
    const A = this.art, keep = (list: THREE.Object3D[], n: THREE.Object3D): void => { list.push(n); };
    const sash = (torn: boolean) => (b: Build): void => {
      const w = torn ? 0.78 : 1.3, patch = torn ? A.cassockTorn : A.cassock, x = torn ? 0.3 : 0;
      b.box({ at: [x - 0.05, 1.3, 1.02], rot: [0.03, 0, -0.77], size: [w, 3.05, 0.14], patch }).box({ at: [x, 1.35, -1.0], rot: [0, 0, -0.77], size: [w, 3.0, 0.14], patch });
      b.box({ at: [1.05, 2.42, 0], rot: [0, 0, -0.26], size: [torn ? 0.75 : 1.25, 0.28, 2.15], patch });
      if (!torn) b.box({ at: [0, 0.22, 0], size: [2.82, 0.38, 2.06], patch: A.sash }).box({ at: [-0.75, 0.22, 1.1], size: [0.45, 0.48, 0.18], color: '#e0b25a' });
      else b.box({ at: [0, 0.18, 0], rot: [0, 0, 0.07], size: [2.78, 0.2, 2.02], patch: A.rope });
    };
    keep(this.whole, this.mesh('chest', sash(false))); keep(this.torn, this.mesh('chest', sash(true)));
    keep(this.whole, this.mesh('armL', (b) => { b.box({ from: 'top', at: [0.04, 0.3, 0], size: [1.08, 0.95, 1.18], taper: 1.06, patch: A.cassock }); }));
    keep(this.torn, this.mesh('armL', (b) => { b.box({ from: 'top', at: [0.04, 0.24, 0], size: [1.04, 0.4, 1.14], patch: A.cassockTorn }); }));
    // Skirts: each panel swings on its own.
    const panel = (list: THREE.Object3D[], p: V3, size: V3, gain: number, torn: boolean) => keep(list, this.loose('hips', p, [0, 0, 0], gain, 55, 6, (b) => { b.box({ from: 'top', size, taper: 0.9,
      patch: torn ? A.hemTorn : A.cassockHem }); }));
    panel(this.whole, [0.25, 0.55, 0.9], [1.55, 1.45, 0.1], 0.7, false); panel(this.whole, [1.22, 0.55, -0.05], [0.1, 1.5, 1.35], 0.6, false);
      panel(this.whole, [-1.22, 0.5, -0.1], [0.1, 0.85, 1.2], 0.6, false); panel(this.whole, [0, 0.55, -0.88], [2.2, 1.55, 0.1], 0.9, false);
    panel(this.torn, [0.5, 0.5, 0.9], [0.8, 1.45, 0.1], 1.1, true); panel(this.torn, [1.22, 0.45, -0.2], [0.1, 1.0, 0.8], 1, true); panel(this.torn, [-0.2, 0.55, -0.88], [1.6, 1.55, 0.1], 1.2, true);
    this.beads();
    // Straps that hold the bell, then their loose ends.
    keep(this.whole, this.mesh('chest', (b) => { for (const x of [-0.75, 0.55]) b.box({ at: [x, 2.55, -0.1], rot: [0.05, 0, 0], size: [0.2, 0.14, 2.0], patch: A.rope }).box({ at: [x, 1.55, 0.99],
      rot: [0.06, 0, 0], size: [0.18, 1.6, 0.08], patch: A.rope }); }));
    const end = (parent: string, p: V3, long: number, gain: number) => keep(this.torn, this.loose(parent, p, [0, 0, 0], gain, 40, 4, (b) => { b.box({ from: 'top', size: [0.16, long, 0.16],
      patch: A.rope }).box({ at: [0, -long, 0], size: [0.3, 0.3, 0.3], patch: A.rope }); }));
    end('chest', [-1.05, 2.35, 0.75], 1.7, 1.1); end('chest', [0.6, 2.4, -0.95], 2.1, 1.3); end('chest', [-0.45, 0.2, 1.08], 0.9, 1.2); end('foreR', [-0.4, -0.75, 0.35], 0.9, 1);
      end('foreL', [0.4, -0.75, 0.35], 0.7, 1);
  }
  /** Fist-size prayer beads: three strands on their own springs so they clack about after him. */
  private beads(): void {
    const A = this.art, bead = (b: Build, x: number, y: number, z: number, s = 0.4) => b.box({ at: [x, y, z], rot: [0.5, 0.6, 0.4], size: [s, s, s], patch: A.bead }).box({ at: [x, y, z], rot: [-0.3,
      -0.2, -0.4], size: [s * 0.86, s * 0.86, s * 0.86], patch: A.bead });
    for (const s of [1, -1]) this.loose('chest', [s * 1.15, 2.3, 0.95], [0, 0, 0], 0.35, 70, 6, (b) => { bead(b, s * -0.05, -0.18, 0.12); bead(b, s * -0.25, -0.55, 0.22);
      bead(b, s * -0.55, -0.85, 0.28); });
    this.loose('chest', [0, 2.3, 0.95], [0, 0, 0], 0.55, 60, 5, (b) => {
      bead(b, -0.34, -1.08, 0.3); bead(b, 0.34, -1.08, 0.3); bead(b, 0, -1.22, 0.34, 0.56);
      b.box({ from: 'top', at: [0, -1.48, 0.34], size: [0.22, 0.18, 0.2], color: '#c08a3c' }).box({ from: 'top', at: [0, -1.66, 0.34], size: [0.3, 0.55, 0.16], taper: 1.6, color: '#a63d27' });
    });
  }

  // ---------------------------------------------------------------- how he holds himself
  protected idle(f: Foe): Pose {
    const base = f.phase > 1 ? IDLE2 : IDLE, breath = Math.sin(this.t * 2.1);
    const lively: Record<string, V3> = { 'chest@': [0, breath * 0.05, 0], chest: [breath * 0.025, 0, 0], head: [-breath * 0.03, Math.sin(this.t * 0.6) * 0.1, 0], armL: [0, 0, breath * 0.03],
      armR: [0, 0, -breath * 0.03] };
    if (Math.abs(f.vx) < 0.6 || !f.grounded) return add(base, lively);
    const g = gait(this.stride, 4.6), arm = this.near > 0 ? 'armL' : 'armR';
    const walk: Record<string, V3> = {
      'hips@': [0, g.bob * 0.22 - 0.1, 0], hips: [0, g.l * 0.12, g.l * 0.07], chest: [0.06 + g.bob * 0.05, -g.l * 0.16, -g.l * 0.1], head: [-g.bob * 0.08, g.l * 0.1, g.l * 0.06],
      legL: [g.l * 0.55, 0, 0], legR: [g.r * 0.55, 0, 0], shinL: [g.upL * 0.75, 0, 0], shinR: [g.upR * 0.75, 0, 0], footL: [-g.upL * 0.35, 0, 0], footR: [-g.upR * 0.35, 0, 0],
      armL: [g.r * 0.4, 0, 0], armR: [g.l * 0.4, 0, 0], foreL: [-Math.max(0, g.l) * 0.4, 0, 0], foreR: [-Math.max(0, g.r) * 0.4, 0, 0],
    };
    // Dragging the bell: the far paw stays on the rope.
    if (f.phase > 1) walk[arm] = [0, 0, 0];
    return add(base, walk);
  }
  protected override special(f: Foe, k: number): Pose | null {
    const side = (p: Pose): Pose => (this.near > 0 ? p : mirrored(p));
    if (f.state === 'intro') return k < 0.45 ? FALLING : k < 0.6 ? LANDED : k < 0.9 ? ROAR : null;
    if (f.state === 'stagger') return add(DAZED, { chest: [0, Math.sin(this.t * 3.2) * 0.3, Math.sin(this.t * 4.1) * 0.16], head: [Math.sin(this.t * 5) * 0.2, 0, Math.sin(this.t * 3.7) * 0.3],
      'hips@': [Math.sin(this.t * 2.6) * 0.2, 0, 0] });
    if (f.state === 'shift') return k < 0.22 ? SLUMP : k < 0.45 ? add(crouch(0.9), { chest: [0.3, 0.5, 0.2], head: [0.3, 0.4, 0], armL: [-0.8, 0, 0.9], armR: [-0.8, 0,
      -0.9] }) : k < 0.9 ? side(add(ROAR, { head: [0, Math.sin(this.t * 14) * 0.18, 0] })) : null;
    if (f.state === 'dying') {
      if (num(f, 'left')) return LANDED;
      if (k < 0.14) return ROAR;
      if (k < 0.24) return add(crouch(0.5), { chest: [-0.2, 0, 0.1], head: [0.4, 0, 0.2], armL: [-0.6, 0, 0.6], armR: [-0.6, 0, -0.6] });
      return k < 0.5 ? SIT : add(SIT, { head: [0.14, -0.1, 0.08], chest: [0.08, 0, 0], jaw: [-0.12, 0, 0] });
    }
    return null;
  }
  protected override flourish(f: Foe): void {
    // Flinch, and the jolt of each toll.
    const hurt = f.flash < 0.14 ? 1 - f.flash / 0.14 : 0, ring = f.action?.move === 'toll' && f.action.phase === 'active' ? Math.max(0, 1 - num(f, 'ring') * 4) : 0;
    const head = this.node('head'), chest = this.node('chest');
    head.rotation.x -= hurt * 0.3 + ring * 0.25; chest.rotation.x -= hurt * 0.14 - ring * 0.1; this.node('jaw').rotation.x += hurt * 0.5 + ring * 0.3;
    if (f.state === 'dying') head.rotation.z += num(f, 'ring') < 1 ? Math.sin(this.t * 2) * 0.02 : 0;
  }
  protected override begin(f: Foe): void { this.near = f.facing; this.rang = 9; }
  override update(f: Foe, frame: Frame, lamp: Lamp): void {
    // Dying, he turns to us to sit down.
    this.near = f.facing; this.yawTo = f.state === 'dying' && !num(f, 'left') && f.time > f.length * 0.2 ? 0.5 : 1.0; super.update(f, frame, lamp);
  }

  // ---------------------------------------------------------------- the ball, the bell and the rope
  protected override live(f: Foe, frame: Frame, lamp: Lamp): void {
    const a = f.action, curled = a?.move === 'bellroll' && (a.phase === 'active' || (a.phase === 'windup' ? a.k > 0.78 : a.k < 0.16));
    this.curled = curled; this.ball.visible = curled; this.node('hips').visible = !curled;
    if (curled) {
      // A ball of bear round a bell, flattening a little each time the bell comes under.
      const roll = a.phase === 'recover' ? 0 : num(f, 'roll'), squash = frame.calm ? 0 : Math.sin(roll * 2) * 0.05;
      this.ball.position.set(0, BALL - squash * 2, 0.55); this.ball.rotation.z = -roll; this.ball.scale.set(1 + squash, 1 - squash, 0.6);
    }
    const k = clamp(f.time / Math.max(0.01, f.length)), torn = f.phase > 1 && !(f.state === 'shift' && k < 0.34);
    for (const n of this.whole) n.visible = !torn;
    for (const n of this.torn) n.visible = torn;
    this.placeBell(f, k, torn); this.ringing(f, lamp);
  }
  private placeBell(f: Foe, k: number, torn: boolean): void {
    const dying = f.state === 'dying' && !num(f, 'left'), loose = num(f, 'bell') === 1 || (dying && k > 0.2), h = this.holder;
    this.crack.visible = torn;
    for (const r of this.ropes) r.visible = false;
    if (this.curled && !loose) {
      // Held to his belly, rim out.
      if (h.parent !== this.ball) this.ball.add(h);
      h.position.set(-1.35, 0.6, 0.95); h.rotation.set(0.15, 0, 0.95); h.scale.set(0.9, 0.9, 0.9); return;
    }
    if (!loose) {
      const chest = this.node('chest'); if (h.parent !== chest) chest.add(h);
      h.position.set(0, 1.62, -1.2); h.rotation.set(-0.24, 0, this.node('chest').rotation.y * -0.2); h.scale.set(0.98, 0.98, 0.98); return;
    }
    if (h.parent !== this.root) this.root.add(h);
    h.scale.set(1, 1, 0.55);
    let x = num(f, 'bx') - f.x, y = num(f, 'by') - f.y, tip = num(f, 'ba');
    if (dying) {
      // It hauls itself up over his head and tolls, slower each time.
      const up = smooth((k - 0.2) / 0.28), swing = Math.sin(f.time * 4.4) * 0.5 * (1 - smooth((k - 0.55) / 0.4));
      const fromX = num(f, 'bell') ? x : -this.near * 1.3, fromY = num(f, 'bell') ? y : 3.2;
      tip = swing * up; x = lerp(fromX, this.near * 0.35, up) - Math.sin(tip) * 2.6; y = lerp(fromY, 5.0, up) + (1 - Math.cos(tip)) * 2.4 - smooth((k - 0.88) / 0.12) * 0.5;
    }
    h.position.set(x, y, dying ? 0.5 : 0.85); h.rotation.set(0, 0, tip);
    loopAt.set(x - Math.sin(tip) * 2.68, y + Math.cos(tip) * 2.68, h.position.z);
    const [r0, r1, r2] = this.ropes as [THREE.Mesh, THREE.Mesh, THREE.Mesh, THREE.Mesh];
    if (dying) { r0.visible = k > 0.3; stretch(r0, loopAt.x, loopAt.y, loopAt.z, this.near * 0.35, 13, 0.4); return; }
    const paw = this.node(this.near > 0 ? 'pawL' : 'pawR'); paw.updateWorldMatrix(true, false); at.set(0, -0.35, 0).applyMatrix4(paw.matrixWorld).sub(this.root.position);
    // Slack rope sags to the floor, a taut one is straight.
    const slack = clamp(1 - Math.hypot(loopAt.x - at.x, loopAt.y - at.y) / 4.6) * (num(f, 'held') ? 0.25 : 1);
    const mx = lerp(at.x, loopAt.x, 0.5), my = Math.max(0.1, lerp(at.y, loopAt.y, 0.5) - slack * 2.6), mz = lerp(at.z, loopAt.z, 0.5);
    r0.visible = r1.visible = true; stretch(r0, at.x, at.y, at.z, mx, my, mz); stretch(r1, mx, my, mz, loopAt.x, loopAt.y, loopAt.z);
    r2.visible = true; stretch(r2, at.x, at.y, at.z, at.x - this.near * 0.35, Math.max(0.1, at.y - 1.1), at.z);
  }
  private ringing(f: Foe, lamp: Lamp): void {
    // `ring` counts seconds since it was struck; on the way out he tolls it twice more.
    let since = num(f, 'ring');
    if (f.state === 'dying' && !num(f, 'left')) since = f.time > 1.6 ? (f.time - 1.6) % 1.43 : 9;
    this.rang = since;
    const h = this.holder; h.updateWorldMatrix(true, false); at.set(0, 1.1, 0).applyMatrix4(h.matrixWorld).sub(this.root.position);
    for (const [i, ring] of this.rings.entries()) {
      const t = this.rang - i * 0.14; ring.visible = t >= 0 && t < 0.6;
      if (ring.visible) { const r = 1.2 + t * 3.8; ring.position.set(at.x, at.y, 1.2); ring.scale.set(r, r, 1 - t); ring.rotation.z = i * 0.2 + t; }
    }
    if (this.rang < 0.5 && (num(f, 'bell') || f.state === 'dying')) lamp(f.x + at.x, f.y + at.y, 1.5, 5, '#ffd27a', (0.5 - this.rang) * 1.2);
  }
  override reset(f: Foe): void { super.reset(f); for (const r of this.rings) r.visible = false; this.tilt.rotation.z = 0; bindFx(this.root, this.fx); }
}
