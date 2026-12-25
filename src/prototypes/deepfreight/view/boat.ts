/** Your boat, its captain, its gear and its freight, and the gun buoys. Rides the swell; rebuilt when the captain changes. */
import * as THREE from 'three';
import { FISH } from '../data/fish';
import type { Buoy, CaptainId, FishId, GameEvent, GameView, GearKind } from '../types';
import { Captain, type CaptainState } from './captain';
import { ride } from './env/arena';
import { eyeTexture, mouthTexture } from './faces';
import { Build, Freight } from './freight';
import { CREAM, INK, NAVY, decal, flatOwn, glow, lights, pixels } from './kit';
import type { BoatPart } from './ports';
import { waterHeight } from './waves';

const WOOD = '#8a5a30', WOOD_DARK = '#6a4420', STEEL = '#7a8a90', STEEL_LIGHT = '#b9c6c4', STEEL_DARK = '#4a5866', YELLOW = '#f2c14e', GLASS = '#86c1b2', ORANGE = '#d9652a', TEAL = '#008583';
const DECK = 0.34;

type Spot3 = readonly [number, number, number];
interface Plan {
  /** Stations from stern to bow: z, half beam, rail height, keel depth. */
  hull: readonly (readonly [number, number, number, number])[];
  paint: { trim: string; side: string; low: string };
  captain: Spot3; gun: Spot3; lamp: Spot3; engine: Spot3; fish: Spot3;
  top(b: Build): void;
}
const PLANS: Record<CaptainId, Plan> = {
  // The Tern: a little trawler with a wheelhouse you look over.
  cat: {
    hull: [[-2.25, 0.84, 0.78, 0.3], [-1.7, 0.97, 0.72, 0.38], [-0.4, 1.02, 0.7, 0.42], [0.7, 0.98, 0.74, 0.42], [1.5, 0.72, 0.9, 0.36], [2.05, 0.34, 1.06, 0.24], [2.3, 0.06, 1.14, 0.1]],
    paint: { trim: CREAM, side: '#c54f20', low: '#7d2c16' },
    captain: [0, DECK + 0.24, -0.42], gun: [0, 0.95, 1.62], lamp: [-0.3, 1.28, 0.78], engine: [0, 0.42, -2.35], fish: [0, DECK, -1.2],
    top(b) {
      b.loft([[DECK, 0.5, 0.36], [1.12, 0.46, 0.33]], 4, CREAM, 0, 0, 0.62).box(0.92, 0.11, 0.76, TEAL, 0, 1.17, 0.62).box(0.8, 0.05, 0.64, '#0a5a5c', 0, 1.25, 0.62);
      b.box(0.24, 0.24, 0.03, NAVY, -0.17, 0.93, 0.875).box(0.24, 0.24, 0.03, NAVY, 0.17, 0.93, 0.875).box(0.18, 0.18, 0.04, GLASS, -0.17, 0.93, 0.875).box(0.18, 0.18, 0.04, GLASS, 0.17, 0.93, 0.875);
      for (const s of [-1, 1]) b.tube(0.13, 0.13, 0.03, 8, NAVY, s * 0.345, 0.9, 0.62, 0, 0, Math.PI / 2).tube(0.09, 0.09, 0.04, 8, GLASS, s * 0.345, 0.9, 0.62, 0, 0, Math.PI / 2);
      wheel(b, 0, 1.02, 0.22); post(b, 1.66, 0.62);
      b.box(0.6, 0.24, 0.52, '#a87848', 0, DECK + 0.12, -0.42).box(0.64, 0.04, 0.56, WOOD_DARK, 0, DECK + 0.22, -0.42);
    },
  },
  // The Gannet: heavy, low cabin aft of nothing, and a beak for hitting things.
  dog: {
    hull: [[-2.3, 1.0, 0.86, 0.36], [-1.6, 1.12, 0.8, 0.44], [-0.2, 1.16, 0.8, 0.48], [0.9, 1.1, 0.86, 0.48], [1.6, 0.8, 0.98, 0.42], [2.0, 0.42, 1.08, 0.3], [2.15, 0.2, 1.1, 0.2]],
    paint: { trim: YELLOW, side: '#34486e', low: '#1c2a4a' },
    captain: [0, DECK, -0.38], gun: [0, 0.98, 1.42], lamp: [0.4, 0.94, 0.62], engine: [0, 0.5, -2.4], fish: [0, DECK, -1.25],
    top(b) {
      // Ram: a riveted steel beak.
      b.loft([[-0.55, 0.26, 0.3, 1.86], [-0.1, 0.36, 0.42, 1.92], [0.45, 0.42, 0.5, 1.9], [0.9, 0.34, 0.36, 1.86]], [[0, 1.75], [0.7, 0.4], [1, -0.7], [-1, -0.7], [-0.7, 0.4]], (x, y) => (y < 0.12 ? STEEL_DARK : x > 0 ? STEEL_LIGHT : STEEL));
      for (const s of [-1, 1]) for (let i = 0; i < 3; i++) b.box(0.07, 0.07, 0.07, YELLOW, s * (0.36 - i * 0.02), 0.62 - i * 0.22, 1.96, 0, s * 0.5, 0);
      b.box(1.1, 0.5, 0.5, '#5c7096', 0, 0.6, 0.56).box(1.2, 0.09, 0.62, YELLOW, 0, 0.89, 0.56).box(0.3, 0.26, 0.42, STEEL_DARK, -0.45, 1.02, 0.6).box(0.2, 0.16, 0.03, GLASS, 0.25, 0.65, 0.815).box(0.2, 0.16, 0.03, GLASS, -0.05, 0.65, 0.815);
      // Tyres for fenders.
      for (const s of [-1, 1]) for (const z of [-1.3, -0.1]) b.hoop(0.2, 0.08, NAVY, s * 1.2, 0.42, z, 0, Math.PI / 2);
      wheel(b, 0, 0.9, 0.2); post(b, 1.46, 0.6);
    },
  },
  // The Heron: a flat skiff with friends racked along its sides.
  frog: {
    hull: [[-2.3, 0.86, 0.6, 0.16], [-1.6, 0.96, 0.56, 0.22], [-0.2, 0.98, 0.56, 0.24], [1.0, 0.9, 0.62, 0.22], [1.8, 0.72, 0.78, 0.12], [2.3, 0.56, 0.92, 0.0]],
    paint: { trim: '#6f8a3a', side: CREAM, low: '#d5aa73' },
    captain: [0, DECK, -0.42], gun: [0, 0.8, 1.6], lamp: [-0.62, 1.5, 0.72], engine: [0, 0.34, -2.35], fish: [0, DECK, -1.2],
    top(b) {
      b.rod([-0.62, 0.4, 0.72], [-0.62, 1.42, 0.72], 0.035, WOOD_DARK).box(1.7, 0.08, 0.28, WOOD, 0, 0.55, 0.95).box(1.7, 0.08, 0.24, WOOD, 0, 0.5, -1.72);
      b.box(0.36, 0.46, 0.12, WOOD, 0, 0.56, 0.3).box(0.3, 0.05, 0.2, '#6f8a3a', 0, 0.8, 0.3); wheel(b, 0, 0.88, 0.2);
      // Buoy rack: two up front, one each side, all asleep.
      b.rod([0.55, 0.9, 0.35], [0.55, 0.9, 1.2], 0.03, WOOD_DARK);
      for (const z of [0.5, 1.02]) b.rod([0.55, 0.4, z], [0.55, 0.92, z], 0.025, WOOD_DARK).tube(0.13, 0.15, 0.2, 8, (_, y) => (y > 0 ? ORANGE : ORANGE), 0.72, 0.76, z).tube(0.151, 0.151, 0.06, 8, CREAM, 0.72, 0.74, z).tube(0.04, 0.09, 0.14, 6, STEEL, 0.72, 0.92, z).box(0.05, 0.02, 0.02, INK, 0.86, 0.8, z - 0.05).box(0.05, 0.02, 0.02, INK, 0.86, 0.8, z + 0.05);
      post(b, 1.64, 0.5);
    },
  },
};
/** Ship's wheel, facing the captain. */
function wheel(b: Build, x: number, y: number, z: number): void {
  b.hoop(0.17, 0.028, WOOD_DARK, x, y, z, -0.35).box(0.05, 0.4, 0.03, WOOD, x, y, z, -0.35).box(0.4, 0.05, 0.03, WOOD, x, y, z, -0.35);
}
const post = (b: Build, z: number, h: number): Build => b.tube(0.12, 0.17, h - DECK + 0.3, 7, STEEL_DARK, 0, DECK + (h - DECK) / 2 + 0.05, z);

