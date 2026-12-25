/** Islands, spires, reefs, wreckage and rocks, merged into map tiles so whatever is off-screen isn't drawn. */
import type { StagePalette } from '../../data/world';
import type { Circle, Island, World } from '../../types';
import { CREAM, hash, NAVY } from '../kit';
import { BLINK, CLIFF, GRASS, type Geo } from './geo';
import { nest, pine, SCATTER } from './props';

const TAU = Math.PI * 2;
/** Where the shelf ends, the plateau's foot and its rim, as fractions of the lobe's radius. */
const SHELF = 0.95, FOOT = 0.76, RIM = 0.69;

interface Hill extends Circle { top: number; shelf: number; seed: number; sides: number }
/** Is this point under one of the other hills, counting only the part of each that rises above `above`? */
const buried = (hills: readonly Hill[], me: Hill, x: number, z: number, part: number, above: number): boolean =>
  hills.some((h) => h !== me && h.top >= above && Math.hypot(x - h.x, z - h.z) < h.r * part * 0.96);

function hillsOf(island: Island): Hill[] {
  return island.lobes.map((l, i) => {
    const seed = island.seed * 0.013 + i * 7.3, tall = island.height * (i === 0 ? 1 : 0.25 + 0.45 * hash(seed, 2));
    return { ...l, seed, top: tall < 2.4 ? 0 : tall, shelf: 0.7 + hash(seed, 1) * 0.45, sides: Math.max(9, Math.min(22, Math.round(l.r * 1.7))) };
  });
}
function heightAt(hills: readonly Hill[], x: number, z: number): number {
  let y = -1;
  for (const h of hills) {
    const d = Math.hypot(x - h.x, z - h.z) / h.r;
    if (h.top && d < RIM - 0.05) y = Math.max(y, h.top + (1 - d / RIM) * h.r * 0.07);
    else if (d < SHELF) y = Math.max(y, h.shelf + (1 - d) * h.r * 0.06);
  }
  return y;
}

/** Turf points hanging over an edge, from angle a to b. */
function teeth(g: Geo, a: number, b: number, r: number, y: number, long: number, seed: number): void {
  const n = Math.max(1, Math.round(((b - a) * r) / 0.75));
  for (let i = 0; i < n; i++) {
    const u = a + ((b - a) * i) / n, v = a + ((b - a) * (i + 1)) / n, m = (u + v) / 2, drop = long * (0.45 + hash(seed, i) * 0.8);
    g.tri([Math.sin(u) * r, y, Math.cos(u) * r], [Math.sin(v) * r, y, Math.cos(v) * r], [Math.sin(m) * (r + 0.1), y - drop, Math.cos(m) * (r + 0.1)]);
  }
}

