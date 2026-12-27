/** Old Slate: a very old tortoise who carries a shrine roof for a shell, sweeps what's already clean, and peers. */
import type { Frame, Npc } from '../../types';
import type { Lamp } from '../foes/model';
import type { Build, Patch } from '../kit';
import { Villager, type Beat, type PeopleKit } from './common';

const SKIN = '#8a9a6a', SKIN_D = '#66764e', TILE = '#4a5a68', MOSS = '#6d8a3e';
type Face = 'rest' | 'blink' | 'talk' | 'scared';

export class Keeper extends Villager {
  private readonly hips; private readonly neck; private readonly head; private readonly armL; private readonly armR; private readonly broom; private readonly legL; private readonly legR; private readonly face;
  constructor(kit: PeopleKit) {
    super(kit, 1); this.offset = 0.3;
    const A = kit.atlas;
    const skin = A.patch(12, 12, (p) => { p.fill(SKIN); for (let y = 1; y < 12; y += 3) for (let x = y % 2; x < 12; x += 4) p.dot(x, y, SKIN_D).dot(x + 1, y + 1, SKIN_D); });
    const tiles = A.patch(24, 16, (p) => { p.fill(TILE); for (let x = 0; x < 24; x += 3) p.rect(x, 0, 1, 16, '#2f3b47').rect(x + 1, 0, 1, 16, '#647786'); for (let y = 3; y < 16; y += 4) p.rect(0, y, 24, 1, '#2f3b47'); p.speckle(MOSS, 0.12).rect(0, 0, 9, 3, MOSS).rect(15, 2, 6, 2, MOSS).rect(2, 3, 3, 2, '#8aa84a'); });
    const eave = A.patch(24, 4, (p) => { p.fill('#2f3b47'); for (let x = 1; x < 24; x += 3) p.rect(x, 1, 2, 2, '#8c9aa4'); p.rect(0, 0, 8, 1, MOSS).rect(17, 0, 4, 1, MOSS); });
    const plank = A.patch(16, 10, (p) => p.fill('#5a3d2a').rect(0, 0, 16, 1, '#7a5636').rect(0, 4, 16, 1, '#3c281c').rect(0, 8, 16, 1, '#3c281c').speckle(MOSS, 0.06));
    const belly = A.patch(14, 14, (p) => { p.fill('#c9b27a'); for (let y = 3; y < 14; y += 4) p.rect(0, y, 14, 1, '#9a8354'); p.rect(7, 0, 1, 14, '#9a8354').rect(1, 1, 3, 2, '#dcc894'); });
    const robe = A.patch(14, 6, (p) => p.fill('#8c3b30').rect(0, 0, 14, 1, '#c9a468').rect(0, 5, 14, 1, '#5e261f').dot(4, 3, '#c9a468').dot(10, 2, '#c9a468'));
    const straw = A.patch(10, 10, (p) => { p.fill('#c9a455'); for (let x = 0; x < 10; x += 2) p.rect(x, 0, 1, 10, '#9a7a38'); p.rect(0, 1, 10, 2, '#b5382e'); for (let x = 1; x < 10; x += 3) p.clear(x, 8, 1, 2); });
    // spectacles are the face: two huge lenses, one sitting a pixel lower, eyes too small behind them
    const face = (eyes: 'open' | 'shut' | 'wide', mouth: boolean): Patch => A.patch(22, 16, (p) => {
      const lens = (x: number, y: number): void => { p.rows(x, y, { o: '#2a1c14', l: '#d8ecd8', w: '#ffffff' }, ['..ooooo..', '.olllllo.', 'olwwllllo', 'olwllllllo', 'ollllllllo', 'olllllllo', '.olllllo.', '..ooooo..']); };
      p.fill(SKIN); lens(1, 1); lens(12, 2); p.rect(10, 4, 2, 1, '#2a1c14');
      if (eyes === 'open') p.rect(5, 5, 2, 2, '#1c1614').rect(15, 6, 1, 2, '#1c1614');
      else if (eyes === 'wide') p.rect(4, 4, 3, 3, '#1c1614').rect(15, 5, 3, 3, '#1c1614');
      else p.rect(3, 6, 5, 1, '#1c1614').rect(14, 7, 5, 1, '#1c1614');
      if (mouth) p.rect(7, 11, 8, 4, '#3a2418').rect(8, 14, 6, 1, '#a0584a'); else p.rect(4, 12, 14, 1, '#3c4a2c').dot(3, 11, '#3c4a2c').dot(18, 13, '#3c4a2c');
      p.rect(10, 9, 1, 1, SKIN_D).rect(12, 9, 1, 1, SKIN_D);
    });
    const faces: Record<Face, Patch> = { rest: face('open', false), blink: face('shut', false), talk: face('open', true), scared: face('wide', true) };

    const body = this.body;
    const leg = (s: 1 | -1) => { const g = this.pivot(body, s * 0.28, 0.52, -0.02); this.part(g, (b) => { b.box({ at: [0, 0, 0], size: [0.3, 0.52, 0.3], taper: 0.85, from: 'top', patch: skin }).box({ at: [0, -0.52, 0.06], size: [0.34, 0.12, 0.42], from: 'base', color: SKIN_D }); for (const x of [-0.1, 0.02, 0.12]) b.box({ at: [x, -0.5, 0.29], size: [0.07, 0.08, 0.07], color: '#e4d8b0' }); }); return g; };
    this.legL = leg(1); this.legR = leg(-1);
    this.hips = this.pivot(body, 0, 0.5, 0);
    // trunk: plastron in front, plank shell behind, sash round the middle
    this.part(this.hips, (b) => {
      b.box({ at: [0, -0.04, 0.04], size: [0.66, 0.68, 0.42], taper: [0.82, 0.9], from: 'base', patch: skin, faces: { front: belly } })
        .box({ at: [0, -0.02, -0.26], size: [0.92, 0.82, 0.3], taper: [0.8, 0.7], lean: [0, 0.03], from: 'base', patch: plank })
        .box({ at: [0, 0.06, 0.05], size: [0.71, 0.13, 0.47], patch: robe });
    });
    // the roof: two tiers of hip roof with lifted corners, riding high on the back
    this.part(this.hips, (b) => {
      const roof = (y: number, w: number, d: number, h: number, z: number): void => {
        b.box({ at: [0, y, z], size: [w, 0.1, d], from: 'base', patch: eave, faces: { top: tiles, bottom: '#3c281c' } })
          .box({ at: [0, y + 0.1, z], size: [w * 0.92, h, d * 0.92], taper: [0.5, 0.2], from: 'base', patch: tiles });
        for (const sx of [-1, 1]) for (const sz of [-1, 1]) b.box({ at: [sx * (w / 2 + 0.02), y + 0.13, z + sz * (d / 2 + 0.02)], size: [0.16, 0.09, 0.16], rot: [-sz * 0.6, 0, sx * 0.6], color: '#8c9aa4' });
      };
      roof(0.52, 1.42, 1.0, 0.34, -0.48); this.lantern(b);
      b.box({ at: [0, 0.94, -0.48], size: [0.46, 0.14, 0.34], from: 'base', color: '#8c3b30' }); roof(1.06, 0.72, 0.56, 0.2, -0.48);
      b.box({ at: [0, 1.35, -0.48], size: [0.5, 0.09, 0.12], from: 'base', color: '#2f3b47' });
      for (const sx of [-1, 1]) b.box({ at: [sx * 0.22, 1.42, -0.48], size: [0.1, 0.18, 0.1], rot: [0, 0, -sx * 0.4], taper: 0.4, from: 'base', color: '#c9a468' });
      // moss tufts and one hopeful sprig
      b.box({ at: [-0.42, 0.82, -0.16], size: [0.3, 0.1, 0.26], taper: 0.6, color: MOSS }).box({ at: [0.5, 0.7, -0.82], size: [0.26, 0.14, 0.22], taper: 0.5, color: '#8aa84a' })
        .tube({ points: [[0.1, 1.4, -0.5], [0.12, 1.62, -0.52], [0.24, 1.72, -0.52]], radii: 0.02, color: MOSS }).box({ at: [0.29, 1.73, -0.52], size: [0.16, 0.08, 0.1], rot: [0, 0, 0.3], color: '#8aa84a' });
    }, [0, 0, 0], true);
    // neck: long, up and forward, with the head on the end
    this.neck = this.pivot(this.hips, 0, 0.55, 0.14);
    this.part(this.neck, (b) => { b.tube({ points: [[0, 0, 0], [0, 0.12, 0.42], [0, 0.4, 0.66], [0, 0.68, 0.74]], radii: [0.18, 0.14, 0.12, 0.12], sides: 5, color: '#b4c08a', patch: skin }).box({ at: [0, 0.02, 0.07], size: [0.4, 0.14, 0.34], color: SKIN_D }); });
    this.head = this.pivot(this.neck, 0, 0.72, 0.78);
    this.part(this.head, (b) => {
      b.box({ at: [0, -0.02, 0], size: [0.56, 0.4, 0.46], taper: [0.85, 0.9], patch: skin }).box({ at: [0, 0.22, -0.02], size: [0.42, 0.08, 0.34], color: SKIN_D })
        .box({ at: [0, -0.19, 0.14], size: [0.36, 0.14, 0.3], color: '#c9b27a' });
      // eyebrows like old thatch, one higher than the other
      b.box({ at: [-0.18, 0.21, 0.25], size: [0.22, 0.08, 0.07], rot: [0, 0, 0.35], color: '#e8e4d8' }).box({ at: [0.18, 0.17, 0.25], size: [0.22, 0.08, 0.07], rot: [0, 0, -0.2], color: '#e8e4d8' })
        .box({ at: [-0.31, 0.14, 0.2], size: [0.08, 0.14, 0.05], color: '#e8e4d8' }).box({ at: [0.31, 0.1, 0.2], size: [0.08, 0.14, 0.05], color: '#e8e4d8' })
        .box({ at: [0, -0.34, 0.2], size: [0.14, 0.24, 0.06], taper: 3, color: '#e8e4d8' });
    }, [0, 0, 0], true);
    this.face = this.faces(this.head, [0, 0.01, 0.245], [0.56, 0.4], faces);
    const arm = (s: 1 | -1) => { const g = this.pivot(this.hips, s * 0.42, 0.5, 0.06); this.part(g, (b) => { b.box({ at: [0, 0, 0], size: [0.18, 0.42, 0.2], from: 'top', patch: robe }).box({ at: [0, -0.4, 0.02], size: [0.19, 0.24, 0.2], from: 'top', patch: skin }); }, [0, 0, 0], true); return g; };
    this.armL = arm(1); this.armR = arm(-1);
    // the broom is held out in front, taller than he is when he leans on it
    this.broom = this.pivot(body, -0.2, 0.92, 0.72);
    this.part(this.broom, (b) => {
      b.tube({ points: [[0, -0.55, 0], [0, 0.62, 0]], radii: 0.05, color: '#a87a4c' })
        .box({ at: [0, -0.55, 0], size: [0.18, 0.1, 0.16], color: '#b5382e' })
        .box({ at: [0, -0.6, 0], size: [0.22, 0.32, 0.18], taper: [0.4, 0.5], from: 'top', patch: straw }).box({ at: [0, -0.6, 0], size: [0.62, 0.34, 0.14], taper: [0.3, 0.9], from: 'top', patch: straw });
    });
    this.ready();
  }
  /** A little paper lantern under the near eave: the thing you see at night. */
  private lantern(b: Build): void {
    for (const sx of [-1, 1]) b.box({ at: [sx * 0.68, 0.62, 0.14], size: [0.02, 0.16, 0.02], color: '#2a1c14' }).box({ at: [sx * 0.68, 0.46, 0.14], size: [0.14, 0.18, 0.14], color: '#ffb44a', glow: 0.85 });
  }