/** The shell: outside in three bands, a chunky rail, inside walls and planked deck, and the foam it sits in. */
function shell(b: Build, plan: Plan): void {
  const { hull, paint } = plan;
  const section = ([z, w, top, keel]: readonly [number, number, number, number]) => { const deck = Math.min(DECK, top - 0.1), wall = Math.max(w - 0.13, 0.02); return [[0, -keel, z], [w * 0.72, -keel * 0.6, z], [w * 0.93, 0.14, z], [w * 1.0, top - 0.17, z], [w * 1.04, top - 0.17, z], [w * 1.04, top, z], [wall, top, z], [wall * 0.97, deck, z], [0, deck, z]] as const; };
  const bands = [paint.low, paint.low, paint.side, paint.trim, paint.trim, paint.trim, WOOD_DARK, WOOD];
  const rows = hull.map(section);
  const quad = (p: readonly (readonly [number, number, number])[], color: string): void => { const [a, c, d, e] = p; b.add(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([...a!, ...c!, ...d!, ...a!, ...d!, ...e!], 3)), color, 0, 0, 0, 0, 0, 0, 6); };
  for (let i = 0; i + 1 < rows.length; i++)
    for (let k = 0; k < bands.length; k++) for (const s of [1, -1]) {
      const flip = (p: readonly [number, number, number]) => [p[0] * s, p[1], p[2]] as const;
      const q = [flip(rows[i]![k]!), flip(rows[i]![k + 1]!), flip(rows[i + 1]![k + 1]!), flip(rows[i + 1]![k]!)];
      quad(s < 0 ? q.reverse() : q, bands[k]!);
    }
  // Transom, with a rail across it.
  const [z, w, top, keel] = hull[0]!;
  b.add(new THREE.ShapeGeometry(new THREE.Shape([[-w * 0.72, -keel * 0.6], [w * 0.72, -keel * 0.6], [w, top - 0.1], [-w, top - 0.1]].map(([x, y]) => new THREE.Vector2(x, y)))), paint.side, 0, 0, z, 0, Math.PI, 0);
  b.box(w * 2.08, 0.17, 0.14, paint.trim, 0, top - 0.085, z);
  // The skiff's bow is as square as its stern.
  const [fz, fw, ft] = hull[hull.length - 1]!;
  if (fw > 0.3) b.box(fw * 1.9, 0.62, 0.1, paint.side, 0, ft - 0.4, fz - 0.03, 0.12).box(fw * 2.08, 0.17, 0.16, paint.trim, 0, ft - 0.085, fz);
  else b.box(fw * 2 + 0.08, ft + hull[hull.length - 1]![3], 0.12, paint.trim, 0, (ft - hull[hull.length - 1]![3]) / 2 + 0.03, fz + 0.02);
  for (let i = -2; i <= 2; i++) b.box(0.02, 0.012, 3.6, WOOD_DARK, i * 0.3, DECK + 0.004, -0.35);
  // Torn foam along the waterline.
  const edge = hull.flatMap(([ez, ew], i) => (i + 1 < hull.length ? [0, 0.33, 0.66].map((t) => [ez + (hull[i + 1]![0] - ez) * t, ew + (hull[i + 1]![1] - ew) * t] as const) : [[ez + 0.08, ew] as const]));
  for (let i = 0; i + 1 < edge.length; i++) for (const s of [1, -1]) {
    const wide = (k: number) => 0.09 + (((k * 7 + (s > 0 ? 3 : 0)) % 5) / 5) * 0.12, [z0, w0] = edge[i]!, [z1, w1] = edge[i + 1]!;
    const q = [[w0 * 0.85 * s, 0.05, z0], [(w0 * 0.93 + wide(i)) * s, 0.05, z0], [(w1 * 0.93 + wide(i + 1)) * s, 0.05, z1], [w1 * 0.85 * s, 0.05, z1]] as const;
    quad(s > 0 ? [...q].reverse() : q, CREAM);
  }
}

