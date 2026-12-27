/**
 * The climb, as data and a little maths. Walkable ground is a union of capsules (a corridor, or a circle
 * when both ends meet) minus round and box obstacles. Every ramp starts and ends on a flat landing, so
 * corners and junctions share a height and `height` is continuous without blending.
 */
import type { AreaId, Encounter, GateSpec, Level, PickupSpec, ShrineSpec, SpawnSpec, FoeKind } from '../types';

/** Corridor from a to b with half width r. Flat for `ma` metres from a and `mb` from b, a ramp between. */
export interface Piece { ax: number; az: number; bx: number; bz: number; r: number; ha: number; hb: number; ma: number; mb: number; area: AreaId; kind: 'path' | 'landing' | 'arena' | 'nook' }
/** What the view should build where something solid stands. */
export type Dress = 'cypress' | 'rock' | 'font' | 'brazier' | 'pillar' | 'obelisk' | 'skull' | 'statue' | 'throne' | 'altar' | 'tomb' | 'beacon' | 'stele';
export interface Obstacle { x: number; z: number; /** Round if set; else a box of half sizes hw (across) and hd (along yaw). */ r: number; hw: number; hd: number; yaw: number; /** Stops sight, shots and the camera. */ tall: boolean; dress: Dress }

/** Main path nodes: x, z, height, flat length either side of it. */
const P = {
  start: { x: 0, z: 0, h: 0, m: 5 },
  g1: { x: 0, z: 24, h: 0, m: 5 },
  g2: { x: -12, z: 46, h: 1, m: 6 },
  g3: { x: -4, z: 70, h: 2, m: 8 },
  g4: { x: 14, z: 87, h: 3, m: 10 },
  g5: { x: 10, z: 109, h: 4, m: 5 },
  general: { x: 4, z: 135, h: 5, m: 12.5 },
  g6: { x: 2, z: 160, h: 6, m: 5 },
  s1: { x: 2, z: 168, h: 6, m: 5 },
  s2: { x: -20, z: 193, h: 13, m: 6.5 },
  s3: { x: 2, z: 219, h: 21, m: 7.5 },
  s4: { x: -20, z: 245, h: 29, m: 7.5 },
  s5: { x: -6, z: 275, h: 37, m: 7.5 },
  t1: { x: 4, z: 297, h: 38, m: 9.5 },
  t2: { x: 23, z: 314, h: 39, m: 9.5 },
  t3: { x: 21, z: 341, h: 40.5, m: 5.5 },
  abbot: { x: 8, z: 368, h: 42, m: 13 },
  t4: { x: 2, z: 392, h: 42, m: 5 },
  l1: { x: -5, z: 415, h: 43, m: 5 },
  l2: { x: 1, z: 441, h: 43, m: 6 },
  belleater: { x: 0, z: 472, h: 43, m: 16 },
  bell: { x: 0, z: 495, h: 43, m: 6 },
};
/** Arenas off the main path. Each hangs off a node, level with it, and has one way in. */
const SIDE = {
  gaoler: { x: -34, z: 80, h: 2, r: 11.5, from: 'g3', area: 'grove' },
  smith: { x: -38, z: 284, h: 37, r: 12, from: 's5', area: 'stairs' },
  huntress: { x: 53, z: 350, h: 40.5, r: 12, from: 't3', area: 'temple' },
} as const satisfies Record<string, { x: number; z: number; h: number; r: number; from: keyof typeof P; area: AreaId }>;
export type SideId = keyof typeof SIDE;
export const sides: Readonly<Record<SideId, { x: number; z: number; h: number; r: number; from: keyof typeof P; area: AreaId }>> = SIDE;
export type NodeId = keyof typeof P;
export const nodes: Readonly<Record<NodeId, { x: number; z: number; h: number }>> = P;

const pieces: Piece[] = [];
/** The main path in walking order, for the view and for tests. */
export const route: NodeId[] = Object.keys(P) as NodeId[];

function link(a: NodeId, b: NodeId, r: number, area: AreaId): void {
  const p = P[a], q = P[b];
  pieces.push({ ax: p.x, az: p.z, bx: q.x, bz: q.z, r, ha: p.h, hb: q.h, ma: p.m, mb: q.m, area, kind: 'path' });
}
function disc(x: number, z: number, h: number, r: number, area: AreaId, kind: Piece['kind']): void {
  pieces.push({ ax: x, az: z, bx: x, bz: z, r, ha: h, hb: h, ma: 0, mb: 0, area, kind });
}
const landing = (n: NodeId, r: number, area: AreaId, kind: Piece['kind'] = 'landing'): void => disc(P[n].x, P[n].z, P[n].h, r, area, kind);
/** A side pocket off a node, level with it. */
function nook(from: NodeId, x: number, z: number, r: number, area: AreaId): void {
  const p = P[from];
  pieces.push({ ax: p.x, az: p.z, bx: x, bz: z, r: 2.4, ha: p.h, hb: p.h, ma: 0, mb: 0, area, kind: 'nook' });
  disc(x, z, p.h, r, area, 'nook');
}

