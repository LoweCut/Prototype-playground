/** The low ones: a spider wearing an opera mask on its back, its brood, and the worm that ate a temple roof. */
import type * as THREE from 'three';
import type { Foe, Frame } from '../../types';
import { arc, beat, clamp, Puppet, smooth, strain, type FoeKit } from './puppet';

export class Spider extends Puppet {
  private readonly core: THREE.Group; private readonly rear: THREE.Group; private readonly mask: THREE.Group; private readonly legs: { g: THREE.Group; s: 1 | -1; i: number }[] = [];
  constructor(kit: FoeKit, elite: boolean) {
    super(kit, elite, 1.1); const A = kit.art, skin = elite ? A.chitinE : A.chitin, dark = elite ? '#2b2018' : '#241c2a';
    this.core = this.pivot(this.body, 0, 0.46, 0); this.rear = this.pivot(this.core, 0, 0.06, -0.18);
    this.add(this.core, 'spider.body', [0, 0, 0], (b) => { b.box({ at: [0, 0, 0.16], size: [0.5, 0.32, 0.5], taper: 0.82, patch: skin, faces: { front: A.spiderFace } }); for (const s of [1, -1]) b.box({ from: 'top', at: [s * 0.11, -0.06, 0.42], rot: [-0.3, 0, s * 0.15], size: [0.13, 0.28, 0.12], taper: 1.2, color: '#cfc0a0' }).box({ at: [s * 0.24, 0.06, 0.32], size: [0.05, s > 0 ? 0.13 : 0.1, 0.13], color: '#d86a4a', glow: 0.7 }); });
    this.add(this.rear, 'spider.rear', [0, 0, 0], (b) => { b.lathe({ at: [0, -0.24, -0.34], sides: 7, squash: 1.1, patch: skin, profile: [[0.18, 0], [0.46, 0.18], [0.46, 0.44], [0.24, 0.6]] }).box({ at: [0, -0.1, -0.82], size: [0.16, 0.14, 0.16], color: dark }); });
    // The mask turns to keep an eye on the audience whichever way the rest is going.
    this.mask = this.pivot(this.rear, 0, 0.4, -0.3);
    const mask = this.add(this.mask, 'spider.mask', [0, 0, 0], (b) => {
      const M = elite ? A.operaE : A.opera, at = (x: number, y: number): [number, number, number] => [x * 0.86, y * 0.94, 0.3 - x * x * 0.9 - y * y * 0.25], X = [-0.45, -0.15, 0.15, 0.45], Y = [-0.42, 0.02, 0.46], u = (x: number) => M.u0 + (M.u1 - M.u0) * (x / 0.9 + 0.5), v = (y: number) => M.v0 + ((M.v1 - M.v0) * (y + 0.42)) / 0.88;
      for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) b.poly({ patch: { ...M, u0: u(X[i]!), u1: u(X[i + 1]!), v0: v(Y[j]!), v1: v(Y[j + 1]!) }, points: [at(X[i]!, Y[j]!), at(X[i + 1]!, Y[j]!), at(X[i + 1]!, Y[j + 1]!), at(X[i]!, Y[j + 1]!)] });
      b.box({ at: [0, 0.02, 0.05], size: [0.62, 0.66, 0.2], color: '#6e2420' }).box({ at: [0, -0.02, 0.31], size: [0.1, 0.2, 0.09], color: elite ? '#e0d6bc' : '#c8bda6' }); for (const s of [1, -1]) b.box({ at: [s * 0.4, 0.3, 0.02], rot: [0, 0, s * -0.4], size: [0.16, 0.24, 0.08], color: '#a8322c' });
    });
    for (const s of [-1, 1] as const) for (let i = 0; i < 4; i++) {
      const g = this.pivot(this.core, s * 0.2, 0, 0.3 - i * 0.16), out = [0.75, 0.25, -0.35, -0.9][i]!, long = [1.05, 0.9, 0.9, 1.1][i]!;
      this.add(g, `spider.leg${s}${i}`, [0, 0, 0], (b) => { const x = Math.cos(out) * s * long, z = Math.sin(out) * long; b.tube({ sides: 3, points: [[0, 0, 0], [x * 0.42, 0.44, z * 0.42], [x * 0.78, 0.06, z * 0.8], [x * 0.94, -0.44, z * 0.96]], radii: [0.08, 0.085, 0.06, 0.035], colors: [elite ? '#4c3a28' : '#54435a', dark, elite ? '#d9a441' : '#7d5a4a'], color: dark }); }); this.legs.push({ g, s, i });
    }
    this.pennant(this.rear, 0, 0.3, -0.6, 1.1); this.comesOff(mask, 0.12, 1.1); this.lie = 0.3; this.ready();
  }
  protected override pose(foe: Foe): void {
    const t = this.t, a = foe.action, s = foe.state, going = clamp(Math.hypot(foe.vx, foe.vy) / 3), w = t * 11;
    let y = 0.46 + Math.sin(t * 2.2) * 0.03, pitch = 0, rear = Math.sin(t * 1.4) * 0.05, curl = 0, front = 0, nod = Math.sin(t * 0.9) * 0.14, sq = 1;
    if (a) {
      const b = beat(a), spit = a.anim === 'shoot' || a.anim === 'cast' || a.anim === 'throw';
      if (spit) { rear = arc(b, rear, 1.0, 1.3); pitch = arc(b, 0, 0.25, 0.1); y = arc(b, y, 0.34, 0.5); } else { pitch = arc(b, 0, -0.5, 0.35); front = arc(b, 0, 1.7, -0.5); y = arc(b, y, 0.72, 0.55); rear = arc(b, rear, -0.1, 0.2); sq = arc(b, 1, 1.12, 1.12); }
      nod = arc(b, nod, 0.5, -0.4); y += strain(a, t);
    }
    if (s === 'hurt') { y = 0.3; pitch = -0.3; sq = 0.8; curl = 0.35; nod = 0.5; } if (s === 'stagger') { y = 0.24; nod = Math.sin(t * 5) * 0.5; curl = -0.25; } if (s === 'dying') { curl = smooth(foe.time / 0.7) * 1.05; pitch = -0.2; }
    this.squash(sq); this.core.position.y = y; this.core.rotation.x = pitch; this.rear.rotation.x = rear;
    for (const l of this.legs) {
      const ph = w * 1.6 + (l.i % 2 === (l.s > 0 ? 0 : 1) ? 0 : Math.PI), lift = Math.max(0, Math.sin(ph)) * 0.45 * going, swing = Math.cos(ph) * 0.35 * going, fr = l.i === 0 ? front : l.i === 1 ? front * 0.5 : 0;
      l.g.rotation.set(-fr, l.s * swing, l.s * (lift + (0.46 - y) * 0.6 - curl + fr * 0.2)); l.g.scale.setScalar(1 - Math.max(0, curl) * 0.18);
    }
    if (s !== 'dying') this.mask.rotation.set(clamp(-pitch - rear * 0.6 - 0.12, -0.7, 0.2), 0, nod);
  }
  protected override live(foe: Foe): void { if (foe.state !== 'dying') this.mask.rotation.y = -this.turn.rotation.y * 0.62; }
}

