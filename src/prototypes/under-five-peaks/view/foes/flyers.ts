/** Things in the air: a crow who took vows, a lantern nobody blew out, a bat minding its luck, a moth dressed for court. */
import type * as THREE from 'three';
import type { Foe, Frame } from '../../types';
import type { Lamp } from './model';
import { arc, beat, clamp, lerp, Puppet, smooth, strain, type FoeKit } from './puppet';

interface Wing { root: THREE.Group; tip: THREE.Group; s: 1 | -1 }

export class Crow extends Puppet {
  private readonly torso: THREE.Group; private readonly head: THREE.Group; private readonly wings: Wing[] = []; private readonly legs: THREE.Object3D; private readonly beads: THREE.Object3D; private readonly tail: THREE.Object3D;
  constructor(kit: FoeKit, elite: boolean) {
    super(kit, elite, 1.4); const A = kit.art, robe = elite ? A.cassockE : A.cassock;
    this.torso = this.pivot(this.body, 0, 0.62, 0); this.head = this.pivot(this.torso, 0, 0.36, 0.1);
    this.add(this.torso, 'crow.body', [0, 0, 0], (b) => { b.box({ at: [0, 0, 0], size: [0.62, 0.72, 0.58], taper: 0.7, patch: robe }).box({ at: [0, -0.36, -0.08], rot: [0.14, 0, 0], size: [0.72, 0.16, 0.6], color: elite ? '#d9a441' : '#7a5428' }).box({ at: [0, 0.3, 0.04], size: [0.5, 0.16, 0.46], patch: A.feathers }); });
    this.add(this.head, 'crow.head', [0, 0, 0], (b) => {
      b.box({ at: [0, 0.17, 0], size: [0.46, 0.4, 0.42], taper: 0.84, patch: A.feathers, faces: { left: A.crowFace.left, right: A.crowFace.right } });
      for (const s of [1, -1]) b.box({ at: [s * 0.225, 0.22, 0.09], size: [0.035, 0.09, 0.09], color: '#ffd86a', glow: 1 });
      b.box({ at: [0, 0.14, 0.34], rot: [Math.PI / 2 + 0.16, 0, 0], size: [0.25, 0.42, 0.24], taper: 0.3, color: '#8a867c' }).box({ at: [0, 0.03, 0.26], rot: [Math.PI / 2 + 0.05, 0, 0], size: [0.18, 0.22, 0.08], taper: 0.4, color: '#5e5a55' });
      if (elite) b.box({ at: [0, 0.42, 0], size: [0.4, 0.14, 0.36], color: '#d9a441' }); else b.box({ at: [0.02, 0.4, -0.02], rot: [0.1, 0, -0.15], size: [0.5, 0.12, 0.46], taper: 0.75, color: '#6c6a58' }).box({ at: [0.02, 0.48, -0.02], size: [0.16, 0.08, 0.16], color: '#4f4e42' });
    });
    this.beads = this.add(this.torso, 'crow.beads', [0, 0.26, 0.06], (b) => { for (let i = 0; i < 9; i++) { const a = (i / 9) * Math.PI * 2 + 0.2, big = i === 0; b.box({ at: [Math.sin(a) * 0.36, -0.2 - Math.cos(a) * 0.2, Math.cos(a) * 0.36], rot: [0, a, 0], size: big ? [0.2, 0.2, 0.18] : [0.14, 0.14, 0.13], color: big ? '#b5382e' : i % 2 ? '#8f6a42' : '#6b4a30' }); } b.box({ at: [0.05, -0.56, 0.38], size: [0.09, 0.2, 0.06], color: '#b5382e' }); });
    for (const s of [-1, 1] as const) {
      const root = this.pivot(this.torso, s * 0.24, 0.2, -0.04), tip = this.pivot(root, s * 0.5, 0, 0), P = A.wing, half = (P.u0 + P.u1) / 2, inner = { ...P, u1: half }, outer = { ...P, u0: half };
      this.add(root, `crow.wing${s}`, [0, 0, 0], (b) => { b.poly({ patch: inner, points: [[0, -0.02, -0.56], [s * 0.52, 0, -0.62], [s * 0.52, 0, 0.14], [0, 0.02, 0.14]] }).box({ at: [s * 0.26, 0, 0.08], size: [0.54, 0.13, 0.17], patch: robe }); });
      this.add(tip, `crow.tip${s}`, [0, 0, 0], (b) => { b.poly({ patch: outer, points: [[0, 0, -0.62], [s * 0.6, 0.03, -0.7], [s * 0.6, 0.03, 0.06], [0, 0, 0.14]] }).box({ at: [s * 0.24, 0.0, 0.06], size: [0.5, 0.08, 0.11], color: '#8489b4', glow: 0.25 }); });
      this.wings.push({ root, tip, s });
    }
    this.legs = this.add(this.torso, 'crow.legs', [0, -0.36, 0], (b) => { for (const s of [1, -1]) b.box({ from: 'top', at: [s * 0.13, 0, 0], rot: [0.1 * s, 0, 0], size: [0.09, 0.24, 0.09], color: '#a8895a' }).box({ at: [s * 0.13, -0.24, 0.05], size: [0.18, 0.07, 0.26], color: '#a8895a' }); });
    this.tail = this.add(this.torso, 'crow.tail', [0, -0.26, -0.26], (b) => { b.box({ at: [0, -0.12, -0.2], rot: [-0.7, 0, 0], size: [0.34, 0.07, 0.5], patch: A.feathers }); });
    this.pennant(this.torso, -0.1, 0.1, -0.3, 1.15); this.comesOff(this.beads, 0.1, 1.1); this.lie = 0.28; this.ready();
  }
  protected override pose(foe: Foe): void {
    const t = this.t, a = foe.action, s = foe.state, fast = clamp(Math.abs(foe.vx) / 7), rate = 9, spread = a ? beat(a) : null, flap = Math.sin(t * rate), tipLag = Math.sin(t * rate - 1.1); let pitch = 0.15 + fast * 0.55, sweep = 0, lift = flap * 0.75 + 0.2, bend = tipLag * 0.6, head = -pitch * 0.8, legs = fast * 0.8, bob = -flap * 0.05, sq = 1;
    if (foe.grounded && Math.abs(foe.vx) < 0.3 && !a) { lift = -1.25; bend = -0.35; sweep = 0.5; pitch = 0.05; head = Math.sin(t * 1.4) > 0.7 ? 0.5 : 0; legs = 0; }
    if (a) {
      const b = beat(a), dive = a.anim !== 'cast' && a.anim !== 'roar';
      lift = arc(b, lift, 0.75, dive ? 0.5 : -0.5); bend = arc(b, bend, 0.45, dive ? 0.1 : -0.5); sweep = arc(b, 0, 0, dive ? 1.15 : 0); pitch = arc(b, pitch, -0.35, dive ? 1.15 : 0.2); head = arc(b, head, 0.55, dive ? -0.75 : -0.5); legs = arc(b, legs, -0.7, 1.1); sq = arc(b, 1, 0.9, 1.12); bob = strain(a, t);
    }
    if (s === 'hurt') { lift = 0.9; bend = -0.9; pitch = -0.7; head = -0.4; sq = 0.88; }
    if (s === 'stagger') { lift = -0.5 + flap * 0.25; bend = -0.8; pitch = 0.5; head = 0.5; }
    if (s === 'dying') { const k = smooth(foe.time / 0.7); lift = lerp(1.1 + Math.sin(foe.time * 26) * 0.4 * (1 - k), 0.15, k); bend = -0.4; pitch = -0.3; head = -0.5; legs = 0.6; }
    this.squash(sq); this.body.rotation.y = spread ? arc(spread, 0, -0.95 * foe.facing, 0) : 0; this.torso.rotation.x = pitch; this.torso.position.y = 0.62 + bob; this.torso.rotation.z = s === 'stagger' ? Math.sin(t * 5) * 0.3 : Math.sin(t * 1.6) * 0.04;
    this.head.rotation.set(head, Math.sin(t * 0.8) > 0.8 ? 0.6 : 0, Math.sin(t * 0.7) * 0.12);
    for (const w of this.wings) { w.root.rotation.set(0, w.s * sweep, w.s * lift); w.tip.rotation.set(0, w.s * sweep * 0.3, w.s * bend); }
    this.legs.rotation.x = legs; this.tail.rotation.x = -this.sway * 0.4 + flap * 0.08; if (s !== 'dying') this.beads.rotation.set(-pitch * 0.55 + this.sway * 0.6, 0, Math.sin(t * 2.2) * 0.08);
  }
}

