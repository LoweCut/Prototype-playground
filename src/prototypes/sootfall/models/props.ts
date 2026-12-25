/**
 * Household things at bug scale. Each maker drops parts into a Batch, which sorts them by map
 * chunk and merges them: one lit mesh and one unlit (windows, flames) mesh per chunk.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { PAL, paint, place, type Placement } from './kit';
import { WHITE_UV, WALL, atlasUv, mix } from './ground';

export type Random = () => number;
export const CHUNK = 32; // world units, 16 tiles

export class Batch {
  private readonly solidParts = new Map<string, THREE.BufferGeometry[]>();
  private readonly glowParts = new Map<string, THREE.BufferGeometry[]>();
  /** Windows near a lamp are collected apart so they can wake when it's lit. */
  readonly lampWindows: THREE.BufferGeometry[][];
  constructor(private readonly lamps: { x: number; z: number }[]) { this.lampWindows = lamps.map(() => []); }

  private add(map: Map<string, THREE.BufferGeometry[]>, g: THREE.BufferGeometry) {
    g.computeBoundingBox();
    const box = g.boundingBox!;
    const key = `${Math.floor((box.min.x + box.max.x) / 2 / CHUNK)},${Math.floor((box.min.z + box.max.z) / 2 / CHUNK)}`;
    const list = map.get(key);
    if (list) list.push(g); else map.set(key, [g]);
  }

  /** A geometry already carrying atlas UVs and colours. */
  raw(g: THREE.BufferGeometry): void { this.add(this.solidParts, g); }
  /** A flat-coloured part. */
  solid(geometry: THREE.BufferGeometry, colour: number, placement: Placement = {}, shade = 0.3): void {
    const g = paint(geometry, colour, shade);
    const uv = g.getAttribute('uv') as THREE.BufferAttribute;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, ...WHITE_UV);
    this.add(this.solidParts, place(g, placement));
  }
  /** A box wearing one of the wall textures, tiled roughly every `tile` units. */
  wall(w: number, h: number, d: number, kind: number, colour: number, placement: Placement, shade = 0.45): void {
    const slices = Math.max(1, Math.round(h / 1.8));
    for (let s = 0; s < slices; s++) {
      const g = paint(new THREE.BoxGeometry(w, h / slices, d), colour, 0);
      const uv = g.getAttribute('uv') as THREE.BufferAttribute;
      for (let i = 0; i < uv.count; i++) uv.setXY(i, ...atlasUv(kind, 5, uv.getX(i), uv.getY(i)));
      // Darken towards the foot of the whole wall, not of each slice.
      const position = g.getAttribute('position'), colours = g.getAttribute('color') as THREE.BufferAttribute;
      for (let i = 0; i < position.count; i++) {
        const up = (s + position.getY(i) / (h / slices) + 0.5) / slices;
        const k = 1 - shade * (1 - up);
        colours.setXYZ(i, colours.getX(i) * k, colours.getY(i) * k, colours.getZ(i) * k);
      }
      g.translate(0, -h / 2 + (s + 0.5) * (h / slices), 0);
      this.add(this.solidParts, place(g, placement));
    }
  }
  glow(geometry: THREE.BufferGeometry, colour: number, placement: Placement = {}): void {
    this.add(this.glowParts, place(paint(geometry, colour, 0), placement));
  }
  /** A small warm window facing +z (south) or +x (east). */
  window(x: number, y: number, z: number, east: boolean, random: Random, w = 0.34, h = 0.42): void {
    const turn: [number, number, number] = [0, east ? Math.PI / 2 : 0, 0];
    this.solid(new THREE.PlaneGeometry(w + 0.14, h + 0.14), PAL.woodDark, { at: [x, y, z], turn }, 0);
    const front: [number, number, number] = [x + (east ? 0.02 : 0), y, z + (east ? 0 : 0.02)];
    const near = this.lamps.findIndex((l) => Math.hypot(l.x - x, l.z - z) < 11);
    const pane = paint(new THREE.PlaneGeometry(w, h), random() < 0.5 ? PAL.ember : PAL.flame, 0.35);
    place(pane, { at: front, turn });
    if (near >= 0) this.lampWindows[near]!.push(pane); else this.add(this.glowParts, pane);
    // A cross bar, so it reads as a window and not a lit square.
    this.solid(new THREE.BoxGeometry(east ? 0.02 : 0.05, h, east ? 0.05 : 0.02), PAL.woodDark, { at: [front[0] + (east ? 0.02 : 0), y, front[2] + (east ? 0 : 0.02)] }, 0);
  }

  meshes(lit: THREE.Material, unlit: THREE.Material): THREE.Mesh[] {
    const out: THREE.Mesh[] = [];
    for (const [map, material] of [[this.solidParts, lit], [this.glowParts, unlit]] as const) {
      for (const parts of map.values()) {
        const mesh = new THREE.Mesh(merge(parts, material === unlit), material);
        mesh.matrixAutoUpdate = false;
        out.push(mesh);
      }
      map.clear();
    }
    return out;
  }
}

