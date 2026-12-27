/** The two you hear coming: a tomb ox under a skull that isn't his, and a glazed clay guardian who was only ever a statue. */
import * as THREE from 'three';
import type { Foe, Frame } from '../../types';
import { bindFx } from '../kit';
import { Biped, type Draw, type Pose } from './biped';
import type { Lamp } from './model';
import { clamp, type FoeKit } from './puppet';

export class Ox extends Biped {
  private readonly kilt: THREE.Object3D;
  constructor(kit: FoeKit, elite: boolean) {
    const A = kit.art, hide = A.oxHide, dark = '#3f3229', horn = elite ? '#d9a441' : '#97876a';
    super(kit, elite, 3, 'ox', { hip: 0.86, hipX: 0.3, shoulder: 0.98, shoulderX: 0.76, shoulderZ: 0.1, neck: 0.92, neckZ: 0.5, arm: 0.54, thigh: 0.4, shin: 0.42 }, {
      torso: (b) => {
        b.box({ from: 'base', size: [0.86, 0.6, 0.66], taper: [1.3, 1.25], patch: hide, faces: { front: '#6c5848' } }).box({ from: 'base', at: [0, 0.56, 0.02], size: [1.22, 0.62, 0.86], taper: [0.86, 0.74], lean: [0, -0.04], patch: hide });
        // The hump, matted.
        b.box({ at: [0, 1.22, -0.12], rot: [0.2, 0, 0], size: [0.86, 0.32, 0.62], taper: 0.65, color: dark }).box({ at: [0.1, 1.02, -0.46], rot: [0.5, 0, 0.1], size: [0.7, 0.36, 0.14], color: dark });
        // A rope of grave tags across the chest.
        b.box({ at: [0, 0.66, 0.42], rot: [0, 0, 0.7], size: [1.3, 0.11, 0.08], color: '#a8895a' }); for (const [x, y] of [[-0.28, 0.32], [0.02, 0.5], [0.3, 0.78]] as const) b.box({ at: [x, y, 0.49], rot: [0, 0, x * 0.3], size: [0.17, 0.32, 0.04], color: '#cdb98a' }).box({ at: [x, y + 0.02, 0.52], size: [0.07, 0.16, 0.02], color: '#7c2d28' });
      },
      head: (b) => {
        b.box({ at: [0, 0.02, 0.02], size: [0.56, 0.5, 0.44], color: dark });
        b.box({ at: [0, 0.06, 0.3], rot: [0.16, 0, 0], size: [0.62, 0.52, 0.56], taper: [0.98, 0.8], color: '#cfc0a0', faces: { front: A.skullFront, left: A.skullSide.left, right: A.skullSide.right, bottom: '#1a1518' } }).box({ at: [0, -0.16, 0.6], rot: [0.16, 0, 0], size: [0.44, 0.3, 0.26], taper: 0.85, color: '#bba985', faces: { front: A.plain('#bba985', '#6f624c', '#cfc0a0', 6, 4) } });
        for (const s of [1, -1]) b.tube({ points: [[s * 0.26, 0.26, 0.12], [s * 0.62, 0.36, 0.1], [s * 0.84, 0.62, 0.16], [s * (s > 0 ? 0.76 : 0.82), s > 0 ? 0.98 : 0.76, 0.26]], radii: [0.14, 0.13, 0.1, s > 0 ? 0.03 : 0.09], colors: [horn, horn, '#cfc0a0'], color: '#cfc0a0', sides: 5 }).box({ at: [s * 0.42, 0.06, 0.02], rot: [0, 0, -s * 0.4], size: [0.3, 0.13, 0.08], color: dark });
        if (elite) b.box({ at: [0, 0.36, 0.24], size: [0.66, 0.12, 0.6], color: '#b5382e' });
      },
      arm: (b) => { b.box({ from: 'top', at: [0, 0.2, 0], size: [0.46, 0.74, 0.48], taper: 1.12, patch: hide }).box({ at: [0, -0.22, 0], size: [0.44, 0.1, 0.46], color: '#a8895a' }); },
      fore: (b) => { b.box({ from: 'top', at: [0, 0.03, 0], size: [0.46, 0.5, 0.46], taper: 0.78, patch: hide }).box({ at: [0, -0.56, 0], size: [0.44, 0.34, 0.44], color: '#2c2420' }); },
      thigh: (b) => { b.box({ from: 'top', at: [0, 0.08, 0], size: [0.42, 0.5, 0.46], patch: hide }); },
      shin: (b) => { b.box({ from: 'top', size: [0.32, 0.32, 0.34], patch: hide }).box({ at: [0, -0.33, 0.03], size: [0.42, 0.2, 0.46], taper: 0.85, color: '#2c2420' }); },
    });
    this.kilt = this.add(this.hips, 'ox.kilt', [0, 0.1, 0], (b) => { b.box({ from: 'top', size: [1.12, 0.54, 0.86], taper: 0.84, patch: A.kilt }).box({ at: [0, 0, 0], size: [1.0, 0.16, 0.78], color: '#a8895a' }).box({ at: [0.1, -0.02, 0.42], size: [0.26, 0.24, 0.08], color: '#cfc0a0' }); });
    const club = this.add(this.grip, 'club', [0, 0, 0], (b) => { b.box({ at: [0, 0.3, 0], size: [0.17, 1.3, 0.17], color: '#4a3226' }).box({ at: [0, 1.14, 0], rot: [0, 0, 0.05], size: [0.4, 1.0, 0.66], taper: [0.94, 1.08], color: '#7b7a74', faces: { left: A.stele, right: A.stele, top: '#99978c', front: '#8b897f' } }).box({ at: [0, 0.82, 0], size: [0.46, 0.13, 0.72], color: '#a8895a' }).box({ at: [0, 1.3, 0], rot: [0.12, 0, 0], size: [0.46, 0.12, 0.74], color: '#a8895a' }); });
    this.pennant(this.torso, -0.3, 0.7, -0.5, 1.7); this.comesOff(club, 0.2, 0.75); this.lie = 0.5;
    this.stands({ crouch: 0.35, lean: 0.36, hx: 0.12, rx: -0.15, rz: 0.2, rf: -0.35, wx: 0.75, lx: 0.02, lz: 0.3, lf: -0.5 }); this.gait = { leg: 0.6, bob: 0.08, arm: 0.35, lean: 0.12, length: 2.7, roll: 0.13 };
    const slam = [{ crouch: 0.1, stance: -0.4, lean: -0.3, twist: -0.25, rx: -2.95, rz: 0.05, rf: -0.45, lx: -2.6, lz: -0.1, lf: -0.7, wx: -0.8, hx: 0.3 }, { crouch: 1, stance: 0.5, dz: 0.3, lean: 0.85, rx: -1.0, rf: -0.05, lx: -1.0, lz: -0.2, lf: -0.1, wx: -0.05, hx: -0.4 }] as const;
    this.strikes = { slam, smash: slam, charge: [{ crouch: 0.8, stance: -0.6, lean: 0.75, hx: 0.35, rx: 0.9, rz: 0.4, lx: -0.6, lf: -1.2 }, { crouch: 0.6, stance: 0.5, lean: 1.05, hx: 0.15, rx: 1, rz: 0.4, lx: 0.9, lz: 0.4 }] };
    this.ready();
  }
  protected override act(_foe: Foe, p: Pose): void { this.kilt.rotation.set(-this.sway * 0.4 - p.lean * 0.05, 0, Math.sin((this.stride / 2.7) * Math.PI * 2) * 0.06); }
}

