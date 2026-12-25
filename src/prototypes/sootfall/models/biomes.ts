/** How each place looks: light, floor, what stands along the edges, and what drifts through the air. */
import * as THREE from 'three';
import type { BiomeId } from '../types';
import { PAL } from './kit';
import { mix } from './ground';
import { candles, type Batch, type BuildingKind, type Face, type Random } from './props';

export interface Weather { colour: number; /** Units a second; negative rises. */ fall: number; sway: number; size: number; /** Drawn as streaks this long. */ streak?: number; count: number }
export interface Look {
  /** Fog, backdrop, and what cliffs fade into. */ sky: number;
  light: { above: number; below: number; amount: number; moon: number; moonAmount: number };
  /** Main floor tone, its shadows, its highlights, and an accent. */ floor: [number, number, number, number];
  lip: number; earth: number;
  tall: BuildingKind[]; low: BuildingKind[];
  /** Shapes far below. */ below: 'houses' | 'mounds' | 'spikes'; weather: Weather;
}

const SNOW: Weather = { colour: PAL.snow, fall: 0.7, sway: 0.5, size: 1, count: 420 };
const stones: BuildingKind[] = ['bricks'];

export const LOOKS: Record<BiomeId, Look> = {
  town: {
    sky: PAL.dusk, light: { above: 0xb6a9cf, below: 0x3a2b35, amount: 1.9, moon: 0x8d8fc0, moonAmount: 1.9 },
    floor: [PAL.ash, PAL.slate, PAL.snow, PAL.moss], lip: mix(PAL.ash, PAL.snow, 0.4), earth: mix(PAL.slate, PAL.plum, 0.4),
    tall: stones, low: stones, below: 'houses', weather: SNOW,
  },
  garden: {
    sky: 0x1b3029, light: { above: 0xb9d6a4, below: 0x2c3a2a, amount: 1.9, moon: 0xb7cf9a, moonAmount: 1.7 },
    floor: [0x7d8a58, 0x4c5b3c, 0xa9ab6d, PAL.rose], lip: 0x98a566, earth: 0x54402f,
    tall: ['planter', 'fern', 'fern', 'planter', 'bricks'], low: ['fern', 'planter'], below: 'mounds',
    weather: { colour: 0xe6e3a0, fall: 0.18, sway: 1.3, size: 2, count: 200 },
  },
  mould: {
    sky: 0x2b2a35, light: { above: 0xd9c39a, below: 0x35404a, amount: 1.8, moon: 0x9fb8b4, moonAmount: 1.7 },
    floor: [0xb08f63, 0x7a5c44, 0xd3b98a, PAL.teal], lip: 0xc79a5f, earth: 0x6b4327,
    tall: ['mushroom', 'mushroom', 'loaf', 'mushroom', 'jars'], low: ['mushroom', 'loaf'], below: 'mounds',
    weather: { colour: 0xa8d8c4, fall: -0.45, sway: 0.9, size: 2, count: 260 },
  },
  gutter: {
    sky: 0x1a2740, light: { above: 0x9db6e0, below: 0x262f45, amount: 1.9, moon: 0x86a4dc, moonAmount: 2 },
    floor: [0x71809c, 0x434f6c, 0x9fb2cc, 0x5d7fae], lip: 0x9aabc4, earth: 0x303c58,
    tall: ['bottle', 'umbrella', 'tin', 'bottle', 'bricks'], low: ['bottle', 'bricks'], below: 'spikes',
    weather: { colour: 0x9fbce8, fall: 15, sway: 0, size: 1, streak: 0.55, count: 420 },
  },
  sugar: {
    sky: 0x3a2340, light: { above: 0xdcc0e0, below: 0x3a2c50, amount: 1.9, moon: 0xc8aee0, moonAmount: 1.8 },
    floor: [0x82789a, 0x50476c, 0xc4b8d6, 0xe8bcd8], lip: 0xd6c6e0, earth: 0x573a5e,
    tall: ['sugar', 'cubes', 'sugar', 'cubes', 'bricks'], low: ['sugar', 'cubes'], below: 'spikes',
    weather: { colour: 0xffd3ea, fall: 0.25, sway: 0.4, size: 2, count: 170 },
  },
  web: {
    sky: 0x17131d, light: { above: 0x9a93ad, below: 0x241c28, amount: 1.75, moon: 0x9d96b8, moonAmount: 1.7 },
    floor: [0x6d6473, 0x443c4c, 0x91889a, 0xbdb6c2], lip: 0x857b8b, earth: 0x332a36,
    tall: ['broom', 'cobweb', 'boot', 'cobweb', 'trunk'], low: ['cobweb', 'boot'], below: 'spikes',
    weather: { colour: 0xb8b0c4, fall: 0.12, sway: 0.8, size: 1, count: 150 },
  },
};

