/** The smith: a sow built like her own anvil. Forearms like hams, a scorched leather apron, one tusk, one notch in an ear. */
import * as THREE from 'three';
import type { Frame, Npc } from '../../types';
import type { Lamp } from '../foes/model';
import { Dangles } from '../hero/dangle';
import type { Pose } from '../hero/poses';
import type { Dangle } from '../rig';
import type { Patch } from '../kit';
import type { Beat, PeopleKit } from './common';
import { Humanoid } from './humanoid';

const PINK = '#d8938a', PINK_D = '#a86660', HIDE = '#6e4428', HIDE_D = '#47291a', IRON = '#4a4e58';
type Face = 'rest' | 'blink' | 'talk' | 'scared';

export class Smith extends Humanoid {
  private readonly face; private readonly earL; private readonly earR; private readonly dangles = new Dangles();
  constructor(kit: PeopleKit) {
    super(kit, 3, { hipsY: 0.66, chestY: 0.14, headY: 0.82, headZ: 0.2, shoulderX: 0.6, shoulderY: 0.64, arm: 0.42, fore: 0.5, hipX: 0.26, leg: 0.32, shin: 0.24 }, 'low', 0.8);
    const A = kit.atlas, J = this.rig.joints;
    const skin = A.patch(14, 14, (p) => { p.fill(PINK).speckle(PINK_D, 0.05).speckle('#e6aca0', 0.05); });
    const apron = A.patch(20, 20, (p) => { p.fill(HIDE).rect(0, 0, 20, 1, '#9a6840').rect(0, 19, 20, 1, HIDE_D).rect(3, 9, 14, 7, HIDE_D).rect(4, 10, 12, 6, HIDE).rect(3, 9, 14, 1, '#9a6840'); p.speckle('#2a1a12', 0.05); p.dot(2, 2, '#d8a848').dot(17, 2, '#d8a848').rect(6, 3, 3, 3, '#3a2418').dot(7, 4, '#c8642a'); });
    const shirt = A.patch(16, 14, (p) => { p.fill('#4a5468'); for (let y = 2; y < 14; y += 4) p.rect(0, y, 16, 1, '#38404f'); p.speckle('#5c687e', 0.08); });
    const wrap = A.patch(12, 12, (p) => { p.fill(HIDE); for (let y = 2; y < 12; y += 3) p.rect(0, y, 12, 1, '#c9a468'); p.rect(0, 0, 12, 2, HIDE_D); });
    const scarf = A.patch(14, 8, (p) => { p.fill('#b5382e').rect(0, 7, 14, 1, '#7a241e'); for (let x = 1; x < 14; x += 4) p.dot(x, 2, '#e8d0a0').dot(x + 2, 5, '#e8d0a0'); });
    // small eyes set wide, not quite level; lashes on one only
    const face = (eyes: 'open' | 'shut' | 'wide', mouth: boolean): Patch => A.patch(22, 14, (p) => {
      p.fill(PINK).rect(1, 9, 4, 3, '#e8786e').rect(17, 8, 4, 3, '#e8786e');
      p.rect(2, 2, 6, 1, '#6a3a34').rect(14, 1, 6, 1, '#6a3a34');
      if (eyes === 'shut') p.rect(3, 6, 4, 1, '#1c1210').rect(15, 5, 4, 1, '#1c1210');
      else { const s = eyes === 'wide' ? 1 : 0; p.rect(3 - s, 4 - s, 3 + s * 2, 3 + s * 2, '#f4ecdc').rect(4, 5, 2, 2, '#1c1210').rect(16 - s, 4 - s, 3 + s * 2, 3 + s * 2, '#f4ecdc').rect(16, 4, 2, 2, '#1c1210').dot(2, 3, '#1c1210').dot(1, 2, '#1c1210'); }
      if (mouth) p.rect(7, 11, 9, 3, '#3a1c1a').dot(8, 11, '#f4ecdc');
    });
    const faces: Record<Face, Patch> = { rest: face('open', false), blink: face('shut', false), talk: face('open', true), scared: face('wide', true) };
    const snout = A.patch(12, 9, (p) => p.fill('#eaa89c').rect(0, 0, 12, 1, '#f4c0b4').rect(2, 3, 3, 4, '#5a2a2a').rect(7, 3, 3, 4, '#5a2a2a'));

    this.part(J.hips, (b) => { b.box({ at: [0, -0.02, 0], size: [0.82, 0.26, 0.58], from: 'base', patch: shirt }).box({ at: [0, 0.14, 0], size: [0.86, 0.1, 0.62], from: 'base', color: HIDE_D }).box({ at: [0.2, 0.1, 0.32], size: [0.14, 0.2, 0.1], color: '#c9a468' }); });
    this.part(J.chest, (b) => {
      b.box({ at: [0, -0.06, 0], size: [0.84, 0.54, 0.62], taper: [1.24, 1.02], from: 'base', patch: shirt }).box({ at: [0, 0.48, -0.05], size: [1.04, 0.34, 0.62], taper: [0.72, 0.72], from: 'base', patch: shirt })
        .poly({ patch: apron, points: [[-0.36, -0.1, 0.34], [0.36, -0.1, 0.34], [0.32, 0.62, 0.36], [-0.32, 0.62, 0.36]] })
        .box({ at: [-0.28, 0.68, 0.3], size: [0.08, 0.24, 0.06], color: HIDE }).box({ at: [0.28, 0.68, 0.3], size: [0.08, 0.24, 0.06], color: HIDE });
    }, [0, 0, 0], true);
    this.part(J.head, (b) => {
      b.box({ at: [0, -0.02, 0], size: [0.72, 0.52, 0.5], taper: [0.84, 0.86], from: 'base', patch: skin }).box({ at: [0, -0.1, 0.08], size: [0.54, 0.18, 0.44], from: 'base', color: PINK_D })
        .box({ at: [0, 0.44, -0.04], size: [0.66, 0.16, 0.54], taper: [0.7, 0.75], from: 'base', patch: scarf }).box({ at: [-0.02, 0.57, -0.14], size: [0.2, 0.12, 0.16], rot: [0, 0, 0.4], patch: scarf })
        .tube({ points: [[0.2, 0.06, 0.28], [0.29, 0.06, 0.4], [0.3, 0.19, 0.44]], radii: [0.05, 0.04, 0.012], color: '#f0e8d0' });
    }, [0, 0, 0], true);
    this.face = this.faces(J.head, [0, 0.24, 0.262], [0.66, 0.42], faces);
    this.part(J.head, (b) => { b.box({ at: [0, 0.13, 0.36], size: [0.34, 0.25, 0.24], taper: 0.92, patch: skin, faces: { front: snout } }).box({ at: [-0.04, -0.01, 0.34], size: [0.3, 0.05, 0.08], rot: [0, 0, 0.07], color: '#5a2a2a' }); }, [0, 0, 0], true);
    const ear = (s: 1 | -1) => { const g = this.pivot(J.head, s * 0.3, 0.46, 0.02); this.part(g, (b) => { b.tube({ points: [[0, 0, 0], [s * 0.2, 0.12, 0.02], [s * 0.34, -0.1, 0.1]], radii: [0.12, 0.1, 0.015], color: PINK }); if (s < 0) b.box({ at: [-0.27, 0.02, 0.07], size: [0.1, 0.05, 0.14], color: PINK_D }); }, [0, 0, 0]); return g; };
    this.earL = ear(1); this.earR = ear(-1);
    for (const s of [1, -1] as const) {
      const [arm, fore, hand, leg, shin, foot] = s > 0 ? [J.armL, J.foreL, J.handL, J.legL, J.shinL, J.footL] : [J.armR, J.foreR, J.handR, J.legR, J.shinR, J.footR];
      this.part(arm, (b) => { b.box({ at: [0, 0.06, 0], size: [0.34, 0.26, 0.34], taper: 0.8, from: 'top', patch: shirt }).box({ at: [0, -0.16, 0], size: [0.24, 0.3, 0.26], from: 'top', patch: skin }); });
      // the forearms are the point of her
      this.part(fore, (b) => { b.lathe({ profile: [[0.14, -0.52], [0.27, -0.4], [0.29, -0.2], [0.17, 0.02]], sides: 7, patch: skin, color: '#ffece4' }).lathe({ profile: [[0.17, -0.52], [0.25, -0.46], [0.29, -0.3]], sides: 7, patch: wrap }); }, [0, 0, 0], true);
      this.part(hand, (b) => { b.box({ at: [0, -0.11, 0.01], size: [0.34, 0.26, 0.32], taper: 1.08, patch: skin }).box({ at: [0, -0.24, 0.02], size: [0.3, 0.07, 0.3], color: PINK_D }); });
      this.part(leg, (b) => { b.box({ at: [0, 0.02, 0], size: [0.34, 0.36, 0.38], taper: 0.95, from: 'top', patch: shirt }); });
      this.part(shin, (b) => { b.box({ at: [0, 0, 0], size: [0.24, 0.26, 0.26], from: 'top', patch: skin }); });
      this.part(foot, (b) => { b.box({ at: [0, -0.12, 0.06], size: [0.28, 0.14, 0.38], taper: [0.9, 0.8], from: 'base', color: '#3a2a28' }).box({ at: [0, -0.12, 0.26], size: [0.04, 0.1, 0.03], from: 'base', color: PINK_D }); });
    }
    // the hammer: she never puts it down
    this.part(this.rig.grip, (b) => {
      b.tube({ points: [[0, -0.22, 0], [0, 0.62, 0]], radii: 0.055, color: '#8a6238' }).box({ at: [0, 0.74, 0.04], size: [0.34, 0.32, 0.56], color: IRON })
        .box({ at: [0, 0.74, 0.35], size: [0.38, 0.36, 0.08], color: '#9aa0ac' }).box({ at: [0, 0.74, -0.27], size: [0.38, 0.36, 0.08], color: '#9aa0ac' }).box({ at: [0, 0.74, 0.04], size: [0.36, 0.34, 0.12], color: '#c8642a' });
    });
    // the apron's hem swings below the belt
    const hem = this.pivot(J.hips, 0, 0.14, 0.33), loose: Dangle = { node: hem, rest: new THREE.Euler(-0.06, 0, 0), loose: 0.3, settle: 0.25 };
    this.part(hem, (b) => { b.poly({ patch: apron, points: [[-0.34, -0.52, 0.02], [0.34, -0.52, 0.02], [0.38, 0, 0], [-0.38, 0, 0]] }); });
    this.dangles.add([loose], this.rig.root);
    this.ready();
  }
  protected override habit(p: Pose): void {
    const B = this.beat;
    if (B.mood === 'scared') return;
    // hammer over the shoulder; every so often it comes down on nothing with a clang of intent
    const c = B.t % 6.5, strike = B.speed < 0.03 && B.mood !== 'sit' && !B.talking && c < 1.4;
    if (strike) { const up = c < 0.9; p.wx = up ? 0.34 : 0.78; p.wy = up ? 1.75 : 0.8; p.wa = up ? 2.0 : -0.25; p.wz = 0.5; p.cp += up ? -0.14 : 0.24; }
    else if (B.mood === 'sit') { p.wx = 0.62; p.wy = 0.9; p.wa = 1.57; p.wz = 0.45; }
    else { p.wx = 0.16; p.wy = 1.24; p.wa = 2.35; p.wz = 0.68; }
    if (!B.talking && B.speed < 0.03 && B.mood !== 'sit') { p.lx = 0.14; p.ly = 0.96; p.lz = -0.74; }
  }
  protected draw(B: Beat): void {
    const flick = (B.t * 1.3) % 4 < 0.2 ? 0.45 : 0, down = B.mood === 'scared' ? -0.6 : 0;
    this.earL.rotation.z = down + flick; this.earR.rotation.z = -down;
    this.face(B.mood === 'scared' ? 'scared' : B.mouth ? 'talk' : B.blink ? 'blink' : 'rest');
  }
  protected override live(n: Npc, frame: Frame, lamp: Lamp, dt: number, stepped: boolean): void {
    super.live(n, frame, lamp, dt, stepped);
    this.root.updateMatrixWorld(true); this.dangles.update(dt, frame.time, this.beat.speed, this.root);
  }
  override reset(): void { super.reset(); this.dangles.reset(); }
}