/** Gear, by tier 1-3. The gun points along +Z. */
const GEAR: Record<Exclude<GearKind, 'rod'>, readonly ((b: Build) => void)[]> = {
  gun: [
    (b) => b.box(0.18, 0.18, 0.4, WOOD_DARK, 0, 0.1, -0.05).tube(0.08, 0.07, 0.36, 7, WOOD, 0, 0.13, 0.28, Math.PI / 2).tube(0.1, 0.1, 0.05, 7, STEEL_LIGHT, 0, 0.13, 0.45, Math.PI / 2).ball(0.075, '#d5a76a', 0, 0.13, 0.5),
    (b) => { b.box(0.26, 0.22, 0.5, STEEL, 0, 0.13, -0.05).box(0.28, 0.06, 0.52, STEEL_LIGHT, 0, 0.25, -0.05).box(0.2, 0.18, 0.05, '#8f1f1a', 0, 0.13, -0.32).tube(0.03, 0.03, 0.56, 6, WOOD, 0, 0.14, 0.44, Math.PI / 2).tube(0, 0.11, 0.24, 4, STEEL_LIGHT, 0, 0.14, 0.82, Math.PI / 2); for (const s of [-1, 1]) b.rod([s * 0.1, 0.14, 0.2], [s * 0.42, 0.14, 0.06], 0.035, WOOD_DARK).rod([s * 0.42, 0.14, 0.06], [0, 0.14, -0.2], 0.01, CREAM); },
    (b) => { b.box(0.46, 0.42, 0.8, ORANGE, 0, 0.24, 0.0); for (let i = 0; i < 5; i++) b.box(0.5, 0.36, 0.05, '#a84418', 0, 0.24, -0.3 + i * 0.15); b.box(0.54, 0.5, 0.12, NAVY, 0, 0.24, 0.44).box(0.38, 0.34, 0.03, '#2b0c10', 0, 0.24, 0.51).box(0.3, 0.12, 0.02, CREAM, 0, 0.3, -0.41).box(0.54, 0.05, 0.12, YELLOW, 0, 0.5, 0.44); },
  ],
  engine: [
    (b) => b.loft([[0.2, 0.2, 0.16], [0.5, 0.21, 0.18], [0.6, 0.13, 0.11]], 8, (_, y) => (y < 0.28 ? CREAM : '#8f1f1a')).box(0.1, 0.8, 0.12, STEEL_DARK, 0, -0.15, -0.02).tube(0.05, 0.05, 0.2, 6, NAVY, 0.1, 0.68, 0),
    (b) => { for (const s of [-1, 1]) b.loft([[0.05, 0.2, 0.18], [0.35, 0.24, 0.22], [0.5, 0.15, 0.14]], 8, '#d07a3a', s * 0.27, 0.05).tube(0.06, 0.06, 0.36, 7, STEEL_DARK, s * 0.27, 0.7, 0).tube(0.09, 0.09, 0.06, 7, NAVY, s * 0.27, 0.88, 0).box(0.1, 0.6, 0.12, STEEL_DARK, s * 0.27, -0.2, 0).tube(0.09, 0.09, 0.03, 8, CREAM, s * 0.27, 0.32, -0.21, Math.PI / 2); b.box(1.0, 0.1, 0.36, STEEL, 0, 0.08, 0); },
    (b) => { b.box(1.0, 0.62, 0.5, STEEL_DARK, 0, 0.32, 0).box(1.06, 0.08, 0.56, STEEL_LIGHT, 0, 0.64, 0).tube(0.24, 0.24, 0.06, 10, NAVY, 0, 0.32, -0.26, Math.PI / 2).tube(0.18, 0.18, 0.08, 10, '#5fc4b4', 0, 0.32, -0.27, Math.PI / 2).tube(0.09, 0.09, 0.1, 8, '#f2fff8', 0, 0.32, -0.28, Math.PI / 2); for (const s of [-1, 1]) b.tube(0.08, 0.08, 0.5, 7, ORANGE, s * 0.36, 0.88, 0).tube(0.11, 0.11, 0.06, 7, NAVY, s * 0.36, 1.12, 0).tube(0.14, 0.2, 0.3, 7, NAVY, s * 0.33, -0.05, -0.2, Math.PI / 2); },
  ],
  lamp: [
    (b) => b.tube(0.1, 0.12, 0.05, 7, '#c98f52', 0, 0.02).tube(0.11, 0.11, 0.05, 7, '#c98f52', 0, 0.28).hoop(0.08, 0.012, STEEL_DARK, 0, 0.33, 0),
    (b) => b.box(0.12, 0.12, 0.12, STEEL_DARK, 0, 0.05).tube(0.19, 0.13, 0.24, 8, STEEL, 0, 0.2, 0.06, Math.PI / 2).tube(0.21, 0.21, 0.05, 8, NAVY, 0, 0.2, 0.19, Math.PI / 2),
    (b) => { b.tube(0.2, 0.24, 0.12, 8, STEEL_LIGHT, 0, 0.05).tube(0, 0.28, 0.2, 8, '#8f1f1a', 0, 0.56); for (let i = 0; i < 4; i++) b.box(0.03, 0.36, 0.03, NAVY, Math.sin(i * 1.57 + 0.78) * 0.19, 0.28, Math.cos(i * 1.57 + 0.78) * 0.19); },
  ],
};
/** The glowing part of each lamp: shape, and height of its middle. */
const BULB: readonly (readonly [number, number, number, number])[] = [[0.09, 0.2, 0.15, 0], [0.17, 0.05, 0.2, 0.2], [0.16, 0.34, 0.28, 0]];

