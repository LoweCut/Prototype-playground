/** The tailor: what's left of a singer. Sees through, floats, trails sleeves twice her arms, and only finished painting one side. */
import * as THREE from 'three';
import type { Frame, Npc } from '../../types';
import type { Lamp } from '../foes/model';
import { bindFx, newFx, type Fx, type Patch } from '../kit';
import { Villager, type Beat, type PeopleKit } from './common';

const PALE = '#d4e8ee', SHADE = '#9cc0d0', TRIM = '#c0485c', HAIR = '#1e1a2c', GOLD = '#e8c870';
type Face = 'rest' | 'blink' | 'talk' | 'scared';
const LINKS = 5;

export class Tailor extends Villager {
  private readonly float; private readonly head; private readonly face; private readonly hairFall: THREE.Group;
  private readonly arms: THREE.Group[] = []; private readonly sleeves: THREE.Group[][] = []; private readonly trail: THREE.Group[] = [];
  private readonly solid: Fx = newFx();
  constructor(kit: PeopleKit) {
    super(kit, 5); this.offset = 0.8;
    const A = kit.atlas, glow = 0.45;
    const robe = A.patch(18, 18, (p) => { p.fill(PALE); for (let x = 2; x < 18; x += 5) p.rect(x, 0, 1, 18, SHADE); p.rect(0, 15, 18, 3, '#7aa8bc'); for (let x = 1; x < 18; x += 4) p.dot(x, 16, PALE); p.rows(4, 5, { r: TRIM }, ['.r.', 'rrr', '.r.']).rows(11, 9, { r: TRIM }, ['.r.', 'rrr', '.r.']); });
    const silk = A.patch(10, 10, (p) => p.fill('#eef8f8').rect(0, 0, 1, 10, SHADE).rect(9, 0, 1, 10, SHADE).rect(5, 0, 1, 10, '#c4dce4'));
    const collar = A.patch(14, 6, (p) => { p.fill(TRIM).rect(0, 0, 14, 1, GOLD).rect(0, 5, 14, 1, GOLD); for (let x = 2; x < 14; x += 4) p.dot(x, 3, GOLD); });
    const hair = A.patch(10, 14, (p) => p.fill(HAIR).rect(2, 0, 1, 14, '#3c3458').rect(7, 2, 1, 10, '#3c3458'));
    // the left half is painted for the stage; the right is as grey as the day she died
    const face = (eyes: 'open' | 'shut' | 'wide', mouth: boolean): Patch => A.patch(18, 18, (p) => {
      p.fill('#aab8bc').rect(9, 0, 9, 18, '#fff6ee');
      p.rect(10, 4, 7, 5, '#f0788c').rect(11, 9, 6, 2, '#f8a8b0').rect(10, 3, 7, 1, HAIR).dot(16, 2, HAIR).dot(17, 1, HAIR);
      p.rect(2, 4, 5, 1, '#7a8c94');
      if (eyes === 'shut') p.rect(2, 7, 5, 1, '#3a4a54').rect(11, 7, 5, 1, HAIR).dot(16, 6, HAIR);
      else { const s = eyes === 'wide' ? 1 : 0; p.rect(3, 6 - s, 3, 2 + s * 2, '#2a343c').rect(11, 6 - s, 4, 2 + s * 2, HAIR).rect(15, 5 - s, 2, 1, HAIR).dot(12, 6, '#ffffff'); }
      p.rect(4, 8, 1, 6, '#8a9ca4');   // one tear track, on the bare side
      if (mouth) p.rect(7, 12, 4, 4, '#3a1420').rect(9, 12, 2, 1, '#e03048'); else p.rect(7, 13, 2, 1, '#6a7a80').rect(9, 12, 3, 2, '#e03048');
    });
    const faces: Record<Face, Patch> = { rest: face('open', false), blink: face('shut', false), talk: face('open', true), scared: face('wide', true) };

    this.float = this.pivot(this.body, 0, 0.3, 0);
    // skirt: full at the hem line, then nothing much
    this.part(this.float, (b) => {
      b.lathe({ profile: [[0.54, 0.34], [0.46, 0.66], [0.22, 1.16]], sides: 8, patch: robe, squash: 0.8, glow })
        .lathe({ profile: [[0.22, 1.16], [0.3, 1.46], [0.34, 1.66], [0.14, 1.82]], sides: 8, patch: robe, squash: 0.75, glow })
        .lathe({ profile: [[0.245, 1.11], [0.245, 1.24]], sides: 8, patch: collar, squash: 0.82, glow })
        .box({ at: [0, 1.7, 0.02], size: [0.66, 0.14, 0.4], taper: 0.55, patch: collar, glow })
        .poly({ patch: collar, glow, points: [[-0.08, 0.5, 0.47], [0.08, 0.5, 0.47], [0.07, 1.14, 0.22], [-0.07, 1.14, 0.22]] });
    });
    for (const [x, z, len] of [[-0.24, 0.05, 0.56], [0.26, -0.05, 0.44], [0.02, -0.2, 0.68]] as const) {
      const g = this.pivot(this.float, x, 0.38, z); this.trail.push(g);
      this.part(g, (b) => { b.tube({ points: [[0, 0.06, 0], [x * 0.3, -len * 0.5, -0.06], [x * 0.7, -len, -0.16]], radii: [0.2, 0.09, 0.006], sides: 5, patch: silk, color: SHADE, glow }); });
    }
    this.head = this.pivot(this.float, 0, 1.82, 0.04);
    this.hairFall = this.pivot(this.head, 0, 0.3, -0.2);
    this.part(this.hairFall, (b) => { b.box({ at: [0, 0.06, -0.03], size: [0.5, 1.2, 0.12], taper: [1.0, 1], from: 'top', patch: hair }).box({ at: [0.05, -1.12, -0.05], size: [0.3, 0.3, 0.08], taper: 2, patch: hair }); });
    // headdress, hair and face are a little more there than the rest of her
    const solid = [this.part(this.head, (b) => {
      b.box({ at: [0, 0.0, -0.03], size: [0.46, 0.56, 0.36], taper: [0.86, 0.86], from: 'base', patch: hair });
      for (const s of [-1, 1]) b.box({ at: [s * 0.24, -0.1, 0.13], size: [0.09, 0.54, 0.06], patch: hair });
      b.box({ at: [0, 0.5, 0.08], size: [0.6, 0.13, 0.26], from: 'base', patch: collar, glow })
        .box({ at: [0, 0.62, 0.06], size: [0.2, 0.22, 0.12], taper: 0.3, from: 'base', color: GOLD, glow });
      for (const s of [-1, 1]) {
        b.box({ at: [s * 0.2, 0.62, 0.1], size: [0.17, 0.17, 0.14], rot: [0, 0, s * 0.7], color: '#e03048', glow: 0.7 })
          .box({ at: [s * 0.38, 0.54, 0.02], size: [0.14, 0.14, 0.12], rot: [0, 0, s * 0.4], color: '#7ad0e0', glow: 0.7 })
          .box({ at: [s * 0.34, 0.34, 0.08], size: [0.035, 0.34, 0.035], color: GOLD, glow }).box({ at: [s * 0.34, 0.14, 0.08], size: [0.1, 0.1, 0.1], color: '#e03048', glow: 0.7 });
      }
    }, [0, 0, 0], true)];
    this.face = this.faces(this.head, [0, 0.25, 0.165], [0.46, 0.48], faces);
    solid.push(this.head.children[this.head.children.length - 1] as THREE.Mesh);
    for (const s of [1, -1]) {
      const arm = this.pivot(this.float, s * 0.34, 1.64, 0.02); this.arms.push(arm);
      this.part(arm, (b) => { b.box({ at: [0, 0.04, 0], size: [0.2, 0.44, 0.22], taper: 0.7, from: 'top', patch: robe, glow }).box({ at: [0, -0.4, 0], size: [0.3, 0.07, 0.24], color: TRIM, glow }); });
      // water sleeves: a chain of silk panels, each trailing the one above
      const chain: THREE.Group[] = []; let at: THREE.Object3D = arm;
      for (let i = 0; i < LINKS; i++) {
        const g = this.pivot(at, 0, i ? -0.25 : -0.42, 0), top = 0.3 - i * 0.015, low = 0.29 - i * 0.02 + (i === LINKS - 1 ? 0.04 : 0); chain.push(g); at = g;
        this.part(g, (b) => { b.poly({ patch: silk, glow, points: [[-low / 2, -0.27, 0], [low / 2, -0.27, 0], [top / 2, 0, 0], [-top / 2, 0, 0]] }).poly({ patch: silk, glow, points: [[0, -0.27, -low / 2], [0, -0.27, low / 2], [0, 0, top / 2], [0, 0, -top / 2]] }); });
      }
      this.sleeves.push(chain);
    }
    this.ready();
    this.fx.fade = 0.72; this.solid.fade = 0.95; this.head.traverse((o) => { if (o instanceof THREE.Mesh && o.parent !== this.hairFall) bindFx(o, this.solid); });
  }
  protected draw(B: Beat): void {
    const t = B.t, sin = Math.sin, moving = B.speed > 0.04, scared = B.mood === 'scared', sit = B.mood === 'sit';
    this.float.position.y = (sit ? 0.14 : 0.32) + sin(t * 1.6) * 0.09;
    this.float.rotation.set(moving ? 0.24 : sit ? -0.06 : 0, 0, sin(t * 0.9) * 0.035 + (scared ? sin(t * 30) * 0.03 : 0));
    // the head tips further than a neck should let it, and holds there
    const tip = t % 8 > 5.5 ? 0.5 : sin(t * 0.7) * 0.06;
    this.head.rotation.set(sit ? 0.3 : B.talking ? sin(t * 4) * 0.08 - 0.08 : 0, -0.55, scared ? 0 : B.talking ? sin(t * 2) * 0.2 : tip);
    this.hairFall.rotation.x = moving ? 0.4 : sin(t * 1.1) * 0.05 + 0.04;
    // one sleeve raised to sing; both over the face when frightened
    const sing = B.talking ? 1 : !moving && !sit && !scared && t % 10 < 3 ? Math.min(1, t % 10, 3 - (t % 10)) : 0;
    this.arms[0]!.rotation.set(scared ? -2.3 : -sing * 1.5 - 0.1, 0, scared ? -0.3 : 0.5 + sing * 0.5);
    this.arms[1]!.rotation.set(scared ? -2.3 : sit ? -0.5 : 0, 0, scared ? 0.3 : -0.75 - sing * sin(t * 2.4) * 0.15);
    for (let a = 0; a < 2; a++) {
      const chain = this.sleeves[a]!, arm = this.arms[a]!, s = a ? -1 : 1;
      for (let i = 0; i < LINKS; i++) {
        const g = chain[i]!, wave = sin(t * 2.6 - i * 0.9 + a * 2);
        // the first link undoes the arm's lift so the silk falls, then each one swings a little later
        g.rotation.set((i === 0 ? -arm.rotation.x * 0.65 : i === 1 ? -arm.rotation.x * 0.3 : 0) + (moving ? 0.2 : 0) + wave * 0.1, 0, (i === 0 ? -arm.rotation.z * 0.6 : 0) + s * 0.1 * (i - 2) * (scared ? 0.2 : 1) + wave * 0.07);
      }
    }
    for (let i = 0; i < this.trail.length; i++) this.trail[i]!.rotation.set((moving ? 0.5 : 0) + sin(t * 2 + i * 2) * 0.14, 0, sin(t * 1.4 + i) * 0.12);
    this.face(scared ? 'scared' : B.mouth ? 'talk' : B.blink ? 'blink' : 'rest');
  }
  protected override live(n: Npc, _frame: Frame, lamp: Lamp): void { lamp(n.x, n.y + 1.6, 0.9, 3.4, '#8ad8f0', 0.4); }
}