export function merge(parts: THREE.BufferGeometry[], unlit: boolean): THREE.BufferGeometry {
  const flat = parts.map((p) => {
    const g = p.index ? p.toNonIndexed() : p;
    if (unlit) { g.deleteAttribute('uv'); g.deleteAttribute('normal'); }
    return g;
  });
  const merged = mergeGeometries(flat, false);
  if (!merged) throw new Error('Parts have different attributes');
  if (!unlit) merged.computeVertexNormals();
  for (const g of new Set([...parts, ...flat])) g.dispose();
  return merged;
}

const cyl = (top: number, bottom: number, h: number, sides = 8) => new THREE.CylinderGeometry(top, bottom, h, sides);
const boxGeo = (w: number, h: number, d: number) => new THREE.BoxGeometry(w, h, d);
const any = <T>(random: Random, list: readonly T[]) => list[Math.floor(random() * list.length)]!;
const tri = (w: number, h: number, d: number) => {
  // A gable roof: a three-sided prism lying along z.
  const g = new THREE.CylinderGeometry(1, 1, 1, 3);
  g.rotateX(-Math.PI / 2);
  g.translate(0, 0.5, 0);
  g.scale(w / 1.732, h / 1.5, d);
  return g;
};

/** Ash heaped on a flat top. */
function cap(b: Batch, x: number, y: number, z: number, rx: number, rz: number, random: Random) {
  b.solid(new THREE.IcosahedronGeometry(1, 0), mix(PAL.snow, PAL.ash, 0.25), { at: [x, y, z], turn: [0, random() * 3, 0], scale: [rx, 0.14 + random() * 0.1, rz] }, 0.15);
}

type TownKind = 'tin' | 'crockery' | 'books' | 'matchbox' | 'jars' | 'trunk' | 'sheet' | 'bricks' | 'spool';
/** The second line grows in one biome only; models/biomes draws those. */
export type BuildingKind = TownKind
  | 'planter' | 'fern' | 'mushroom' | 'loaf' | 'bottle' | 'umbrella' | 'sugar' | 'cubes' | 'broom' | 'boot' | 'cobweb';
export interface Face { south: boolean; east: boolean }

