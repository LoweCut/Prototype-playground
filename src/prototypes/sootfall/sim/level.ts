/**
 * Seeded level assembly: a run of beats laid along a route. The biome decides which beats, how the
 * route bends, how far apart the rooms stand and what shape they are. Pure: no three.js.
 *
 * Solid cells with floor to their north or west are low furniture; the rest are tall buildings.
 * Tall ones are only kept where nothing walkable sits behind them from the camera.
 */
import { TILE } from '../types';
import { biomeAt, type Biome, type Dir } from './biomes';
import type { ShapeKey } from './biomes';
import type {
  Cell, Chest, Encounter, FoeId, Gate, Lamp, Level, Pot, Prop, Rect, Room, RoomKind, SpawnGroup, Vec,
} from '../types';

type Theme = Room['theme'];

/** Same generator as models/kit, repeated so the sim never pulls in three.js. */
function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
type Side = 'n' | 's' | 'e' | 'w';

// Shapes are drawn travelling up the page: you enter at the bottom, leave by the top or the left.
// '.' floor, '#' solid, ' ' void.
const SHAPES: Record<string, string[][]> = {
  start: [[
    '  ......  ',
    ' ........ ',
    '..........',
    '..........',
    '........##',
    '..........',
    '##........',
    '..........',
    ' ........ ',
    '  ......  ',
  ]],
  path: [[
    ' ...... ',
    '........',
    '........',
    '##......',
    '........',
    '........',
    '......##',
    '........',
    '........',
    ' ...... ',
  ], [
    '  .....  ',
    ' ....... ',
    '.........',
    '.........',
    '...##....',
    '...##....',
    '.........',
    '.........',
    '.........',
    '  .....  ',
  ], [
    '....  ....',
    '..........',
    '..........',
    '..........',
    '....  ....',
    '..........',
    '..........',
    '..........',
    ' ........ ',
    '  ......  ',
  ]],
  arena: [[
    '  ........  ',
    ' .......... ',
    '............',
    '..##....##..',
    '..##....##..',
    '............',
    '............',
    '..##....##..',
    '..##....##..',
    '............',
    ' .......... ',
    '  ........  ',
  ], [
    ' .......... ',
    '............',
    '............',
    '...###......',
    '............',
    '.....##.....',
    '.....##.....',
    '............',
    '......###...',
    '............',
    '............',
    ' .......... ',
  ], [
    '.....  .....',
    '............',
    '............',
    '..##........',
    '........##..',
    '....    ....',
    '....    ....',
    '..##........',
    '........##..',
    '............',
    '............',
    ' .......... ',
  ]],
  rest: [[
    ' ..... ',
    '.......',
    '.......',
    '.......',
    '.......',
    '.......',
    ' ..... ',
  ], [
    '  ....  ',
    ' ...... ',
    '........',
    '........',
    '........',
    ' ...... ',
    '  ....  ',
  ]],
  boss: [[
    '   .........   ',
    '  ...........  ',
    ' ............. ',
    '...............',
    '...##.....##...',
    '...##.....##...',
    '...............',
    '...............',
    '...............',
    '...##.....##...',
    '...##.....##...',
    '...............',
    ' ............. ',
    '  ...........  ',
    '   .........   ',
  ]],
  secret: [['....', '....', '....', '....'], [' ... ', '.....', '.....', '.....', ' ... ']],
};

interface Beat {
  key: keyof typeof SHAPES; kind: RoomKind; name: string; theme: Theme;
  waves?: SpawnGroup[][]; gated?: boolean; lamp?: boolean; chest?: Chest['tier']; secret?: boolean;
}

const g = (foe: FoeId, count: number, elite = false): SpawnGroup => (elite ? { foe, count, elite } : { foe, count });