link('start', 'g1', 3.5, 'grove');
link('g1', 'g2', 3.2, 'grove');
link('g2', 'g3', 3, 'grove');
link('g3', 'g4', 3.2, 'grove');
link('g4', 'g5', 3, 'grove');
link('g5', 'general', 3.5, 'grove');
link('general', 'g6', 3.5, 'grove');
link('g6', 's1', 3.5, 'stairs');
link('s1', 's2', 3.5, 'stairs');
link('s2', 's3', 3.5, 'stairs');
link('s3', 's4', 3.5, 'stairs');
link('s4', 's5', 3.5, 'stairs');
link('s5', 't1', 3.6, 'temple');
link('t1', 't2', 3.6, 'temple');
link('t2', 't3', 3.6, 'temple');
link('t3', 'abbot', 3.6, 'temple');
link('abbot', 't4', 3.2, 'temple');
link('t4', 'l1', 3, 'lake');
link('l1', 'l2', 3, 'lake');
link('l2', 'belleater', 3, 'lake');
link('belleater', 'bell', 3, 'lake');

landing('start', 6, 'grove');
landing('g2', 5.5, 'grove');
landing('g3', 8, 'grove');
landing('g5', 5.5, 'grove');
disc(18, 88, 3, 10, 'grove', 'landing');          // the lantern's pool
landing('general', 12, 'grove', 'arena');
landing('s2', 6.2, 'stairs');
landing('s3', 7.5, 'stairs');
landing('s4', 7.8, 'stairs');
landing('s5', 7, 'stairs');
landing('t1', 9, 'temple');
landing('t2', 9, 'temple');
landing('t3', 5.5, 'temple');
landing('abbot', 12.5, 'temple', 'arena');
landing('l2', 6, 'lake');
landing('belleater', 15, 'lake', 'arena');
landing('bell', 5.5, 'lake');

nook('g2', -24, 45, 4.2, 'grove');
nook('s2', -31, 196, 3.6, 'stairs');
nook('s3', 14, 222, 4.5, 'stairs');
nook('s4', -32, 248, 3.8, 'stairs');
nook('t1', -10, 302, 4, 'temple');
nook('t2', 36, 312, 4.5, 'temple');
nook('l1', -15, 420, 3.5, 'lake');

for (const s of Object.values(SIDE)) {
  const f = P[s.from];
  pieces.push({ ax: f.x, az: f.z, bx: s.x, bz: s.z, r: 3.2, ha: s.h, hb: s.h, ma: 0, mb: 0, area: s.area, kind: 'path' });
  disc(s.x, s.z, s.h, s.r, s.area, 'arena');
}

const obstacles: Obstacle[] = [];
const round = (x: number, z: number, r: number, dress: Dress, tall = true): void => { obstacles.push({ x, z, r, hw: r, hd: r, yaw: 0, tall, dress }); };
const box = (x: number, z: number, hw: number, hd: number, yaw: number, dress: Dress, tall = true): void => { obstacles.push({ x, z, r: 0, hw, hd, yaw, tall, dress }); };

const shrines: ShrineSpec[] = [
  { id: 0, name: 'The sunken landing', x: 3, z: 3.8, yaw: -2.2, area: 'grove' },
  { id: 1, name: 'Before the warden gate', x: 13.2, z: 110, yaw: -1.6, area: 'grove' },
  { id: 2, name: 'Court of fallen heroes', x: 23.2, z: 341, yaw: -1.6, area: 'temple' },
  { id: 3, name: 'Edge of the Last Shore', x: 3.4, z: 442, yaw: -1.6, area: 'lake' },
  // Saves keep an index into this list: only ever add to its end.
  { id: 4, name: 'The flooded stair', x: -17.5, z: 76.9, yaw: 2.8, area: 'grove' },
  { id: 5, name: 'The cold forge', x: -19.8, z: 281.4, yaw: 2.9, area: 'stairs' },
];
for (const s of shrines) round(s.x, s.z, 0.45, 'brazier', false);