  protected draw(B: Beat): void {
    const t = B.t, sin = Math.sin, walking = B.speed > 0.04, w = B.stride * Math.PI * 1.5, sit = B.mood === 'sit', scared = B.mood === 'scared';
    this.legL.rotation.x = walking ? sin(w) * 0.55 : sit ? -1.35 : 0; this.legR.rotation.x = walking ? -sin(w) * 0.55 : sit ? -1.35 : 0;
    this.legL.position.y = this.legR.position.y = sit ? 0.18 : 0.52;
    this.hips.position.y = (sit ? 0.14 : 0.5) + (walking ? Math.abs(sin(w)) * 0.05 : sin(t * 1.3) * 0.015) - (scared ? 0.22 : 0);
    this.hips.rotation.set(scared ? 0.18 : 0.04, 0, walking ? sin(w) * 0.06 : 0);
    // the neck: slow to look, sometimes far too far out; pulled right in when frightened
    const far = Math.max(0, sin(t * 0.37 + 1)) ** 8, nod = walking ? sin(w * 2) * 0.05 : sin(t * 1.3) * 0.03;
    this.neck.scale.setScalar(1); this.neck.scale.z = scared ? 0.3 : 1 + far * 0.25 + (B.talking ? 0.1 : 0); this.neck.scale.y = scared ? 0.42 : sit ? 0.8 : 1 - far * 0.1;
    this.neck.rotation.set(nod + (B.talking ? sin(t * 5) * 0.06 : 0) + (scared ? sin(t * 40) * 0.03 : 0), -0.18, 0);
    this.head.scale.set(1.12, 1.12 / this.neck.scale.y, 1.12 / Math.max(0.6, this.neck.scale.z));
    this.head.rotation.set(sit ? 0.2 + sin(t * 0.9) * 0.08 : -nod, -0.42, (B.talking ? sin(t * 2.2) * 0.14 : far * 0.3) + sin(t * 0.5) * 0.05);
    // sweeping: three strokes, then a long lean on the handle
    const c = t % 7, sweep = !walking && !sit && !scared && !B.talking && c < 3 ? sin(c * Math.PI * 2) : 0;
    this.broom.position.set(-0.3 + sweep * 0.05, sit ? 0.34 : 0.92, scared ? 0.45 : 0.74 + sweep * 0.14);
    this.broom.rotation.set(sit ? -1.45 : -sweep * 0.5 - 0.08 + (walking ? 0.25 : 0), 0, sit ? -0.3 : scared ? 0.5 : 0.06 + sweep * 0.1);
    this.armR.rotation.set(sit ? -0.6 : -1.0 - sweep * 0.3, 0, scared ? -0.5 : 0.05);
    this.armL.rotation.set(scared ? -2.2 : B.talking ? -1.1 + sin(t * 4) * 0.35 : sit ? -0.6 : walking ? sin(w) * 0.4 - 0.2 : -0.9 - sweep * 0.3, 0, B.talking ? 0.2 : -0.1);
    this.face(scared ? 'scared' : B.mouth ? 'talk' : B.blink || (sit && t % 9 > 4) ? 'blink' : 'rest');
  }
  protected override live(n: Npc, _frame: Frame, lamp: Lamp): void { lamp(n.x + n.facing * 0.3, n.y + 1.1, 0.9, 2.6, '#ffb45a', 0.18); }
}
