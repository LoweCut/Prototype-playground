/** The brewer: a macaque granny, bent small, with a yoke across her back and two gourds that swing further than she walks. */
import * as THREE from 'three';
import type { Frame, Npc } from '../../types';
import type { Lamp } from '../foes/model';
import { Dangles } from '../hero/dangle';
import type { Pose } from '../hero/poses';
import type { Dangle } from '../rig';
import type { Build, Patch } from '../kit';
import type { Beat, PeopleKit, V } from './common';
import { Humanoid } from './humanoid';

const FUR = '#9a8e7e', FUR_D = '#6e6458', FACE = '#d98a78', COAT = '#3e4a78', WOOD = '#b08a50';
type Face = 'rest' | 'blink' | 'talk' | 'scared';

export class Brewer extends Humanoid {
  private readonly face; private readonly yoke; private readonly dangles = new Dangles();
  constructor(kit: PeopleKit) {
    super(kit, 4, { hipsY: 0.54, chestY: 0.12, headY: 0.5, headZ: 0.2, shoulderX: 0.32, shoulderY: 0.42, arm: 0.38, fore: 0.4, hipX: 0.18, leg: 0.27, shin: 0.2 }, 'none', 1.7);
    const A = kit.atlas, J = this.rig.joints;
    const fur = A.patch(12, 12, (p) => { p.fill(FUR); for (let y = 1; y < 12; y += 3) for (let x = (y % 2) * 2; x < 12; x += 4) p.dot(x, y, FUR_D).dot(x + 1, y + 1, FUR_D); });
    const coat = A.patch(16, 16, (p) => { p.fill(COAT); for (let y = 2; y < 16; y += 4) for (let x = (y >> 2) % 2 ? 1 : 3; x < 16; x += 4) p.dot(x, y, '#c8d0e8'); p.rect(0, 15, 16, 1, '#252c4c'); });
    const front = A.patch(16, 16, (p) => { p.fill(COAT).rect(6, 0, 4, 9, '#e8dcc0').rect(7, 0, 2, 7, '#b5382e').rect(0, 9, 16, 2, '#c9a468').rect(3, 11, 10, 5, '#7a8a5a').rect(3, 11, 10, 1, '#98a874').dot(5, 13, '#4e5a38').dot(10, 14, '#4e5a38'); });
    const kerchief = A.patch(16, 10, (p) => { p.fill('#c8782a').rect(0, 9, 16, 1, '#8a4a18'); for (let x = 1; x < 16; x += 4) p.rows(x, 2, { o: '#f4e4b8' }, ['.o.', 'o.o', '.o.']); });
    const gourd = A.patch(16, 16, (p) => { p.fill('#d89c3c').rect(2, 0, 2, 16, '#f0c468').rect(10, 0, 3, 16, '#a86a24').speckle('#8a5418', 0.05); });
    // a face that is all creases, and a gummy grin with one tooth
    const face = (eyes: 'open' | 'shut' | 'wide', mouth: boolean): Patch => A.patch(18, 16, (p) => {
      p.fill(FACE).rect(0, 0, 18, 2, FUR).rect(0, 14, 2, 2, FUR).rect(16, 14, 2, 2, FUR).rect(1, 2, 7, 2, '#f0ece0').rect(11, 3, 6, 2, '#f0ece0').dot(0, 4, '#f0ece0').dot(17, 5, '#f0ece0');
      if (eyes === 'shut') p.rect(3, 6, 4, 1, '#2a1410').rect(11, 7, 4, 1, '#2a1410');
      else if (eyes === 'wide') p.rect(3, 5, 4, 3, '#f8f0e0').rect(11, 6, 4, 3, '#f8f0e0').rect(4, 5, 2, 2, '#1c1210').rect(12, 6, 2, 2, '#1c1210');
      else p.rect(4, 5, 2, 2, '#1c1210').rect(12, 6, 2, 2, '#1c1210').dot(3, 6, '#1c1210').dot(14, 7, '#1c1210');
      p.dot(8, 9, '#8a4238').dot(10, 9, '#8a4238').dot(2, 9, '#b06454').dot(15, 10, '#b06454');
      if (mouth) p.rect(4, 11, 11, 4, '#4a1c1a').rect(8, 11, 2, 2, '#f4ecd8'); else p.rect(4, 12, 10, 1, '#6a2a22').dot(14, 11, '#6a2a22').dot(3, 11, '#6a2a22').rect(8, 12, 1, 1, '#f4ecd8');
    });
    const faces: Record<Face, Patch> = { rest: face('open', false), blink: face('shut', false), talk: face('open', true), scared: face('wide', true) };

    this.part(J.hips, (b) => { b.box({ at: [0, -0.08, 0], size: [0.56, 0.28, 0.44], taper: 0.85, from: 'base', patch: coat }).tube({ points: [[0, 0.04, -0.2], [0, -0.06, -0.44], [0, 0.16, -0.58], [0, 0.3, -0.5]], radii: [0.08, 0.07, 0.06, 0.05], patch: fur, color: FUR }); });
    this.part(J.chest, (b) => { b.box({ at: [0, -0.04, 0], size: [0.6, 0.56, 0.46], taper: [0.82, 0.9], from: 'base', patch: coat, faces: { front } }).box({ at: [0, 0.3, -0.16], size: [0.48, 0.3, 0.26], taper: 0.7, patch: coat }); }, [0, 0, 0], true);
    this.part(J.head, (b) => {
      b.box({ at: [0, -0.04, 0], size: [0.62, 0.52, 0.46], taper: [0.84, 0.88], from: 'base', patch: fur })
        // the headscarf, knotted at the back
        .box({ at: [0, 0.36, -0.03], size: [0.66, 0.16, 0.54], from: 'base', patch: kerchief }).box({ at: [0, 0.52, -0.04], size: [0.6, 0.14, 0.48], taper: [0.55, 0.6], from: 'base', patch: kerchief })
        .box({ at: [0, 0.3, -0.26], size: [0.56, 0.4, 0.1], patch: kerchief }).box({ at: [0, -0.06, 0.2], size: [0.34, 0.1, 0.12], color: FACE });
      for (const s of [-1, 1]) b.box({ at: [s * 0.36, 0.16, -0.02], size: [0.14, 0.2, 0.08], color: FACE }).box({ at: [s * 0.29, 0.08, 0.17], size: [0.12, 0.22, 0.12], taper: 0.4, rot: [0, 0, s * 0.5], color: '#e8e4d8' });
    }, [0, 0, 0], true);
    this.face = this.faces(J.head, [0, 0.17, 0.242], [0.5, 0.42], faces);
    const knot = this.pivot(J.head, 0, 0.36, -0.3), tails: Dangle = { node: knot, rest: new THREE.Euler(0.5, 0, 0), loose: 0.8, settle: 0.3 };
    this.part(knot, (b) => { for (const s of [-1, 1]) b.poly({ patch: kerchief, points: [[s * 0.04, -0.34, -0.12], [s * 0.16, -0.3, -0.14], [s * 0.1, 0.02, 0], [s * 0.02, 0, 0]] }); });
    for (const s of [1, -1] as const) {
      const [arm, fore, hand, leg, shin, foot] = s > 0 ? [J.armL, J.foreL, J.handL, J.legL, J.shinL, J.footL] : [J.armR, J.foreR, J.handR, J.legR, J.shinR, J.footR];
      this.part(arm, (b) => { b.box({ at: [0, 0.03, 0], size: [0.2, 0.42, 0.22], taper: 1.15, from: 'top', patch: coat }); });
      this.part(fore, (b) => { b.box({ at: [0, 0.02, 0], size: [0.19, 0.2, 0.2], from: 'top', patch: coat }).box({ at: [0, -0.18, 0], size: [0.13, 0.24, 0.14], from: 'top', patch: fur }); });
      this.part(hand, (b) => { b.box({ at: [0, -0.08, 0.02], size: [0.19, 0.18, 0.2], color: FACE }); });
      this.part(leg, (b) => { b.box({ at: [0, 0, 0], size: [0.24, 0.28, 0.26], from: 'top', patch: coat }); });
      this.part(shin, (b) => { b.box({ at: [0, 0, 0], size: [0.15, 0.22, 0.17], from: 'top', patch: fur }); });
      this.part(foot, (b) => { b.box({ at: [0, -0.11, 0.08], size: [0.24, 0.1, 0.38], from: 'base', color: '#c9a468' }).box({ at: [0, -0.02, 0.1], size: [0.26, 0.06, 0.08], from: 'base', color: '#b5382e' }); });
    }
    // the yoke is slewed round so both gourds show from the side you see her
    this.yoke = this.pivot(J.chest, 0, 0.52, -0.18); this.yoke.rotation.y = -0.8;
    this.part(this.yoke, (b) => { b.tube({ points: [[-1.0, 0.08, 0], [-0.55, 0.02, 0], [0, -0.05, 0], [0.55, 0.02, 0], [1.0, 0.08, 0]], radii: [0.04, 0.05, 0.065, 0.05, 0.04], color: WOOD }); });
    const loose: Dangle[] = [tails];
    for (const s of [-1, 1]) {
      const node = this.pivot(this.yoke, s * 0.95, 0.07, 0); loose.push({ node, rest: new THREE.Euler(), loose: 0.9, settle: 0.5 });
      this.part(node, (b) => this.gourd(b, gourd, s < 0 ? 1 : 0.82, [0, s < 0 ? -0.74 : -0.62, 0]));
    }
    this.dangles.add(loose, this.rig.root);
    this.ready();
  }
  private gourd(b: Build, patch: Patch, size: number, at: V): void {
    const k = size, [x, y, z] = at;
    b.tube({ points: [[0, 0, 0], [x, y + 0.24 * k, z]], radii: 0.02, color: '#b5382e' })
      .lathe({ at, profile: [[0.08 * k, -0.3 * k], [0.22 * k, -0.2 * k], [0.21 * k, -0.08 * k], [0.08 * k, 0.02 * k], [0.14 * k, 0.1 * k], [0.12 * k, 0.18 * k], [0.04 * k, 0.24 * k]], sides: 7, patch })
      .box({ at: [x, y + 0.02 * k, z], size: [0.2 * k, 0.06, 0.2 * k], color: '#b5382e' }).box({ at: [x, y + 0.27 * k, z], size: [0.08, 0.08, 0.08], color: '#6e4428' });
  }
  protected override habit(p: Pose): void {
    const B = this.beat;
    if (B.mood === 'scared') return;
    p.ny = -0.45;
    if (B.talking) return;
    // one hand up to steady the yoke, the other folded in the small of her back
    p.lx = 0.34; p.ly = B.mood === 'sit' ? 1.0 : 1.3; p.lz = -0.5;
    p.wx = -0.18; p.wy = B.mood === 'sit' ? 0.6 : 0.95; p.wz = 0.3;
  }
  protected draw(B: Beat): void {
    this.yoke.rotation.z = B.speed > 0.03 ? Math.sin(B.stride * Math.PI * 1.6) * 0.1 : Math.sin(B.t * 1.1) * 0.025;
    this.face(B.mood === 'scared' ? 'scared' : B.mouth ? 'talk' : B.blink ? 'blink' : 'rest');
  }
  protected override live(n: Npc, frame: Frame, lamp: Lamp, dt: number, stepped: boolean): void {
    super.live(n, frame, lamp, dt, stepped);
    this.root.updateMatrixWorld(true); this.dangles.update(dt, frame.time, this.beat.speed, this.root);
  }
  override reset(): void { super.reset(); this.dangles.reset(); }
}