export class LanternGhost extends Puppet {
  private readonly lamp: THREE.Group; private readonly paper: THREE.Object3D; private readonly flame: THREE.Object3D; private readonly arms: Wing[] = []; private readonly tassels: THREE.Object3D;
  constructor(kit: FoeKit, elite: boolean) {
    super(kit, elite, 1.5); const A = kit.art, wood = elite ? '#d9a441' : '#4a3226', P = elite ? A.paperE : A.paper;
    this.lamp = this.pivot(this.body, 0, 0.72, 0);
    this.paper = this.add(this.lamp, 'lantern.paper', [0, 0, 0], (b) => {
      // Eight ribs. One panel at the back has gone, and the face spans the front three.
      const ring: [number, number][] = [[0.3, -0.42], [0.5, -0.26], [0.56, 0], [0.5, 0.26], [0.32, 0.42]], n = 8;
      for (let j = 0; j < 4; j++) for (let i = 0; i < n; i++) {
        if (i === 5 && (j === 1 || j === 2)) continue;
        const q = (k: number, l: number): [number, number, number] => { const a = ((k + 0.5) / n) * Math.PI * 2, [r, y] = ring[l]!; return [Math.sin(a) * r, y, Math.cos(a) * r]; }, u = P.u0 + (P.u1 - P.u0) * (((i + 4) % 8) / 8);
        b.poly({ glow: 0.72, patch: { ...P, u0: u, u1: u + (P.u1 - P.u0) / 8, v0: P.v0 + ((P.v1 - P.v0) * j) / 4, v1: P.v0 + ((P.v1 - P.v0) * (j + 1)) / 4 }, points: [q(i - 1, j), q(i, j), q(i, j + 1), q(i - 1, j + 1)] });
      }
      b.lathe({ sides: 8, color: elite ? '#eea092' : '#8a5a34', glow: 0.3, profile: [[0.3, -0.38], [0.44, -0.2]] });
    });
    const caps = this.add(this.lamp, 'lantern.caps', [0, 0, 0], (b) => { b.lathe({ sides: 6, color: wood, profile: [[0.36, 0.4], [0.4, 0.46], [0.36, 0.54], [0.12, 0.6]] }).lathe({ sides: 6, color: wood, profile: [[0.2, -0.54], [0.34, -0.5], [0.34, -0.4]] }).tube({ points: [[0, 0.58, 0], [0.02, 0.74, 0], [0.16, 0.84, 0], [0.24, 0.72, 0]], radii: 0.04, color: '#7f8587' }); if (elite) for (const s of [1, -1]) b.box({ at: [s * 0.44, 0.52, 0], rot: [0, 0, s * 0.5], size: [0.3, 0.1, 0.2], color: '#b5382e' }); });
    this.flame = this.add(this.lamp, 'lantern.flame', [0, -0.3, 0], (b) => { b.box({ at: [0, 0, 0], size: [0.14, 0.2, 0.14], color: '#ddd3bd', glow: 0.6 }).box({ from: 'base', at: [0, 0.1, 0], size: [0.18, 0.34, 0.18], taper: 0.2, color: '#ffe6a0', glow: 1 }); });
    for (const s of [-1, 1] as const) {
      const root = this.pivot(this.lamp, s * 0.46, -0.04, 0.06), tip = this.pivot(root, 0, -0.36, 0), S = A.strip, mid = S.v0 + (S.v1 - S.v0) * 0.55;
      this.add(root, 'lantern.sleeve', [0, 0, 0], (b) => { b.poly({ patch: { ...S, v0: mid }, glow: 0.25, points: [[0, -0.36, -0.16], [0, -0.36, 0.16], [0, 0.04, 0.13], [0, 0.04, -0.13]] }); }); this.add(tip, 'lantern.cuff', [0, 0, 0], (b) => { b.poly({ patch: { ...S, v1: mid }, glow: 0.15, points: [[0, -0.42, -0.17], [0, -0.42, 0.17], [0, 0, 0.16], [0, 0, -0.16]] }); }); this.arms.push({ root, tip, s });
    }
    this.tassels = this.add(this.lamp, 'lantern.tassel', [0, -0.52, 0], (b) => { const c = elite ? '#d9a441' : '#a83a2c'; b.box({ at: [0, -0.08, 0], size: [0.1, 0.16, 0.1], color: c }).box({ from: 'top', at: [0, -0.14, 0], size: [0.2, 0.34, 0.2], taper: 0.6, color: c, faces: { bottom: '#5c2723' } }); });
    this.pennant(this.lamp, -0.1, 0.4, -0.3, 0.9);
    for (const n of [this.paper, caps]) this.comesOff(n, 0.3, 0.6); this.comesOff(this.tassels, 0.08, 0.8); for (const a of this.arms) this.comesOff(a.root.children[0]!, 0.05, 0.5); this.shatters = true; this.ready();
  }
  protected override pose(foe: Foe): void {
    const t = this.t, a = foe.action, s = foe.state; let swell = 1, y = Math.sin(t * 1.7) * 0.07, pitch = clamp(foe.vx * foe.facing * 0.05, -0.3, 0.3), sq = 1 + Math.sin(t * 1.7 + 0.8) * 0.03, raise = 0.15 + Math.sin(t * 2.1) * 0.1, cuff = Math.sin(t * 2.1 - 0.9) * 0.3, spin = Math.sin(t * 0.6) * 0.25, roll = Math.sin(t * 1.2) * 0.07, wide = 0.35;
    if (a) { const b = beat(a); sq = arc(b, sq, 0.68, 1.28) + strain(a, t); raise = arc(b, raise, -2.6, -1.35); cuff = arc(b, cuff, 0.5, -0.4); pitch = arc(b, pitch, -0.35, 0.4); y = arc(b, y, 0.14, -0.05); spin = arc(b, spin, 0, 0); wide = arc(b, wide, 0.7, 0.1); swell = arc(b, 1, 1.3, 1.05); }
    if (s === 'hurt') { sq = 0.7; roll = 0.5; raise = -1.6; wide = 1; } if (s === 'stagger') { roll = Math.sin(t * 5) * 0.4; pitch = 0.4; raise = 0; sq = 0.86; }
    this.lamp.position.y = 0.74 + y; this.lamp.rotation.set(pitch, spin, roll); this.lamp.scale.set(swell / Math.sqrt(sq), swell * sq, swell / Math.sqrt(sq));
    if (s === 'dying') return;
    for (const w of this.arms) { w.root.rotation.set(raise - this.sway * 0.5, 0, w.s * wide); w.tip.rotation.x = cuff - this.sway * 0.7; } this.tassels.rotation.set(-pitch * 1.4 - this.sway, 0, -roll * 1.5);
  }
  protected override live(foe: Foe, frame: Frame, lamp: Lamp): void {
    const fl = frame.calm ? 0 : Math.sin(frame.time * 17 + foe.id) * Math.sin(frame.time * 5.1), k = foe.state === 'dying' ? clamp(1 - foe.time * 1.5) : 1; this.flame.scale.set(1, Math.max(0.01, (1 + fl * 0.25) * k), 1);
    if (k > 0) lamp(foe.x, foe.y + 0.8 * this.size, 0.9, 5, this.elite ? '#ff9a8a' : '#ffc46b', k * (0.7 + fl * 0.06 + (foe.action?.phase === 'windup' ? foe.action.k * 0.35 : 0)));
  }
}