function hill(g: Geo, p: StagePalette, h: Hill, all: readonly Hill[]): void {
  const n = h.sides;
  g.at(h.x, 0, h.z, 0, () => {
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU, b = ((i + 1) / n) * TAU;
      const at = (f: number, y: number, e: 0 | 1, rough = 0): [number, number, number] => {
        const ang = e ? b : a, r = h.r * f * (rough ? 1 + (hash(h.seed + rough, (i + e) % n) - 0.5) * 0.15 : 1);
        return [Math.sin(ang) * r, y, Math.cos(ang) * r];
      };
      const under = (f: number, part: number, above: number) => [a, b].every((q) => buried(all, h, h.x + Math.sin(q) * h.r * f, h.z + Math.cos(q) * h.r * f, part, above));
      if (!under(1, 1, 0)) {
        // The waterline is the collision circle, so this ring doesn't wander.
        g.ink(p.cliff, CLIFF).quad(at(1.05, -1.4, 0), at(1.05, -1.4, 1), at(0.985, h.shelf, 1), at(0.985, h.shelf, 0));
        g.ink(p.ground, GRASS);
        teeth(g, a, b, h.r * 1.003, h.shelf + 0.02, 0.6, h.seed + i);
        const spikes = Math.max(1, Math.round(((b - a) * h.r) / 1.25));
        for (let s = 0; s < spikes; s++) {
          if (hash(h.seed + 5, i * 9 + s) < 0.3) continue;
          const u = a + ((b - a) * (s + 0.5)) / spikes, tall = 0.5 + hash(h.seed + 6, i * 9 + s) ** 2 * 1.3, r = h.r * 0.955;
          g.ink(p.cliff).at(Math.sin(u) * r, h.shelf - 0.1, Math.cos(u) * r, u, () => g.lathe([[0.3, 0], [0, tall]], 3), 1, 0.12);
        }
      }
      g.ink(p.ground, GRASS);
      const foot = h.top ? FOOT - 0.03 : 0.45, lift = h.shelf + (1 - foot) * h.r * 0.06;
      if (!under(0.86, FOOT, 1)) g.quad(at(0.985, h.shelf, 0), at(0.985, h.shelf, 1), at(foot, lift, 1), at(foot, lift, 0));
      if (!h.top) { g.tri(at(foot, lift, 0), at(foot, lift, 1), [0, h.shelf + h.r * 0.06, 0]); continue; }
      if (!under(FOOT, RIM, h.top + 0.5)) {
        g.ink(p.cliff, CLIFF).quad(at(FOOT, lift - 0.3, 0, 2), at(FOOT, lift - 0.3, 1, 2), at(RIM - 0.02, h.top - 0.05, 1, 3), at(RIM - 0.02, h.top - 0.05, 0, 3));
        g.ink(p.groundDark, GRASS);
        teeth(g, a, b, h.r * (RIM + 0.02), h.top + 0.04, Math.min(1.5, h.top * 0.3), h.seed + i + 40);
      }
      const crown = h.top + 0.5 * h.r * 0.07;
      g.ink(p.ground, GRASS).quad(at(RIM + 0.02, h.top, 0), at(RIM + 0.02, h.top, 1), at(RIM * 0.5, crown, 1), at(RIM * 0.5, crown, 0)).tri(at(RIM * 0.5, crown, 0), at(RIM * 0.5, crown, 1), [0, h.top + h.r * 0.07, 0]);
    }
  });
}

function land(g: Geo, p: StagePalette, world: World, island: Island, keepOff: readonly Circle[]): void {
  const hills = hillsOf(island), taken: Circle[] = [...keepOff], kinds = SCATTER[world.stage], total = kinds.reduce((n, k) => n + k[0], 0);
  for (const h of hills) hill(g, p, h, hills);
  for (const h of hills) {
    const tries = Math.min(60, Math.round(h.r * h.r * 0.3) + 8);
    for (let i = 0; i < tries; i++) {
      const s = h.seed * 3.1 + i * 1.77, shore = !h.top || hash(s, 1) < 0.45;
      const f = h.top ? (shore ? 0.86 : Math.sqrt(hash(s, 2)) * 0.56) : Math.sqrt(hash(s, 2)) * 0.8, a = hash(s, 3) * TAU;
      const x = h.x + Math.sin(a) * h.r * f, z = h.z + Math.cos(a) * h.r * f;
      let roll = hash(s, 4) * total;
      const [, prop, r, shoreOnly] = kinds.find((k) => (roll -= k[0]) < 0) ?? kinds[0]!;
      if ((shoreOnly && !shore) || (shore && h.top && r > h.r * 0.13) || r > h.r * 0.5) continue;
      if (taken.some((c) => Math.hypot(c.x - x, c.z - z) < c.r + r)) continue;
      // Stand only where the ground is level all round.
      const y = heightAt(hills, x, z);
      if ([0, 1.6, 3.1, 4.7].some((q) => Math.abs(heightAt(hills, x + Math.sin(q) * r * 0.7, z + Math.cos(q) * r * 0.7) - y) > 0.8)) continue;
      taken.push({ x, z, r });
      g.at(x, y - 0.08, z, hash(s, 5) * TAU, () => prop(g, p, s), 0.85 + hash(s, 6) * 0.4);
    }
  }
}

