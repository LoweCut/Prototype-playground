/** The two rats: a bandit in a stolen vest with a kitchen cleaver, and an archer under a hat meant for someone bigger. */
import type * as THREE from 'three';
import type { Foe } from '../../types';
import type { Build } from '../kit';
import { Biped, type Frame2, type Limbs, type Pose } from './biped';
import type { FoeKit } from './puppet';

const FRAME: Frame2 = { hip: 0.5, hipX: 0.15, shoulder: 0.42, shoulderX: 0.31, neck: 0.5, neckZ: 0.08, arm: 0.3, thigh: 0.24, shin: 0.26 };

function limbs(kit: FoeKit, archer: boolean, elite: boolean): Limbs {
  const A = kit.art, fur = archer ? A.ratFur2 : A.ratFur, coat = archer ? '#8a7152' : '#74645a', dark = archer ? '#66523b' : '#564840', sleeve = archer ? '#a37c4a' : elite ? '#4a4468' : '#8a3a30', face = archer ? A.archFace : A.ratFace;
  const ear = (b: Build, s: number, z: number) => b.box({ at: [s * 0.3, 0.5, -0.06], rot: [0.1, -s * 0.5, -s * z], size: [0.34, 0.36, 0.07], color: dark, faces: { front: A.ear, back: coat } });
  return {
    torso: (b) => {
      b.box({ from: 'base', size: [0.56, 0.5, 0.46], taper: [0.86, 0.8], patch: fur, faces: archer ? { front: A.smock, back: A.smock, left: A.smock, right: A.smock } : { front: elite ? A.vestE : A.vest, back: elite ? A.vestE : A.vestSide, left: elite ? A.vestE : A.vestSide, right: elite ? A.vestE : A.vestSide } });
      b.box({ from: 'top', at: [0, 0.04, 0], size: [0.52, 0.16, 0.44], color: dark });
      if (archer) b.box({ at: [-0.12, 0.34, -0.33], rot: [0.12, 0, 0.35], size: [0.26, 0.66, 0.22], color: '#6b4a34', faces: { top: '#2b2018' } }).box({ at: [-0.03, 0.08, -0.31], rot: [0.12, 0, 0.35], size: [0.29, 0.09, 0.25], color: '#b5382e' });
      else b.box({ at: [0, 0.05, 0], size: [0.6, 0.11, 0.5], color: '#cfc0a0' }).box({ at: [0.24, -0.06, 0.2], rot: [0, 0, 0.2], size: [0.1, 0.22, 0.06], color: '#cfc0a0' });
      if (archer) for (const [x, y, c] of [[-0.32, 0.86, '#cfc0a0'], [-0.2, 0.9, '#b5382e'], [-0.24, 0.78, '#cfc0a0']] as const) b.box({ at: [x, y, -0.4], rot: [0.12, 0, 0.35], size: [0.09, 0.26, 0.09], color: c });
    },
    head: (b) => {
      b.box({ at: [0, 0.26, 0.04], size: [0.52, 0.46, 0.5], taper: 0.86, patch: fur, faces: { left: face.left, right: face.right } });
      b.box({ at: [0, 0.15, 0.4], rot: [0.12, 0, 0], size: [0.3, 0.24, 0.32], taper: [0.8, 0.9], color: archer ? '#a89070' : '#8c7a6c', faces: { bottom: dark } });
      b.box({ at: [0.02, 0.21, 0.58], size: [0.14, 0.12, 0.1], color: '#b86a62' }).box({ at: [0.01, -0.02, 0.5], size: [0.13, 0.14, 0.05], color: '#ddd3b0' });
      b.box({ at: [-0.17, 0.14, 0.42], rot: [0, 0.5, 0.1], size: [0.22, 0.03, 0.03], color: '#cfc0a0' }).box({ at: [0.17, 0.13, 0.42], rot: [0, -0.5, -0.16], size: [0.22, 0.03, 0.03], color: '#cfc0a0' });
      if (!archer) { ear(b, 1, 0.3); ear(b, -1, 0.75); b.box({ at: [0, 0.46, 0.02], rot: [-0.08, 0, 0.05], size: [0.55, 0.13, 0.54], color: elite ? '#d9a441' : '#5f7060' }).box({ at: [-0.05, 0.42, -0.34], rot: [0.7, 0, 0.3], size: [0.12, 0.28, 0.07], color: elite ? '#a8782c' : '#4a594b' }); }
      else b.box({ at: [0.3, 0.2, -0.08], rot: [0, 0, -1.3], size: [0.3, 0.26, 0.07], color: dark }).box({ at: [-0.3, 0.2, -0.08], rot: [0, 0, 1.2], size: [0.3, 0.26, 0.07], color: dark });
    },
    arm: (b) => { b.box({ from: 'top', at: [0, 0.07, 0], size: [0.2, 0.26, 0.22], taper: 1.05, color: sleeve }).box({ from: 'top', at: [0, -0.16, 0], size: [0.14, 0.18, 0.14], patch: fur }); },
    fore: (b) => { b.box({ from: 'top', size: [0.15, 0.24, 0.15], patch: fur }).box({ at: [0, -0.3, 0], size: [0.21, 0.19, 0.21], color: '#b08478' }); },
    thigh: (b) => { b.box({ from: 'top', at: [0, 0.05, 0], size: [0.23, 0.3, 0.26], patch: fur }); },
    shin: (b) => { b.box({ from: 'top', size: [0.16, 0.22, 0.17], color: archer ? '#cfc0a0' : dark }).box({ at: [0, -0.21, 0.08], size: [0.22, 0.11, 0.38], patch: A.sandal }); },
  };
}
const tail = (b: Build): void => { b.tube({ points: [[0, 0, 0], [0, -0.16, -0.2], [0, -0.2, -0.46], [0.02, -0.06, -0.7], [0.03, 0.12, -0.8]], radii: [0.07, 0.065, 0.055, 0.045, 0.035], color: '#b08478', sides: 4 }); };