// One new foe at a time, each first met among lice.
const BEATS: Beat[] = [
  { key: 'start', kind: 'start', name: 'Wickside', theme: 'street', lamp: true, waves: [[g('ashlouse', 3)]] },
  { key: 'path', kind: 'path', name: 'Cinder Lane', theme: 'street', waves: [[g('ashlouse', 6)]] },
  { key: 'arena', kind: 'arena', name: "Chandler's Yard", theme: 'street', gated: true, waves: [[g('ashlouse', 8)], [g('ashlouse', 11)]] },
  { key: 'rest', kind: 'rest', name: 'Wax Court', theme: 'street', lamp: true, secret: true },
  { key: 'path', kind: 'path', name: 'Scullery Run', theme: 'kitchen', waves: [[g('dustmoth', 2), g('ashlouse', 5)]] },
  { key: 'path', kind: 'path', name: 'Spoon Row', theme: 'kitchen', waves: [[g('thimbler', 2), g('ashlouse', 5)]] },
  { key: 'path', kind: 'path', name: 'Crumb Gallery', theme: 'kitchen', waves: [[g('thimbler', 2), g('dustmoth', 2), g('ashlouse', 4)]] },
  {
    key: 'arena', kind: 'arena', name: 'The Long Table', theme: 'kitchen', gated: true, chest: 'grand',
    waves: [
      [g('ashlouse', 6), g('matchmite', 3)],
      [g('thimbler', 2), g('dustmoth', 3), g('ashlouse', 6)],
      [g('thimbler', 1, true), g('matchmite', 4), g('ashlouse', 5)],
    ],
  },
  { key: 'rest', kind: 'rest', name: 'Pantry Step', theme: 'cellar', lamp: true },
  { key: 'path', kind: 'path', name: 'Coal Chute', theme: 'cellar', waves: [[g('crockback', 1), g('ashlouse', 6)]] },
  { key: 'path', kind: 'path', name: 'Dripping Shelves', theme: 'cellar', secret: true, waves: [[g('tallowgrub', 1), g('thimbler', 2), g('ashlouse', 4)]] },
  { key: 'path', kind: 'path', name: 'Rafter Walk', theme: 'attic', waves: [[g('bobbin', 1), g('dustmoth', 2), g('ashlouse', 4)]] },
  {
    key: 'arena', kind: 'arena', name: 'Hatbox Loft', theme: 'attic', gated: true,
    waves: [
      [g('ashlouse', 7), g('matchmite', 3), g('bobbin', 1)],
      [g('crockback', 2), g('tallowgrub', 1), g('dustmoth', 3), g('ashlouse', 5)],
      [g('staghorn', 1), g('thimbler', 2, true), g('matchmite', 4), g('ashlouse', 5)],
    ],
  },
  { key: 'rest', kind: 'rest', name: 'Last Landing', theme: 'attic', lamp: true, chest: 'grand' },
  { key: 'boss', kind: 'boss', name: 'Urn Square', theme: 'square', gated: true, waves: [[g('samovar', 1)]] },
];

interface Box { x0: number; z0: number; x1: number; z1: number } // tiles, max exclusive
interface Placed { beat: Beat; box: Box; dir: Dir; grid: string[]; corridor: Box | null; next: Box | null; nextDir: Dir }

const clash = (a: Box, b: Box, margin: number) =>
  a.x0 < b.x1 + margin && b.x0 < a.x1 + margin && a.z0 < b.z1 + margin && b.z0 < a.z1 + margin;

/** Turn a shape so its entrance faces back the way you came. */
function orient(shape: string[], dir: Dir, mirror: boolean): string[] {
  const rows = shape.map((r) => (mirror ? [...r].reverse().join('') : r));
  if (dir === 'n') return rows;
  if (dir === 's') return rows.reverse();
  const turned = [...rows[0]!].map((_, u) => rows.map((r) => r[u]).join(''));
  return dir === 'w' ? turned : turned.map((r) => [...r].reverse().join(''));
}