/** Tall chalk with wasp waists, capped in turf. Close neighbours are joined by an arch. */
function spire(g: Geo, p: StagePalette, world: World, island: Island): void {
  const tops = island.lobes.map((l, i) => {
    const seed = island.seed * 0.017 + i * 5.1, high = Math.max(5, island.height * (i === 0 ? 1 : 0.45 + 0.4 * hash(seed, 1)));
    const lean = (hash(seed, 2) - 0.5) * 0.1, sides = Math.max(7, Math.min(12, Math.round(l.r * 2))), hot = world.stage === 'kiln';
    const waist = 0.5 + hash(seed, 3) * 0.16, cap = 0.62 + hash(seed, 4) * 0.2;
    g.at(l.x, 0, l.z, hash(seed, 5) * TAU, () => {
      g.ink(p.rock, CLIFF).lathe([[l.r * 1.05, -1.4], [l.r * 0.97, 0.7]], sides);
      // Strata: alternating bands, each stepping in or out a little.
      const bands = Math.max(4, Math.min(8, Math.round(high / 2.6)));
      let r = l.r * 0.97, y = 0.7;
      for (let k = 1; k <= bands; k++) {
        const f = k / bands, up = 0.7 + (high - 0.7) * f;
        const next = l.r * (f < 0.6 ? 0.97 + (waist - 0.97) * Math.sin((f / 0.6) * Math.PI * 0.5) : waist + (cap - waist) * ((f - 0.6) / 0.4));
        g.ink(k % 2 ? p.rock : p.shore, k === 1 ? CLIFF : 0).lathe([[r, y], [next * 1.05, up - 0.12], [next * 0.96, up]], sides, 0.1, seed, k === bands);
        r = next * 0.96; y = up;
      }
      if (hot) g.ink('#ff9a4a', 0, 0.8).lathe([[r * 0.6, y], [r * 0.4, y + 0.12]], sides);
      else {
        g.ink(p.ground, GRASS).lathe([[r * 1.13, high], [r * 0.6, high + r * 0.14], [0, high + r * 0.2]], sides, 0.08, seed);
        for (let q = 0; q < sides; q++) teeth(g, (q / sides) * TAU, ((q + 1) / sides) * TAU, r * 1.12, high + 0.03, 1.3, seed + q);
        if (hash(seed, 6) < 0.55 && r > 1.4) g.at(0, high + r * 0.15, 0, 0, () => nest(g, p, seed), Math.min(1.5, r * 0.5));
        else if (r > 1.6) g.at(0, high + r * 0.12, 0, 0, () => pine(g, p, seed), 0.7);
      }
    }, 1, lean, lean * 0.6);
    return { l, high, r: l.r * cap };
  });
  for (let i = 1; i < tops.length; i++) {
    const a = tops[i - 1]!, b = tops[i]!, gap = Math.hypot(a.l.x - b.l.x, a.l.z - b.l.z);
    if (gap > a.l.r + b.l.r + 10 || gap < 4) continue;
    const y = Math.min(a.high, b.high) * 0.74, mx = (a.l.x + b.l.x) / 2, mz = (a.l.z + b.l.z) / 2, thick = Math.min(a.r, b.r) * 0.5;
    g.ink(p.rock).tube([[a.l.x, y - 1.6, a.l.z], [(a.l.x + mx) / 2, y + 0.6, (a.l.z + mz) / 2], [mx, y + 1.2, mz], [(b.l.x + mx) / 2, y + 0.6, (b.l.z + mz) / 2], [b.l.x, y - 1.6, b.l.z]], thick, thick, 6);
  }
}