let haloMap: THREE.Texture | undefined;

/** Buoys: small, round, delighted to be armed. */
class GunBuoy {
  readonly group = new THREE.Group();
  readonly turret = new THREE.Group();
  born = 0;
  constructor(shared: { body: THREE.BufferGeometry; gun: THREE.BufferGeometry; eye: THREE.BufferGeometry; mouth: THREE.BufferGeometry; skin: THREE.Material; eyes: THREE.Material; smile: THREE.Material }) {
    this.turret.add(new THREE.Mesh(shared.gun, shared.skin), new THREE.Mesh(shared.eye, shared.eyes), new THREE.Mesh(shared.mouth, shared.smile));
    this.group.add(new THREE.Mesh(shared.body, shared.skin), this.turret);
  }
}

export class BoatView implements BoatPart {
  readonly group = new THREE.Group();
  /** World position of the funnel, for smoke. */
  readonly exhaust = new THREE.Vector3();
  /** World position of the gun's mouth. */
  readonly muzzle = new THREE.Vector3();
  private boat = new THREE.Group();
  private skin = flatOwn('#ffffff', { vertexColors: true });
  private bulbMat = glow('#ffe9a8');
  private darkMat = flatOwn('#d9c9a0');
  private haloMat: THREE.MeshBasicMaterial;
  private captain: Captain | null = null;
  private freight: Freight | null = null;
  private plan: Plan = PLANS.cat;
  private turret = new THREE.Group();
  private barrel = new THREE.Group();
  private gear: Record<'gun' | 'engine' | 'lamp', THREE.Mesh>;
  private tiers = { gun: 0, engine: 0, lamp: 0 };
  private bulb: THREE.Mesh;
  private halo: THREE.Mesh;
  private damage: THREE.Mesh;
  private tails: THREE.Mesh;
  private holes = -1;
  private fishKey = '';
  private tailsPop = 0;
  private last = -1;
  private pitch = 0; private roll = 0; private squat = 0; private squatSpeed = 0; private lean = 0;
  private jolt = new THREE.Vector2(); private joltSpeed = new THREE.Vector2();
  private flash = 0; private hurt = 0; private showing = 0; private sunk = 0; private hop = 0; private hopSpeed = 0;
  private buoys = new Map<number, GunBuoy>();
  private spare: GunBuoy[] = [];
  private buoyParts;