round(19, 88, 3.4, 'font', false);
round(-9, 64.8, 0.9, 'cypress');
round(0.8, 66.6, 0.7, 'cypress');
round(-25.6, 46.6, 0.5, 'throne', false);           // an empty bone throne among the cypresses
box(16.2, 222, 0.7, 0.45, -1.4, 'altar');        // urns still burning
round(-23.6, 243, 1.4, 'skull');                    // a horned skull on a landing
round(-2.2, 217, 0.8, 'obelisk');
box(-1, 293, 0.55, 0.55, 0.7, 'pillar');
box(9.5, 301, 0.55, 0.55, 0.7, 'pillar');
box(18.5, 310, 0.55, 0.55, 0.8, 'pillar');
box(27.5, 319.5, 0.55, 0.55, 0.8, 'pillar');
round(37.8, 311, 0.8, 'statue');
round(-11.2, 303.4, 0.6, 'stele');
box(-16.6, 421, 0.8, 0.15, 1.8, 'tomb');            // a sealed tomb at the water's edge
round(-3.9, 437, 0.35, 'beacon');

interface Arena { x: number; z: number; r: number; area: AreaId; from: NodeId; to?: NodeId }
const MAIN = { general: { r: 12, area: 'grove' as const, from: 'g5' as const, to: 'g6' as const }, abbot: { r: 12.5, area: 'temple' as const, from: 't3' as const, to: 't4' as const }, belleater: { r: 15, area: 'lake' as const, from: 'l2' as const, to: 'bell' as const } };

type ArenaId = keyof typeof MAIN | SideId;
const ARENAS = {} as Record<ArenaId, Arena>;
for (const id of Object.keys(MAIN) as (keyof typeof MAIN)[]) ARENAS[id] = { ...MAIN[id], x: P[id].x, z: P[id].z };
Object.assign(ARENAS, SIDE);

const gates: GateSpec[] = [];
for (const [id, a] of Object.entries(ARENAS)) {
  const c = a;
  for (const [side, other] of [['in', a.from], ['out', a.to]] as const) {
    if (!other) continue;
    const o = P[other];
    const len = Math.hypot(o.x - c.x, o.z - c.z);
    const dx = (o.x - c.x) / len, dz = (o.z - c.z) / len;
    // yaw is the way you walk through it going up; the veil spans `width` across that.
    const up = side === 'in' ? -1 : 1;
    gates.push({ id: `${id}-${side}`, x: c.x + dx * a.r, z: c.z + dz * a.r, yaw: Math.atan2(dx * up, dz * up), width: 8.4, encounter: id, kind: 'fog' });
  }
}

/** A foe at a place, facing whoever comes up from `from`. */
function foe(kind: FoeKind, x: number, z: number, from: NodeId, notice?: number): SpawnSpec {
  const f = P[from];
  return { kind, x, z, yaw: Math.atan2(f.x - x, f.z - z), ...(notice ? { notice } : {}) };
}
const boss = (id: ArenaId, kind: FoeKind): Encounter => {
  const a = ARENAS[id], c = a;
  return { id, area: a.area, boss: true, arena: { x: c.x, z: c.z, radius: a.r }, foes: [foe(kind, c.x + (c.x - P[a.from].x) * 0.12, c.z + (c.z - P[a.from].z) * 0.12, a.from)] };
};

const encounters: Encounter[] = [
  { id: 'grove-first', area: 'grove', foes: [foe('howler', -11, 47.5, 'g1', 9)] },
  { id: 'grove-pair', area: 'grove', foes: [foe('howler', -6, 72.5, 'g2', 10), foe('howler', -0.5, 72, 'g2', 11)] },
  boss('gaoler', 'gaoler'),
  { id: 'grove-lantern', area: 'grove', foes: [foe('lantern', 24.4, 90.5, 'g3', 17), foe('howler', 13, 91, 'g3', 10)] },
  { id: 'grove-warden', area: 'grove', foes: [foe('warden', 12, 97.5, 'g4', 8)] },
  boss('general', 'general'),
  { id: 'stairs-hounds', area: 'stairs', foes: [foe('hound', 0.5, 172.5, 'g6', 9), foe('hound', -2.5, 176, 'g6', 9)] },
  { id: 'stairs-cranes', area: 'stairs', foes: [foe('crane', -23.5, 195, 's1', 15), foe('crane', -17, 196.5, 's1', 15)] },
  { id: 'stairs-drum', area: 'stairs', foes: [foe('drummer', 3, 221, 's2', 11)] },
  { id: 'stairs-mix', area: 'stairs', foes: [foe('crane', -16, 249, 's3', 15), foe('lantern', -25, 249.5, 's3', 14), foe('howler', -19, 248, 's3', 11)] },
  { id: 'stairs-top', area: 'stairs', foes: [foe('drummer', -5, 278, 's4', 11), foe('hound', -9, 275.5, 's4', 10)] },
  boss('smith', 'smith'),
  { id: 'temple-ambush', area: 'temple', foes: [foe('howler', -1.5, 299.5, 's5', 8), foe('howler', 9, 293.5, 's5', 8), foe('howler', 6, 303.5, 's5', 8)] },
  { id: 'temple-drums', area: 'temple', foes: [foe('drummer', 24, 317, 't1', 12), foe('lantern', 29, 315, 't1', 14), foe('lantern', 21, 320.5, 't1', 14)] },
  { id: 'temple-nook', area: 'temple', foes: [foe('archer', 33, 312, 't2', 6)] },
  { id: 'temple-archers', area: 'temple', foes: [foe('archer', 24.5, 328.5, 't2', 8), foe('archer', 19.6, 330, 't2', 8)] },
  boss('huntress', 'huntress'),
  boss('abbot', 'abbot'),
  { id: 'lake-oarsman', area: 'lake', foes: [foe('oarsman', -4.5, 417, 't4', 10)] },
  boss('belleater', 'belleater'),
];