function reef(g: Geo, p: StagePalette, island: Island): void {
  for (const [i, l] of island.lobes.entries()) {
    const seed = island.seed * 0.019 + i * 3.3, sides = Math.max(8, Math.round(l.r * 2)), y = Math.max(0.45, island.height * (0.5 + hash(seed, 1) * 0.4));
    g.at(l.x, 0, l.z, 0, () => {
      g.ink(p.shore).lathe([[l.r * 1.04, -1.2], [l.r * 0.97, y * 0.6], [l.r * 0.8, y], [l.r * 0.3, y * 0.75]], sides, 0.05, seed);
      g.ink(p.water[1]).at(0, y * 0.78, 0, 0, () => g.lathe([[l.r * 0.34, 0], [l.r * 0.3, 0.03]], sides, 0.2, seed));
      for (let k = 0; k < Math.min(9, l.r * 2.5); k++) {
        const a = hash(seed, k + 10) * TAU, f = 0.45 + hash(seed, k + 30) * 0.45, c = hash(seed, k + 50);
        g.at(Math.sin(a) * l.r * f, y * 0.85, Math.cos(a) * l.r * f, a, () => {
          if (c < 0.35) g.ink(p.leaves[1]).tube([[0, -0.2, 0], [0.1, 0.5, 0], [0.5, 1, 0]], 0.16, 0.1, 4).tube([[0.1, 0.4, 0], [-0.4, 1.1, 0.1]], 0.13, 0.08, 4);
          else if (c < 0.7) g.ink(p.rock).lathe([[0.7, -0.2], [0.45, 0.5], [0, 0.8]], 6, 0.35, seed + k);
          else g.ink(CREAM).lathe([[0.3, -0.1], [0.16, 0.35]], 6, 0, 1, false);
        });
      }
    });
  }
}

