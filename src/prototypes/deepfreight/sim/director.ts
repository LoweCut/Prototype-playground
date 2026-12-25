/** Who comes, when and where. Spends credits earned on the run clock, in waves with quiet between them. */
import type { EliteId, EnemyKind, StageId } from '../types';
import { pick, range, type Sim } from './state';
import { combat, dissolve, distTo, isOpen, sheltered, type Mob } from './combat';
import { KIND, spawn } from './enemies';

export interface Director {
  credits: number;
  /** Clock seconds of quiet left. */
  rest: number;
  /** What the next wave costs; 0 until it's planned. */
  goal: number;
  queue: { kind: EnemyKind; elite: EliteId | null }[];
  /** Seconds until the next of the queue surfaces. */
  gap: number;
  /** Gentle arrivals so far, in the first minute. */
  gentle: number;
  /** The last day the trawler came. */
  trawler: number;
  lies: number;
}
export const newDirector = (): Director => ({ credits: 0, rest: 6, goal: 0, queue: [], gap: 0, gentle: 0, trawler: -1, lies: 4 });

const ROSTER: Record<StageId, readonly EnemyKind[]> = {
  shallows: ['lampwisp', 'lampwisp', 'buoyling', 'bellmaw'],
  stacks: ['lampwisp', 'buoyling', 'bellmaw', 'stitcher', 'stitcher', 'slatejaw', 'hullmite'],
  kiln: ['lampwisp', 'bellmaw', 'stitcher', 'hullmite', 'tarpot', 'tarpot', 'slatejaw'],
  return: ['hush'],
  quiet: ['hush', 'hush', 'lampwisp', 'stitcher', 'hullmite', 'tarpot', 'slatejaw', 'bellmaw'],
};
const ELITES: readonly EliteId[] = ['kindled', 'rimed', 'charged'];
const CAP = 18;
const GENTLE_AT = [18, 40];

export function stepDirector(sim: Sim, dt: number): void {
  const st = combat(sim), q = st.director;
  if (sim.stage.id === 'return') return;
  if (sim.ring.phase === 'open') {
    if (!st.ringOpen) for (const m of [...sim.enemies] as Mob[]) if (!m.boss && m.state !== 'dying') dissolve(sim, m);
    st.ringOpen = true;
    return;
  }
  for (const m of [...sim.enemies] as Mob[]) if (m.kind === 'trawler' && !m.phantom && sim.phase !== 'night' && sim.phase !== 'dusk') dissolve(sim, m);
  const alive = sim.enemies.length, charging = sim.ring.phase === 'charging';

  if (sim.clock < 60 && !charging) {
    if (q.gentle < GENTLE_AT.length && sim.clock > GENTLE_AT[q.gentle]! && !sheltered(sim)) {
      place(sim, q.gentle ? pick(sim, ['lampwisp', 'buoyling'] as const) : 'lampwisp', null, false);
      q.gentle++;
    }
    return;
  }
  lies(sim, dt);

  const c = sim.threat, hour = { night: 1.5, dusk: 1, dawn: 0.75, day: 0.55 }[sim.phase];
  q.credits += 0.75 * (1 + 0.4 * c) * (1 + 0.25 * (c - 1)) * (charging ? 0.45 : hour) * sim.clockDt;
  if (sim.phase === 'night' && sim.dread >= 50 && q.trawler !== sim.day && !charging) {
    q.trawler = sim.day;
    place(sim, 'trawler', null, false);
  }

  if (q.queue.length) {
    q.gap -= dt;
    if (q.gap > 0 || alive >= (charging ? 8 : CAP)) return;
    const next = q.queue.shift()!;
    place(sim, next.kind, next.elite, false);
    q.gap = range(sim, 0.5, 1.6);
    if (!q.queue.length) q.rest = charging ? range(sim, 3, 6) : range(sim, 8, 15);
    return;
  }
  q.rest -= sim.clockDt;
  if (!q.goal) q.goal = range(sim, 12, 24) * (0.7 + 0.3 * c) * (charging ? 0.6 : 1);
  // A bank kept through a long quiet mustn't all come at once.
  q.credits = Math.min(q.credits, q.goal * 1.6);
  if (q.rest > 0 || q.credits < q.goal || sheltered(sim)) return;

  // One or two kinds a wave, so it reads as something rather than noise.
  const roster = ROSTER[sim.stage.id], kinds = [pick(sim, roster), pick(sim, roster)];
  const odds = c < 2 ? 0 : Math.min(0.6, 0.12 + 0.13 * (c - 2));
  for (let i = 0; i < 12 && q.queue.length < 9; i++) {
    const kind = pick(sim, kinds), cost = KIND[kind].cost, dear = cost * 3.2;
    if (sim.rng() < odds && dear <= q.credits) { q.queue.push({ kind, elite: pick(sim, ELITES) }); q.credits -= dear; }
    else if (cost <= q.credits) { q.queue.push({ kind, elite: null }); q.credits -= cost; }
  }
  q.goal = 0;
}

/** Dread's inventions. They cost nothing and do nothing. */
function lies(sim: Sim, dt: number): void {
  const q = combat(sim).director, band = Math.floor(sim.dread / 25);
  if (band < 1) return;
  q.lies -= dt;
  if (q.lies > 0) return;
  q.lies = range(sim, 5, 9) / Math.min(3, band);
  const seen = (sim.enemies as Mob[]).filter((m) => m.phantom).length;
  if (seen >= 2 + 2 * band || sim.enemies.length >= CAP || sheltered(sim)) return;
  place(sim, band > 1 && sim.rng() < 0.12 ? 'trawler' : pick(sim, ROSTER[sim.stage.id]), null, true);
}

/** Surfaces 28-45 m off in open water, more often than not somewhere ahead or to the side. */
function place(sim: Sim, kind: EnemyKind, elite: EliteId | null, phantom: boolean): void {
  const { boat, world } = sim, charging = sim.ring.phase === 'charging';
  const dock = sim.pois.find((p) => p.kind === 'dock');
  for (let i = 0; i < 20; i++) {
    const a = boat.heading + (sim.rng() < 0.65 ? range(sim, -1.4, 1.4) : range(sim, 1.4, 4.9)), far = charging ? range(sim, 24, 34) : range(sim, 28, 45);
    const x = boat.x + Math.sin(a) * far, z = boat.z + Math.cos(a) * far;
    if (!isOpen(world, x, z, KIND[kind].r + 1.5) || (dock && distTo(dock, x, z) < 18)) continue;
    spawn(sim, kind, x, z, { elite, phantom });
    return;
  }
}
