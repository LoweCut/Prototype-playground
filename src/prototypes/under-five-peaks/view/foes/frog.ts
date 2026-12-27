/** The slime of this world: a fat frog with somebody's lamp oil in its belly and a lotus leaf against the weather. */
import type * as THREE from 'three';
import type { Foe, Frame } from '../../types';
import type { Lamp } from './model';
import { arc, beat, clamp, lerp, Puppet, smooth, strain, type FoeKit } from './puppet';

export class Frog extends Puppet {
  private readonly torso: THREE.Group; private readonly hat: THREE.Object3D; private readonly lids: THREE.Object3D; private readonly tongue: THREE.Object3D;
  private readonly hind: { thigh: THREE.Group; shin: THREE.Group }[] = []; private readonly front: THREE.Object3D[] = [];
  constructor(kit: FoeKit, elite: boolean) {
    super(kit, elite, 1.1); const A = kit.art, dark = '#59683f';
    this.torso = this.pivot(this.body, 0, 0.3, 0);
    this.add(this.torso, 'frog.body', [0, 0, 0], (b) => {
      // Glass-thin belly, lit by the oil: the widest thing about him.
      b.lathe({ at: [0, -0.2, 0.04], sides: 8, squash: 0.94, patch: A.oilBelly, glow: 0.85, profile: [[0.3, 0], [0.56, 0.12], [0.6, 0.3], [0.52, 0.42]] });
      b.box({ at: [0, 0.32, -0.02], size: [1.02, 0.34, 0.94], taper: [0.82, 0.8], patch: A.frogSkin }).box({ at: [0, 0.27, 0.4], rot: [-0.1, 0, 0], size: [0.96, 0.24, 0.28], taper: [0.86, 0.8], patch: A.frogSkin, faces: { front: A.frogMouth, left: '#8d9560', right: '#8d9560' } });
      b.box({ at: [0, 0.13, 0.42], size: [0.88, 0.07, 0.24], color: '#2b2a22' }).box({ at: [0, 0.06, 0.4], size: [0.9, 0.09, 0.28], color: '#a3a36c' });
      // One eye is bigger. Both look somewhere past you.
      for (const s of [1, -1]) { const e = s > 0 ? 0.3 : 0.25; b.box({ at: [s * 0.34, 0.55, 0.22], rot: [0, s * 0.35, s * -0.1], size: [e, e, e], patch: A.frogSkin, faces: { front: A.frogEye, left: A.frogEye, right: A.frogEye } }); }
      b.box({ at: [0, 0.18, -0.46], size: [0.7, 0.3, 0.12], color: dark });
    });
    this.lids = this.add(this.torso, 'frog.lids', [0, 0, 0], (b) => { for (const s of [1, -1]) { const e = (s > 0 ? 0.3 : 0.25) + 0.03; b.box({ at: [s * 0.34, 0.56, 0.22], rot: [0, s * 0.35, s * -0.1], size: [e, e * 0.8, e], color: '#8d9560' }); } });
    this.tongue = this.add(this.torso, 'frog.tongue', [0, 0.14, 0.42], (b) => { b.box({ at: [0, 0, 0.5], size: [0.16, 0.09, 1], color: '#b0545a' }).box({ at: [0, 0.02, 1.02], size: [0.26, 0.17, 0.2], color: '#c86a68' }); });
    this.hat = this.add(this.torso, 'frog.hat', [0.02, 0.68, -0.04], (b) => {
      // A leaf with a bite out of it, dished, stalk up.
      const n = 9, r = [0.72, 0.68, 0.76, 0.7, 0.74, 0.66, 0.4, 0.72, 0.7], y = [-0.1, -0.02, -0.14, -0.06, -0.12, 0, -0.02, -0.12, -0.04], at = (i: number): [number, number, number] => { const a = ((i % n) / n) * Math.PI * 2; return [Math.sin(a) * r[i % n]!, y[i % n]!, Math.cos(a) * r[i % n]!]; };
      for (let i = 0; i < n; i++) { const p = at(i), q = at(i + 1); b.poly({ color: elite ? (i % 2 ? '#a8505a' : '#bb646a') : i % 2 ? '#5d7a4a' : '#6b8a52', points: [p, q, [0, 0.12, 0]] }).poly({ color: elite ? '#7c2d38' : '#46603c', points: [q, p, [p[0] * 0.9, p[1] - 0.09, p[2] * 0.9], [q[0] * 0.9, q[1] - 0.09, q[2] * 0.9]] }); }
      b.tube({ points: [[0, 0.1, 0], [0.03, 0.26, -0.03], [0.14, 0.38, -0.06]], radii: [0.06, 0.05, 0.05], color: '#86995c' });
    });
    for (const s of [-1, 1]) {
      const thigh = this.pivot(this.body, s * 0.44, 0.26, -0.18), shin = this.pivot(thigh, s * 0.04, 0, 0.36);
      this.add(thigh, 'frog.thigh', [0, 0, 0], (b) => { b.box({ at: [0, 0, 0.14], size: [0.26, 0.3, 0.56], taper: 0.85, patch: A.frogSkin }); });
      this.add(shin, 'frog.shin', [0, 0, 0], (b) => { b.box({ at: [0, -0.02, -0.18], size: [0.17, 0.17, 0.46], color: dark }).box({ at: [0, -0.18, -0.12], size: [0.16, 0.24, 0.16], color: dark }).box({ at: [0, -0.23, 0.08], size: [0.34, 0.08, 0.5], color: '#8d9560' }); }); this.hind.push({ thigh, shin });
      this.front.push(this.add(this.torso, 'frog.front', [s * 0.36, 0, 0.36], (b) => { b.box({ from: 'top', at: [0, 0.06, 0], size: [0.16, 0.3, 0.17], color: dark }).box({ at: [0, -0.27, 0.07], size: [0.28, 0.08, 0.28], color: '#8d9560' }); }));
    }
    this.pennant(this.torso, 0.1, 0.3, -0.46, 1.35); this.comesOff(this.hat, 0.12, 1.1); this.lie = 0.42; this.ready();
  }
  protected override pose(foe: Foe): void {
    const t = this.t, a = foe.action; let sq = 1 + Math.sin(t * 2.6) * 0.035, tilt = Math.sin(t * 1.1) * 0.03, legs = 0, mouth = 0;
    if (!foe.grounded && foe.state !== 'dying') { const v = clamp(foe.vy / 14, -1, 1); sq = 1 + Math.abs(v) * 0.2; tilt = -v * 0.45; legs = v > 0 ? 1 : 0.45; }
    if (a) {
      const b = beat(a), leap = a.anim === 'leap' || a.anim === 'dive' || a.anim === 'charge' || a.anim === 'slam';
      sq = arc(b, sq, leap ? 0.58 : 0.8, leap ? 1.3 : 0.95) + strain(a, t); tilt = arc(b, tilt, leap ? 0.1 : -0.35, leap ? -0.35 : 0.2);
      if (leap) legs = Math.max(legs, arc(b, 0, 0, 1)); else mouth = a.phase === 'active' ? 1 - a.k * 0.5 : 0;
    }
    if (foe.state === 'hurt') { sq = 0.72; tilt = -0.4; }
    if (foe.state === 'stagger') { sq = 0.8; tilt = 0.15; }
    this.torso.rotation.z = foe.state === 'stagger' ? Math.sin(t * 5) * 0.16 : 0;
    if (foe.state === 'dying') { legs = 0.6 + Math.sin(foe.time * 24) * Math.max(0, 0.5 - foe.time * 0.6); sq = lerp(1.2, 0.86, smooth(foe.time / 0.5)); tilt = 0; }
    this.squash(sq); this.torso.rotation.x = tilt;
    for (const h of this.hind) { h.thigh.rotation.x = legs * 1.9; h.shin.rotation.x = legs * 1.5; }
    this.front.forEach((f, i) => { f.rotation.x = legs * (i ? -0.9 : -0.6) - tilt; });
    this.lids.visible = foe.state === 'dying' || foe.state === 'hurt' || (t * 0.37 + this.salt) % 1 > 0.96; this.tongue.visible = mouth > 0; this.tongue.scale.z = Math.max(0.01, mouth * (a ? Math.max(0.6, a.reach / this.size - 0.4) : 1));
    if (foe.state !== 'dying') this.hat.rotation.set(-this.sway * 0.35 - tilt * 0.5, 0, 0.12 + Math.sin(t * 1.3) * 0.03);
  }
  protected override live(foe: Foe, _frame: Frame, lamp: Lamp): void { const k = foe.state === 'dying' ? clamp(1 - foe.time / 1.4) : 1; if (k > 0) lamp(foe.x, foe.y + 0.4 * this.size, 0.8, 2.6 * this.size, '#ffb45a', 0.4 * k); }
}
