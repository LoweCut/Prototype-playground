/** What the hero's code remembers between steps and nobody else needs: timers, buffers, counters. Never saved. */
import type { CurioId, RelicId, SetId } from '../ids';
import type { Hero, State } from '../types';

export interface Mind {
  coyote: number; jumpBuffer: number; strikeBuffer: number; dodgeBuffer: number; sipBuffer: number; heavyBuffer: number;
  /** Still rising from a jump that can be cut short. */ rising: boolean;
  /** Which light strike comes next, and how long the chain stays alive. */ combo: number; comboLeft: number;
  /** Foes already struck by this swing; things too (negative ids). */ struck: Set<number>;
  points: number; charged: boolean; blown: boolean;
  /** Safe seconds left in the dodge; whether this dodge has already been called perfect. */ safe: number; perfect: boolean; dodgeDir: number;
  staminaWait: number; sinceHurt: number;
  /** Mantis set: hits land as criticals until this runs out. */ sure: number;
  glaze: number; death: number;                   // seconds until the glaze, and the last-breath relic, are back
  fifth: number; third: number;                   // hit counters for the sand and thunder weapons
  /** Two foes on one silk thread, and the zone that draws it. */ tether: [number, number] | null; tetherLeft: number; tetherZone: number; lastHit: number;
  poison: Map<number, { left: number; tick: number }>;
  digWait: number; digPose: number; placeWait: number;
  walked: number; wallLock: number; climbing: 0 | 1 | -1; dropping: number;
  /** Door opened by walking into it, to shut behind us. */ autoDoor: number;
  slams: { wait: number; x: number; y: number; r: number; damage: number }[];
  lavaWait: number; ailment: number; sipped: boolean;
  rollHit: Map<number, number>;
  /** The dig shortcut: whether it was down, and the hand to give back on letting go (null: nothing to give back). */ digWas: boolean; lent: number | null;
  /** Whether a pick was in hand, and whether a strike held over from it has to be let go first. */ wielded: boolean; strikeLock: boolean;
  /** When a pick blow may next hurt each foe. */ picked: Map<number, number>;
}
const minds = new WeakMap<Hero, Mind>();
const fresh = (): Mind => ({
  coyote: 0, jumpBuffer: 0, strikeBuffer: 0, dodgeBuffer: 0, sipBuffer: 0, heavyBuffer: 0, rising: false, combo: 0, comboLeft: 0,
  struck: new Set(), points: 0, charged: false, blown: false, safe: 0, perfect: false, dodgeDir: 1,
  staminaWait: 0, sinceHurt: 99, sure: 0, glaze: 0, death: 0, fifth: 0, third: 0, tether: null, tetherLeft: 0, tetherZone: 0, lastHit: 0,
  poison: new Map(), digWait: 0, digPose: 0, placeWait: 0, walked: 0, wallLock: 0, climbing: 0, dropping: 0, autoDoor: 0,
  slams: [], lavaWait: 0, ailment: 0, sipped: false, rollHit: new Map(),
  digWas: false, lent: null, wielded: false, strikeLock: false, picked: new Map(),
});
export function mind(h: Hero): Mind { let m = minds.get(h); if (!m) minds.set(h, (m = fresh())); return m; }
export function forget(h: Hero): void { minds.delete(h); }

export const wears = (s: State, set: SetId, pieces: 2 | 3): boolean => (s.hero.sets[set] ?? 0) >= pieces;
export const owns = (s: State, relic: RelicId): boolean => s.hero.relics.includes(relic);
export function curio(s: State, id: CurioId): boolean { for (const c of s.bag.curios) if (c?.id === id) return true; return false; }

/** Where blows start from, above the feet. */
export const SHOULDER = 1.55;
export const TAU = Math.PI * 2;
export const turn = (a: number): number => { a %= TAU; return a > Math.PI ? a - TAU : a < -Math.PI ? a + TAU : a; };
export const clamp = (v: number, a: number, b: number): number => (v < a ? a : v > b ? b : v);
export const approach = (v: number, to: number, by: number): number => (v < to ? Math.min(to, v + by) : Math.max(to, v - by));

const told = new WeakMap<State, { why: string; at: number }>();
/** Says no once, not sixty times a second. */
export function deny(s: State, why: string): void {
  const last = told.get(s);
  if (last && last.why === why && s.time - last.at < 1.5 && s.time >= last.at) return;
  told.set(s, { why, at: s.time });
  s.events.push({ type: 'denied', why });
}
export function gainFocus(s: State, by: number): void {
  const h = s.hero, before = Math.floor(h.focus);
  h.focus = Math.min(3, h.focus + by * (1 + h.stats.focus));
  if (Math.abs(h.focus - Math.round(h.focus)) < 1e-6) h.focus = Math.round(h.focus);   // thirds add up to 0.999…
  if (Math.floor(h.focus) > before) s.events.push({ type: 'focus', points: Math.floor(h.focus) });
}
export function heal(s: State, amount: number): void {
  const h = s.hero, got = Math.min(h.maxHealth - h.health, amount);
  if (got <= 0 || h.state === 'dead') return;
  h.health += got;
  if (got >= 1) s.events.push({ type: 'heal', x: h.x, y: h.y + h.h * 0.7, amount: Math.round(got) });
}
/** Is a w × h box standing at (x, y) clear of rock? */
export function fits(s: State, x: number, y: number, w: number, h: number): boolean {
  const e = 0.02;
  for (let ty = Math.floor(y + e); ty <= Math.floor(y + h - e); ty++) for (let tx = Math.floor(x - w / 2 + e); tx <= Math.floor(x + w / 2 - e); tx++) if (s.world.solid(tx, ty)) return false;
  return true;
}