/** A house (or a stack that somebody calls a house) filling w by d around (x, z). */
export function building(b: Batch, kind: BuildingKind, x: number, z: number, w: number, d: number, h: number, face: Face, random: Random): void {
  const front = z + d / 2, side = x + w / 2;
  const windows = (inset: number, from: number, to: number) => {
    for (let y = from; y < to; y += 1.15) {
      if (face.south && random() < 0.4) b.window(x + (random() - 0.5) * (w - 1), y, front - inset + 0.02, false, random);
      if (face.east && random() < 0.4) b.window(side - inset + 0.02, y, z + (random() - 0.5) * (d - 1), true, random);
    }
  };
  switch (kind) {
    case 'tin': {
      const body = any(random, [PAL.teal, PAL.rust, PAL.plum, PAL.brassDark, PAL.chinaBlue]);
      b.wall(w - 0.1, h, d - 0.1, WALL.tin, body, { at: [x, h / 2, z] });
      b.solid(boxGeo(w + 0.02, 0.18, d + 0.02), PAL.brass, { at: [x, h, z] });
      b.solid(boxGeo(w - 0.5, 0.14, d - 0.5), mix(body, PAL.soot, 0.3), { at: [x, h + 0.14, z] });
      const label = mix(PAL.paper, body, 0.2);
      if (face.south) b.solid(boxGeo(w * 0.7, 0.6, 0.02), label, { at: [x, h * 0.72, front - 0.04] });
      if (face.east) b.solid(boxGeo(0.02, 0.6, d * 0.7), label, { at: [side - 0.04, h * 0.72, z] });
      cap(b, x - w * 0.12, h + 0.22, z - d * 0.1, w * 0.34, d * 0.34, random);
      windows(0.05, 0.75, h * 0.6);
      return;
    }
    case 'crockery': {
      const r = Math.min(w, d) / 2;
      const base = any(random, [PAL.china, PAL.paper, mix(PAL.china, PAL.chinaBlue, 0.35)]);
      const cupH = h * 0.62;
      // A cup for the ground floor, saucers and a lid stacked on top.
      b.solid(cyl(r * 0.98, r * 0.78, cupH, 9), base, { at: [x, cupH / 2, z] }, 0.45);
      b.solid(cyl(r * 0.995, r * 0.95, 0.2, 9), PAL.chinaBlue, { at: [x, cupH * 0.8, z] });
      b.solid(new THREE.TorusGeometry(r * 0.36, 0.11, 4, 8), base, { at: [x + r * 0.68, cupH * 0.55, z - r * 0.68], turn: [0, Math.PI / 4, 0] });
      let y = cupH;
      while (y < h) {
        b.solid(cyl(r * 1.08, r * 0.7, 0.2, 9), mix(base, PAL.ash, 0.2), { at: [x, y + 0.1, z] });
        b.solid(cyl(r * 0.6, r * 0.75, 0.4, 9), base, { at: [x, y + 0.4, z] });
        y += 0.6;
      }
      b.solid(new THREE.SphereGeometry(0.2, 6, 4), PAL.chinaBlue, { at: [x, y + 0.16, z] });
      cap(b, x - 0.2, y + 0.05, z - 0.2, r * 0.45, r * 0.45, random);
      if (face.south) b.window(x + (random() - 0.5) * 0.3, cupH * 0.45, z + r * 0.9, false, random);
      if (face.east && random() < 0.5) b.window(x + r * 0.9, cupH * 0.45, z, true, random);
      return;
    }
    case 'books': {
      let y = 0;
      while (y < h) {
        const t = 0.45 + random() * 0.35, cover = any(random, [PAL.plum, PAL.teal, PAL.coal, PAL.moss, PAL.wood, PAL.chinaBlue]);
        const dx = (random() - 0.5) * 0.3, dz = (random() - 0.5) * 0.3, turn: [number, number, number] = [0, (random() - 0.5) * 0.14, 0];
        b.solid(boxGeo(w - 0.2, t, d - 0.2), cover, { at: [x + dx, y + t / 2, z + dz], turn });
        b.solid(boxGeo(w - 0.16, t * 0.55, d - 0.5), PAL.paper, { at: [x + dx + 0.04, y + t / 2, z + dz], turn }, 0.1);
        b.solid(boxGeo(0.1, t + 0.01, d - 0.18), PAL.brass, { at: [x + dx - w * 0.22, y + t / 2, z + dz], turn }, 0);
        y += t;
      }
      cap(b, x, y + 0.03, z, w * 0.3, d * 0.3, random);
      windows(0.02, 0.7, h - 0.5);
      return;
    }
    case 'matchbox': {
      const floors = Math.max(1, Math.round(h / 1.2)), fh = h / floors;
      for (let i = 0; i < floors; i++) {
        const push = (random() - 0.5) * 0.3;
        b.solid(boxGeo(w - 0.15, fh - 0.06, d - 0.35), any(random, [PAL.rust, PAL.coal, PAL.teal, PAL.straw]), { at: [x + push * 0.3, i * fh + fh / 2, z] });
        b.solid(boxGeo(w - 0.4, fh - 0.24, d - 0.12), PAL.paper, { at: [x + push, i * fh + fh / 2, z] });
        if (face.south && random() < 0.6) b.window(x + push + (random() - 0.5) * (w - 1.2), i * fh + fh / 2, front - 0.04, false, random);
        if (face.east && random() < 0.4) b.window(x + push * 0.3 + (w - 0.15) / 2 + 0.01, i * fh + fh / 2, z, true, random);
      }
      b.solid(tri(w + 0.1, 0.9, d - 0.2), mix(PAL.woodDark, PAL.plum, 0.4), { at: [x, h - 0.05, z] });
      cap(b, x, h + 0.75, z, w * 0.14, d * 0.38, random);
      return;
    }
    case 'jars': {
      const r = Math.min(w, d) / 2 - 0.08;
      const glass = any(random, [PAL.teal, PAL.moss, mix(PAL.chinaBlue, PAL.moss, 0.5), PAL.brassDark]);
      b.solid(cyl(r, r, h * 0.78, 8), glass, { at: [x, h * 0.39, z] }, 0.55);
      b.solid(cyl(r * 0.62, r, h * 0.09, 8), mix(glass, PAL.snow, 0.15), { at: [x, h * 0.825, z] });
      b.solid(cyl(r * 0.68, r * 0.68, h * 0.13, 8), PAL.copper, { at: [x, h * 0.93, z] });
      b.solid(cyl(r * 1.02, r * 1.02, h * 0.22, 8), mix(PAL.paper, PAL.ash, 0.25), { at: [x, h * 0.45, z] }, 0.1);
      cap(b, x, h, z, r * 0.5, r * 0.5, random);
      // Something glows inside a few of them.
      if (face.south && random() < 0.25) b.window(x, h * 0.2, z + r * 0.95, false, random, 0.22, 0.26);
      return;
    }
    case 'trunk': {
      const leather = any(random, [PAL.wood, PAL.plum, mix(PAL.moss, PAL.woodDark, 0.4)]);
      b.wall(w - 0.1, h * 0.75, d - 0.15, WALL.planks, leather, { at: [x, h * 0.375, z] });
      b.solid(cyl((d - 0.15) / 2, (d - 0.15) / 2, w - 0.1, 7), mix(leather, PAL.soot, 0.15), { at: [x, h * 0.75, z], turn: [0, 0, Math.PI / 2], scale: [(h * 0.5) / (d - 0.15), 1, 1] });
      for (const k of [-0.3, 0.3]) b.solid(boxGeo(0.16, h * 0.78, d - 0.1), PAL.brassDark, { at: [x + k * w, h * 0.39, z] });
      if (face.south) b.solid(boxGeo(0.3, 0.36, 0.06), PAL.brass, { at: [x, h * 0.62, front - 0.07] });
      cap(b, x, h, z, w * 0.3, d * 0.2, random);
      return;
    }
    case 'sheet': {
      // Furniture under a dust sheet.
      const cloth = mix(PAL.ash, PAL.paper, 0.25);
      b.solid(cyl(Math.min(w, d) * 0.3, Math.min(w, d) * 0.72, h * 0.8, 5), cloth, { at: [x, h * 0.4, z], turn: [0, random() * 3, 0], scale: [w / Math.min(w, d), 1, d / Math.min(w, d)] }, 0.55);
      b.solid(new THREE.IcosahedronGeometry(Math.min(w, d) * 0.36, 0), mix(cloth, PAL.snow, 0.3), { at: [x - 0.1, h * 0.82, z - 0.1], turn: [random(), random(), 0] }, 0.2);
      return;
    }
    case 'spool': {
      // A cotton reel stood on end: the clearest "walk round me" there is.
      const r = Math.min(w, d) / 2 - 0.05;
      const thread = any(random, [PAL.coal, PAL.teal, PAL.rose, PAL.straw, PAL.plum]);
      const flange = mix(PAL.wood, PAL.straw, 0.4);
      b.solid(cyl(r, r, h * 0.12, 9), flange, { at: [x, h * 0.06, z] }, 0.3);
      b.solid(cyl(r * 0.86, r * 0.86, h * 0.76, 9), thread, { at: [x, h * 0.5, z] }, 0.45);
      for (const k of [0.34, 0.52, 0.7]) b.solid(cyl(r * 0.88, r * 0.88, 0.05, 9), mix(thread, PAL.snow, 0.25), { at: [x, h * k, z] }, 0);
      b.solid(cyl(r * 0.74, r * 0.74, h * 0.12, 9), flange, { at: [x, h * 0.94, z] }, 0.1);
      b.solid(cyl(r * 0.3, r * 0.3, 0.04, 7), PAL.woodDark, { at: [x, h + 0.01, z] }, 0);
      return;
    }
    case 'bricks': {
      const brick = any(random, [mix(PAL.rust, PAL.slate, 0.5), mix(PAL.slate, PAL.plum, 0.35), PAL.slate]);
      b.wall(w, h, d, WALL.brick, brick, { at: [x, h / 2, z] });
      b.solid(boxGeo(w + 0.06, 0.16, d + 0.06), mix(brick, PAL.ash, 0.4), { at: [x, h + 0.06, z] });
      cap(b, x + (random() - 0.5), h + 0.18, z, w * 0.35, d * 0.35, random);
      windows(0, 0.9, h - 0.3);
      return;
    }
  }
}