const embers = (id: string, x: number, z: number, amount: number): PickupSpec => ({ id, kind: 'embers', amount, x, z });
const note = (id: string, x: number, z: number, title: string, text: string): PickupSpec => ({ id, kind: 'note', title, text, x, z });
const pickups: PickupSpec[] = [
  note('note-throne', -25, 44, 'Scratched into a bone throne', 'I was a king, or near enough. I waited here for the bell to call me to judgement. No bell, no judge. Ring me off this seat.'),
  embers('embers-throne', -23, 43, 60),
  embers('embers-font', 24, 82, 80),
  embers('embers-ledge', -32, 197, 100),
  { id: 'tool-lance', kind: 'tool', tool: 'lance', x: 12.5, z: 223.5 },
  note('note-ash', -33, 249, 'A singed page', 'We counted our penance by the bell: a thousand strokes, then rest. I lost count long ago, and no one can tell me I am done.'),
  embers('embers-ash', -30.5, 246, 120),
  embers('embers-stele', -10, 300.5, 120),
  { id: 'tool-thread', kind: 'tool', tool: 'thread', x: 36, z: 312.5 },
  embers('embers-court', 36, 308.5, 150),
  note('note-tomb', -13, 419.5, 'A scroll by the black gate', 'I kept the gate while the ringer kept the hours. Then came a thing that had never been given one, and it was hungry. Go armed.'),
];

// ---------------------------------------------------------------- queries

/** Signed distance to a piece's edge; negative inside. */
function edge(p: Piece, x: number, z: number): number {
  const dx = p.bx - p.ax, dz = p.bz - p.az;
  const l2 = dx * dx + dz * dz;
  const t = l2 ? Math.max(0, Math.min(1, ((x - p.ax) * dx + (z - p.az) * dz) / l2)) : 0;
  return Math.hypot(x - p.ax - dx * t, z - p.az - dz * t) - p.r;
}
function nearest(x: number, z: number): Piece {
  let best = pieces[0]!, d = Infinity;
  for (const p of pieces) {
    const e = edge(p, x, z);
    if (e < d) { d = e; best = p; }
  }
  return best;
}
/** Distance from the edge of the walkable ground, ignoring obstacles; negative on it. For the view. */
export function outside(x: number, z: number): number {
  let d = Infinity;
  for (const p of pieces) d = Math.min(d, edge(p, x, z));
  return d;
}

/** Height along a piece's ramp at the point nearest (x, z). */
export function rampHeight(p: Piece, x: number, z: number): number {
  const dx = p.bx - p.ax, dz = p.bz - p.az;
  const len = Math.hypot(dx, dz);
  if (!len) return p.ha;
  const along = ((x - p.ax) * dx + (z - p.az) * dz) / len;
  const k = Math.max(0, Math.min(1, (along - p.ma) / Math.max(1e-3, len - p.ma - p.mb)));
  return p.ha + (p.hb - p.ha) * k;
}
const height = (x: number, z: number): number => rampHeight(nearest(x, z), x, z);