  constructor() {
    const mesh = () => new THREE.Mesh(new THREE.BufferGeometry(), this.skin);
    this.gear = { gun: mesh(), engine: mesh(), lamp: mesh() };
    this.damage = mesh(); this.tails = mesh();
    this.bulb = new THREE.Mesh(new THREE.BufferGeometry(), this.bulbMat);
    haloMap ??= pixels(32, 32, (c) => { c.fillStyle = '#ffffff'; for (let y = 0; y < 32; y++) for (let x = 0; x < 32; x++) if (1 - Math.hypot(x - 15.5, y - 15.5) / 16 > ([0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5][(y % 4) * 4 + (x % 4)]! + 0.5) / 15) c.fillRect(x, y, 1, 1); });
    this.haloMat = glow('#ffe2ae', { map: haloMap, transparent: true, opacity: 0.35 });
    this.halo = new THREE.Mesh(new THREE.PlaneGeometry(0.95, 0.95), this.haloMat);
    this.halo.renderOrder = 4;
    this.barrel.add(this.gear.gun); this.turret.add(this.barrel);
    this.boat.rotation.order = 'YXZ';

    const body = new Build().loft([[-0.35, 0.2, 0.2], [-0.05, 0.44, 0.44], [0.3, 0.42, 0.42], [0.42, 0.3, 0.3]], 10, (_, y) => (y > -0.05 && y < 0.02 ? CREAM : ORANGE)).loft([[0.0, 0.56, 0.56], [0.06, 0.56, 0.56]], 10, CREAM).hoop(0.45, 0.05, NAVY, 0, 0.08, 0, Math.PI / 2);
    const gun = new Build().loft([[0.4, 0.33, 0.33], [0.62, 0.34, 0.33], [0.8, 0.26, 0.25], [0.86, 0.12, 0.12]], 10, (_, y) => (y > 0.62 ? CREAM : ORANGE)).tube(0.07, 0.07, 0.42, 7, STEEL_DARK, 0, 0.98, 0.16, Math.PI / 2).tube(0.1, 0.1, 0.08, 7, STEEL_LIGHT, 0, 0.98, 0.38, Math.PI / 2).box(0.16, 0.14, 0.2, STEEL, 0, 0.94, -0.06);
    const eye = new THREE.PlaneGeometry(0.24, 0.26);
    const pair = [-1, 1].map((s) => { const g = eye.clone().rotateY(s * 0.42).translate(s * 0.15, 0.66, 0.315).toNonIndexed(); if (s > 0) { const uv = g.getAttribute('uv') as THREE.BufferAttribute; for (let i = 0; i < uv.count; i++) uv.setX(i, 1 - uv.getX(i)); } return g; });
    const eyes = new THREE.BufferGeometry();
    for (const k of ['position', 'uv', 'normal']) eyes.setAttribute(k, new THREE.Float32BufferAttribute(pair.flatMap((g) => [...(g.getAttribute(k) as THREE.BufferAttribute).array]), k === 'uv' ? 2 : 3));
    eye.dispose(); for (const g of pair) g.dispose();
    this.buoyParts = { body: body.geometry(), gun: gun.geometry(), eye: eyes, mouth: new THREE.PlaneGeometry(0.26, 0.15).translate(0, 0.48, 0.37), skin: flatOwn('#ffffff', { vertexColors: true }), eyes: decal(eyeTexture('happy')), smile: decal(mouthTexture('w')) };
    this.group.add(this.boat);
  }

  private build(id: CaptainId): void {
    this.clear();
    const plan = (this.plan = PLANS[id]), b = new Build();
    shell(b, plan); plan.top(b);
    const hull = new THREE.Mesh(b.geometry(), this.skin);
    hull.name = 'hull';
    this.captain = new Captain(id, this.skin);
    this.captain.group.position.set(...plan.captain);
    this.freight = new Freight(this.skin, plan.captain);
    this.turret.position.set(...plan.gun);
    this.gear.engine.position.set(...plan.engine);
    this.gear.lamp.position.set(...plan.lamp); this.bulb.position.set(...plan.lamp);
    this.halo.position.set(plan.lamp[0], plan.lamp[1] + 0.22, plan.lamp[2]);
    this.tails.position.set(...plan.fish);
    this.boat.add(hull, this.captain.group, this.freight.group, this.turret, this.gear.engine, this.gear.lamp, this.bulb, this.halo, this.damage, this.tails);
    this.tiers = { gun: 0, engine: 0, lamp: 0 }; this.holes = -1; this.fishKey = '';
    this.sunk = this.showing = this.hurt = this.flash = 0; this.last = -1;
  }
  private clear(): void {
    this.captain?.dispose(); this.freight?.dispose();
    (this.boat.getObjectByName('hull') as THREE.Mesh | undefined)?.geometry.dispose();
    this.boat.clear();
  }