/** Copper pipe running along a cellar wall face. */
export function pipe(b: Batch, x: number, y: number, z: number, length: number, east: boolean): void {
  const turn: [number, number, number] = east ? [Math.PI / 2, 0, 0] : [0, 0, Math.PI / 2];
  b.solid(cyl(0.13, 0.13, length, 6), PAL.copper, { at: [x, y, z], turn }, 0);
  b.solid(cyl(0.19, 0.19, 0.16, 6), PAL.brassDark, { at: [x, y, z], turn }, 0);
}

/** Candle stubs melted into one another. */
export function candles(b: Batch, x: number, y: number, z: number, scale: number, random: Random): void {
  b.solid(cyl(0.6 * scale, 0.75 * scale, 0.12, 7), PAL.wax, { at: [x, y + 0.06, z] }, 0);
  for (let i = 0; i < 3; i++) {
    const h = (0.5 + random() * 1.2) * scale, px = x + (random() - 0.5) * 0.8 * scale, pz = z + (random() - 0.5) * 0.8 * scale;
    b.solid(cyl(0.16 * scale, 0.22 * scale, h, 6), mix(PAL.wax, PAL.paper, random()), { at: [px, y + h / 2, pz] }, 0.35);
    b.solid(boxGeo(0.1 * scale, h * 0.5, 0.1 * scale), PAL.wax, { at: [px + 0.17 * scale, y + h * 0.72, pz + 0.05] }, 0);
    b.glow(new THREE.OctahedronGeometry(0.11 * scale, 0), PAL.flame, { at: [px, y + h + 0.14 * scale, pz], scale: [1, 1.8, 1] });
  }
}

