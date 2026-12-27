/**
 * The giant: a clay ox round a furnace. Every shell part is drawn three ways (raw clay, gilded, gilded and cracked) and the
 * meshes swap between them; all of it can come off.
 */
import * as THREE from 'three';
import { Build, type Atlas, type Patch, type V3 } from '../kit';
import type { KilnArt } from './a-kilnart';

export type Skin = 'clay' | 'gold' | 'crack';
export const SKINS: readonly Skin[] = ['clay', 'gold', 'crack'];
export interface Rigger {
  joint(name: string, parent: string, x: number, y: number, z: number): THREE.Group;
  /** A shell part: remembered for swapping skins and for flying apart. */
  part(parent: string, draw: (b: Build, s: Look) => void, rest?: number): THREE.Mesh;
}
/** What the current skin paints with. */
export interface Look { name: Skin; clay: Patch; brick: Patch; band: string; dark: string; horn: string; seam(b: Build, lines: readonly (readonly [V3, number, number, boolean?])[]): void }
export function look(A: KilnArt, name: Skin): Look {
  const gold = name !== 'clay';
  return {
    name, clay: gold ? (name === 'gold' ? A.gilt : A.giltCrack) : A.clay, brick: gold ? (name === 'gold' ? A.goldBrick : A.goldBrickCrack) : A.brick,
    band: name === 'gold' ? '#f2c454' : gold ? '#7c5a2c' : '#5c3b30', dark: name === 'gold' ? '#a06a22' : gold ? '#5a3c22' : '#7c412b',
      horn: name === 'gold' ? '#ffd873' : gold ? '#a89068' : '#ffffff',
    // Glowing fissures, only when the glaze is broken: [where, length, tilt, on a side face?].
    seam(b, lines) { if (name !== 'crack') return; for (const [at, long, tilt, side] of lines) b.box({ at, rot: [side ? tilt : 0, 0, side ? 0 : tilt], size: side ? [0.09, long, 0.18] : [0.18, long,
      0.09], color: '#ffe27a', glow: 1 }); },
  };
}

export function giant(r: Rigger, A: KilnArt): void {
  r.joint('hips', 'giant', 0, 2.35, 0);
  r.part('hips', (b, s) => { b.box({ at: [0, 0.15, -0.1], size: [2.7, 1.1, 1.8], taper: 1.15, patch: s.clay }).box({ at: [0, 0.5, -0.05], size: [3.05, 0.34, 2.05], color: s.band }).box({ at: [0,
    0.05, 0.9], rot: [0.05, 0, 0], size: [1.1, 0.9, 0.2], taper: 1.3, patch: s.brick }); }, 0.6);
  for (const [s, S] of [[1, 'L'], [-1, 'R']] as const) {
    r.joint(`leg${S}`, 'hips', s * 1.0, 0, 0); r.part(`leg${S}`, (b, k) => { b.box({ from: 'top', at: [s * 0.08, 0.35, 0], size: [1.25, 1.4, 1.35], taper: 1.12, patch: k.clay });
      k.seam(b, [[[s * 0.68, -0.4, 0.2], 0.8, 0.5, true]]); }, 0.6);
    r.joint(`shin${S}`, `leg${S}`, s * 0.08, -1.05, 0); r.part(`shin${S}`, (b, k) => { b.box({ from: 'top', at: [0, 0.14, 0], size: [0.92, 0.95, 1.0], taper: 1.12, patch: k.clay }).box({ at: [0,
      -0.64, 0], size: [1.16, 0.26, 1.24], color: k.band }); }, 0.5);
    r.joint(`foot${S}`, `shin${S}`, 0, -0.82, 0); r.part(`foot${S}`, (b) => { b.box({ from: 'base', at: [0, -0.48, 0.15], size: [1.35, 0.62, 1.55], taper: [0.78, 0.74], lean: [0, -0.12],
      patch: A.hoof }); }, 0.3);
  }
  chest(r); head(r, A);
  for (const [s, S] of [[1, 'L'], [-1, 'R']] as const) {
    r.joint(`arm${S}`, 'chest', s * 2.15, 1.85, 0); r.part(`arm${S}`, (b, k) => { b.box({ from: 'top', at: [s * 0.1, 0.1, 0], size: [1.05, 1.7, 1.15], taper: 1.15,
      patch: k.clay }).box({ at: [s * 0.1, -0.95, 0], size: [1.2, 0.22, 1.28], color: k.band }); k.seam(b, [[[s * 0.62, -0.5, 0.15], 0.9, -0.5, true], [[0, -0.6, 0.6], 0.7, 0.6]]); }, 0.6);
    r.joint(`fore${S}`, `arm${S}`, s * 0.14, -1.45, 0); r.part(`fore${S}`, (b, k) => { b.box({ from: 'top', at: [0, 0.14, 0], size: [1.3, 1.45, 1.35], taper: 0.76,
      patch: k.clay }).box({ at: [s * 0.1, -0.2, 0], size: [1.5, 0.3, 1.55], patch: k.brick }); k.seam(b, [[[s * 0.72, -0.8, 0.1], 0.8, 0.6, true], [[0.1, -0.9, 0.68], 0.7, -0.6]]); }, 0.55);
    r.joint(`fist${S}`, `fore${S}`, 0, -1.4, 0.05); r.part(`fist${S}`, (b, k) => {
      b.box({ from: 'top', at: [0, 0.22, 0.08], size: [1.45, 1.1, 1.5], taper: 0.9, patch: k.clay }).box({ at: [0, -0.9, 0.12], size: [1.55, 0.34, 1.62], taper: 0.92, patch: A.hoof });
      for (const x of [-0.45, 0, 0.45]) b.box({ at: [x, -0.38, 0.84], size: [0.38, 0.5, 0.2], color: k.dark });
    }, 0.55);
  }
}