export class Spiderling extends Puppet {
  private readonly core: THREE.Group; private readonly sets: THREE.Object3D[] = [];
  constructor(kit: FoeKit, elite: boolean) {
    super(kit, elite, 0.5); const A = kit.art, shell = elite ? '#d9a441' : '#d8cfbc';
    this.core = this.pivot(this.body, 0, 0.22, 0);
    // Half an eggshell for a hat, still on.
    this.add(this.core, 'spiderling.body', [0, 0, 0], (b) => {
      b.box({ at: [0, 0.04, 0], size: [0.38, 0.32, 0.4], taper: 0.85, patch: elite ? A.chitinE : A.chitin }).box({ at: [0.05, 0.05, 0.2], size: [0.11, 0.13, 0.05], color: '#d86a4a', glow: 0.8 }).box({ at: [-0.11, 0.07, 0.2], size: [0.08, 0.09, 0.05], color: '#d86a4a', glow: 0.8 });
      for (const s of [1, -1]) b.box({ at: [s * 0.185, 0.06, 0.1], size: [0.05, 0.11, 0.12], color: '#d86a4a', glow: 0.8 });
      b.lathe({ at: [0, 0.16, -0.03], rot: [-0.2, 0, 0.16], sides: 6, color: shell, profile: [[0.27, 0], [0.24, 0.13], [0.08, 0.22]] }).box({ at: [0.16, 0.17, 0.14], rot: [0, 0.6, 0.5], size: [0.13, 0.12, 0.05], color: shell });
    });
    for (const k of [0, 1]) this.sets.push(this.add(this.core, `spiderling.legs${k}`, [0, 0, 0], (b) => { for (let i = 0; i < 3; i++) { const s = (i + k) % 2 ? 1 : -1, o = [0.75, 0, -0.75][i]!, x = Math.cos(o) * s * 0.44, z = Math.sin(o) * 0.44; b.tube({ sides: 3, points: [[x * 0.3, 0, z * 0.3], [x * 0.7, 0.16, z * 0.7], [x, -0.22, z]], radii: [0.05, 0.05, 0.03], color: '#54435a' }); } }));
    this.lie = 0.14; this.ready();
  }
  protected override pose(foe: Foe): void {
    const t = this.t, a = foe.action, go = clamp(Math.hypot(foe.vx, foe.vy) / 2), ph = t * 26, y = 0.22 + Math.abs(Math.sin(ph)) * 0.05 * go; let sq = 1 + Math.sin(t * 4) * 0.04, tilt = 0;
    if (a) { const b = beat(a); sq = arc(b, sq, 0.6, 1.3); tilt = arc(b, 0, -0.4, 0.4); }
    if (foe.state === 'hurt') sq = 0.65; if (foe.state === 'stagger') tilt = Math.sin(t * 6) * 0.3;
    this.squash(sq); this.core.position.y = y; this.core.rotation.x = tilt; this.sets.forEach((l, i) => { const p = ph + i * Math.PI; l.rotation.set(Math.cos(p) * 0.3 * go, 0, foe.state === 'dying' ? 0.6 : Math.sin(p) * 0.28 * go + Math.sin(t * 2 + i) * 0.04); });
  }
}

