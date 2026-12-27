/** A duelist with nobody left to duel: upright, thin, sashed, always a little too courteous before the second cut. */
import type * as THREE from 'three';
import type { Foe } from '../../types';
import type { Build } from '../kit';
import { Biped, type Pose } from './biped';
import type { FoeKit } from './puppet';

export class Mantis extends Biped {
  private readonly tail: THREE.Object3D; private readonly sash: THREE.Object3D; private readonly feelers: THREE.Object3D;
  constructor(kit: FoeKit, elite: boolean) {
    const A = kit.art, skin = elite ? A.mantisSkinE : A.mantisSkin, dark = elite ? '#775f5c' : '#566239', base = elite ? '#a58f86' : '#7d8a55', red = elite ? '#d9a441' : '#b5382e';
    const blade = (b: Build) => {
      b.box({ from: 'top', at: [0, 0.04, 0], size: [0.17, 0.3, 0.2], patch: skin });
      // The scythe folds down and forward from the wrist, toothed on the inside.
      b.box({ from: 'top', at: [0, -0.2, 0.03], rot: [-0.12, 0, 0], size: [0.13, 0.84, 0.3], taper: [1, 1], color: dark, faces: { left: A.scythe, right: A.scythe, front: '#dfe0b8' } }).box({ from: 'top', at: [0, -0.98, 0.08], rot: [-0.7, 0, 0], size: [0.1, 0.42, 0.2], taper: [1, 1], color: '#dfe0b8' });
      for (const y of [-0.42, -0.62, -0.82]) b.box({ at: [0, y, 0.24 - y * 0.02], rot: [0.5, 0, 0], size: [0.07, 0.08, 0.16], color: '#dfe0b8' });
    };
    super(kit, elite, 2.6, 'mantis', { hip: 1.02, hipX: 0.13, shoulder: 0.72, shoulderX: 0.25, shoulderZ: 0.08, neck: 0.92, neckZ: 0.08, arm: 0.46, thigh: 0.5, shin: 0.54 }, {
      torso: (b) => {
        b.box({ from: 'base', at: [0, -0.06, 0], size: [0.4, 0.62, 0.36], taper: [1.14, 1], patch: elite ? A.robeE : A.robe }).box({ from: 'base', at: [0, 0.54, 0], rot: [0.05, 0, 0], size: [0.24, 0.42, 0.22], taper: 0.75, patch: skin });
        b.box({ at: [0.18, 0.55, 0], rot: [0, 0, 0.35], size: [0.3, 0.12, 0.42], color: elite ? '#33303c' : '#c0b498' }).box({ at: [-0.18, 0.55, 0], rot: [0, 0, -0.35], size: [0.3, 0.12, 0.42], color: elite ? '#33303c' : '#c0b498' });
      },
      head: (b) => {
        b.box({ at: [0, 0.12, 0.06], rot: [0.25, 0, 0], size: [0.22, 0.36, 0.3], taper: [2.5, 1.25], patch: skin, faces: { left: A.mantisFace.left, right: A.mantisFace.right } });
        for (const s of [1, -1]) b.box({ at: [s * 0.26, s > 0 ? 0.25 : 0.22, 0.12], rot: [0.2, 0, -s * 0.5], size: [0.16, 0.26, 0.25], taper: 0.8, color: '#d6c06a' }).box({ at: [s * 0.33, 0.21, 0.2], rot: [0.2, 0, -s * 0.5], size: [0.07, 0.1, 0.1], color: '#1c1a16' });
      },
      arm: (b) => { b.box({ from: 'top', at: [0, 0.06, 0], size: [0.16, 0.54, 0.2], taper: 1.2, patch: skin }); },
      fore: blade,
      thigh: (b) => { b.box({ from: 'top', at: [0, 0.04, 0], size: [0.14, 0.56, 0.16], taper: 1.35, patch: skin }); },
      shin: (b) => { b.box({ from: 'top', size: [0.12, 0.52, 0.13], color: dark }).box({ at: [0, -0.49, 0.1], size: [0.15, 0.1, 0.38], color: base }); },
    });
    this.tail = this.add(this.hips, 'mantis.tail', [0, 0.06, -0.08], (b) => {
      b.box({ at: [0, -0.14, -0.36], rot: [-0.42, 0, 0], size: [0.38, 0.32, 0.72], taper: 0.9, patch: skin }).box({ at: [0, -0.34, -0.84], rot: [-0.3, 0, 0], size: [0.27, 0.22, 0.42], color: base }).box({ at: [0, 0.04, -0.52], rot: [-0.42, 0, 0], size: [0.32, 0.08, 1.1], color: elite ? '#33303c' : '#97a268' });
      // Hind pair of legs, only for balance.
      for (const s of [1, -1]) b.tube({ points: [[s * 0.12, -0.2, -0.3], [s * 0.42, -0.1, -0.62], [s * 0.46, -1.06, -0.86]], radii: [0.07, 0.065, 0.045], color: dark });
    });
    this.sash = this.add(this.torso, 'mantis.sash', [0, 0.12, -0.18], (b) => { b.box({ at: [0, 0.02, -0.03], size: [0.22, 0.18, 0.14], color: red }).box({ from: 'top', at: [0.07, 0, -0.08], rot: [0.55, 0, 0.16], size: [0.18, 0.72, 0.06], taper: 0.7, color: red }).box({ from: 'top', at: [-0.08, 0, -0.08], rot: [0.85, 0, -0.14], size: [0.16, 0.52, 0.06], taper: 0.7, color: elite ? '#8f6426' : '#7c2d28' }); });
    this.feelers = this.add(this.head, 'mantis.feelers', [0, 0.3, 0.1], (b) => { b.tube({ points: [[0.08, 0, 0], [0.18, 0.4, 0.04], [0.26, 0.66, -0.26]], radii: [0.04, 0.036, 0.03], color: dark }).tube({ points: [[-0.08, 0, 0], [-0.2, 0.34, 0.1], [-0.34, 0.4, -0.18]], radii: [0.04, 0.036, 0.03], color: dark }); });
    this.pennant(this.torso, 0, 0.3, -0.2, 1.65); this.comesOff(this.sash, 0.06, 0.8); this.lie = 0.2;
    this.stands({ crouch: 0.2, stance: 0.22, lean: 0.12, hx: 0.05, rx: -1.0, rz: 0.12, rf: -1.75, lx: -0.8, lz: 0.12, lf: -1.9 }); this.gait = { leg: 0.7, bob: 0.03, arm: 0.12, lean: 0.12, length: 2.8, roll: 0.02 };
    this.strikes = {
      // Blades crossed before the face, one knee up: a shut gate.
      guard: [{ crouch: 0.75, stance: 0.3, lean: 0.05, twist: 0, rx: -1.75, rz: -0.45, rf: -1.1, lx: -1.75, lz: -0.45, lf: -1.1, hx: 0.25 }, { crouch: 0.8, stance: 0.3, lean: 0.05, rx: -1.8, rz: -0.5, rf: -1.05, lx: -1.8, lz: -0.5, lf: -1.05, hx: 0.25 }],
      slashA: [{ crouch: 0.45, stance: -0.55, lean: -0.25, twist: -0.6, rx: -2.9, rz: 0.4, rf: -0.2, lx: -1.2, lf: -1.7, hx: 0.1 }, { crouch: 0.6, stance: 0.8, dz: 0.45, lean: 0.55, twist: 0.6, rx: -0.9, rf: 0, lx: 0.6, lz: 0.5, lf: -1.3, hx: -0.3 }],
      slashB: [{ crouch: 0.5, stance: 0.8, dz: 0.2, lean: 0.1, twist: 0.9, rx: 0.6, rz: 0.4, rf: -0.5, lx: -2.9, lz: 0.5, lf: -0.2 }, { crouch: 0.7, stance: -0.8, dz: 0.55, lean: 0.55, twist: -0.8, rx: 0.7, rz: 0.6, rf: -0.6, lx: -1.0, lz: 0, lf: 0, hx: -0.3 }],
    };
    this.ready();
  }
  protected override act(foe: Foe, p: Pose): void {
    // Sways like something pretending to be a leaf.
    const still = foe.action ? 0 : 1, sway = Math.sin(this.t * 1.5) * 0.09 * still; p.roll += sway; p.hz -= sway * 1.6;
    this.tail.rotation.x = -p.lean * 0.15 + Math.sin(this.t * 1.5 + 1) * 0.06; this.sash.rotation.set(-this.sway * 1.2 + Math.min(0.9, Math.abs(foe.vx) * 0.12) + Math.sin(this.t * 4) * 0.06, 0, Math.sin(this.t * 2.2) * 0.12); this.feelers.rotation.set(-this.sway * 0.6 + Math.sin(this.t * 6.1) * 0.05, 0, Math.sin(this.t * 2.7) * 0.12);
  }
}