  present(fish: FishId, aberrant: boolean): void {
    this.captain?.hold(fish, aberrant);
    this.showing = 2;
    this.hopSpeed = 1.6;
  }

  handle(events: readonly GameEvent[], view: GameView): void {
    for (const e of events) {
      if (e.type === 'boat-hit') {
        // Shove it over, away from the blow, in the boat's own frame.
        const h = view.boat.heading, side = e.dx * Math.cos(h) - e.dz * Math.sin(h), ahead = e.dx * Math.sin(h) + e.dz * Math.cos(h), k = Math.min(1.6, 0.7 + e.amount / 25);
        this.joltSpeed.x += ahead * 3.2 * k; this.joltSpeed.y -= side * 4.2 * k;
        this.flash = 0.13; this.hurt = 0.45; this.hopSpeed += 1.2 * k;
      } else if (e.type === 'bump') { this.joltSpeed.x += Math.min(2.4, e.force * 0.3 + 0.8); this.hopSpeed += 0.7; }
      else if (e.type === 'item') this.hopSpeed -= 1.4;
      else if (e.type === 'stowed') this.tailsPop = 0.35;
      else if (e.type === 'boost' && e.on) this.squatSpeed -= 1.6;
      else if (e.type === 'ability' && e.id === 'buoys') this.joltSpeed.x -= 1.2;
      else if (e.type === 'revive') { this.sunk = 0; this.hopSpeed = 3.5; }
    }
  }