/** Hand the beats this place's names and its own creatures. */
function beatsFor(biome: Biome, random: () => number): Beat[] {
  const seen = { path: 0, arena: 0, rest: 0 };
  return biome.beats.map((i) => {
    const beat = { ...BEATS[i]! };
    const { names } = biome;
    if (names) {
      const { kind } = beat;
      if (kind === 'path' || kind === 'arena' || kind === 'rest') beat.name = names[kind][seen[kind]++ % names[kind].length]!;
      else if (kind === 'start' || kind === 'boss') beat.name = names[kind];
    }
    const local = (foe: FoeId): FoeId => {
      if (foe === 'samovar') return biome.boss;
      const list = [biome.swap[foe] ?? foe].flat();
      return list[Math.floor(random() * list.length)]!;
    };
    beat.waves = beat.waves?.map((wave) => wave.map((group) => ({ ...group, foe: local(group.foe) })));
    return beat;
  });
}

const BACK: Record<Dir, Dir> = { n: 's', s: 'n', e: 'w', w: 'e' };

/** Lay rooms end to end. Null when the route has walled itself in. */
function lay(beats: Beat[], biome: Biome, route: Biome['route'], random: () => number): { placed: Placed[]; taken: Box[] } | null {
  const int = (lo: number, hi: number) => lo + Math.floor(random() * (hi - lo + 1));
  const placed: Placed[] = [];
  const taken: Box[] = [];
  const arenaOrder = [0, 1, 2].sort(() => random() - 0.5);
  let arenas = 0;
  let from: Dir = random() < 0.5 ? 'n' : 'w';
  for (const [i, beat] of beats.entries()) {
    const variants = SHAPES[beat.key]!;
    const shape = biome.shape ? biome.shape(beat.key as ShapeKey, random)
      : beat.key === 'arena' ? variants[arenaOrder[arenas++]!]! : variants[int(0, variants.length - 1)]!;
    const mirror = random() < 0.5;
    const prev = placed[i - 1];
    if (!prev) {
      const grid = orient(shape, from, mirror);
      const box = { x0: 0, z0: 0, x1: grid[0]!.length, z1: grid.length };
      placed.push({ beat, box, dir: from, grid, corridor: null, next: null, nextDir: from });
      taken.push(box);
      continue;
    }
    const a = prev.box;
    const start = int(...biome.gap);
    let fitted: Placed | null = null;
    const wanted: Dir[] = route(i, from, random);
    for (const dir of wanted) {
      if (dir === BACK[prev.dir] || fitted) continue;
      const grid = orient(shape, dir, mirror);
      const h = grid.length, w = grid[0]!.length;
      const vertical = dir === 'n' || dir === 's';
      // The mouth sits mid-edge on the side we leave by.
      const cross = vertical ? a.x0 + Math.floor((a.x1 - a.x0 - 2) / 2) : a.z0 + Math.floor((a.z1 - a.z0 - 2) / 2);
      for (let gap = start; gap < start + 14 && !fitted; gap++) {
        const x0 = vertical ? cross - Math.floor((w - 2) / 2) : dir === 'w' ? a.x0 - gap - w : a.x1 + gap;
        const z0 = vertical ? (dir === 'n' ? a.z0 - gap - h : a.z1 + gap) : cross - Math.floor((h - 2) / 2);
        const box = { x0, z0, x1: x0 + w, z1: z0 + h };
        const corridor = dir === 'n' ? { x0: cross, z0: box.z1 - 2, x1: cross + 2, z1: a.z0 + 2 }
          : dir === 's' ? { x0: cross, z0: a.z1 - 2, x1: cross + 2, z1: box.z0 + 2 }
            : dir === 'w' ? { x0: box.x1 - 2, z0: cross, x1: a.x0 + 2, z1: cross + 2 }
              : { x0: a.x1 - 2, z0: cross, x1: box.x0 + 2, z1: cross + 2 };
        const others = taken.filter((t) => t !== a && t !== prev.corridor);
        // Wide enough apart that a widened corridor can never open a short cut past a gate.
        if (others.some((t) => clash(t, box, 3) || clash(t, corridor, 3))) continue;
        fitted = { beat, box, dir, grid, corridor, next: null, nextDir: dir };
      }
    }
    if (!fitted) return null;
    prev.next = fitted.corridor;
    prev.nextDir = from = fitted.dir;
    placed.push(fitted);
    taken.push(fitted.corridor!, fitted.box);
  }
  return { placed, taken };
}