export function scatter(b: Batch, kind: string, x: number, z: number, facing: number, scale: number, random: Random): void {
  switch (kind) {
    case 'drift':
      b.solid(new THREE.IcosahedronGeometry(1, 0), mix(PAL.snow, PAL.ash, 0.12), { at: [x, -0.02, z], turn: [0, facing, 0], scale: [0.85 * scale, 0.11 * scale, 0.55 * scale] }, 0.25);
      return;
    case 'litter': {
      const pickOne = random();
      if (pickOne < 0.45) {
        // A button set into the paving.
        const colour = any(random, [PAL.rose, PAL.teal, PAL.brass, PAL.chinaBlue, PAL.paper]);
        b.solid(cyl(0.34 * scale, 0.36 * scale, 0.06, 9), mix(colour, PAL.ash, 0.3), { at: [x, 0.02, z] }, 0);
        for (const k of [-0.1, 0.1]) b.solid(boxGeo(0.09, 0.02, 0.09), PAL.smoke, { at: [x + k * scale, 0.06, z] }, 0);
      } else if (pickOne < 0.7) {
        b.solid(boxGeo(0.7 * scale, 0.07, 0.09), PAL.straw, { at: [x, 0.04, z], turn: [0, facing, 0] }, 0);
        b.solid(boxGeo(0.14, 0.1, 0.13), PAL.coal, { at: [x + Math.cos(facing) * 0.36 * scale, 0.05, z - Math.sin(facing) * 0.36 * scale], turn: [0, facing, 0] }, 0);
      } else {
        for (let i = 0; i < 3; i++) b.solid(new THREE.TetrahedronGeometry(0.1 * scale), mix(PAL.straw, PAL.wood, random()), { at: [x + (random() - 0.5) * 0.6, 0.04, z + (random() - 0.5) * 0.6], turn: [random(), random(), 0] });
      }
      return;
    }
    case 'fence': {
      // Forks stood in the ground, tines up. Low enough to see over.
      const cos = Math.cos(facing), sin = Math.sin(facing);
      const at = (along: number, y: number): [number, number, number] => [x + cos * along, y, z - sin * along];
      const metal = mix(PAL.tin, PAL.slate, 0.25), turn: [number, number, number] = [0, facing, 0];
      for (const k of [-0.55, 0.5]) {
        const h = 0.28 + random() * 0.12;
        b.solid(boxGeo(0.11, h, 0.09), metal, { at: at(k, h / 2 - 0.04), turn });
        b.solid(boxGeo(0.34, 0.09, 0.09), metal, { at: at(k, h), turn }, 0);
        for (const t of [-0.13, 0, 0.13]) b.solid(boxGeo(0.06, 0.24, 0.07), metal, { at: at(k + t, h + 0.15), turn }, 0);
      }
      b.solid(boxGeo(1.9, 0.07, 0.06), PAL.woodDark, { at: at(0, 0.2), turn: [0, facing, (random() - 0.5) * 0.08] }, 0);
      return;
    }
    case 'weed': {
      const stalk = mix(PAL.wood, PAL.smoke, 0.5);
      for (let i = 0; i < 3; i++) {
        const h = (3 + random() * 3.5) * scale, lean = (random() - 0.5) * 0.5, px = x + (random() - 0.5) * 1.2, pz = z + (random() - 0.5) * 1.2;
        b.solid(cyl(0.05, 0.12, h, 4), stalk, { at: [px - Math.sin(lean) * h / 2, -2 + Math.cos(lean) * h / 2, pz], turn: [0, 0, lean] });
        const top: [number, number, number] = [px - Math.sin(lean) * h, -2 + Math.cos(lean) * h, pz];
        b.solid(new THREE.IcosahedronGeometry(0.28 * scale, 0), mix(PAL.straw, PAL.ash, 0.5), { at: top, scale: [1, 1.5, 1] });
      }
      return;
    }
    case 'laundry': {
      const cos = Math.cos(facing), sin = Math.sin(facing);
      const at = (along: number, y: number): [number, number, number] => [x + cos * along, y, z - sin * along];
      for (const k of [-1.6, 1.6]) b.solid(cyl(0.07, 0.1, 5, 4), PAL.woodDark, { at: at(k, 1) });
      b.solid(boxGeo(3.2, 0.05, 0.05), PAL.smoke, { at: at(0, 3.4), turn: [0, facing, 0] }, 0);
      for (const k of [-0.9, 0.1, 1]) {
        const h = 0.6 + random() * 0.6;
        b.solid(boxGeo(0.7, h, 0.05), any(random, [PAL.rose, PAL.paper, PAL.teal, PAL.plum, PAL.ash]), { at: at(k, 3.4 - h / 2), turn: [0, facing, (random() - 0.5) * 0.15] }, 0.35);
      }
      return;
    }
    case 'candles':
      candles(b, x, 0, z, scale, random);
      return;
  }
}

