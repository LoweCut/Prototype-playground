/** Six places under one house, in the order you fall through them. Data and room shapes only; the look is in models/biomes. */
import type { BiomeId, FoeId } from '../types';

export type Dir = 'n' | 'w' | 'e' | 's';
export type ShapeKey = 'start' | 'path' | 'arena' | 'rest' | 'boss';

export interface Biome {
  id: BiomeId; name: string; mood: string;
  /** Which of the level's beats happen, in order. */ beats: number[];
  /** Preferred ways to leave room `i`, best first. */ route(i: number, from: Dir, random: () => number): Dir[];
  /** Corridor length in tiles. */ gap: [number, number];
  /** Corridors away from gates: as cut, broad avenues, or ragged trails. */ corridor: 'plain' | 'broad' | 'ragged';
  /** Dead ends with a chest, beyond the usual two. */ nooks: number;
  /** Who takes whose place here. A list is drawn from at random. */ swap: Partial<Record<FoeId, FoeId | FoeId[]>>;
  /** Lives here and nowhere else. */ boss: FoeId;
  /** Stand in for some of the lice as threat rises. */ deep: FoeId[]; /** The elite that leads later last waves. */ champion: FoeId;
  names?: { start: string; path: string[]; arena: string[]; rest: string[]; boss: string; secret: string };
  /** Unset uses the hand-drawn town rooms. */ shape?: (key: ShapeKey, random: () => number) => string[];
}

// ---------- Room shapes ----------

const SIZE: Record<ShapeKey, [number, number]> = { start: [10, 10], path: [9, 11], arena: [14, 14], rest: [8, 8], boss: [16, 16] };
type Rows = string[][];

/** A grid filled by asking about each tile's place, -1 to 1 across and along. */
function fill(w: number, h: number, inside: (u: number, v: number, x: number, z: number) => boolean): Rows {
  return Array.from({ length: h }, (_, z) => Array.from({ length: w }, (_, x) =>
    (inside(((x + 0.5) / w) * 2 - 1, ((z + 0.5) / h) * 2 - 1, x, z) ? '.' : ' ')));
}
function stamp(g: Rows, x: number, z: number, w: number, h: number, c: string): void {
  for (let j = z; j < z + h; j++) for (let i = x; i < x + w; i++) if (g[j]?.[i] !== undefined) g[j]![i] = c;
}
/** Open a lane from each side to the floor, then drop anything that can't be reached. */
function finish(g: Rows): string[] {
  const h = g.length, w = g[0]!.length, cx = Math.floor((w - 2) / 2), cz = Math.floor((h - 2) / 2);
  const lane = (at: (k: number, side: number) => [number, number], length: number) => {
    for (let k = 1; k < length; k++) {
      const pair = [0, 1].map((s) => at(k, s));
      // Stop at the middle: a lane that only met a pocket would leave this side cut off.
      if (k > length / 2) return;
      for (const [x, z] of pair) g[z]![x] = '.';
    }
  };
  lane((k, s) => [cx + s, k], h); lane((k, s) => [cx + s, h - 1 - k], h);
  lane((k, s) => [k, cz + s], w); lane((k, s) => [w - 1 - k, cz + s], w);
  const seen = new Set<number>([w + cx]);
  for (const i of seen) for (const n of [i - w, i + w, i % w ? i - 1 : -1, i % w < w - 1 ? i + 1 : -1]) {
    if (g[Math.floor(n / w)]?.[n % w] === '.') seen.add(n);
  }
  return g.map((row, z) => row.map((c, x) => (c === '.' && !seen.has(z * w + x) ? ' ' : c)).join(''));
}
const between = (random: () => number, lo: number, hi: number) => lo + Math.floor(random() * (hi - lo + 1));

