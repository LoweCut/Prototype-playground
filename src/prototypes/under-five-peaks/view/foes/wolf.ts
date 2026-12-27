/** A night guard who kept the armour after the garrison left: half a coat of plates, one shoulder, a sabre too long for him. */
import type * as THREE from 'three';
import type { Foe } from '../../types';
import { Biped, type Pose } from './biped';
import type { FoeKit } from './puppet';

export class Wolf extends Biped {
  private readonly tail: THREE.Object3D; private readonly skirt: THREE.Object3D;
  constructor(kit: FoeKit, elite: boolean) {
    const A = kit.art, fur = A.wolfFur, plates = elite ? A.lamellarE : A.lamellar, trim = elite ? '#d9a441' : '#b5382e';
    super(kit, elite, 2.1, 'wolf', { hip: 0.72, hipX: 0.17, shoulder: 0.52, shoulderX: 0.37, neck: 0.56, neckZ: 0.14, arm: 0.36, thigh: 0.36, shin: 0.36 }, {
      torso: (b) => {
        b.box({ from: 'base', size: [0.48, 0.64, 0.4], taper: [1.34, 1.2], lean: [0, 0.03], patch: A.guardCoat, faces: { front: plates, left: plates } });
        b.box({ at: [0, 0.02, 0], size: [0.52, 0.12, 0.44], color: trim }).box({ at: [0, 0.6, 0.0], size: [0.6, 0.2, 0.52], taper: 0.75, color: '#a9aaa2' });
        // One good pauldron, his left; the other strap hangs empty.
        b.box({ at: [0.42, 0.6, 0], rot: [0, 0, -0.35], size: [0.34, 0.1, 0.46], color: trim }).box({ at: [0.5, 0.47, 0], rot: [0, 0, -0.2], size: [0.2, 0.26, 0.42], patch: plates }).box({ at: [-0.3, 0.45, 0.24], rot: [0, 0, 0.5], size: [0.08, 0.34, 0.05], color: '#a8895a' });
      },
      head: (b) => {
        b.box({ at: [0, 0.24, 0.02], size: [0.5, 0.44, 0.46], taper: 0.84, patch: fur, faces: { left: A.wolfFace.left, right: A.wolfFace.right } });
        // Night eyes: what you see of him first.
        for (const s of [1, -1]) b.box({ at: [s * 0.247, 0.3, 0.14], size: [0.035, 0.08, 0.11], color: '#ffd24a', glow: 1 });
        b.box({ at: [0, 0.15, 0.42], rot: [0.1, 0, 0], size: [0.28, 0.22, 0.42], taper: [0.8, 0.94], color: '#8a9090' }).box({ at: [0, 0.03, 0.38], rot: [0.14, 0, 0], size: [0.24, 0.07, 0.36], color: '#464e58' }).box({ at: [0, 0.23, 0.62], size: [0.15, 0.11, 0.1], color: '#17131a' });
        for (const s of [1, -1]) b.box({ from: 'base', at: [s * 0.17, 0.4, -0.06], rot: [-0.15, 0, -s * (s > 0 ? 0.16 : 0.5)], size: [0.2, s > 0 ? 0.38 : 0.3, 0.12], taper: 0.15, color: '#464e58' });
        b.box({ at: [0, 0.06, -0.12], size: [0.6, 0.24, 0.36], taper: 0.8, color: '#a9aaa2' });
      },
      arm: (b) => { b.box({ from: 'top', at: [0, 0.08, 0], size: [0.22, 0.46, 0.24], taper: 1.05, color: '#4a4f5c' }); },
      fore: (b) => { b.box({ from: 'top', size: [0.19, 0.28, 0.2], color: '#6a4436' }).box({ at: [0, -0.37, 0], size: [0.24, 0.22, 0.25], patch: fur }); },
      thigh: (b) => { b.box({ from: 'top', at: [0, 0.05, 0], size: [0.26, 0.42, 0.3], color: '#333743' }); },
      shin: (b) => { b.box({ from: 'top', size: [0.17, 0.3, 0.18], color: '#a8895a' }).box({ at: [0, -0.3, 0.08], size: [0.24, 0.13, 0.4], patch: fur }); },
    });
    this.tail = this.add(this.torso, 'wolf.tail', [0, 0.02, -0.18], (b) => { b.box({ at: [0, -0.1, -0.16], rot: [-0.6, 0, 0], size: [0.18, 0.18, 0.4], color: '#667078' }).box({ at: [0, -0.3, -0.42], rot: [-0.75, 0, 0], size: [0.28, 0.28, 0.4], taper: 0.8, color: '#464e58' }).box({ at: [0, -0.46, -0.62], rot: [-0.8, 0, 0], size: [0.18, 0.18, 0.18], color: '#a9aaa2' }); });
    this.skirt = this.add(this.hips, 'wolf.skirt', [0, 0.02, 0], (b) => { b.box({ from: 'top', at: [0.2, 0, 0.12], rot: [-0.12, 0, 0.16], size: [0.26, 0.4, 0.32], patch: plates }).box({ from: 'top', at: [-0.14, 0, -0.14], rot: [0.14, 0, -0.1], size: [0.3, 0.46, 0.14], patch: A.guardCoat }); });
    const sabre = this.add(this.grip, 'sabre', [0, 0, 0], (b) => {
      b.box({ size: [0.1, 0.36, 0.1], color: '#4a3226' }).box({ at: [0, 0.2, 0], size: [0.2, 0.08, 0.26], color: '#a8895a' }).box({ at: [0, -0.24, -0.04], rot: [0.3, 0, 0], size: [0.07, 0.24, 0.07], color: trim });
      const at = [[0.24, 0.02, 0.17], [0.62, 0, 0.2], [1.0, 0.07, 0.24], [1.3, 0.2, 0.2], [1.5, 0.34, 0.05]] as const;
      for (let i = 0; i + 1 < at.length; i++) { const [y0, z0, w0] = at[i]!, [y1, z1, w1] = at[i + 1]!; for (const x of [-0.035, 0.035]) b.poly({ patch: A.plain('#8d9394', '#575c62', '#8d9394', 4, 4), points: [[x, y0, z0 - w0 / 2], [x, y0, z0 + w0 / 2], [x, y1, z1 + w1 / 2], [x, y1, z1 - w1 / 2]] }); b.poly({ color: '#f4f6ea', glow: 0.45, points: [[-0.035, y0, z0 + w0 / 2], [0.035, y0, z0 + w0 / 2], [0.035, y1, z1 + w1 / 2], [-0.035, y1, z1 + w1 / 2]] }); }
    });
    this.pennant(this.torso, -0.16, 0.3, -0.28, 1.55); this.comesOff(sabre, 0.06, 1.15); this.comesOff(this.skirt, 0.12, 0.7);
    this.stands({ crouch: 0.3, lean: 0.22, hx: 0.02, rx: -0.2, rf: -0.45, rz: 0.2, wx: 0.1, lx: -0.1, lf: -0.5, stance: 0.18 }); this.gait = { leg: 0.95, bob: 0.13, arm: 0.55, lean: 0.5, length: 3, roll: 0.05 }; this.lie = 0.28;
    this.strikes = {
      slashA: [{ crouch: 0.45, stance: -0.55, lean: -0.25, twist: -0.9, rx: -2.6, rz: 0.65, rf: -0.9, lx: -1.45, lf: 0, wx: 1.3, hx: 0.2 }, { crouch: 0.75, stance: 0.8, dz: 0.45, lean: 0.6, twist: 0.7, rx: -1.3, rz: -0.1, rf: 0, lx: 1.1, lz: 0.4, wx: 1.2, hx: -0.35 }],
      leap: [{ crouch: 1.2, stance: 0.4, lean: 0.8, rx: 1.1, rz: 0.5, lx: -0.5, lf: -0.3, lz: 0.1, hx: -0.5, wx: 0.3 }, { crouch: 0.4, stance: 1, lean: 0.6, rx: -2.5, rf: -0.5, lx: -1.4, lf: 0, hx: -0.4, wx: 0.9 }],
    };
    this.ready();
  }
  protected override act(foe: Foe, p: Pose): void {
    const run = Math.min(1, Math.abs(foe.vx) / 8); this.tail.rotation.set(run * 0.9 - this.sway * 0.8 + Math.sin(this.t * 2) * 0.08, Math.sin(this.t * 1.6) * 0.15, 0); this.skirt.rotation.x = -run * 0.35 - this.sway * 0.4 - p.lean * 0.1;
  }
}