/** Push (out) off one obstacle. */
function push(o: Obstacle, radius: number, out: { x: number; z: number }): void {
  const dx = out.x - o.x, dz = out.z - o.z;
  if (o.r) {
    const min = o.r + radius;
    const d = Math.hypot(dx, dz);
    if (d >= min) return;
    out.x = o.x + (d > 1e-6 ? (dx / d) * min : min);
    out.z = o.z + (d > 1e-6 ? (dz / d) * min : 0);
    return;
  }
  const s = Math.sin(o.yaw), c = Math.cos(o.yaw);
  let across = dx * c - dz * s, along = dx * s + dz * c;
  const w = o.hw + radius, d = o.hd + radius;
  if (Math.abs(across) >= w || Math.abs(along) >= d) return;
  if (w - Math.abs(across) < d - Math.abs(along)) across = across < 0 ? -w : w;
  else along = along < 0 ? -d : d;
  out.x = o.x + across * c + along * s;
  out.z = o.z - across * s + along * c;
}

const walls: ReadonlyMap<string, Obstacle> = new Map(gates.map((g) => [g.id, { x: g.x, z: g.z, r: 0, hw: g.width / 2, hd: 0.3, yaw: g.yaw, tall: true, dress: 'obelisk' }]));

function keepOn(radius: number, out: { x: number; z: number }): void {
  let best: Piece | null = null, d = Infinity;
  for (const p of pieces) {
    const e = edge(p, out.x, out.z) + Math.min(radius, p.r);
    if (e <= 0) return;
    if (e < d) { d = e; best = p; }
  }
  const p = best!;
  const dx = p.bx - p.ax, dz = p.bz - p.az;
  const l2 = dx * dx + dz * dz;
  const t = l2 ? Math.max(0, Math.min(1, ((out.x - p.ax) * dx + (out.z - p.az) * dz) / l2)) : 0;
  const cx = p.ax + dx * t, cz = p.az + dz * t;
  const len = Math.hypot(out.x - cx, out.z - cz) || 1;
  const reach = Math.max(0, p.r - radius);
  out.x = cx + ((out.x - cx) / len) * reach;
  out.z = cz + ((out.z - cz) / len) * reach;
}

/** Fraction of a→b before the first hit on `o` grown by `radius`; 1 if it misses. */
function hitAt(o: Obstacle, ax: number, az: number, bx: number, bz: number, radius: number): number {
  const dx = bx - ax, dz = bz - az;
  if (o.r) {
    const fx = ax - o.x, fz = az - o.z, r = o.r + radius;
    const a = dx * dx + dz * dz, b = fx * dx + fz * dz, c = fx * fx + fz * fz - r * r;
    if (c <= 0) return b < 0 ? 0 : 1;             // already touching: only stops going further in
    const disc2 = b * b - a * c;
    if (b >= 0 || disc2 < 0) return 1;
    const t = (-b - Math.sqrt(disc2)) / a;
    return t < 1 ? t : 1;
  }
  const s = Math.sin(o.yaw), c = Math.cos(o.yaw);
  const px = (ax - o.x) * c - (az - o.z) * s, pz = (ax - o.x) * s + (az - o.z) * c;
  const vx = dx * c - dz * s, vz = dx * s + dz * c;
  let enter = 0, leave = 1;
  for (const [p, v, h] of [[px, vx, o.hw + radius], [pz, vz, o.hd + radius]] as const) {
    if (Math.abs(v) < 1e-9) { if (Math.abs(p) >= h) return 1; continue; }
    const t0 = (-h - p) / v, t1 = (h - p) / v;
    enter = Math.max(enter, Math.min(t0, t1));
    leave = Math.min(leave, Math.max(t0, t1));
  }
  return enter < leave ? enter : 1;
}
const solid = obstacles.filter((o) => o.tall);
function clear(ax: number, az: number, bx: number, bz: number, radius: number): number {
  let t = 1;
  for (const o of solid) t = Math.min(t, hitAt(o, ax, az, bx, bz, radius));
  return t;
}

export const level: Level = {
  start: { x: 0, z: 1, yaw: 0 },
  shrines,
  encounters,
  pickups,
  gates,
  height,
  resolve(x, z, radius, shut, out) {
    out.x = x;
    out.z = z;
    for (let i = 0; i < 2; i++) {
      keepOn(radius, out);
      for (const o of obstacles) push(o, radius, out);
      if (shut.size) for (const id of shut) { const wall = walls.get(id); if (wall) push(wall, radius, out); }
    }
  },
  blocked: (ax, az, bx, bz) => clear(ax, az, bx, bz, 0) < 1,
  clear,
  area: (x, z) => nearest(x, z).area,
};

/** Where the last bell hangs, once there is something to ring. */
export const bell = { x: P.bell.x, z: P.bell.z + 2 };
round(bell.x, bell.z, 0.6, 'stele', false);

/** What the view builds from. */
export const layout: { pieces: readonly Piece[]; obstacles: readonly Obstacle[] } = { pieces, obstacles };
