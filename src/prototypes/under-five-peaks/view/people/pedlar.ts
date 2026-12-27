/** The pedlar: a fox under more shop than fox. Pots, paper lanterns, rolled mats, and a parasol that has never opened. */
import * as THREE from 'three';
import type { Frame, Npc } from '../../types';
import type { Lamp } from '../foes/model';
import { Dangles } from '../hero/dangle';
import type { Dangle } from '../rig';
import type { Patch } from '../kit';
import { Villager, type Beat, type PeopleKit, type V } from './common';

const FOX = '#d06a2c', FOX_D = '#8e401c', CREAM = '#f0e0c0', SOCK = '#32201c', JACKET = '#3e6a62';
type Face = 'rest' | 'blink' | 'talk' | 'scared';

export class Pedlar extends Villager {
  private readonly trunk; private readonly head; private readonly pack; private readonly tail; private readonly face; private readonly ears: THREE.Group[] = [];
  private readonly legs: { hip: THREE.Group; knee: THREE.Group }[] = []; private readonly arms: THREE.Group[] = [];
  private readonly dangles = new Dangles(); private readonly lantern; private readonly at = new THREE.Vector3();
  constructor(kit: PeopleKit) {
    super(kit, 2); this.offset = 0.55;
    const A = kit.atlas;
    const fur = A.patch(12, 12, (p) => { p.fill(FOX); for (let y = 1; y < 12; y += 3) for (let x = (y % 2) * 2; x < 12; x += 4) p.dot(x, y, FOX_D).dot(x + 1, y + 1, FOX_D); });
    const jacket = A.patch(14, 14, (p) => { p.fill(JACKET).rect(0, 12, 14, 2, '#c9a468').rect(5, 0, 4, 12, CREAM).rect(4, 0, 1, 12, '#284640').rect(9, 0, 1, 12, '#284640').dot(7, 4, '#b5382e').dot(7, 8, '#b5382e'); });
    const cloth = A.patch(16, 16, (p) => { p.fill('#4c5c8c'); for (let i = 0; i < 16; i += 5) p.rect(i, 0, 1, 16, '#6c7cb0').rect(0, i + 2, 16, 1, '#34406a'); p.rect(2, 9, 5, 4, '#c8782a').rect(2, 9, 5, 1, '#e8a050'); });
    const wood = A.patch(10, 10, (p) => p.fill('#8a6238').rect(0, 0, 10, 1, '#b08a50').rect(0, 4, 10, 1, '#5c3e24').rect(0, 8, 10, 1, '#5c3e24'));
    const mat = A.patch(16, 8, (p) => { p.fill('#c9b46a'); for (let x = 0; x < 16; x += 2) p.rect(x, 0, 1, 8, '#a08a48'); p.rect(3, 0, 2, 8, '#b5382e').rect(11, 0, 2, 8, '#b5382e'); });
    const mat2 = A.patch(16, 8, (p) => { p.fill('#9a4a5a'); for (let x = 1; x < 16; x += 4) p.rect(x, 0, 2, 8, '#d88a7a'); });
    const paper = A.patch(8, 10, (p) => p.fill('#ffa838').rect(1, 0, 1, 10, '#d8542a').rect(5, 0, 1, 10, '#d8542a').rect(2, 3, 3, 4, '#ffe088').rect(0, 0, 8, 2, '#8e2a22').rect(0, 8, 8, 2, '#8e2a22'));
    const pot = A.patch(12, 8, (p) => p.fill('#525866').rect(2, 0, 2, 8, '#9aa4b4').rect(0, 2, 12, 1, '#363a46'));
    // narrow smiling slits, one eye open a fraction more than the other, and too many teeth when it talks
    const face = (eyes: 'sly' | 'shut' | 'wide', mouth: boolean): Patch => A.patch(20, 14, (p) => {
      p.fill(FOX).rect(0, 7, 20, 7, CREAM).rect(8, 5, 4, 3, CREAM).rect(2, 2, 6, 1, FOX_D).rect(12, 1, 6, 1, FOX_D);
      if (eyes === 'shut') p.rect(2, 5, 5, 1, SOCK).rect(13, 4, 5, 1, SOCK);
      else if (eyes === 'wide') p.rect(2, 3, 5, 4, '#ffe060').rect(13, 3, 5, 4, '#ffe060').rect(4, 4, 2, 2, SOCK).rect(14, 4, 2, 2, SOCK);
      else p.rect(2, 4, 5, 2, '#ffd040').rect(4, 4, 1, 2, SOCK).dot(1, 3, SOCK).rect(13, 3, 5, 3, '#ffd040').rect(15, 3, 1, 3, SOCK).dot(18, 2, SOCK);
      if (mouth) p.rect(4, 9, 12, 4, '#4a1a18').rect(5, 9, 10, 1, '#ffffff').dot(5, 10, '#ffffff').dot(14, 10, '#ffffff'); else p.rect(5, 10, 11, 1, SOCK).dot(4, 9, SOCK).dot(16, 9, SOCK).dot(17, 8, SOCK);
    });
    const faces: Record<Face, Patch> = { rest: face('sly', false), blink: face('shut', false), talk: face('sly', true), scared: face('wide', true) };

    const body = this.body;
    for (const s of [1, -1]) {
      const hip = this.pivot(body, s * 0.18, 0.82, 0), knee = this.pivot(hip, 0, -0.4, 0);
      this.part(hip, (b) => { b.box({ at: [0, 0.04, 0], size: [0.22, 0.46, 0.26], taper: 1.3, from: 'top', patch: fur }); });
      this.part(knee, (b) => { b.box({ at: [0, 0, -0.02], size: [0.13, 0.36, 0.15], taper: 1.2, from: 'top', color: SOCK }).box({ at: [0, -0.42, 0.06], size: [0.19, 0.11, 0.34], from: 'base', color: SOCK }).box({ at: [0, -0.42, 0.22], size: [0.19, 0.06, 0.05], from: 'base', color: CREAM }); });
      this.legs.push({ hip, knee });
    }
    this.trunk = this.pivot(body, 0, 0.82, 0);
    this.part(this.trunk, (b) => {
      b.box({ at: [0, -0.06, 0], size: [0.44, 0.68, 0.36], taper: [1.2, 1.05], from: 'base', patch: jacket, faces: { back: JACKET, left: JACKET, right: JACKET } })
        .box({ at: [0, 0.0, 0], size: [0.5, 0.1, 0.4], from: 'base', color: '#b5382e' }).box({ at: [0, 0.6, 0.08], size: [0.5, 0.14, 0.44], color: CREAM }).box({ at: [0.22, -0.02, 0.2], size: [0.13, 0.18, 0.1], color: '#c9a468' });
    });
    // the pack: bigger than the fox, stacked higher than is wise
    this.pack = this.pivot(this.trunk, 0, 0.1, -0.34);
    this.part(this.pack, (b) => {
      b.box({ at: [0, -0.08, -0.34], size: [0.9, 0.14, 0.62], from: 'base', patch: wood })
        .box({ at: [0, 0.06, -0.38], size: [0.96, 0.82, 0.62], taper: [0.86, 0.9], from: 'base', patch: cloth })
        .box({ at: [-0.05, 0.86, -0.4], size: [0.7, 0.46, 0.48], taper: [0.55, 0.7], lean: [-0.06, 0], from: 'base', patch: cloth })
        .tube({ points: [[-0.64, 0.95, -0.3], [0.64, 0.99, -0.3]], radii: 0.15, sides: 6, patch: mat }).tube({ points: [[-0.46, 1.34, -0.46], [0.42, 1.26, -0.46]], radii: 0.13, sides: 6, patch: mat2 })
        // frame poles
        .box({ at: [-0.46, -0.1, -0.1], size: [0.07, 1.4, 0.07], from: 'base', patch: wood }).box({ at: [0.46, -0.1, -0.1], size: [0.07, 1.3, 0.07], from: 'base', patch: wood })
        // the parasol, furled, pointing where he came from
        .tube({ points: [[0.14, 0.7, -0.62], [-0.5, 2.14, -0.7]], radii: 0.055, color: '#5c3e24' })
        .tube({ points: [[-0.19, 1.45, -0.64], [-0.2, 1.48, -0.64], [-0.47, 2.08, -0.69]], radii: [0.05, 0.3, 0.03], sides: 8, color: '#d8a040', colors: ['#8e2a22', '#c8463a'] })
        .box({ at: [-0.52, 2.18, -0.7], size: [0.08, 0.1, 0.08], rot: [0, 0, 0.4], color: '#e8c870' });
    }, [0, 0, 0], true);
    const loose: Dangle[] = [];
    const hang = (at: V, weight: number): THREE.Group => { const node = this.pivot(this.pack, ...at); loose.push({ node, rest: new THREE.Euler(), loose: weight, settle: 0.4 }); return node; };
    const lamp = (at: V): THREE.Group => { const n = hang(at, 0.8); this.part(n, (b) => { b.box({ at: [0, -0.06, 0], size: [0.02, 0.14, 0.02], color: SOCK }).lathe({ at: [0, -0.46, 0], profile: [[0.07, 0], [0.16, 0.08], [0.16, 0.24], [0.07, 0.32]], sides: 6, patch: paper, glow: 0.9 }).box({ at: [0, -0.5, 0], size: [0.04, 0.1, 0.04], color: '#e8c870' }); }); return n; };
    this.lantern = lamp([0.66, 0.96, -0.14]); lamp([-0.66, 0.92, -0.42]);
    const pan = hang([0.54, 0.46, -0.52], 0.9); this.part(pan, (b) => { b.box({ at: [0, -0.08, 0], size: [0.02, 0.18, 0.02], color: SOCK }).lathe({ at: [0, -0.42, 0], profile: [[0.1, 0], [0.19, 0.07], [0.17, 0.24], [0.2, 0.27]], sides: 7, patch: pot }); });
    const ladle = hang([-0.54, 0.3, -0.16], 1); this.part(ladle, (b) => { b.tube({ points: [[0, 0, 0], [0, -0.34, 0]], radii: 0.025, color: '#9aa4b4' }).lathe({ at: [0, -0.48, 0], profile: [[0.04, 0], [0.13, 0.08], [0.14, 0.14]], sides: 6, patch: pot }); });
    this.head = this.pivot(this.trunk, 0, 0.7, 0.34); this.head.scale.setScalar(1.22);
    this.part(this.head, (b) => {
      b.box({ at: [0, 0, 0], size: [0.54, 0.46, 0.4], taper: [0.84, 0.86], from: 'base', patch: fur })
        .box({ at: [0, -0.02, 0.0], size: [0.72, 0.18, 0.28], taper: 0.7, from: 'base', color: CREAM })
        .box({ at: [0, 0.06, 0.3], size: [0.26, 0.17, 0.3], taper: [0.6, 0.85], patch: fur, faces: { bottom: CREAM } }).box({ at: [0, 0.0, 0.28], size: [0.2, 0.08, 0.26], color: CREAM })
        .box({ at: [0, 0.12, 0.47], size: [0.1, 0.09, 0.07], color: SOCK });
    }, [0, 0, 0], true);
    this.face = this.faces(this.head, [0, 0.27, 0.207], [0.46, 0.32], faces);
    for (const s of [1, -1]) {
      const ear = this.pivot(this.head, s * 0.17, 0.42, -0.02); this.ears.push(ear);
      this.part(ear, (b) => { b.box({ at: [0, 0, 0], size: [0.24, 0.38, 0.1], taper: 0.12, lean: [s * 0.08, 0], from: 'base', patch: fur, faces: { front: CREAM, top: SOCK } }).box({ at: [s * 0.07, 0.3, 0], size: [0.09, 0.14, 0.07], taper: 0.2, lean: [s * 0.03, 0], from: 'base', color: SOCK }); }, [0, 0, 0], true);
    }
    for (const s of [1, -1]) {
      const arm = this.pivot(this.trunk, s * 0.31, 0.5, 0.02); this.arms.push(arm);
      this.part(arm, (b) => { b.box({ at: [0, 0.02, 0], size: [0.17, 0.34, 0.19], from: 'top', color: JACKET }).box({ at: [0, -0.3, 0], size: [0.12, 0.2, 0.13], from: 'top', patch: fur }).box({ at: [0, -0.48, 0.02], size: [0.14, 0.13, 0.15], from: 'top', color: SOCK }); }, [0, 0, 0], true);
    }
    this.tail = this.pivot(this.trunk, 0, 0.04, -0.2);
    this.part(this.tail, (b) => { b.tube({ points: [[0, 0, 0], [0, -0.2, -0.45], [0, -0.14, -0.95], [0, 0.16, -1.24]], radii: [0.08, 0.2, 0.2, 0.12], sides: 6, patch: fur, color: FOX }).tube({ points: [[0, 0.14, -1.22], [0, 0.4, -1.3]], radii: [0.13, 0.015], sides: 6, color: CREAM }); });
    this.dangles.add(loose, this.body);
    this.ready();
  }
  protected draw(B: Beat): void {
    const t = B.t, sin = Math.sin, walking = B.speed > 0.04, w = B.stride * Math.PI * 1.3, sit = B.mood === 'sit', scared = B.mood === 'scared';
    for (let i = 0; i < 2; i++) {
      const { hip, knee } = this.legs[i]!, ph = w + i * Math.PI;
      hip.position.y = sit ? 0.34 : 0.82; hip.rotation.x = walking ? sin(ph) * 0.6 : sit ? -1.25 - i * 0.2 : scared ? -0.3 + i * 0.6 : 0;
      knee.rotation.x = walking ? Math.max(0, Math.cos(ph)) * 0.9 : sit ? 1.3 : scared ? 0.3 : 0.04;
    }
    this.trunk.position.y = (sit ? 0.34 : 0.82) + (walking ? Math.abs(sin(w)) * 0.07 : sin(t * 2) * 0.012) - (scared ? 0.14 : 0);
    this.trunk.rotation.set(sit ? -0.08 : walking ? 0.3 : scared ? 0.5 : 0.14, 0, walking ? sin(w) * 0.04 : sin(t * 0.8) * 0.015);
    this.pack.rotation.set(walking ? sin(w * 2) * 0.03 : 0, 0, walking ? -sin(w) * 0.06 : 0);
    this.head.rotation.set((walking ? -0.25 : sit ? 0.05 : -0.12) + (B.talking ? sin(t * 6) * 0.07 : 0), -0.45 + (!walking && !B.talking && t % 9 > 7.5 ? 0.75 : 0), B.talking ? sin(t * 2.4) * 0.16 : 0.06);
    const flick = t % 5 < 0.25 ? 0.4 : 0, flat = scared ? 0.9 : 0;
    this.ears[0]!.rotation.z = -flat - flick; this.ears[1]!.rotation.z = flat;
    this.arms[0]!.rotation.set(scared ? -2.4 : B.talking ? -1.2 + sin(t * 5) * 0.4 : walking ? -0.9 : -0.8, 0, B.talking ? 0.3 : -0.1);
    this.arms[1]!.rotation.set(scared ? -2.2 : walking ? -0.9 : sit ? -0.7 : -0.8, 0, 0.1);
    this.tail.rotation.set(sit ? 0.25 : scared ? -0.4 : sin(t * 1.3) * 0.12, sin(t * (B.talking ? 5 : 1.7)) * 0.3, 0);
    this.face(scared ? 'scared' : B.mouth ? 'talk' : B.blink ? 'blink' : 'rest');
  }
  protected override live(n: Npc, frame: Frame, lamp: Lamp, dt: number): void {
    this.root.updateMatrixWorld(true); this.dangles.update(dt, frame.time, this.beat.speed, this.root);
    this.at.set(0, -0.3, 0).applyMatrix4(this.lantern.matrixWorld);
    lamp(this.at.x, this.at.y, this.at.z + 0.4, 4.2, '#ff9c40', 0.55 + Math.sin(frame.time * 9 + n.x) * 0.04);
  }
  override reset(): void { super.reset(); this.dangles.reset(); }
}