/** A pocket watch the size of a church, leaning behind the first street. */
export function clock(b: Batch, x: number, z: number, scale: number): void {
  const r = 3.2 * scale;
  const frame = new THREE.Matrix4().compose(new THREE.Vector3(x, r * 0.7, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.18, Math.PI / 4, 0.2, 'YXZ')), new THREE.Vector3(1, 1, 1));
  const put = (g: THREE.BufferGeometry, colour: number) => {
    g.applyMatrix4(frame);
    b.solid(g, colour, {}, 0.3);
  };
  put(cyl(r, r, 0.6, 14).rotateX(Math.PI / 2), PAL.brassDark);
  put(cyl(r * 0.86, r * 0.86, 0.66, 14).rotateX(Math.PI / 2), mix(PAL.paper, PAL.ash, 0.3));
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    put(boxGeo(0.16, i % 3 ? 0.34 : 0.62, 0.06).translate(0, r * 0.7, 0.35).rotateZ(a), PAL.smoke);
  }
  put(boxGeo(0.22, r * 0.55, 0.08).translate(0, r * 0.22, 0.4).rotateZ(1.1), PAL.soot);
  put(boxGeo(0.14, r * 0.75, 0.08).translate(0, r * 0.3, 0.46).rotateZ(-0.35), PAL.soot);
  put(new THREE.TorusGeometry(0.6 * scale, 0.18, 5, 9).translate(0, r + 0.5 * scale, 0), PAL.brass);
}