/** Pieces of the hauler: ribbed hull, a fallen engine bell, containers. One per lobe. */
function wreck(g: Geo, p: StagePalette, island: Island): void {
  island.lobes.forEach((l, i) => {
    const seed = island.seed * 0.023 + i * 2.9, r = l.r, kind = i === 0 ? 0 : 1 + (i % 2);
    const next = island.lobes[i ? 0 : 1], yaw = next ? Math.atan2(next.x - l.x, next.z - l.z) : hash(seed, 1) * TAU;
    // A bed of silt and plating fills the circle the boat bumps into.
    g.ink(p.shore).at(l.x, 0, l.z, 0, () => g.lathe([[r * 1.03, -1.2], [r * 0.95, 0.35], [r * 0.5, 0.9]], Math.max(9, Math.round(r * 1.8)), 0.06, seed));
    g.at(l.x, 0.2, l.z, yaw, () => {
      if (kind === 0) hullSection(g, r, Math.max(4, island.height), seed);
      else if (kind === 1) {
        for (let k = 0; k < 4; k++) g.at((hash(seed, k) - 0.5) * r, 0.2 + k * 0.5, (hash(seed, k + 5) - 0.5) * r, k * 1.3, () => {
          g.ink(['#ac0029', '#e69d00', '#008583', '#a49d9c'][k]!).box(r * 0.95, r * 0.42, r * 0.42).ink(NAVY).box(r * 0.06, r * 0.44, r * 0.44);
        }, 1, 0.2 - k * 0.12, 0.3 - k * 0.17);
        lantern(g, r * 0.4, 0, r * 0.3, 3.4);
      } else engineBell(g, r * 0.62);
    });
  });
}
/** Half a hull, open to the sky, ribs showing where the skin tore. Runs along Z. */
export function hullSection(g: Geo, r: number, h: number, seed: number): void {
  const ribs = 7, long = r * 1.6, arch = 8, wide = r * 0.72;
  g.at(0, -0.6, 0, 0, () => {
    const point = (k: number, i: number): [number, number, number] => {
      const a = (i / arch) * Math.PI - Math.PI / 2;
      return [Math.sin(a) * wide * (1 - Math.max(0, k - 4) * 0.06), Math.cos(a) * h, (k / (ribs - 1) - 0.5) * long];
    };
    for (let k = 0; k < ribs; k++) {
      // The skin is missing here and there, more toward one end.
      if (k < ribs - 1) for (let i = 0; i < arch; i++) {
        if (hash(seed + k, i) < 0.05 + k * 0.13) continue;
        g.ink(i === 2 || i === arch - 3 ? '#ac0029' : i < 2 || i > arch - 3 ? '#6e6763' : CREAM).quad(point(k, i), point(k, i + 1), point(k + 1, i + 1), point(k + 1, i));
      }
      g.ink('#3a3438').tube(Array.from({ length: arch + 1 }, (_, i) => { const q = point(k, i); return [q[0] * 1.03, q[1] * 1.03, q[2]] as const; }), 0.2, 0.2, 4);
    }
    g.ink(NAVY).at(wide * 1.0, h * 0.34, -long * 0.22, Math.PI / 2, () => g.text('ANSEL', h * 0.15), 1, -0.16).at(-wide * 1.0, h * 0.34, -long * 0.22, -Math.PI / 2, () => g.text('07', h * 0.3), 1, -0.16);
    lantern(g, 0, h * 0.94, long * 0.3, 0, h * 0.35);
  }, 1, 0.1, 0.16);
}
export function engineBell(g: Geo, r: number): void {
  g.at(0, r * 0.55, 0, 0.6, () => {
    g.ink('#6a5552').lathe([[r * 1.05, 0], [r * 0.95, r * 0.35], [r * 0.6, r], [r * 0.34, r * 1.35], [r * 0.5, r * 1.5], [r * 0.5, r * 2]], 12, 0.02);
    g.ink('#c54400').lathe([[r * 1.08, 0], [r * 1.02, r * 0.14]], 12, 0, 1, false).ink(NAVY).at(0, r * 0.3, 0, 0, () => g.lathe([[r * 0.92, 0], [0, r * 0.5]], 12));
    g.ink('#a49d9c').tube([[r * 0.5, r * 1.7, 0], [r * 1, r * 1.3, 0], [r * 0.95, r * 0.4, 0]], r * 0.08);
  }, 1, 1.15, 0.2);
}
/** A light on a post, or hanging if `drop` is given. */
export function lantern(g: Geo, x: number, y: number, z: number, post: number, drop = 0, steady = false): void {
  g.at(x, y, z, 0, () => {
    if (post) g.ink('#241812').box(0.14, post, 0.14);
    else g.ink('#241812').at(0, -drop, 0, 0, () => g.box(0.05, drop, 0.05));
    g.ink('#ffd866', steady ? 0 : BLINK, 1).at(0, post - drop, 0, 0, () => g.box(0.45, 0.5, 0.45));
  });
}

export function rock(g: Geo, p: StagePalette, c: Circle, seed: number): void {
  const tall = c.r * (hash(seed, 1) < 0.4 ? 1.9 + hash(seed, 2) : 0.9 + hash(seed, 2) * 0.7);
  g.at(c.x, 0, c.z, hash(seed, 3) * TAU, () => g.ink(p.rock).lathe([[c.r * 1.06, -1.2], [c.r * 0.95, 0.4], [c.r * 0.72, tall * 0.62], [c.r * 0.36, tall * 0.95], [0, tall]], 8, 0.14, seed));
}

export function buildLand(tile: (x: number, z: number) => Geo, p: StagePalette, world: World, keepOff: readonly Circle[]): void {
  for (const island of world.islands) {
    const c = island.lobes[0];
    if (!c) continue;
    const g = tile(c.x, c.z);
    if (island.kind === 'land') land(g, p, world, island, keepOff);
    else if (island.kind === 'spire') spire(g, p, world, island);
    else if (island.kind === 'reef') reef(g, p, island);
    else wreck(g, p, island);
  }
  // In the last arena the rocks are towers of post, drawn by env/arena.ts.
  if (world.stage !== 'return') world.rocks.forEach((c, i) => rock(tile(c.x, c.z), p, c, world.seed * 0.011 + i));
}