/** Garden beds: wobbling round clearings with a planter or two standing in them. */
function clearing(key: ShapeKey, random: () => number): string[] {
  const [w, h] = SIZE[key];
  const p = random() * 6.28, q = random() * 6.28, wobble = key === 'boss' ? 0.04 : 0.13;
  const g = fill(w, h, (u, v) => {
    const a = Math.atan2(v, u);
    return Math.hypot(u, v) < 0.96 + wobble * (Math.sin(a * 3 + p) + Math.sin(a * 2 + q));
  });
  if (key === 'path' || key === 'start') stamp(g, between(random, 2, w - 4), between(random, 3, h - 5), 1, 2, '#');
  if (key === 'arena') for (const [x, z] of [[3, 3], [9, 4], [4, 9], [9, 9]] as const) if (random() < 0.7) stamp(g, x, z, 2, 2, '#');
  if (key === 'boss') for (const [x, z] of [[4, 3], [11, 5], [3, 10], [10, 11]] as const) stamp(g, x, z, 2, 2, '#');
  return finish(g);
}

/** Crumb islands over the dark: discs joined by short necks, holes you can be driven around. */
function islands(key: ShapeKey, random: () => number): string[] {
  const [w, h] = SIZE[key];
  if (key === 'path') {
    const side = random() < 0.5 ? -1 : 1, tall = h + 3;
    return finish(fill(w, tall, (_, __, x, z) => {
      const disc = (cx: number, cz: number, r: number) => Math.hypot(x + 0.5 - cx, z + 0.5 - cz) < r;
      return disc(w / 2 + side, 3, 3.1) || disc(w / 2 - side, tall - 3.6, 3.6) || (Math.abs(x + 0.5 - w / 2) <= 1.5 && z > 2 && z < tall - 3);
    }));
  }
  const g = fill(w, h, (u, v) => Math.hypot(u, v) < 1.02);
  if (key === 'arena') {
    const spots = random() < 0.5 ? [[3, 4], [9, 8]] as const : [[8, 3], [4, 8]] as const;
    for (const [x, z] of spots) stamp(g, x, z, 3, 3, ' ');
  }
  if (key === 'boss') for (const [x, z] of [[4, 4], [10, 4], [4, 10], [10, 10]] as const) stamp(g, x, z, 2, 2, ' ');
  return finish(g);
}

/** Squared halls with a colonnade down each side. */
function hall(key: ShapeKey, random: () => number): string[] {
  const [w0, h0] = SIZE[key];
  const w = key === 'path' ? w0 + 1 : w0, h = key === 'path' ? h0 + 2 : h0;
  const g = fill(w, h, () => true);
  if (key !== 'rest') {
    const inset = key === 'boss' ? 3 : 2, step = key === 'path' ? 4 : 3;
    for (let z = 2; z < h - 2; z += step) {
      stamp(g, inset, z, 1, 1, '#');
      stamp(g, w - 1 - inset, z, 1, 1, '#');
    }
  }
  if (key === 'arena' && random() < 0.6) stamp(g, w / 2 - 1, h / 2 - 1, 2, 2, '#');
  return finish(g);
}

/** Dug, not built: ragged walls that pinch and open, with lumps left standing. */
function gallery(key: ShapeKey, random: () => number): string[] {
  const [w, h] = SIZE[key];
  const most = key === 'boss' ? 1 : key === 'arena' ? 2 : 3;
  let left = 1, right = 1;
  const edges = Array.from({ length: h }, () => {
    left = Math.max(0, Math.min(most, left + between(random, -1, 1)));
    right = Math.max(0, Math.min(most, right + between(random, -1, 1)));
    return [left, right] as const;
  });
  const g = fill(w, h, (_, __, x, z) => x >= edges[z]![0] && x < w - edges[z]![1]);
  const lumps = { start: 1, path: 2, arena: 5, rest: 0, boss: 4 }[key];
  for (let i = 0; i < lumps; i++) {
    const wide = random() < 0.5;
    stamp(g, between(random, 2, w - 4), between(random, 3, h - 5), wide ? 2 : 1, wide ? 1 : 2, '#');
  }
  return finish(g);
}