/** The belly is the kiln: brick jambs and arch round a mouth that the fire shows through. */
function chest(r: Rigger): void {
  r.joint('chest', 'hips', 0, 0.6, 0);
  r.part('chest', (b, k) => {
    // Sides and back of the belly, leaving the mouth open in front.
    for (const s of [1, -1]) b.box({ from: 'base', at: [s * 1.17, 0, 0], size: [0.82, 1.9, 2.15], taper: [1.12, 0.94], lean: [s * 0.08, 0], patch: k.clay });
    b.box({ from: 'base', at: [0, 0, -0.55], size: [1.6, 1.9, 1.05], patch: k.clay }).box({ at: [0, 0.12, 0.5], size: [1.7, 0.3, 1.25], patch: k.brick });
    b.box({ from: 'base', at: [0, 1.75, 0], size: [3.45, 1.3, 2.15], taper: [0.84, 0.78], patch: k.clay });
    // Arch of bricks over the mouth, and jambs.
    for (let i = 0; i < 7; i++) { const a = (i / 6) * Math.PI; b.box({ at: [Math.cos(a) * 0.95, 1.15 + Math.sin(a) * 0.72, 1.16], rot: [0, 0, a - Math.PI / 2], size: [0.46, 0.42, 0.3],
      patch: k.brick }); }
    for (const s of [1, -1]) b.box({ at: [s * 0.95, 0.65, 1.14], size: [0.42, 1.0, 0.3], patch: k.brick });
    b.box({ at: [0, 2.3, 1.02], rot: [-0.14, 0, 0], size: [2.3, 0.62, 0.22], taper: 0.8, color: k.band });
    k.seam(b, [[[-1.3, 1.3, 1.1], 1.0, 0.45], [[1.35, 0.8, 1.1], 1.1, -0.5], [[0.5, 2.45, 1.17], 0.7, 0.8], [[1.7, 1.2, 0.3], 1.0, 0.5, true], [[-1.7, 1.0, -0.2], 1.2, -0.45, true]]);
  }, 0.9);
  // Kiln-brick shoulders, stepped.
  for (const s of [1, -1]) r.part('chest', (b, k) => {
    b.box({ at: [s * 1.95, 2.3, -0.05], rot: [0, 0, -s * 0.12], size: [1.55, 0.95, 1.85], taper: 0.92, patch: k.brick }).box({ at: [s * 2.05, 2.95, -0.1], rot: [0, 0, -s * 0.2], size: [1.15, 0.45,
      1.45], patch: k.brick });
    b.box({ at: [s * 2.1, 3.3, -0.15], rot: [0, 0, -s * 0.2], size: [0.7, 0.32, 0.95], color: k.band });
  }, 0.6);
  r.part('chest', (b, k) => { b.box({ at: [0, 2.95, -0.55], size: [2.2, 0.75, 1.1], taper: 0.7, patch: k.clay }); }, 0.6);
}