function tougher(waves: SpawnGroup[][], threat: number, biome: Biome): SpawnGroup[][] {
  if (threat < 2) return waves;
  const upgrade = biome.deep;
  return waves.map((wave, w) => {
    const out: SpawnGroup[] = [];
    for (const group of wave) {
      if (group.foe !== 'ashlouse') { out.push(group); continue; }
      const swapped = Math.floor(group.count * Math.min(0.6, 0.2 * (threat - 1)));
      if (group.count > swapped) out.push(g('ashlouse', group.count - swapped));
      if (swapped) out.push(g(upgrade[(w + threat) % upgrade.length]!, swapped));
    }
    // Later threats lead every last wave with an elite.
    if (threat >= 3 && w === waves.length - 1 && !out.some((o) => o.foe === biome.boss)) out.push(g(biome.champion, 1, true));
    return out;
  });
}

export function buildLevel(seed: number, threat: number): Level {
  const random = rng(seed * 7919 + 17);
  const int = (lo: number, hi: number) => lo + Math.floor(random() * (hi - lo + 1));
  const pick = <T>(list: readonly T[]): T => list[Math.floor(random() * list.length)]!;

  // ---- the main route ----
  const biome = biomeAt(threat);
  const beats = beatsFor(biome, random);
  let laid: ReturnType<typeof lay> = null;
  for (let tries = 0; tries < 60 && !laid; tries++) laid = lay(beats, biome, biome.route, random);
  // Only ever heading up or left can't get stuck for long.
  while (!laid) laid = lay(beats, biome, () => (random() < 0.5 ? ['n', 'w'] : ['w', 'n']), random);
  const { placed, taken } = laid;

  // ---- secrets: side rooms fitted around the finished route ----
  const secrets: { box: Box; corridor: Box; side: Side; theme: Theme }[] = [];
  const quiet = placed.filter((p) => !p.beat.gated && p.beat.kind !== 'start');
  const hostRooms = [...placed.filter((p) => p.beat.secret), ...Array.from({ length: biome.nooks }, () => pick(quiet))];
  for (const host of hostRooms) {
    const hosts = [host, ...placed.filter((p) => !p.beat.gated && p !== host)];
    let done = false;
    for (const from of hosts) {
      const sides: Side[] = (['n', 'w', 'e', 's'] as Side[]).sort(() => random() - 0.5);
      for (const side of sides) {
        const a = from.box;
        const shape = pick(SHAPES.secret!);
        const h = shape.length, w = shape[0]!.length;
        for (let gap = 2; gap <= 5 && !done; gap++) {
          const vertical = side === 'n' || side === 's';
          // Off-centre, so it doesn't share a mouth with the main route.
          const cross = vertical ? a.x0 + 2 + int(0, Math.max(0, a.x1 - a.x0 - 6)) : a.z0 + 2 + int(0, Math.max(0, a.z1 - a.z0 - 6));
          const along = side === 'n' ? a.z0 - gap - h : side === 's' ? a.z1 + gap : side === 'w' ? a.x0 - gap - w : a.x1 + gap;
          const bx = vertical ? cross - Math.floor((w - 2) / 2) : along;
          const bz = vertical ? along : cross - Math.floor((h - 2) / 2);
          const box = { x0: bx, z0: bz, x1: bx + w, z1: bz + h };
          const corridor = side === 'n' ? { x0: cross, z0: box.z1 - 1, x1: cross + 2, z1: a.z0 + 2 }
            : side === 's' ? { x0: cross, z0: a.z1 - 2, x1: cross + 2, z1: box.z0 + 1 }
              : side === 'w' ? { x0: box.x1 - 1, z0: cross, x1: a.x0 + 2, z1: cross + 2 }
                : { x0: a.x1 - 2, z0: cross, x1: box.x0 + 1, z1: cross + 2 };
          if (taken.some((t) => t !== a && (clash(t, box, 2) || clash(t, corridor, 2)))) continue;
          secrets.push({ box, corridor, side, theme: from.beat.theme });
          taken.push(box, corridor);
          done = true;
        }
        if (done) break;
      }
      if (done) break;
    }
  }

  // ---- rasterise ----
  const MARGIN = 7;
  const minX = Math.min(...taken.map((t) => t.x0)) - MARGIN, minZ = Math.min(...taken.map((t) => t.z0)) - MARGIN;
  const cols = Math.max(...taken.map((t) => t.x1)) + MARGIN - minX;
  const rows = Math.max(...taken.map((t) => t.z1)) + MARGIN - minZ;
  for (const b of new Set(taken)) { b.x0 -= minX; b.x1 -= minX; b.z0 -= minZ; b.z1 -= minZ; }

  const cells = new Uint8Array(cols * rows);
  const get = (x: number, z: number): number => (x < 0 || z < 0 || x >= cols || z >= rows ? 0 : cells[z * cols + x]!);
  const set = (x: number, z: number, v: Cell) => { cells[z * cols + x] = v; };

  for (const p of placed) {
    p.grid.forEach((row, v) => [...row].forEach((c, u) => {
      if (c === '.') set(p.box.x0 + u, p.box.z0 + v, 1);
      else if (c === '#') set(p.box.x0 + u, p.box.z0 + v, 2);
    }));
  }
  for (const s of secrets) for (let z = s.box.z0; z < s.box.z1; z++) for (let x = s.box.x0; x < s.box.x1; x++) set(x, z, 1);
  const carve = (b: Box) => { for (let z = b.z0; z < b.z1; z++) for (let x = b.x0; x < b.x1; x++) set(x, z, 1); };
  for (const p of placed) if (p.corridor) carve(p.corridor);
  for (const s of secrets) {
    // Ragged rooms can fall short of their own edge, so dig on until the way meets the floor.
    const b = s.corridor;
    for (let k = 0; k < 6; k++) {
      const ahead = s.side === 'n' ? { ...b, z0: b.z1, z1: b.z1 + 1 } : s.side === 's' ? { ...b, z0: b.z0 - 1, z1: b.z0 }
        : s.side === 'w' ? { ...b, x0: b.x1, x1: b.x1 + 1 } : { ...b, x0: b.x0 - 1, x1: b.x0 };
      if (get(ahead.x0, ahead.z0) === 1 || get(ahead.x1 - 1, ahead.z1 - 1) === 1) break;
      if (s.side === 'n') b.z1++; else if (s.side === 's') b.z0--; else if (s.side === 'w') b.x1++; else b.x0--;
    }
    carve(b);
  }
  // Room to move between rooms, except where a gate has to span the way.
  if (biome.corridor !== 'plain') placed.forEach((p, i) => {
    const prev = placed[i - 1];
    if (!p.corridor || p.beat.gated || prev?.beat.gated) return;
    const b = p.corridor, vertical = p.dir === 'n' || p.dir === 's';
    const [k0, k1] = vertical ? [b.z0, b.z1] : [b.x0, b.x1];
    for (let k = k0; k < k1; k++) for (const side of [-1, 2]) {
      if (biome.corridor === 'ragged' && random() < 0.5) continue;
      const x = vertical ? b.x0 + side : k, z = vertical ? k : b.z0 + side;
      if (get(x, z) === 0) set(x, z, 1);
    }
  });

  // Tall walls: just past north and west edges, never where they'd stand in front of floor.
  const HIDDEN = [[1, 0], [0, 1], [1, 1], [2, 1], [1, 2], [2, 2]] as const;
  const walls: number[] = [];
  for (let z = 0; z < rows; z++) for (let x = 0; x < cols; x++) {
    if (get(x, z) !== 0) continue;
    if (HIDDEN.some(([dx, dz]) => get(x - dx, z - dz) === 1)) continue;
    if ([[1, 0], [0, 1], [1, 1], [2, 0], [0, 2]].some(([dx, dz]) => get(x + dx!, z + dz!) === 1)) walls.push(z * cols + x);
  }
  for (const i of walls) cells[i] = 2;

  // ---- contents ----
  const at = (tx: number, tz: number): Vec => ({ x: (tx + 0.5) * TILE, z: (tz + 0.5) * TILE });
  const world = (b: Box): Rect => ({ x0: b.x0 * TILE, z0: b.z0 * TILE, x1: b.x1 * TILE, z1: b.z1 * TILE });
  const mid = (r: Rect): Vec => ({ x: (r.x0 + r.x1) / 2, z: (r.z0 + r.z1) / 2 });
  const floorIn = (b: Box) => {
    const out: { x: number; z: number }[] = [];
    for (let z = b.z0; z < b.z1; z++) for (let x = b.x0; x < b.x1; x++) if (get(x, z) === 1) out.push({ x, z });
    return out;
  };
  const around = (x: number, z: number, v: number) =>
    [[1, 0], [-1, 0], [0, 1], [0, -1]].filter(([dx, dz]) => get(x + dx!, z + dz!) === v).length;
  const shuffled = <T>(list: T[]): T[] => {
    for (let i = list.length - 1; i > 0; i--) {
      const j = Math.floor(random() * (i + 1));
      [list[i], list[j]] = [list[j]!, list[i]!];
    }
    return list;
  };

  const rooms: Room[] = [];
  const encounters: Encounter[] = [];
  const gates: Gate[] = [];
  const chests: Chest[] = [];
  const lamps: Lamp[] = [];
  const pots: Pot[] = [];
  const props: Prop[] = [];
  const prop = (kind: string, p: Vec, facing = 0, scale = 1) =>
    props.push({ kind, at: p, facing, scale, seed: Math.floor(random() * 1e6) });
  const used = new Set<number>();
  /** A free floor tile near a wanted spot, preferring `open` ones (no solid or void beside them). */
  const nearest = (b: Box, want: Vec, open = true): Vec => {
    let best: Vec | null = null, bestKey = -1, score = Infinity;
    for (const c of floorIn(b)) {
      const p = at(c.x, c.z);
      const key = c.z * cols + c.x;
      if (used.has(key)) continue;
      const s = Math.hypot(p.x - want.x, p.z - want.z) + (open && around(c.x, c.z, 1) < 4 ? 20 : 0);
      if (s < score) { score = s; best = p; bestKey = key; }
    }
    used.add(bestKey);
    return best ?? mid(world(b));
  };

  let start: Vec = { x: 0, z: 0 };
  placed.forEach((p, id) => {
    const { beat, box } = p;
    const rect = world(box);
    const centre = mid(rect);
    rooms.push({ id, kind: beat.kind, name: beat.name, rect, centre, theme: beat.theme });
    // Depth runs from the entrance (0) towards the far side, whichever way we came in.
    const vertical = p.dir === 'n' || p.dir === 's';
    const length = vertical ? rect.z1 - rect.z0 : rect.x1 - rect.x0;
    const depth = (v: Vec): number => ({ n: rect.z1 - v.z, s: v.z - rect.z0, w: rect.x1 - v.x, e: v.x - rect.x0 })[p.dir];
    const deep = (d: number, side = 0): Vec => {
      const along = p.dir === 'n' ? rect.z1 - d : p.dir === 's' ? rect.z0 + d : p.dir === 'w' ? rect.x1 - d : rect.x0 + d;
      return vertical ? { x: centre.x + side, z: along } : { x: along, z: centre.z + side };
    };

    if (beat.kind === 'start') start = nearest(box, deep(3));
    if (beat.lamp) lamps.push({ id: lamps.length, at: nearest(box, beat.kind === 'start' ? deep(6, -4) : deep(length / 2, -2)), room: id });
    if (beat.chest) chests.push({ id: chests.length, at: nearest(box, deep(length - 4, beat.kind === 'arena' ? 0 : 3)), facing: 0, tier: beat.chest });

    if (beat.waves) {
      const ids: number[] = [];
      if (beat.gated) {
        for (const [b, d] of [[p.corridor, p.dir], [p.next, p.nextDir]] as const) {
          if (!b) continue;
          const upright = d === 'n' || d === 's';
          // The bars stand on the corridor tile just outside the room: behind you coming in, ahead going out.
          const far = (b === p.corridor) === (d === 'n' || d === 'w');
          const gate: Vec = upright
            ? { x: (b.x0 + 1) * TILE, z: (far ? box.z1 + 0.5 : box.z0 - 0.5) * TILE }
            : { x: (far ? box.x1 + 0.5 : box.x0 - 0.5) * TILE, z: (b.z0 + 1) * TILE };
          gates.push({ id: gates.length, at: gate, axis: upright ? 'x' : 'z', width: 2 * TILE });
          ids.push(gates.length - 1);
        }
      }
      // A band across the way in; foes appear well beyond it.
      const [near, far] = beat.kind === 'arena' || beat.kind === 'boss' ? [4, 8] : beat.kind === 'start' ? [9, 11] : [3, 6];
      const a = deep(near), b = deep(far);
      const trigger: Rect = vertical
        ? { x0: rect.x0, x1: rect.x1, z0: Math.min(a.z, b.z), z1: Math.max(a.z, b.z) }
        : { z0: rect.z0, z1: rect.z1, x0: Math.min(a.x, b.x), x1: Math.max(a.x, b.x) };
      const spawns: Vec[] = [];
      const roomy = (open: number, beyond: number) => shuffled(floorIn(box).filter((c) => around(c.x, c.z, 1) >= open))
        .map((c) => at(c.x, c.z)).filter((s) => depth(s) - far >= beyond);
      let candidates = roomy(4, 5);
      if (candidates.length < 4) candidates = roomy(3, 3); // cramped rooms
      if (beat.kind === 'boss') spawns.push(nearest(box, deep(length * 0.7)));
      for (const spacing of [4, 2.5, 0]) {
        for (const c of candidates) {
          if (spawns.length >= 14) break;
          if (!spawns.some((s) => Math.hypot(s.x - c.x, s.z - c.z) <= spacing)) spawns.push(c);
        }
      }
      encounters.push({ id: encounters.length, room: id, trigger, waves: tougher(beat.waves, threat, biome), spawns, gates: ids });
    }

    // Pots huddle against back walls, never where they'd cork a corridor.
    const inCorridor = (c: { x: number; z: number }) => [p.corridor, p.next].some((b) => b && clash(b, { x0: c.x, z0: c.z, x1: c.x + 1, z1: c.z + 1 }, 2));
    const backs = shuffled(floorIn(box).filter((c) => !inCorridor(c) && (get(c.x - 1, c.z) !== 1 || get(c.x, c.z - 1) !== 1)));
    for (const c of backs.slice(0, beat.kind === 'boss' ? 6 : beat.kind === 'arena' ? 5 : int(2, 4))) {
      if (used.has(c.z * cols + c.x)) continue;
      used.add(c.z * cols + c.x);
      const base = at(c.x, c.z);
      pots.push({ id: pots.length, at: { x: base.x + (random() - 0.5) * 0.7, z: base.z + (random() - 0.5) * 0.7 }, look: pick([0, 1, 2] as const) });
    }

    // Set dressing with a fixed place.
    if (beat.kind === 'boss') prop('fountain', centre, 0, 1);
    if (beat.name === 'Wickside' && biome.id === 'town') prop('clock', { x: rect.x0 - 3, z: rect.z0 + 2 }, 0.5, 1.2);
    if (beat.name === "Chandler's Yard") prop('candles', { x: rect.x0 - 1.5, z: rect.z0 - 1.5 }, 0, 1.4);
    if (beat.kind === 'rest') prop('rug', centre, random() * 0.3, 1);
  });

  secrets.forEach((s) => {
    const rect = world(s.box);
    const id = rooms.length;
    rooms.push({ id, kind: 'secret', name: biome.names?.secret ?? 'Forgotten Corner', rect, centre: mid(rect), theme: s.theme });
    chests.push({ id: chests.length, at: nearest(s.box, mid(rect), false), facing: 0, tier: 'small' });
    for (let i = 0; i < 3; i++) pots.push({ id: pots.length, at: nearest(s.box, { x: rect.x0 + 1 + i * 2, z: rect.z0 + 1 }, false), look: pick([0, 1, 2] as const) });
  });

  // ---- scatter ----
  for (let z = 1; z < rows - 1; z++) for (let x = 1; x < cols - 1; x++) {
    const c = get(x, z), r = random();
    const jitter = () => { const p = at(x, z); return { x: p.x + (random() - 0.5) * 1.4, z: p.z + (random() - 0.5) * 1.4 }; };
    const face = random() * Math.PI * 2, size = 0.8 + random() * 0.5;
    if (c === 1) {
      if ((get(x - 1, z) !== 1 || get(x, z - 1) !== 1) && r < 0.3) {
        const p = at(x, z);
        prop('drift', { x: p.x - (get(x - 1, z) !== 1 ? 0.8 : 0), z: p.z - (get(x, z - 1) !== 1 ? 0.8 : 0) }, face, size);
      } else if (r < 0.06) prop('litter', jitter(), face, size);
      // Low fences on open south and east edges read as the brink without hiding anyone.
      const p = at(x, z);
      if (get(x, z + 1) === 0 && random() < 0.45) prop('fence', { x: p.x, z: p.z + 1.05 }, 0, 1);
      if (get(x + 1, z) === 0 && random() < 0.45) prop('fence', { x: p.x + 1.05, z: p.z }, Math.PI / 2, 1);
    } else if (c === 0 && get(x + 1, z) !== 1 && get(x, z + 1) !== 1) {
      // Dead weeds and washing loom behind the buildings.
      if (get(x, z + 1) === 2 || get(x + 1, z) === 2) {
        if (r < 0.14) prop('weed', jitter(), face, size);
        else if (r < 0.17) prop('laundry', at(x, z), random() < 0.5 ? 0 : Math.PI / 2, size);
      }
    }
  }

  // ---- the way forward ----
  const boss = placed[placed.length - 1]!;
  const exit = nearest(boss.box, mid(world(boss.box)));
  const path = route(cells, cols, rows, [start, ...placed.slice(1, -1).map((p) => nearest(p.box, mid(world(p.box)))), exit]);

  return { biome: biome.id, name: biome.name, seed, threat, cols, rows, cells, start, exit, rooms, encounters, gates, chests, lamps, pots, props, path };
}