export class Bat extends Puppet {
  private readonly ball: THREE.Group; private readonly wings: Wing[] = []; private readonly coin: THREE.Object3D; private readonly ears: THREE.Object3D;
  constructor(kit: FoeKit, elite: boolean) {
    super(kit, elite, 0.8); const A = kit.art;
    this.ball = this.pivot(this.body, 0, 0.48, 0);
    this.add(this.ball, 'bat.body', [0, 0, 0], (b) => { b.box({ size: [0.5, 0.46, 0.46], taper: 0.88, patch: A.batFur, faces: { front: A.batFace } }).box({ at: [0.26, 0.05, 0.12], size: [0.04, 0.15, 0.15], color: '#d8cfb4' }).box({ at: [0.28, 0.04, 0.15], size: [0.04, 0.09, 0.09], color: '#17131a' }).box({ at: [-0.26, 0.06, 0.13], size: [0.04, 0.12, 0.12], color: '#d8cfb4' }).box({ at: [-0.28, 0.07, 0.12], size: [0.04, 0.08, 0.08], color: '#17131a' }).box({ at: [0, -0.04, 0.25], size: [0.16, 0.1, 0.08], color: '#a8746a' }).box({ at: [0, -0.24, 0], size: [0.38, 0.14, 0.34], taper: 1.2, color: '#d3b48c' }); if (elite) b.box({ at: [0, -0.1, 0], size: [0.56, 0.11, 0.52], color: '#b5382e' }); for (const s of [1, -1]) b.box({ at: [s * 0.12, 0.08, 0.235], size: [0.09, 0.08, 0.03], color: '#ffcf5a', glow: 1 }); });
    this.ears = this.add(this.ball, 'bat.ears', [0, 0.18, -0.02], (b) => { for (const s of [1, -1]) b.box({ from: 'base', at: [s * 0.16, 0, 0], rot: [-0.1, 0, -s * (s > 0 ? 0.35 : 0.6)], size: [0.25, s > 0 ? 0.44 : 0.38, 0.08], taper: 0.35, color: '#5a4048', faces: { front: '#a8746a' } }); });
    for (const s of [-1, 1] as const) {
      const root = this.pivot(this.ball, s * 0.2, 0.08, -0.04), tip = this.pivot(root, s * 0.4, 0, 0), W = A.batWing, m = (W.u0 + W.u1) / 2;
      this.add(root, `bat.wing${s}`, [0, 0, 0], (b) => { b.poly({ patch: { ...W, u1: m }, points: [[0, 0, -0.34], [s * 0.42, 0, -0.42], [s * 0.42, 0, 0.12], [0, 0, 0.12]] }).box({ at: [s * 0.2, 0, 0.09], size: [0.44, 0.07, 0.08], color: '#b4808c', glow: 0.22 }); });
      this.add(tip, `bat.tip${s}`, [0, 0, 0], (b) => { b.poly({ patch: { ...W, u0: m }, points: [[0, 0, -0.42], [s * 0.46, 0, -0.36], [s * 0.46, 0, 0.1], [0, 0, 0.12]] }).box({ at: [s * 0.2, 0, 0.08], size: [0.42, 0.06, 0.07], color: '#b4808c', glow: 0.22 }); }); this.wings.push({ root, tip, s });
    }
    this.coin = this.add(this.ball, 'bat.coin', [0, -0.28, 0.06], (b) => { b.box({ at: [0.05, 0, 0], size: [0.06, 0.12, 0.08], color: '#a8746a' }).box({ at: [-0.05, 0, 0], size: [0.06, 0.12, 0.08], color: '#a8746a' }); for (const z of [-0.03, 0.03]) b.card({ at: [0, -0.2, z], size: [0.38, 0.38], patch: A.coin }); b.box({ at: [0, -0.375, 0], size: [0.2, 0.03, 0.06], color: '#8f6426' }); });
    this.pennant(this.ball, 0, 0.1, -0.22, 0.8); this.comesOff(this.coin, 0.12, 1.2); this.lie = 0.24; this.ready();
  }
  protected override pose(foe: Foe): void {
    const t = this.t, a = foe.action, s = foe.state, f = Math.sin(t * 19); let lift = f * 0.85 + 0.15, bend = Math.sin(t * 19 - 1) * 0.7, sweep = 0, pitch = clamp(foe.vx * foe.facing * 0.06, -0.4, 0.5), y = -f * 0.05, sq = 1, roll = Math.sin(t * 3.3) * 0.12;
    let face = 0; if (a) { const b = beat(a); lift = arc(b, lift, 0.6, 0.3); bend = arc(b, bend, 0.55, 0); sweep = arc(b, 0, 0, 0.9); pitch = arc(b, pitch, -0.3, 0.8); sq = arc(b, 1, 1.2, 1.15); y = arc(b, 0, 0.12, 0); roll = strain(a, t); face = arc(b, 0, -0.95 * foe.facing, 0); }
    this.body.rotation.y = face;
    // Asleep on a ceiling, wrapped in itself, one ear still working.
    const asleep = !a && s === 'idle' && Math.cos(foe.angle) < -0.5; if (asleep) { lift = -1.35; bend = -0.5; sweep = 0.75; pitch = 0; y = 0; roll = Math.sin(t * 1.2) * 0.05; sq = 1.12 + Math.sin(t * 1.8) * 0.03; }
    if (s === 'hurt') { lift = 1; bend = -1; sq = 0.75; pitch = -0.7; } if (s === 'stagger') { roll = Math.sin(t * 6) * 0.6; lift = -0.4 + f * 0.2; } if (s === 'dying') { const k = smooth(foe.time / 0.6); lift = lerp(1, 0.1, k); bend = lerp(-0.8, -0.15, k); pitch = -0.4; }
    this.ball.position.y = 0.48 + y; this.ball.rotation.set(pitch, 0, roll); this.squash(sq); for (const w of this.wings) { w.root.rotation.set(0, w.s * sweep, w.s * lift); w.tip.rotation.z = w.s * bend; }
    if (s !== 'dying') this.coin.rotation.set(-pitch - this.sway * 0.9 + Math.sin(t * 5) * 0.15, Math.sin(t * 1.9) * 0.9, 0); this.ears.rotation.x = -this.sway * 0.5 + (Math.sin(t * 2.7) > 0.93 ? 0.3 : 0);
  }
}