  update(view: GameView, _dt: number, time: number, camera: THREE.Camera): void {
    if (this.captain?.id !== view.captain) this.build(view.captain);
    const captain = this.captain!, freight = this.freight!, { boat: b } = view;
    // The sea pauses for the hold and the shop, but showing off a catch shouldn't.
    const dt = this.last < 0 ? 0 : Math.max(0, Math.min(0.05, time - this.last)), first = this.last < 0;
    this.last = time;
    if (b.lampOn) lights.add(b.x, b.z, b.lamp, 1);

    // Ride the swell: height and slope from four points around the hull.
    const sin = Math.sin(b.heading), cos = Math.cos(b.heading), water = (side: number, ahead: number) => waterHeight(b.x + sin * ahead + cos * side, b.z + cos * ahead - sin * side, time);
    const bow = water(0, 1.8), stern = water(0, -1.8), port = water(0.9, 0), starboard = water(-0.9, 0), ease = first ? 1 : 1 - Math.exp(-dt * 9);
    this.pitch += (-Math.atan2(bow - stern, 3.6) - this.pitch) * ease;
    this.roll += (Math.atan2(port - starboard, 1.8) * 0.8 - this.roll) * ease;
    this.lean += (Math.max(-0.26, Math.min(0.26, -b.turn * 0.13 * Math.min(1, Math.abs(b.speed) / 5))) - this.lean) * (1 - Math.exp(-dt * 7));
    const spring = (x: number, v: number, to: number, k: number, d: number) => v + ((to - x) * k - v * d) * dt;
    this.squatSpeed = spring(this.squat, this.squatSpeed, b.boosting ? -0.17 : -Math.max(0, b.speed) * 0.0055, 90, 9); this.squat += this.squatSpeed * dt;
    this.joltSpeed.x = spring(this.jolt.x, this.joltSpeed.x, 0, 120, 7); this.joltSpeed.y = spring(this.jolt.y, this.joltSpeed.y, 0, 110, 6);
    this.jolt.addScaledVector(this.joltSpeed, dt);
    this.hopSpeed = spring(this.hop, this.hopSpeed, 0, 130, 9); this.hop += this.hopSpeed * dt;
    if (view.outcome === 'sunk') this.sunk += dt;
    const s = this.sunk, down = Math.min(1, s / 3.6);
    this.boat.position.set(b.x, (bow + stern + port + starboard) / 4 + this.hop * 0.8 - down * down * 4.2, b.z);
    this.boat.rotation.set(this.pitch + this.squat + this.jolt.x * 0.22 - Math.min(1, s / 1.4) * 0.75, b.heading, this.roll + this.lean + this.jolt.y * 0.22 + Math.sin(s * 3) * Math.min(0.2, s * 0.1));

    // The ride home: drawn into the middle and up with the light, turning a little.
    if (ride.t > 0) {
      this.boat.position.x += (ride.x - b.x) * ride.pull;
      this.boat.position.z += (ride.z - b.z) * ride.pull;
      this.boat.position.y += ride.lift;
      this.boat.rotation.x *= 1 - ride.pull; this.boat.rotation.z *= 1 - ride.pull;
    }

    this.flash = Math.max(0, this.flash - dt);
    this.skin.emissive.set(this.flash > 0 ? '#ffffff' : '#000000');
    this.skin.emissiveIntensity = 0.75;

    this.fitGear(view);
    this.turret.rotation.y = b.aim - b.heading;
    const kick = b.sinceShot < 0.4 ? Math.exp(-b.sinceShot * 13) : 0;
    this.barrel.position.z = -kick * 0.24; this.barrel.rotation.x = -kick * 0.16;
    this.barrel.scale.set(1 + kick * 0.16, 1 + kick * 0.16, 1 - kick * 0.2);
    // The engine chugs harder with speed and rattles when it's hot.
    const chug = Math.floor(time * 24) % 2 ? 1 : -1, effort = Math.min(1, Math.abs(b.speed) / 9);
    this.gear.engine.position.y = this.plan.engine[1] + chug * (0.006 + effort * 0.012 + (b.overheated ? 0.02 : 0));
    this.gear.engine.rotation.set(0, -b.turn * 0.22, chug * (b.overheated ? 0.05 : b.boosting ? 0.03 : 0));

    this.bulb.material = b.lampOn ? this.bulbMat : this.darkMat;
    this.halo.visible = b.lampOn && view.dark > 0.05;
    if (this.halo.visible) { this.haloMat.opacity = 0.35 * Math.min(1, view.dark * 1.4); this.boat.getWorldQuaternion(this.halo.quaternion).invert().multiply(camera.quaternion); this.halo.scale.setScalar(1 + this.tiers.lamp * 0.22 + (Math.floor(time * 6) % 2) * 0.05); }

    this.fitHold(view);
    this.tailsPop = Math.max(0, this.tailsPop - dt);
    this.tails.scale.set(1, 1 + Math.sin(this.tailsPop * 18) * this.tailsPop * 1.6, 1);
    this.tails.rotation.z = Math.sin(Math.floor(time * 12) / 12 * 7) * 0.03;
    freight.update(view.items, dt, first);

    captain.group.position.y = this.plan.captain[1] + freight.perch;
    this.hurt = Math.max(0, this.hurt - dt); this.showing = Math.max(0, this.showing - dt);
    const state: CaptainState = view.outcome === 'sunk' ? 'sunk' : view.outcome === 'won' ? 'cheer' : this.showing > 0 ? 'present' : this.hurt > 0 ? 'hurt' : view.mode === 'fishing' ? 'fish' : b.boosting ? 'fast' : view.dread >= 60 && view.dark > 0.2 ? 'scared' : Math.abs(b.speed) > 0.6 ? 'steer' : 'idle';
    let face = 0;
    if (state === 'present') { this.boat.updateMatrixWorld(); face = Math.atan2(camera.position.x - b.x, camera.position.z - b.z) - b.heading; }
    if (state === 'fish') {
      const spot = view.spots.reduce<{ x: number; z: number } | null>((best, p) => (!best || (p.x - b.x) ** 2 + (p.z - b.z) ** 2 < (best.x - b.x) ** 2 + (best.z - b.z) ** 2 ? p : best), null);
      const dx = spot ? spot.x - b.x : cos, dz = spot ? spot.z - b.z : -sin, far = Math.hypot(dx, dz);
      face = (far > 0.8 ? Math.atan2(dx, dz) : b.heading + 1.4) - b.heading;
      captain.line.set(0, -captain.group.position.y - 0.02, Math.max(2.1, Math.min(4.5, far)));
    }
    const turn = Math.atan2(Math.sin(face - captain.group.rotation.y), Math.cos(face - captain.group.rotation.y));
    captain.group.rotation.y += turn * (1 - Math.exp(-dt * 18));
    captain.turning = b.turn;
    captain.pose(state);
    captain.update(dt, time);

    this.boat.updateMatrixWorld();
    const { engine } = this.plan, side = this.tiers.engine === 1 ? 0.1 : this.tiers.engine === 2 ? 0.27 : 0.36;
    this.exhaust.set(engine[0] + side, engine[1] + [0, 0.8, 0.94, 1.18][this.tiers.engine]!, engine[2]).applyMatrix4(this.boat.matrixWorld);
    this.muzzle.set(0, 0.15, [0, 0.55, 0.9, 0.6][this.tiers.gun]!).applyMatrix4(this.turret.matrixWorld);
    this.updateBuoys(view.buoys, time, dt);
  }

  private fitGear(view: GameView): void {
    for (const kind of ['gun', 'engine', 'lamp'] as const) {
      const tier = Math.max(1, Math.min(3, view.hold.pieces.find((p) => p.gear === kind)?.tier ?? 1));
      if (tier === this.tiers[kind]) continue;
      this.tiers[kind] = tier;
      const b = new Build(), mesh = this.gear[kind];
      GEAR[kind][tier - 1]!(b);
      mesh.geometry.dispose(); mesh.geometry = b.geometry();
      if (kind === 'lamp') {
        const [r, h, y, z] = BULB[tier - 1]!;
        this.bulb.geometry.dispose();
        this.bulb.geometry = (tier === 2 ? new THREE.CylinderGeometry(r, r, h, 8).rotateX(Math.PI / 2) : new THREE.CylinderGeometry(r, r, h, 8)).translate(0, y, z);
      }
    }
  }