/** Walk the waypoints over floor, then pull the string tight. */
function route(cells: Uint8Array, cols: number, rows: number, stops: Vec[]): Vec[] {
  const index = (p: Vec) => Math.floor(p.z / TILE) * cols + Math.floor(p.x / TILE);
  const point = (i: number): Vec => ({ x: (i % cols + 0.5) * TILE, z: (Math.floor(i / cols) + 0.5) * TILE });
  const trail: number[] = [index(stops[0]!)];
  for (let s = 1; s < stops.length; s++) {
    const from = index(stops[s - 1]!), to = index(stops[s]!);
    const back = new Int32Array(cols * rows).fill(-1);
    back[to] = to;
    const queue = [to];
    for (let head = 0; head < queue.length && back[from]! < 0; head++) {
      const i = queue[head]!;
      for (const n of [i - 1, i + 1, i - cols, i + cols]) {
        if (cells[n] === 1 && back[n]! < 0) { back[n] = i; queue.push(n); }
      }
    }
    for (let i = from; i !== to && back[i]! >= 0;) { i = back[i]!; trail.push(i); }
  }
  const clear = (a: Vec, b: Vec) => {
    const steps = Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / 0.5);
    for (let k = 0; k <= steps; k++) {
      const x = a.x + (b.x - a.x) * (k / steps), z = a.z + (b.z - a.z) * (k / steps);
      for (const [dx, dz] of [[0.6, 0.6], [-0.6, 0.6], [0.6, -0.6], [-0.6, -0.6]] as const) {
        if (cells[index({ x: x + dx, z: z + dz })] !== 1) return false;
      }
    }
    return true;
  };
  const out: Vec[] = [point(trail[0]!)];
  let anchor = 0;
  for (let i = 2; i < trail.length; i++) {
    if (!clear(point(trail[anchor]!), point(trail[i]!))) { anchor = i - 1; out.push(point(trail[anchor]!)); }
  }
  out.push(point(trail[trail.length - 1]!));
  return out;
}