function head(r: Rigger, A: KilnArt): void {
  r.joint('head', 'chest', 0, 2.85, 0.95);
  r.part('head', (b, k) => {
    b.box({ at: [0, 0.35, 0], size: [1.75, 1.35, 1.35], taper: [0.88, 0.9], patch: k.clay, faces: { front: A.brow } });
    b.box({ at: [0, 0.82, 0.68], rot: [0.12, 0, 0], size: [1.9, 0.3, 0.34], patch: k.clay });
    b.box({ at: [0, -0.12, 0.85], size: [1.25, 0.72, 0.75], taper: [0.86, 0.9], patch: k.clay, faces: { front: A.snout } });
    for (const s of [1, -1]) b.box({ at: [s * 1.05, 0.25, -0.05], rot: [0, 0, -s * 0.5], size: [0.62, 0.28, 0.4], taper: 0.5, patch: k.clay });
    // The nose ring he was never fired with.
    b.tube({ points: [[-0.3, -0.3, 1.22], [-0.3, -0.66, 1.3], [0, -0.82, 1.32], [0.3, -0.66, 1.3], [0.3, -0.3, 1.22]], radii: 0.09, color: '#e8b64a', sides: 4 });
    k.seam(b, [[[0.5, 0.95, 0.7], 0.5, 0.7], [[-0.6, 0.0, 0.7], 0.6, -0.5], [[0.9, 0.35, 0.2], 0.8, 0.5, true]]);
  }, 0.8);
  for (const s of [1, -1]) r.part('head', (b, k) => {
    b.tube({ points: [[s * 0.7, 0.75, -0.05], [s * 1.55, 0.82, -0.05], [s * 2.15, 1.2, 0.1], [s * 2.3, 1.85, 0.3], [s * 2.12, 2.3, 0.45]], radii: [0.34, 0.32, 0.26, 0.17, 0.03], patch: A.horn,
      color: k.horn, sides: 6 });
    b.box({ at: [s * 0.95, 0.77, -0.05], rot: [0, 0, s * 0.1], size: [0.34, 0.78, 0.78], color: k.band });
  }, 0.4);
  r.joint('jaw', 'head', 0, -0.4, 0.55);
  r.part('jaw', (b, k) => { b.box({ at: [0, -0.14, 0.28], size: [1.1, 0.3, 0.82], taper: 1.08, patch: k.clay, faces: { top: '#3a1c1a' } }).box({ at: [0, -0.36, 0.3], size: [0.5, 0.3, 0.4],
    taper: 1.4, color: k.dark }); }, 0.35);
  // The chimney crown: a tall stack and two short ones, never level.
  r.joint('crown', 'head', 0, 1.0, -0.2);
  r.part('crown', (b, k) => {
    b.box({ at: [0, 0.08, 0], size: [1.55, 0.26, 1.15], color: k.band });
    for (const [x, h, w, lean] of [[0.04, 1.2, 0.6, -0.04], [-0.55, 0.78, 0.44, 0.14], [0.58, 0.56, 0.42, -0.18]] as const) {
      b.box({ from: 'base', at: [x, 0.1, 0], rot: [0, 0, lean], size: [w, h, w], taper: 0.9, patch: k.brick });
      b.box({ at: [x - Math.sin(lean) * (h + 0.1), 0.1 + Math.cos(lean) * (h + 0.1), 0], rot: [0, 0, lean], size: [w + 0.16, 0.2, w + 0.16], color: k.band, faces: { top: '#1d1416' } });
    }
  }, 0.5);
}

/** The furnace itself, which the model flickers, and the grated door in front of it. */
export function furnace(atlas: Atlas, A: KilnArt): { fire: THREE.Mesh; tongues: THREE.Mesh[]; cold: THREE.Mesh; jet: THREE.Group } {
  const fire = new Build().box({ at: [0, 0.9, 0.82], size: [1.72, 1.55, 0.1], patch: A.fire, glow: 1 }).mesh(atlas);
  const cold = new Build().box({ at: [0, 0.9, 0.8], size: [1.74, 1.57, 0.1], patch: A.ash }).mesh(atlas);
  const tongues = [-0.5, -0.12, 0.26, 0.54].map((x, i) => {
    const m = new Build().box({ from: 'base', size: [0.36, 0.75 + (i % 2) * 0.35, 0.3], taper: 0.1, lean: [(i % 2 ? -1 : 1) * 0.14, 0], color: i % 2 ? '#ffd054' : '#ff8a2c', glow: 1 }).mesh(atlas);
    m.position.set(x, 0.24, 1.0); return m;
  });
  // The blast from the open door: a long cone of flame, made of chunks that flicker one against another.
  const jet = new THREE.Group(); jet.position.set(0, 0.7, 1.4); jet.visible = false;
  for (let i = 0; i < 16; i++) {
    const z = 0.2 + i * 0.4, w = 0.34 + Math.sin((i / 16) * Math.PI) * 0.5, c = ['#fff0b0', '#ffd054', '#ffa832', '#ff7a26', '#d84a1e'][Math.floor(i / 3.4)]!;
    // A spike of flame pointing away from him, with a lick above or below.
    const m = new Build().box({ size: [w, w, 1.0], rot: [0, 0, 0.78 + i], taper: 0.5, color: c, glow: 1 }).box({ at: [0, (i % 2 ? 1 : -1) * w * 0.75, 0.2], size: [w * 0.45, w * 0.45, 0.7],
      rot: [(i % 2 ? -0.5 : 0.5), 0, i], color: c, glow: 1 }).mesh(atlas);
    m.position.set(Math.sin(i * 2.1) * 0.15, Math.sin(i * 1.3) * 0.2 - i * 0.02, z); jet.add(m);
  }
  return { fire, tongues, cold, jet };
}
/** Bars hung from the sill, so the door drops forward when it opens. */
export function grate(b: Build, k: Look): void {
  for (let i = 0; i < 4; i++) b.box({ from: 'base', at: [-0.54 + i * 0.36, 0, 0], size: [0.09, 1.5 - Math.abs(i - 1.5) * 0.2, 0.12], color: '#241a1e' });
  b.box({ at: [0, 0.05, 0], size: [1.55, 0.18, 0.16], color: '#241a1e' }).box({ at: [0, 0.82, 0], size: [1.5, 0.12, 0.15], color: '#241a1e' }).box({ at: [0, 1.3, 0.04], size: [0.3, 0.18, 0.12],
    color: k.band });
}