  /** Holes in the planking and tails in the hold, rebuilt when the hold changes. */
  private fitHold(view: GameView): void {
    const broken = view.hold.cells.reduce((n, c) => n + (c === 'broken' ? 1 : 0), 0), fish = view.hold.pieces.filter((p) => p.kind === 'fish');
    if (broken !== this.holes) {
      this.holes = broken;
      const b = new Build();
      for (let i = 0; i < Math.min(8, broken); i++) {
        const s = i % 2 ? 1 : -1, z = [-0.9, 0.3, -1.7, 1.0][i >> 1]!, w = this.halfBeam(z), at = s * (w + 0.015);
        b.box(0.06, 0.3, 0.34, INK, at, 0.32, z, 0.2).box(0.07, 0.16, 0.5, INK, at, 0.3, z + 0.03, -0.3);
        b.box(0.05, 0.1, 0.62, WOOD, at + s * 0.1, 0.42, z + 0.05, 0.35, s * 0.35).box(0.05, 0.09, 0.4, '#a87848', at + s * 0.08, 0.2, z - 0.12, -0.6, s * -0.3).box(0.05, 0.3, 0.09, WOOD_DARK, at + s * 0.09, 0.72, z - 0.06, 0.25, 0, s * -0.4);
      }
      this.damage.visible = !b.empty; this.damage.geometry.dispose(); this.damage.geometry = b.geometry();
    }
    const key = fish.map((p) => p.fish).join();
    if (key !== this.fishKey) {
      this.fishKey = key;
      const b = new Build();
      fish.slice(0, 10).forEach((p, i) => {
        const [main, , accent] = FISH[p.fish!].colors, x = -0.36 + (i % 4) * 0.24 + (i > 3 ? 0.1 : 0) - (i > 7 ? 0.2 : 0), z = 0.12 - Math.floor(i / 4) * 0.22, h = 0.3 + ((i * 5) % 3) * 0.09, tilt = ((i * 7) % 5) * 0.12 - 0.24;
        b.at(x, 0, z, i * 0.9, 1, () => { b.tube(0.04, 0.11, h, 5, main, 0, h / 2, 0, 0, 0, tilt); for (const s of [-1, 1]) b.tube(0, 0.08, 0.24, 3, accent, s * 0.08 - tilt * h, h + 0.08, 0, 0, 0, s * -0.65); });
      });
      if (fish.length) b.box(1.05, 0.2, 0.08, WOOD_DARK, 0, 0.1, 0.3).box(1.05, 0.2, 0.08, WOOD_DARK, 0, 0.1, -0.5).box(0.08, 0.2, 0.8, WOOD_DARK, -0.52, 0.1, -0.1).box(0.08, 0.2, 0.8, WOOD_DARK, 0.52, 0.1, -0.1);
      this.tails.visible = !b.empty; this.tails.geometry.dispose(); this.tails.geometry = b.geometry();
    }
  }
  private halfBeam(z: number): number {
    const h = this.plan.hull;
    for (let i = 0; i + 1 < h.length; i++) if (z <= h[i + 1]![0]) return h[i]![1] + ((h[i + 1]![1] - h[i]![1]) * (z - h[i]![0])) / (h[i + 1]![0] - h[i]![0]);
    return 0.2;
  }

  private updateBuoys(list: readonly Buoy[], time: number, dt: number): void {
    for (const [id, m] of this.buoys) if (!list.some((q) => q.id === id)) { this.group.remove(m.group); this.buoys.delete(id); this.spare.push(m); }
    for (const q of list) {
      let m = this.buoys.get(q.id);
      if (!m) { m = this.spare.pop() ?? new GunBuoy(this.buoyParts); m.born = 0; this.buoys.set(q.id, m); this.group.add(m.group); }
      m.born += dt;
      const pop = Math.min(1, m.born / 0.5), kick = q.sinceShot < 0.4 ? Math.exp(-q.sinceShot * 12) : 0, sag = q.left < 1 ? (1 - Math.max(0, q.left)) * 1.2 : 0;
      const beat = Math.floor(time * 12) / 12, squish = 1 + Math.cos(pop * 14) * (1 - pop) * 0.4;
      m.group.position.set(q.x, waterHeight(q.x, q.z, time) + 0.08 + Math.sin(beat * 5 + q.id) * 0.04 - sag, q.z);
      m.group.rotation.set(Math.sin(beat * 2.1 + q.id) * 0.09, 0, Math.cos(beat * 1.7 + q.id) * 0.09);
      m.group.scale.set(1 / Math.sqrt(squish), squish, 1 / Math.sqrt(squish));
      m.turret.rotation.set(-kick * 0.25, q.aim, 0);
      m.turret.position.set(-Math.sin(q.aim) * kick * 0.12, 0, -Math.cos(q.aim) * kick * 0.12);
    }
  }

  dispose(): void {
    this.clear();
    for (const m of [this.bulb, this.halo, this.damage, this.tails, ...Object.values(this.gear)]) m.geometry.dispose();
    const { body, gun, eye, mouth, skin, eyes, smile } = this.buoyParts;
    for (const x of [body, gun, eye, mouth, skin, eyes, smile, this.skin, this.bulbMat, this.darkMat, this.haloMat]) x.dispose();
  }
}