/** Eight-sided webs: a knot in the middle and gaps between the spokes. */
function web(key: ShapeKey, random: () => number): string[] {
  const [w0, h0] = SIZE[key];
  const w = key === 'path' ? 10 : w0, h = key === 'path' ? 10 : h0;
  const g = fill(w, h, (u, v) => Math.abs(u) + Math.abs(v) < 1.42);
  const mid = w / 2 - 1;
  if (key === 'path' || key === 'arena') stamp(g, mid, mid, 2, 2, random() < 0.6 ? '#' : ' ');
  if (key === 'arena') for (const [x, z] of [[3, 3], [9, 3], [3, 9], [9, 9]] as const) stamp(g, x, z, 2, 2, ' ');
  if (key === 'boss') for (const [x, z] of [[4, 4], [11, 4], [4, 11], [11, 11]] as const) stamp(g, x, z, 1, 1, '#');
  return finish(g);
}

// ---------- The six ----------

const shuffle = <T>(list: T[], random: () => number): T[] => list.map((x) => [random(), x] as const).sort((a, b) => a[0] - b[0]).map((x) => x[1]);

export const BIOMES: Biome[] = [
  {
    id: 'town', name: 'Tinderside', mood: 'Ash falling on tin roofs.',
    beats: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14],
    // A staircase of streets, up and to the left by turns.
    route: (_, from, random) => (random() < 0.8 === (from === 'n') ? ['w', 'n'] : ['n', 'w']),
    gap: [2, 4], corridor: 'plain', nooks: 0, swap: { thimbler: ['thimbler', 'snuffer'], crockback: 'clinker' },
    boss: 'samovar', deep: ['matchmite', 'snuffer', 'dustmoth'], champion: 'thimbler',
  },
  {
    id: 'garden', name: 'The Windowbox', mood: 'Everything here has been left to grow.',
    beats: [0, 1, 4, 2, 3, 5, 6, 7, 8, 11, 10, 12, 13, 14],
    // Wanders upwards, swaying either way.
    route: (_, __, random) => shuffle<Dir>(['n', 'n', 'w', 'e'], random),
    gap: [3, 6], corridor: 'ragged', nooks: 1, swap: { dustmoth: ['dustmoth', 'pipspitter'], thimbler: 'trowelback', crockback: ['trowelback', 'tallowgrub'], bobbin: 'pipspitter' },
    boss: 'rosewater', deep: ['matchmite', 'dustmoth', 'pipspitter'], champion: 'trowelback',
    names: {
      start: 'Latch and Sill', path: ['Creeper Way', 'Slug’s Mile', 'Under the Ferns', 'Dewfall', 'Petal Drop', 'The Long Stem'],
      arena: ['Seed Tray', 'The Potting Bench', 'Thorn Ring'], rest: ['Watering Can', 'Snail Shell', 'Last Leaf'],
      boss: 'The Greenhouse', secret: 'Buried Bulb',
    },
    shape: clearing,
  },
  {
    id: 'mould', name: 'The Bread Bin', mood: 'Soft underfoot, and breathing.',
    beats: [0, 1, 2, 3, 4, 10, 7, 8, 9, 6, 10, 12, 13, 14],
    // Sprawls any way it can.
    route: (_, __, random) => shuffle<Dir>(['n', 'w', 'e', 's'], random),
    gap: [5, 8], corridor: 'plain', nooks: 1, swap: { dustmoth: 'puffcap', thimbler: 'yeastling', crockback: 'yeastling', bobbin: ['puffcap', 'tallowgrub'] },
    boss: 'loaf', deep: ['matchmite', 'puffcap', 'dustmoth'], champion: 'yeastling',
    names: {
      start: 'Crust’s Edge', path: ['Spore Steps', 'Blue Patch', 'The Soft Bridge', 'Heel of the Loaf', 'Yeast Hollow', 'Crumbfall'],
      arena: ['Toadstool Ring', 'The Risen Table', 'Cap and Gill'], rest: ['Dry Biscuit', 'Butter Dish', 'The Last Slice'],
      boss: 'The Proving Drawer', secret: 'A Clean Crumb',
    },
    shape: islands,
  },
  {
    id: 'gutter', name: 'The Gutterworks', mood: 'It has always been raining.',
    beats: [0, 1, 2, 3, 5, 7, 8, 9, 10, 12, 13, 14],
    // Long straight avenues with one great corner at a time.
    route: (i, _, random) => (Math.floor(i / 4) % 2 === (random() < 0.08 ? 1 : 0) ? ['w', 'n'] : ['n', 'w']),
    gap: [3, 5], corridor: 'broad', nooks: 0, swap: { dustmoth: 'brolly', thimbler: ['skimmer', 'thimbler'], tallowgrub: 'crockback', bobbin: 'brolly' },
    boss: 'hairclog', deep: ['skimmer', 'matchmite', 'brolly'], champion: 'skimmer',
    names: {
      start: 'Drip Gate', path: ['Downpipe Avenue', 'Umbrella Walk', 'Raincoat Row', 'Overflow'],
      arena: ['The Drain Exchange', 'Bottle Hall', 'Puddle Court'], rest: ['Dry Doorway', 'The Bell Jar', 'Galoshes'],
      boss: 'The Cistern', secret: 'Lost Coin',
    },
    shape: hall,
  },
  {
    id: 'sugar', name: 'The Sugarworks', mood: 'It rings when you walk on it.',
    beats: [0, 1, 4, 2, 3, 5, 9, 6, 7, 8, 10, 9, 11, 12, 13, 14],
    // Switchback tunnels: three along, one up, three back.
    route: (i) => (i % 4 === 0 ? ['n'] : Math.floor(i / 4) % 2 ? ['e', 'n'] : ['w', 'n']),
    gap: [2, 4], corridor: 'ragged', nooks: 3, swap: { dustmoth: 'prismite', thimbler: 'tongsman', tallowgrub: 'crockback', bobbin: 'prismite' },
    boss: 'treacle', deep: ['matchmite', 'tongsman', 'prismite'], champion: 'tongsman',
    names: {
      start: 'Spoon Shaft', path: ['First Seam', 'The Singing Cut', 'Cube Stacks', 'Glint Tunnel', 'Molasses Drop', 'Sticky Bend', 'Grinder’s Way'],
      arena: ['The Facet Room', 'Tong Hall', 'Crystal Crush'], rest: ['Tea Break', 'Quiet Lump', 'Caster’s Rest'],
      boss: 'The Sugar Bowl', secret: 'Untouched Vein',
    },
    shape: gallery,
  },
  {
    id: 'web', name: 'Under the Stairs', mood: 'Nobody has opened this door in years.',
    beats: [0, 1, 2, 3, 4, 11, 7, 8, 10, 9, 11, 12, 13, 14],
    // Begins in the middle and winds outwards like the thing that made it.
    route: (i) => {
      const spiral = 'wneesswwwnnneeeessss';
      const at = spiral[i - 1] as Dir | undefined;
      return at ? [at] : ['w', 'n'];
    },
    gap: [4, 10], corridor: 'plain', nooks: 1, swap: { thimbler: 'needler', dustmoth: ['dustmoth', 'dangler'], tallowgrub: 'bobbin', crockback: ['staghorn', 'dangler'] },
    boss: 'meterman', deep: ['needler', 'matchmite', 'dangler'], champion: 'needler',
    names: {
      start: 'The Middle of It', path: ['Broom Shadow', 'Thread Walk', 'Old Boots', 'Where It Sags', 'The Quiet Spokes', 'Moth Coat'],
      arena: ['First Ring', 'The Parlour', 'Hanging Room'], rest: ['Candle End', 'Folded Blanket', 'A Crack of Light'],
      boss: 'The Meter Cupboard', secret: 'Wrapped Up',
    },
    shape: web,
  },
];

export const biomeAt = (depth: number): Biome => BIOMES[(depth - 1) % BIOMES.length]!;