export class Rat extends Biped {
  private readonly tail: THREE.Object3D;
  constructor(kit: FoeKit, elite: boolean) {
    super(kit, elite, 1.7, 'rat', FRAME, limbs(kit, false, elite));
    this.tail = this.add(this.torso, 'rat.tail', [0, 0.02, -0.2], tail);
    const cleaver = this.add(this.grip, 'cleaver', [0, 0, 0], (b) => { b.box({ at: [0, 0, 0], size: [0.09, 0.34, 0.09], color: '#4a3226' }).box({ at: [0, 0.42, 0.1], size: [0.08, 0.52, 0.4], taper: [1, 1.12], color: '#b9c0bc', faces: { left: kit.art.iron, right: kit.art.iron, front: '#eef0e2' } }).box({ at: [0, 0.42, 0.31], size: [0.1, 0.56, 0.05], color: '#f4f6e8', glow: 0.55 }); });
    this.pennant(this.torso, -0.1, 0.1, -0.28, 1.25); this.comesOff(cleaver, 0.06, 1.1);
    this.stands({ crouch: 0.35, lean: 0.3, hx: 0, rx: -0.35, rf: -0.9, wx: -0.75, lx: -0.15, lf: -0.7, stance: 0.12 }); this.gait = { leg: 0.95, bob: 0.09, arm: 0.45, lean: 0.3, length: 1.7, roll: 0.09 };
    this.strikes = { slashA: [{ crouch: 0.2, stance: -0.45, lean: -0.3, twist: -0.6, rx: -2.85, rz: 0.55, rf: -0.35, lx: -1.3, lf: -0.2, wx: 1.15, hx: 0.25, hop: 0.14 }, { crouch: 0.75, stance: 0.7, dz: 0.35, lean: 0.75, twist: 0.5, rx: -1.35, rf: -0.05, lx: 1.1, lz: 0.5, wx: 1.35, hx: -0.35 }] };
    this.ready();
  }
  protected override act(_foe: Foe, p: Pose): void { this.tail.rotation.set(-p.lean * 0.6 - this.sway * 0.7 + Math.sin(this.t * 3) * 0.06, Math.sin(this.t * 2.1) * 0.35 + Math.sin((this.stride / 1.7) * Math.PI * 2) * 0.3, 0); }
}