/** The drained fountain: a low broken rim the hero can walk over, and a dry bowl. */
export function fountain(b: Batch, x: number, z: number, random: Random): void {
  b.solid(new THREE.CircleGeometry(3.3, 20), mix(PAL.slate, PAL.teal, 0.2), { at: [x, 0.02, z], turn: [-Math.PI / 2, 0, 0] }, 0);
  for (const [r, n, size] of [[3.55, 22, 0.8], [5.6, 34, 0.55], [7.6, 46, 0.55]] as const) {
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      if (random() < 0.12) continue;
      const rim = r < 4;
      b.solid(boxGeo(size, rim ? 0.16 : 0.04, rim ? 0.5 : 0.34), mix(rim ? PAL.china : PAL.paper, PAL.ash, rim ? 0.35 : 0.45),
        { at: [x + Math.sin(a) * r, rim ? 0.06 : 0.02, z + Math.cos(a) * r], turn: [0, a + (random() - 0.5) * 0.15, 0] }, 0.25);
    }
  }
  b.solid(cyl(0.9, 1.1, 0.16, 8), mix(PAL.china, PAL.ash, 0.5), { at: [x, 0.07, z] });
  b.solid(cyl(0.32, 0.45, 0.24, 7), PAL.brassDark, { at: [x, 0.2, z] });
}

/** A woven patch under the resting places. */
export function rug(b: Batch, x: number, z: number, facing: number): void {
  const layer = (w: number, d: number, y: number, colour: number) =>
    b.solid(new THREE.PlaneGeometry(w, d), colour, { at: [x, y, z], turn: [-Math.PI / 2, 0, facing] }, 0);
  layer(5, 3.8, 0.012, mix(PAL.plum, PAL.ash, 0.2));
  layer(4.3, 3.1, 0.018, mix(PAL.rose, PAL.smoke, 0.4));
  layer(2.4, 1.6, 0.024, mix(PAL.straw, PAL.plum, 0.35));
}