const SEGMENTS = 7, GAP = 0.66;
export class Worm extends Puppet {
  private readonly links: THREE.Object3D[] = []; private readonly head: THREE.Group; private readonly halves: THREE.Object3D[] = []; private open = 0; private rise = 0;
  constructor(kit: FoeKit, elite: boolean) {
    super(kit, elite, 1.3); const A = kit.art, tiles = elite ? A.roofTilesE : A.roofTiles, ridge = elite ? '#d9a441' : '#5f3a28';
    this.shatters = true; this.tilt.visible = false; this.head = this.pivot(this.root, 0, 0, 0); this.head.scale.setScalar(this.size);
    // Body parts are built along +X, belly down, and placed in the world: the worm has no fixed facing.
    const skull = this.add(this.head, 'worm.head', [0, 0, 0], (b) => {
      b.box({ at: [-0.1, 0, 0], size: [0.72, 1.0, 1.06], patch: A.wormSkin }).box({ at: [-0.14, 0.5, 0], rot: [0, 0, 0.1], size: [0.9, 0.2, 1.24], patch: tiles }).box({ at: [-0.12, 0.64, 0], rot: [0, 0, 0.14], size: [0.8, 0.16, 0.24], color: ridge });
      // What the face is for.
      b.box({ at: [0.27, 0, 0], size: [0.05, 0.86, 0.9], color: '#3a1518' }).box({ at: [0.3, 0, 0], size: [0.04, 0.5, 0.5], color: '#c8482a', glow: 0.75 }); for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; b.box({ at: [0.38, Math.sin(a) * 0.34, Math.cos(a) * 0.36], rot: [0, 0, -Math.sin(a) * 0.5], size: [0.2, 0.13, 0.13], color: '#ddd3b0' }); }
    });
    for (const s of [1, -1] as const) this.halves.push(this.add(this.head, `worm.mask${s}`, [0.3, 0, s * 0.5], (b) => {
      // Half a stone face, worn smooth, asleep; hinged at the cheek. s = 1 is nearest the camera.
      const M = s > 0 ? A.maskHalfL : A.maskHalfR; b.box({ at: [0.14, 0.02, -s * 0.25], size: [0.2, 1.12, 0.5], color: '#a7a08c', faces: { left: M, top: '#c4bda6', bottom: '#6f6a5c' } });
      b.box({ at: [0.02, -0.08, s * 0.08], size: [0.26, 0.74, 0.2], color: '#8c8672' }).box({ at: [0.28, -0.02, -s * 0.44], size: [0.14, 0.3, 0.12], color: '#c4bda6' });
      for (const [y, z] of [[0.6, 0.12], [0.6, 0.36], [0.74, 0.4]] as const) b.box({ at: [0.1, y, -s * z], size: [0.22, 0.17, 0.2], color: elite ? '#d9a441' : '#6f6a5c' });
    }));
    for (let i = 0; i < SEGMENTS; i++) {
      const k = 1 - (i / SEGMENTS) * 0.5, link = this.add(this.root, `worm.link${i}`, [0, 0, 0], (b) => {
        b.box({ at: [0, -0.06 * k, 0], size: [0.62, 0.86 * k, 0.94 * k], patch: A.wormSkin }).box({ at: [-0.06, 0.38 * k, 0], rot: [0, 0, 0.16], size: [0.8, 0.2, 1.12 * k], patch: tiles }).box({ at: [-0.05, 0.54 * k, 0], rot: [0, 0, 0.18], size: [0.74, 0.14, 0.2], color: ridge });
        for (const s of [1, -1]) b.box({ at: [-0.04, 0.1 * k, s * 0.5 * k], rot: [s * -0.35, 0, 0], size: [0.72, 0.42 * k, 0.12], patch: tiles }).box({ at: [0.04, -0.42 * k, s * 0.36 * k], size: [0.16, 0.24, 0.13], color: '#94704a' });
        if (i === SEGMENTS - 1) b.box({ at: [-0.5, 0.05, 0], rot: [0, 0, Math.PI / 2 - 0.25], size: [0.22, 0.56, 0.22], taper: 0.2, color: ridge });
        if (elite && i % 2 === 0) b.box({ at: [0, 0.74 * k, 0], size: [0.12, 0.34, 0.12], taper: 0.3, color: '#b5382e' });
      }); link.scale.setScalar(this.size); this.links.push(link); this.comesOff(link, 0.36, 0.55 + (i % 3) * 0.12);
    }
    for (const h of this.halves) this.comesOff(h, 0.2, 0.8); this.comesOff(skull, 0.45, 0.6); this.ready();
  }
  protected override pose(foe: Foe): void {
    const a = foe.action; let want = Math.max(0, Math.sin(this.t * 1.7)) * 0.07; this.rise = 0; if (a) { const b = beat(a); this.rise = arc(b, 0, 1, 0.15); want = arc(b, want, 0.75, a.phase === 'active' && a.k > 0.55 ? 0.1 : 1) + strain(a, this.t) * 2; } if (foe.state === 'stagger' || foe.state === 'hurt') want = 0.5 + Math.sin(this.t * 7) * 0.15; this.open = want;
  }
  private place(o: THREE.Object3D, x: number, y: number, dir: number, yaw: number): void { o.position.set(x, y, 0); o.rotation.set(Math.cos(dir) < -0.05 ? Math.PI : 0, yaw, dir, 'ZYX'); }
  protected override live(foe: Foe, frame: Frame): void {
    if (foe.state === 'dying') return; this.halves[0]!.rotation.set(0, -this.open * 1.55, 0); this.halves[1]!.rotation.set(0, this.open * 1.55, 0);
    const mid = (this.tall * this.size) / 2, heading = foe.angle, t = foe.bound > 0 || foe.state === 'bound' ? 0 : frame.time;
    this.place(this.head, 0, mid + this.rise * 0.55 * this.size + (foe.state === 'stagger' ? Math.sin(t * 9) * 0.12 : 0), heading + this.rise * (Math.cos(heading) < -0.05 ? -0.6 : 0.6), -0.75);
    // Links sit at even distances along the path the head took.
    const trail = foe.trail, end = trail.length - 1; let px = foe.x, py = foe.y, i = 0, need = 0.68 * this.size, lastX = foe.x, lastY = foe.y, back = heading + Math.PI;
    if (end > 0) back = Math.atan2(trail[end]!.y - trail[end - 1]!.y, trail[end]!.x - trail[end - 1]!.x);
    for (let n = 0; n < SEGMENTS; n++) {
      for (;;) { const q = trail[i]; if (!q) { px += Math.cos(back) * need; py += Math.sin(back) * need; break; } const d = Math.hypot(q.x - px, q.y - py); if (d >= need) { px += ((q.x - px) / d) * need; py += ((q.y - py) / d) * need; break; } need -= d; px = q.x; py = q.y; i++; }
      this.place(this.links[n]!, px - foe.x, py - foe.y + mid + Math.sin(t * 6 - n * 0.9) * 0.03, Math.atan2(lastY - py, lastX - px), -0.42); lastX = px; lastY = py; need = GAP * this.size * (1 - n * 0.045);
    }
  }
}
