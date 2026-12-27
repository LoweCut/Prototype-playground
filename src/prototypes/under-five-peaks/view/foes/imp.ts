/** Kiln imp: a boy-sized cinder who carries the pot of coals on his head, as told to, some centuries ago. */
import type * as THREE from 'three';
import type { Foe, Frame } from '../../types';
import { Biped, type Pose } from './biped';
import type { Lamp } from './model';
import { clamp, smooth, snap, type FoeKit } from './puppet';

export class Imp extends Biped {
  private readonly pot: THREE.Object3D; private readonly coals: THREE.Object3D; private readonly inHand: THREE.Object3D; private potY = 0; private tucked = 0;
  constructor(kit: FoeKit, elite: boolean) {
    const A = kit.art, soot = A.soot, red = elite ? '#d9a441' : '#7c2d28';
    super(kit, elite, 1.4, 'imp', { hip: 0.36, hipX: 0.12, shoulder: 0.3, shoulderX: 0.24, neck: 0.36, neckZ: 0.04, arm: 0.28, thigh: 0.17, shin: 0.19 }, {
      torso: (b) => { b.box({ from: 'base', at: [0, -0.05, 0.02], size: [0.44, 0.42, 0.4], taper: 0.76, patch: soot }).box({ at: [0, 0.12, 0.2], rot: [-0.14, 0, 0], size: [0.34, 0.38, 0.08], color: red, faces: elite ? {} : { front: A.apron } }).box({ at: [0, 0.28, 0], size: [0.42, 0.08, 0.38], color: red }); },
      head: (b) => {
        b.box({ at: [0, 0.18, 0.02], size: [0.56, 0.38, 0.48], taper: 0.9, patch: soot, faces: { front: A.impFace } });
        // Eyes are holes with the fire showing; the left one is burning low.
        for (const s of [1, -1]) b.box({ at: [s * 0.15, 0.22, 0.26], size: [0.13, s > 0 ? 0.07 : 0.13, 0.05], color: s > 0 ? '#e0702c' : '#ffb45a', glow: 1 }).box({ at: [s * 0.275, s > 0 ? 0.2 : 0.22, 0.13], size: [0.06, s > 0 ? 0.07 : 0.13, 0.13], color: s > 0 ? '#e0702c' : '#ffb45a', glow: 1 }).box({ at: [s * 0.36, 0.14, -0.04], rot: [0, 0, -s * 1.1], size: [0.2, 0.24, 0.08], taper: 0.3, color: '#4d4046' });
      },
      arm: (b) => { b.box({ from: 'top', at: [0, 0.05, 0], size: [0.13, 0.32, 0.14], patch: soot }); },
      fore: (b) => { b.box({ from: 'top', size: [0.12, 0.22, 0.13], patch: soot }).box({ at: [0, -0.29, 0], size: [0.24, 0.2, 0.24], color: '#241d22' }).box({ at: [0, -0.37, 0.02], size: [0.2, 0.07, 0.2], color: '#7a3a26' }); },
      thigh: (b) => { b.box({ from: 'top', at: [0, 0.03, 0], size: [0.17, 0.21, 0.19], patch: soot }); },
      shin: (b) => { b.box({ from: 'top', size: [0.13, 0.14, 0.14], patch: soot }).box({ at: [0, -0.15, 0.06], size: [0.22, 0.1, 0.34], color: '#241d22' }); },
    });
    this.pot = this.pivot(this.body, 0, 0.74, 0);
    const pot = this.add(this.pot, 'imp.pot', [0, 0, 0], (b) => { b.lathe({ sides: 7, patch: A.pot, color: elite ? '#b9c4d8' : '#ffffff', profile: [[0.24, 0], [0.42, 0.16], [0.43, 0.36], [0.36, 0.46]] }).lathe({ sides: 7, color: elite ? '#d9a441' : '#a87456', profile: [[0.36, 0.42], [0.45, 0.44], [0.45, 0.54], [0.36, 0.54]] }); for (const s of [1, -1]) b.box({ at: [s * 0.45, 0.3, 0], size: [0.14, 0.18, 0.1], color: '#5e3a2c' }); });
    this.coals = this.add(this.pot, 'imp.coals', [0, 0.5, 0], (b) => { b.lathe({ sides: 7, color: '#c8482a', glow: 1, profile: [[0.36, 0], [0, 0.05]] }); for (const [x, z, s, c] of [[0.14, 0.1, 0.2, '#ff8a3c'], [-0.12, 0.14, 0.17, '#ffb45a'], [-0.08, -0.12, 0.21, '#ff8a3c'], [0.13, -0.13, 0.15, '#3b2420'], [0.0, 0.02, 0.16, '#ffd27a']] as const) b.box({ at: [x, 0.07, z], rot: [x * 5, 0.4, z * 5], size: [s, s, s], color: c, glow: c === '#3b2420' ? 0 : 1 }); });
    this.inHand = this.add(this.grip, 'imp.ember', [0, 0.02, 0.04], (b) => { b.box({ rot: [0.5, 0.4, 0.2], size: [0.24, 0.24, 0.24], color: '#ff8a3c', glow: 1 }).box({ at: [0.02, 0.03, 0.02], rot: [0.9, 0, 0.3], size: [0.18, 0.18, 0.26], color: '#ffd27a', glow: 1 }); });
    this.pennant(this.torso, 0, 0.1, -0.2, 1.6); this.comesOff(pot, 0.2, 1); this.lie = 0.2;
    this.stands({ crouch: 0.35, lean: 0.12, rx: -2.55, rz: 0.55, rf: -0.45, lx: -2.55, lz: 0.55, lf: -0.45, hx: 0 }); this.gait = { leg: 0.9, bob: 0.08, arm: 0, lean: 0.12, length: 1.1, roll: 0.12 };
    this.strikes = { throw: [{ crouch: 0.6, stance: -0.5, lean: -0.4, twist: -1, rx: -2.9, rz: 0.7, rf: -0.7, lx: -1.6, lz: 0.2, lf: 0 }, { crouch: 0.5, stance: 0.7, dz: 0.2, lean: 0.55, twist: 0.7, rx: -0.9, rz: 0.1, rf: 0, lx: 0.8, lz: 0.5 }] };
    this.ready();
  }
  protected override act(foe: Foe, p: Pose): void {
    const a = foe.action; this.tucked = 0; this.potY = 0; this.inHand.visible = a?.anim === 'throw' && a.phase === 'windup';
    if (a?.anim === 'cast') {
      // Blink: the pot drops over him and he's gone; then up he comes elsewhere.
      this.tucked = a.phase === 'windup' ? smooth(a.k * 1.6 - 0.3) : a.phase === 'active' ? 1 : 1 - snap(a.k * 1.5);
      if (a.phase === 'windup') this.potY = Math.sin(clamp(a.k * 2.4) * Math.PI) * 0.35;
      p.rx = p.lx = -2.7; p.rf = p.lf = -0.2; p.crouch = 0.35 + this.tucked * 0.9;
    }
    const s = 1 - this.tucked * 0.96; this.hips.scale.set(s, s, s);
  }
  protected override live(foe: Foe, frame: Frame, lamp: Lamp): void {
    // The pot rides on the head, tilted by whatever the body does, a beat late.
    if (foe.state !== 'dying') {
      const p = this.p, up = this.hips.position.y + (0.36 + 0.38 * Math.cos(p.hx)) * Math.cos(p.lean), held = 1 - this.tucked; this.pot.position.set(-p.roll * 0.7, up * held + this.potY, this.hips.position.z + Math.sin(p.lean) * 0.36 * held);
      this.pot.rotation.set((p.lean * 0.4 + this.sway * 0.4) * held, 0, (p.roll * 1.4 + p.hz * 0.5 + Math.sin(frame.time * 3 + foe.id) * 0.03) * held);
    }
    const alive = foe.state === 'dying' ? clamp(1 - foe.time * 1.2) : 1, fl = frame.calm ? 0.5 : 0.5 + 0.5 * Math.sin(frame.time * 13 + foe.id * 2) * Math.sin(frame.time * 7.3); this.coals.scale.set(1, 1 + fl * 0.2, 1);
    if (alive > 0) lamp(foe.x, foe.y + 1.2 * this.size, 0.7, 3.6, '#ff8a3c', alive * (0.5 + fl * 0.08));
  }
}