const CRACK = '#ff9a4a';
export class Golem extends Biped {
  /** Bodies with glaze, and the same shapes cracked and lit from within. */
  private readonly swaps: { mesh: THREE.Mesh; whole: THREE.BufferGeometry; split: THREE.BufferGeometry }[] = []; private readonly shell: THREE.Object3D; private split = false; private since = 0; private heat = 0;
  constructor(kit: FoeKit, elite: boolean) {
    const A = kit.art, clay = '#a8623e', dark = '#7a432c', green = elite ? '#33456e' : '#3f7d5e', amber = elite ? '#d8caa0' : '#c98d34', glaze = elite ? A.glazeE : A.glaze;
    const torso = (skin: typeof A.glaze): Draw => (b) => {
      b.box({ from: 'base', size: [0.9, 0.62, 0.72], taper: [1.32, 1.22], patch: skin === A.crazed ? A.crazed : A.clay }).box({ from: 'base', at: [0, 0.58, 0], size: [1.2, 0.56, 0.88], taper: [0.8, 0.78], patch: skin });
      b.box({ at: [0, 0.06, 0], size: [0.98, 0.2, 0.8], color: skin === A.crazed ? '#5e3526' : amber }).box({ at: [0, 0.06, 0.4], size: [0.3, 0.3, 0.12], color: dark });
    };
    const arm = (c: string): Draw => (b) => { b.box({ from: 'top', at: [0, 0.22, 0], size: [0.42, 0.7, 0.46], taper: 1.1, patch: c === clay ? A.crazed : A.clay }).box({ at: [0, 0.16, 0], size: [0.56, 0.28, 0.6], taper: 0.72, color: c }); };
    super(kit, elite, 2.9, 'golem', { hip: 0.84, hipX: 0.29, shoulder: 0.94, shoulderX: 0.76, neck: 1.1, neckZ: 0.1, arm: 0.5, thigh: 0.4, shin: 0.42 }, {
      torso: torso(glaze),
      head: (b) => {
        b.box({ at: [0, 0.32, 0.04], size: [0.74, 0.64, 0.62], taper: 0.9, patch: A.clay, faces: { front: A.golemFront, left: A.golemFace.left, right: A.golemFace.right } });
        b.box({ at: [0, 0.3, 0.38], rot: [0.1, 0, 0], size: [0.17, 0.24, 0.16], color: '#bd7850' });
        // Moulded moustache: one side was put on lower.
        b.box({ at: [0.2, 0.13, 0.37], rot: [0, 0, -0.4], size: [0.32, 0.1, 0.12], color: dark }).box({ at: [-0.2, 0.1, 0.37], rot: [0, 0, 0.65], size: [0.32, 0.1, 0.12], color: dark });
        for (const s of [1, -1]) b.box({ at: [s * 0.42, 0.28, -0.02], size: [0.12, 0.32, 0.18], color: '#bd7850' });
      },
      arm: arm(green),
      fore: (b) => { b.box({ from: 'top', at: [0, 0.03, 0], size: [0.48, 0.44, 0.48], taper: 0.82, patch: A.clay }).box({ at: [0, -0.36, 0], size: [0.54, 0.16, 0.54], color: amber }).box({ at: [0, -0.6, 0.02], size: [0.52, 0.38, 0.52], color: dark, faces: { front: '#8a4c32' } }); },
      thigh: (b) => { b.box({ from: 'top', at: [0, 0.08, 0], size: [0.4, 0.5, 0.46], patch: A.clay }); },
      shin: (b) => { b.box({ from: 'top', size: [0.38, 0.34, 0.4], taper: 1.05, color: green }).box({ at: [0, -0.32, 0.06], size: [0.46, 0.2, 0.62], taper: 0.88, color: dark }); },
    });
    // Glazed topknot helmet and collar: what the heavy blow knocks off.
    this.shell = this.pivot(this.head, 0, 0, 0);
    const helm = this.add(this.shell, 'golem.helm', [0, 0.6, 0], (b) => { b.box({ at: [0, 0.07, 0], size: [0.84, 0.2, 0.74], taper: 0.86, color: green }).box({ at: [0, 0.24, -0.04], size: [0.5, 0.2, 0.44], taper: 0.7, color: amber }).lathe({ at: [0.03, 0.32, -0.06], rot: [-0.15, 0, -0.08], sides: 6, color: green, profile: [[0.1, 0], [0.22, 0.12], [0.2, 0.3], [0.02, 0.4]] }); if (elite) for (const s of [1, -1]) b.tube({ points: [[s * 0.2, 0.2, 0], [s * 0.5, 0.36, 0], [s * 0.56, 0.72, 0]], radii: [0.08, 0.08, 0.02], color: '#d9a441' }); });
    const seams = (b: Parameters<Draw>[0], lines: readonly (readonly [number, number, number, number, number, number])[]) => { for (const [x, y, z, long, ang, side] of lines) b.box({ at: [x, y, z], rot: [side ? ang : 0, 0, side ? 0 : ang], size: side ? [0.05, long, 0.1] : [0.1, long, 0.05], color: CRACK, glow: 1 }); };
    const lit = (i: number, key: string, draw: Draw) => { const mesh = [this.torso, this.armR, this.armL][i]!.children.find((c): c is THREE.Mesh => c instanceof THREE.Mesh)!; this.swaps.push({ mesh, whole: mesh.geometry, split: kit.shape(`golem.${key}.split${elite ? '+' : ''}`, draw) }); };
    lit(0, 'torso', (b) => { torso(A.crazed)(b); seams(b, [[-0.12, 0.85, 0.42, 0.42, 0.5, 0], [0.06, 0.6, 0.44, 0.3, -0.6, 0], [-0.04, 0.38, 0.42, 0.28, 0.4, 0], [0.55, 0.8, 0.1, 0.44, 0.6, 1], [0.56, 0.55, 0.02, 0.32, -0.6, 1], [0.52, 0.36, 0.12, 0.24, 0.5, 1], [-0.55, 0.82, 0.04, 0.44, -0.6, 1], [-0.56, 0.56, 0.12, 0.34, 0.6, 1], [-0.52, 0.34, 0.02, 0.24, -0.5, 1]]); });
    for (const i of [1, 2]) lit(i, 'arm', (b) => { arm(clay)(b); seams(b, [[0.23, -0.05, 0, 0.36, 0.5, 1], [-0.23, -0.1, 0.03, 0.36, -0.6, 1], [0, -0.1, 0.24, 0.36, 0.4, 0]]); });
    this.pennant(this.torso, 0.2, 0.7, -0.5, 1.7);
    for (const node of [this.head.children[0]!, ...this.swaps.map((s) => s.mesh), ...this.legs.flatMap((l) => [l.thigh.children[0]!, l.shin.children[0]!]), this.foreR.children[0]!, this.foreL.children[0]!]) this.comesOff(node, 0.22, 0.8);
    this.comesOff(helm, 0.12, 1.1); this.shatters = true;
    this.stands({ crouch: 0.2, lean: 0.1, rx: 0.05, rz: 0.28, rf: -0.35, lx: 0.05, lz: 0.28, lf: -0.35 }); this.gait = { leg: 0.5, bob: 0.05, arm: 0.3, lean: 0.06, length: 2.4, roll: 0.16 };
    const slam = [{ crouch: 0.1, stance: -0.3, lean: -0.3, rx: -2.9, rz: 0.55, rf: -0.5, lx: -2.9, lz: 0.55, lf: -0.5, hx: 0.25 }, { crouch: 1.05, stance: 0.4, dz: 0.3, lean: 0.95, rx: -1.0, rz: 0, rf: 0, lx: -1.0, lz: 0, lf: 0, hx: -0.4 }] as const;
    this.strikes = { slam, smash: slam, slashA: [{ crouch: 0.4, stance: -0.5, lean: 0, twist: -1.1, rx: 0.5, rz: 0.9, rf: -1.6, lx: -1.3, lf: -0.6 }, { crouch: 0.6, stance: 0.7, dz: 0.35, lean: 0.4, twist: 0.9, rx: -1.6, rz: 0, rf: -0.1, lx: 0.6, lz: 0.4, lf: -1 }] };
    this.ready(); bindFx(this.root, this.fx);
  }
  override reset(foe: Foe): void { super.reset(foe); this.crack(false); this.shell.position.set(0, 0, 0); this.shell.visible = true; this.since = foe.armoured ? 0 : 9; }
  private crack(on: boolean): void { if (on === this.split) return; this.split = on; for (const s of this.swaps) s.mesh.geometry = on ? s.split : s.whole; }
  protected override act(foe: Foe, p: Pose): void {
    // Clay doesn't bend: no breathing, and small jolts in the walk.
    p.lean -= Math.sin(this.t * 2.3) * 0.03; if (!foe.action && foe.state === 'idle') p.hy = Math.round(p.hy * 3) / 3;
  }
  protected override live(foe: Foe, frame: Frame, lamp: Lamp): void {
    this.crack(!foe.armoured); this.since = foe.armoured ? 0 : this.since + frame.dt;
    // The helmet goes when the glaze does, unless he's already in pieces.
    if (foe.state !== 'dying') { const a = this.since; this.shell.position.set(-a * 2, a * 7 - 16 * a * a, -a * 3.5); this.shell.rotation.x = -a * 8; this.shell.visible = a < 0.75; }
    this.heat = foe.armoured ? 0 : foe.state === 'dying' ? clamp(1 - foe.time) : 1; if (this.heat > 0) lamp(foe.x, foe.y + 1.6 * this.size, 0.9, 4, '#ff8a3c', this.heat * (0.45 + (frame.calm ? 0 : 0.08 * Math.sin(frame.time * 9 + foe.id))));
  }
}