export class Moth extends Puppet {
  private readonly torso: THREE.Group; private readonly wings: { root: THREE.Group; s: 1 | -1; hind: boolean }[] = []; private readonly feelers: THREE.Object3D; private readonly legs: THREE.Object3D;
  constructor(kit: FoeKit, elite: boolean) {
    super(kit, elite, 1.2); const A = kit.art, W = elite ? A.mothWingE : A.mothWing, trim = elite ? '#d9a441' : '#7c2d38';
    this.torso = this.pivot(this.body, 0, 0.66, 0);
    this.add(this.torso, 'moth.body', [0, 0, 0], (b) => {
      b.box({ at: [0, 0.02, 0.06], size: [0.42, 0.42, 0.4], taper: 0.9, patch: A.mothFur }).box({ at: [0, -0.2, -0.2], rot: [0.75, 0, 0], size: [0.36, 0.56, 0.34], taper: 1.05, patch: A.mothFur }).box({ at: [0, -0.4, -0.42], rot: [0.75, 0, 0], size: [0.24, 0.2, 0.24], color: '#a8967a' });
      b.box({ at: [0, 0.2, 0.12], size: [0.54, 0.13, 0.5], color: trim }).box({ at: [0, 0.36, 0.2], size: [0.38, 0.32, 0.34], taper: 0.85, color: '#d3c3a6', faces: { front: A.mothFace } });
      for (const s of [1, -1]) b.box({ at: [s * 0.19, 0.37, 0.27], rot: [0, 0, s * 0.1], size: [0.09, s > 0 ? 0.21 : 0.18, 0.2], color: '#2e2434' }).box({ at: [s * 0.23, 0.41, 0.3], size: [0.03, 0.06, 0.07], color: '#8a3a40' });
    });
    this.feelers = this.add(this.torso, 'moth.feelers', [0, 0.5, 0.24], (b) => { for (const s of [1, -1]) { b.tube({ points: [[s * 0.08, 0, 0], [s * 0.2, 0.26, 0.08], [s * 0.42, 0.42, 0.02]], radii: [0.03, 0.03, 0.025], color: '#a8967a' }); for (const [x, y] of [[0.17, 0.17], [0.25, 0.3], [0.36, 0.4]] as const) b.box({ at: [s * x, y, 0.05], rot: [0, 0, -s * 0.8], size: [0.05, 0.22, 0.05], color: '#d3c3a6' }); } });
    this.legs = this.add(this.torso, 'moth.legs', [0, -0.1, 0.16], (b) => { for (const s of [1, -1]) b.tube({ points: [[s * 0.12, 0, 0.04], [s * 0.2, -0.2, 0.14], [s * 0.14, -0.4, 0.08]], radii: 0.035, color: '#6d5a78' }).tube({ points: [[s * 0.12, 0, -0.08], [s * 0.22, -0.18, -0.08], [s * 0.16, -0.36, -0.14]], radii: 0.035, color: '#6d5a78' }); });
    for (const s of [-1, 1] as const) for (const hind of [false, true]) {
      const root = this.pivot(this.torso, s * 0.14, hind ? 0.02 : 0.12, hind ? -0.08 : 0.02), L = hind ? 0.62 : 0.94, D = hind ? 0.62 : 0.8;
      this.add(root, `moth.${hind ? 'hind' : 'fore'}${s}`, [0, 0, 0], (b) => { const z = hind ? -0.62 : -0.42; b.poly({ patch: W, points: [[0, 0, z], [s * L, 0, z - (hind ? 0.14 : -0.02)], [s * L, 0, z + D + (hind ? -0.1 : 0.12)], [0, 0, z + D]] }); }); this.wings.push({ root, s, hind });
    }
    this.pennant(this.torso, 0, 0.1, -0.2, 1); this.lie = 0.22; this.ready();
  }
  protected override pose(foe: Foe): void {
    const t = this.t, a = foe.action, s = foe.state, f = Math.sin(t * 8); let lift = 0.55 + f * 0.7, hind = 0.3 + Math.sin(t * 8 - 0.8) * 0.6, pitch = -0.1 + clamp(foe.vx * foe.facing * 0.07, -0.2, 0.4), y = -f * 0.08, legs = 0, sq = 1, roll = Math.sin(t * 1.3) * 0.1;
    // To shed its dust it opens like a book, shows you the eyes, and shivers.
    if (a) { const b = beat(a), shiver = a.phase === 'active' ? Math.sin(t * 60) * 0.14 : 0; lift = arc(b, lift, 1.35, 0.15) + shiver; hind = arc(b, hind, 1.1, -0.35) + shiver; pitch = arc(b, pitch, -1.05, -0.65); legs = arc(b, 0, -0.9, -0.4); y = arc(b, y, 0.15, 0.05) + strain(a, t); sq = arc(b, 1, 1.1, 0.95); }
    if (s === 'hurt') { lift = 1.4; hind = 1.2; pitch = -0.7; sq = 0.85; } if (s === 'stagger') { lift = -0.3 + f * 0.15; hind = -0.5; roll = Math.sin(t * 5) * 0.5; } if (s === 'dying') { const k = smooth(foe.time / 0.8); lift = lerp(1.4, 0.1, k) + Math.sin(foe.time * 20) * 0.3 * (1 - k); hind = lerp(1.2, 0.05, k); pitch = 0; legs = 0.4; }
    this.torso.position.y = 0.66 + y; this.torso.rotation.set(pitch, 0, roll); this.squash(sq); for (const w of this.wings) w.root.rotation.set(0, w.hind ? 0 : w.s * -0.15, w.s * (w.hind ? hind : lift)); this.legs.rotation.x = legs + 0.2 + this.sway * 0.5; this.feelers.rotation.x = -this.sway * 0.5 + Math.sin(t * 4) * 0.07;
  }
}