const cyl = (top: number, bottom: number, h: number, sides = 6) => new THREE.CylinderGeometry(top, bottom, h, sides);
const box = (w: number, h: number, d: number) => new THREE.BoxGeometry(w, h, d);
const any = <T>(random: Random, list: readonly T[]) => list[Math.floor(random() * list.length)]!;

/** The scenery that belongs to one place. Each fills w by d around (x, z), so its foot matches where you can walk. */
export function growth(b: Batch, kind: BuildingKind, x: number, z: number, w: number, d: number, h: number, face: Face, random: Random): void {
  const small = Math.min(w, d), low = h < 1.4;
  switch (kind) {
    case 'planter': {
      const pot = mix(PAL.copper, PAL.rust, random() * 0.6), ph = h * (low ? 0.6 : 0.45);
      b.solid(box(w - 0.15, ph, d - 0.15), pot, { at: [x, ph / 2, z] }, 0.5);
      b.solid(box(w, 0.24, d), mix(pot, PAL.paper, 0.2), { at: [x, ph, z] }, 0.1);
      for (let i = 0; i < (low ? 2 : 4); i++) {
        const r = small * (0.24 + random() * 0.14);
        b.solid(new THREE.IcosahedronGeometry(r, 0), any(random, [0x5d7a3e, 0x46663c, 0x7f8f45]),
          { at: [x + (random() - 0.5) * w * 0.5, ph + r * 0.7 + random() * (h - ph) * 0.6, z + (random() - 0.5) * d * 0.5], turn: [random() * 3, random() * 3, 0] }, 0.45);
      }
      if (random() < 0.5) b.solid(new THREE.OctahedronGeometry(0.22), any(random, [PAL.rose, PAL.paper, PAL.ember]), { at: [x + w * 0.2, h * 0.85, z + d * 0.25] }, 0);
      return;
    }
    case 'fern': {
      b.solid(new THREE.IcosahedronGeometry(1, 0), 0x4a5a38, { at: [x, 0.1, z], scale: [w * 0.5, low ? 0.45 : 0.75, d * 0.5] }, 0.3);
      const n = low ? 5 : 8, green = any(random, [0x6d8a45, 0x58793f, 0x88923f]);
      for (let i = 0; i < n; i++) {
        const a = (i / n) * 6.28 + random() * 0.5, lean = 0.25 + random() * 0.45, length = h * (0.75 + random() * 0.4);
        // Two joints, so each blade arches over.
        const reach = Math.sin(lean) * length * 0.55;
        b.solid(new THREE.ConeGeometry(0.2, length * 0.65, 3).translate(0, length * 0.32, 0), green, { at: [x, 0.3, z], turn: [Math.cos(a) * lean, 0, -Math.sin(a) * lean] }, 0.5);
        b.solid(new THREE.ConeGeometry(0.17, length * 0.55, 3), mix(green, PAL.straw, 0.3), { at: [x + Math.sin(a) * reach * 1.25, 0.3 + length * 0.55, z + Math.cos(a) * reach * 1.25], turn: [Math.cos(a) * (lean + 0.8), 0, -Math.sin(a) * (lean + 0.8)] }, 0.1);
      }
      return;
    }
    case 'mushroom': {
      const cap = any(random, [PAL.rust, PAL.teal, 0xa8785a, PAL.rose, 0x8f7a9a]);
      const one = (px: number, pz: number, r: number, tall: number, tone: number) => {
        b.solid(cyl(r * 0.34, r * 0.5, tall, 7), PAL.wax, { at: [px, tall / 2, pz] }, 0.5);
        b.solid(new THREE.SphereGeometry(r, 9, 4, 0, 6.3, 0, 1.6), tone, { at: [px, tall - 0.05, pz], scale: [1, 0.72, 1], turn: [(random() - 0.5) * 0.2, 0, (random() - 0.5) * 0.2] }, 0.3);
        b.glow(cyl(r * 0.9, r * 0.5, 0.12, 9), mix(0x8fd0b8, tone, 0.45), { at: [px, tall - 0.12, pz] });
        for (let i = 0; i < 3; i++) {
          const a = random() * 6.28, k = 0.35 + random() * 0.35;
          b.solid(new THREE.IcosahedronGeometry(r * 0.15, 0), PAL.paper, { at: [px + Math.sin(a) * r * k, tall + r * 0.72 * Math.sqrt(1 - k * k) - 0.06, pz + Math.cos(a) * r * k] }, 0);
        }
      };
      b.solid(new THREE.IcosahedronGeometry(1, 0), 0x8a6a4a, { at: [x, 0, z], scale: [w * 0.5, 0.35, d * 0.5] }, 0.2);
      one(x - w * 0.06, z - d * 0.06, small * (low ? 0.4 : 0.5), h * 0.8, cap);
      one(x + w * 0.28, z + d * 0.28, small * 0.2, h * 0.38, mix(cap, PAL.straw, 0.3));
      return;
    }
    case 'loaf': {
      const crust = mix(PAL.rust, PAL.straw, 0.35 + random() * 0.3), n = Math.max(2, Math.round(w / 0.6));
      for (let i = 0; i < n; i++) {
        const th = w / n, up = h * (0.8 + random() * 0.2), px = x - w / 2 + (i + 0.5) * th;
        b.solid(box(th - 0.08, up, d - 0.1), crust, { at: [px, up / 2, z], turn: [0, 0, (random() - 0.5) * 0.08] }, 0.35);
        if (face.south) b.solid(box(th - 0.14, up * 0.8, 0.05), PAL.wax, { at: [px, up * 0.48, z + d / 2 - 0.05] }, 0.2);
      }
      b.solid(box(0.05, h * 0.68, d - 0.35), PAL.wax, { at: [x + w / 2 - 0.02, h * 0.42, z] }, 0.2);
      for (let i = 0; i < 3; i++) b.solid(new THREE.IcosahedronGeometry(0.22 + random() * 0.2, 0), mix(PAL.teal, PAL.snow, random() * 0.4), { at: [x + w / 2 - 0.03, 0.4 + random() * h * 0.5, z + (random() - 0.5) * d * 0.6], scale: [0.25, 1, 1] }, 0);
      return;
    }
    case 'bottle': {
      const r = small / 2 - 0.06, glass = any(random, [0x4a78a0, 0x47708a, 0x5a6aa0, 0x3f7a80]);
      b.solid(cyl(r, r, h * 0.62, 8), glass, { at: [x, h * 0.31, z] }, 0.55);
      b.solid(cyl(r * 0.34, r, h * 0.16, 8), mix(glass, PAL.snow, 0.2), { at: [x, h * 0.7, z] });
      b.solid(cyl(r * 0.32, r * 0.32, h * 0.2, 8), glass, { at: [x, h * 0.87, z] }, 0);
      b.solid(cyl(r * 0.36, r * 0.32, h * 0.1, 7), PAL.wood, { at: [x, h * 1.0, z] });
      b.solid(cyl(r * 1.02, r * 1.02, h * 0.2, 8), mix(PAL.paper, PAL.slate, 0.35), { at: [x, h * 0.36, z] }, 0.1);
      if (!low) for (const y of [0.16, 0.54]) {
        if (face.south && random() < 0.6) b.window(x, h * y, z + r * 0.95, false, random, 0.26, 0.4);
        if (face.east && random() < 0.6) b.window(x + r * 0.95, h * y, z, true, random, 0.26, 0.4);
      }
      return;
    }
    case 'umbrella': {
      // Furled and stood on end: the spires of the place.
      const cloth = any(random, [0x2f3c5c, 0x3a3350, 0x2d4a5c]), r = small * 0.42, top = h * 1.35;
      b.solid(cyl(small * 0.46, small * 0.5, 0.5, 8), PAL.iron, { at: [x, 0.25, z] });
      b.solid(new THREE.ConeGeometry(r, top, 7), cloth, { at: [x, top / 2 + 0.3, z] }, 0.4);
      b.solid(cyl(r * 0.72, r * 0.78, 0.16, 7), PAL.brass, { at: [x, top * 0.3 + 0.3, z] }, 0);
      b.solid(cyl(0.05, 0.08, 0.7, 5), PAL.tin, { at: [x, top + 0.5, z] }, 0);
      return;
    }
    case 'sugar': {
      const tone = any(random, [0xe7a8c4, 0xd98fb4, 0xf0c9da, 0xc58fc4]);
      b.solid(new THREE.IcosahedronGeometry(1, 0), 0x6b4f70, { at: [x, 0, z], scale: [w * 0.52, 0.5, d * 0.52] }, 0.2);
      for (let i = 0; i < (low ? 3 : 5); i++) {
        const a = i * 2.4 + random(), lean = i ? 0.25 + random() * 0.35 : 0.05, length = h * (i ? 0.45 + random() * 0.4 : 1.05), r = small * (i ? 0.13 : 0.24);
        const off = i ? small * 0.2 : 0, turn: [number, number, number] = [Math.cos(a) * lean, 0, -Math.sin(a) * lean];
        b.solid(cyl(r * 0.85, r, length, 6).translate(0, length / 2, 0), mix(tone, PAL.plum, random() * 0.25), { at: [x + Math.sin(a) * off, 0.1, z + Math.cos(a) * off], turn }, 0.6);
        b.glow(new THREE.ConeGeometry(r * 0.85, r * 1.5, 6).translate(0, length + r * 0.75, 0), mix(tone, PAL.snow, 0.35), { at: [x + Math.sin(a) * off, 0.1, z + Math.cos(a) * off], turn });
      }
      return;
    }
    case 'cubes': {
      const side = low ? h : 1.05;
      for (let y = 0; y < h; y += side) {
        const k = 1 - (y / h) * 0.45, cw = (w - 0.1) * k, cd = (d - 0.1) * k;
        b.solid(box(cw, side - 0.05, cd), mix(0xe9d3dc, 0xb890b0, random() * 0.6), { at: [x - (w - cw) * 0.3, y + side / 2, z - (d - cd) * 0.3], turn: [0, (random() - 0.5) * 0.12, 0] }, 0.35);
      }
      if (!low && random() < 0.3) candles(b, x + w * 0.3, 0, z + d * 0.5, 0.5, random);
      return;
    }
    case 'broom': {
      const head = h * 0.55, straw = mix(PAL.straw, PAL.smoke, 0.45);
      for (let i = 0; i < 6; i++) {
        const px = x + ((i % 3) - 1) * w * 0.3, pz = z + (i < 3 ? -0.22 : 0.22) * d;
        b.solid(cyl(small * 0.1, small * 0.17, head, 4), mix(straw, PAL.soot, random() * 0.35), { at: [px, head / 2, pz], turn: [(random() - 0.5) * 0.15, random(), (random() - 0.5) * 0.15] }, 0.5);
      }
      b.solid(box(w * 0.8, 0.4, d * 0.6), PAL.woodDark, { at: [x, head + 0.1, z] });
      b.solid(cyl(0.13, 0.13, h * 1.3, 5), PAL.wood, { at: [x, head + h * 0.6, z], turn: [0.06, 0, 0.1] }, 0);
      return;
    }
    case 'boot': {
      const hide = any(random, [0x3b2d33, 0x47333a, 0x343342]), long = w >= d;
      const at = (along: number, y: number): [number, number, number] => (long ? [x + along, y, z] : [x, y, z + along]);
      const span = Math.max(w, d), deep = small - 0.15;
      const block = (l: number, up: number, colour: number, along: number, y: number, wide = deep) =>
        b.solid(long ? box(l, up, wide) : box(wide, up, l), colour, { at: at(along, y) }, 0.35);
      block(span - 0.1, 0.2, PAL.soot, 0, 0.1);
      block(span - 0.15, h * 0.42, hide, 0, 0.2 + h * 0.21);
      block(span * 0.5, h * 0.62, hide, -span * 0.22, 0.2 + h * 0.66);
      block(span * 0.54, 0.16, mix(hide, PAL.ash, 0.3), -span * 0.22, 0.2 + h * 0.97, deep + 0.06);
      for (let i = 0; i < 3; i++) block(0.08, 0.07, PAL.brass, span * 0.06, h * (0.55 + i * 0.13), deep * 0.5);
      return;
    }
    default: { // cobweb: old pins and pegs with sheets of web slung between them
      const pale = mix(PAL.snow, PAL.slate, 0.35), dark = 0x2e2733;
      b.solid(new THREE.IcosahedronGeometry(1, 0), dark, { at: [x, 0, z], scale: [w * 0.5, h * 0.25, d * 0.5] }, 0.3);
      const posts = [[-0.38, -0.38], [0.4, -0.3], [-0.3, 0.4], [0.36, 0.36]].map(([u, v], i) => {
        const up = h * (i < 2 ? 1.1 : 0.7) * (0.85 + random() * 0.3), px = x + u! * w, pz = z + v! * d;
        b.solid(new THREE.ConeGeometry(0.17, up, 4), dark, { at: [px, up / 2, pz], turn: [0, random(), (random() - 0.5) * 0.14] }, 0.2);
        return [px, up * 0.82, pz] as const;
      });
      const thread = (p: readonly [number, number, number], q: readonly [number, number, number]) => {
        const from = new THREE.Vector3(...p), to = new THREE.Vector3(...q), length = from.distanceTo(to);
        const e = new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), to.clone().sub(from).normalize()));
        b.solid(box(0.05, length, 0.05), pale, { at: [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2, (p[2] + q[2]) / 2], turn: [e.x, e.y, e.z] }, 0);
      };
      for (const k of [1, 0.72, 0.45]) {
        const ring = posts.map(([px, py, pz]) => [px, py * k, pz] as const);
        thread(ring[0]!, ring[1]!); thread(ring[1]!, ring[3]!); thread(ring[3]!, ring[2]!); thread(ring[2]!, ring[0]!);
      }
      thread(posts[0]!, posts[3]!); thread(posts[1]!, posts[2]!);
      if (random() < 0.35) b.solid(new THREE.IcosahedronGeometry(0.34, 0), pale, { at: [x, h * 0.42, z], scale: [1, 1.5, 1] }, 0.3);
    }
  }
}