export class Archer extends Biped {
  private readonly tail: THREE.Object3D; private readonly bow: THREE.Object3D; private readonly nocked: THREE.Object3D;
  constructor(kit: FoeKit, elite: boolean) {
    super(kit, elite, 1.7, 'archer', FRAME, limbs(kit, true, elite));
    this.tail = this.add(this.torso, 'rat.tail', [0, 0.02, -0.2], tail);
    // The hat sits crooked, and is a third of him.
    const hat = this.add(this.head, 'hat', [0, 0.42, 0.02], (b) => { b.lathe({ rot: [-0.06, 0, 0.09], sides: 8, patch: kit.art.straw, color: elite ? '#e0b0a0' : '#ffffff', profile: [[0.72, -0.12], [0.76, -0.06], [0.3, 0.22], [0.06, 0.4]] }).lathe({ rot: [-0.06, 0, 0.09], sides: 8, color: '#5a4a30', profile: [[0.02, 0.05], [0.72, -0.12]] }).box({ at: [-0.02, 0.4, 0.02], size: [0.1, 0.12, 0.1], color: elite ? '#d9a441' : '#8a3a30' }); });
    this.bow = this.pivot(this.foreL, 0, -0.31, 0); this.bow.rotation.x = Math.PI / 2;
    const bow = this.add(this.bow, 'bow', [0, 0, 0], (b) => { b.tube({ points: [[0, -0.74, -0.2], [0, -0.62, -0.02], [0, -0.3, 0.1], [0, 0, 0.03], [0, 0.3, 0.1], [0, 0.62, -0.02], [0, 0.74, -0.2]], radii: [0.045, 0.055, 0.06, 0.07, 0.06, 0.055, 0.045], color: elite ? '#7c2d28' : '#6e4a30' }).tube({ points: [[0, -0.7, -0.17], [0, 0.7, -0.17]], radii: 0.028, color: '#f0e6c8' }).box({ size: [0.12, 0.2, 0.12], color: '#b5382e' }); });
    // The arrow shows only while it's drawn: a lit head pointing where it will go.
    this.nocked = this.add(this.bow, 'bow.arrow', [0, 0, 0], (b) => { b.box({ at: [0, 0, 0.26], size: [0.05, 0.05, 0.92], color: '#e8dcb8' }).box({ at: [0, 0, 0.78], size: [0.17, 0.17, 0.22], taper: 0.5, color: '#ff8a5a', glow: 1 }).box({ at: [0, 0, -0.16], size: [0.04, 0.2, 0.2], color: '#d8493a' }); });
    this.pennant(this.torso, 0.15, 0.1, -0.3, 1.45); this.comesOff(hat, 0.15, 1.2); this.comesOff(bow, 0.08);
    this.stands({ crouch: 0.3, lean: 0.15, stance: 0.15, lx: -0.55, lf: -0.5, lz: 0.2, rx: 0.05, rf: -0.6 }); this.gait = { leg: 0.85, bob: 0.08, arm: 0.35, lean: 0.2, length: 1.7, roll: 0.07 };
    // Side on, bow arm straight out, the string hand pulled back past the ear, hat tipped clear.
    this.strikes = { shoot: [{ crouch: 0.45, stance: 0.55, twist: 0.5, lean: -0.14, lx: -1.65, lf: 0, lz: 0.15, rx: -1.55, rz: 1.25, rf: -2.3, hx: -0.28, hy: 0 }, { crouch: 0.3, stance: 0.5, twist: 0.45, lx: -1.7, lf: 0, lz: 0.2, rx: -0.5, rz: 1.6, rf: -0.4, lean: -0.28, hx: -0.3 }] };
    this.ready();
  }
  protected override act(foe: Foe, p: Pose): void {
    this.tail.rotation.set(-0.1 - this.sway * 0.7, Math.sin(this.t * 1.7) * 0.4, 0); const a = foe.action; this.nocked.visible = a?.anim === 'shoot' && a.phase === 'windup';
    if (a?.anim === 'shoot') { p.twist *= foe.facing; const up = Math.asin(Math.sin(a.angle)); p.lx -= up * 0.75; p.rx -= up * 0.75; p.lean -= up * 0.25; p.hx -= up * 0.3; }
    // Held upright whatever the arm does.
    this.bow.rotation.x = -(p.lean + p.lx + p.lf) - (a?.anim === 'shoot' ? Math.asin(Math.sin(a.angle)) : 0.25);
  }
}