/** Small things on the ground, in place of the town's ash drifts. Nothing here is tall enough to look solid. */
export function tuft(b: Batch, biome: BiomeId, x: number, z: number, scale: number, random: Random): void {
  const near = (r: number): [number, number] => [x + (random() - 0.5) * r, z + (random() - 0.5) * r];
  switch (biome) {
    case 'garden':
      for (let i = 0; i < 4; i++) {
        const [px, pz] = near(1), h = (0.3 + random() * 0.3) * scale;
        b.solid(new THREE.ConeGeometry(0.07, h, 3), 0x8fa050, { at: [px, h / 2, pz], turn: [(random() - 0.5) * 0.6, 0, (random() - 0.5) * 0.6] }, 0.3);
      }
      if (random() < 0.4) b.solid(new THREE.OctahedronGeometry(0.12), any(random, [PAL.rose, PAL.paper, PAL.flame]), { at: [x, 0.42, z] }, 0);
      return;
    case 'mould':
      for (let i = 0; i < 3; i++) {
        const [px, pz] = near(0.9), r = (0.1 + random() * 0.12) * scale;
        b.solid(cyl(r * 0.4, r * 0.5, r * 2, 5), PAL.wax, { at: [px, r, pz] }, 0);
        b.solid(new THREE.SphereGeometry(r, 6, 3, 0, 6.3, 0, 1.6), i ? PAL.teal : PAL.rust, { at: [px, r * 2, pz] }, 0);
      }
      return;
    case 'gutter':
      b.solid(new THREE.CircleGeometry(0.85 * scale, 9), 0x5a7db4, { at: [x, 0.015, z], turn: [-Math.PI / 2, 0, 0], scale: [1, 0.65, 1] }, 0);
      b.solid(new THREE.CircleGeometry(0.4 * scale, 7), 0x86a6d2, { at: [x - 0.15, 0.022, z - 0.1], turn: [-Math.PI / 2, 0, 0], scale: [1, 0.4, 1] }, 0);
      return;
    case 'sugar':
      for (let i = 0; i < 3; i++) {
        const [px, pz] = near(0.9), h = (0.2 + random() * 0.32) * scale;
        b.solid(cyl(0.02, 0.1, h, 5), i ? 0xe7a8c4 : PAL.snow, { at: [px, h / 2, pz], turn: [(random() - 0.5) * 0.7, 0, (random() - 0.5) * 0.7] }, 0.2);
      }
      return;
    default:
      for (let i = 0; i < 4; i++) b.solid(box(1.5 * scale, 0.02, 0.05), 0xa89fae, { at: [x, 0.015 + i * 0.002, z], turn: [0, (i / 4) * Math.PI, 0] }, 0);
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * 6.28;
        b.solid(box(0.42 * scale, 0.02, 0.045), 0xa89fae, { at: [x + Math.sin(a) * 0.42 * scale, 0.02, z + Math.cos(a) * 0.42 * scale], turn: [0, a, 0] }, 0);
      }
  }
}
