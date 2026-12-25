/** Extra attacks a creature picks up from the place it lives in, mixed in with its usual ones. */
import type { Arena, Foe } from '../types';
import type { BossMove } from './bosskit';
import { aim, halt, inSight, rest, set, type Brain } from './brain';

/** Creatures met in more than one place. */
export type CommonId = 'ashlouse' | 'thimbler' | 'dustmoth' | 'matchmite' | 'crockback' | 'tallowgrub' | 'bobbin' | 'staghorn';

/** Same parts and rules as a boss's move, minus combos. */
export interface Twist extends Omit<BossMove, 'reach' | 'combo'> {
  /** Unique among the creature's moves; models can pose by it. */ name: string;
  /** Distance to the hero it starts from. */ near?: number; far: number;
  /** Chance that its next attack is this one. Keep a creature's total under about 0.6, so the usual ones stay familiar. */ odds: number;
  /** Seconds after recovering before it may attack again. */ rest?: number;
}
export type Habits = Partial<Record<CommonId, Twist[]>>;

const PATIENCE = 2.5; // seconds spent getting into place before settling for a usual attack

/** The usual brain, with these moves dealt in. `foe.mem.y` (height) and `foe.mem.yaw` (spin) are drawn during them. */
export const vary = (usual: Brain, twists: Twist[], bomb = false): Brain => (foe, arena, dt) => {
  if (!twists.length) return usual(foe, arena, dt);
  const m = foe.mem;
  const now = foe.state === 'chase' ? undefined : twists.find((t) => t.name === foe.move);
  if (now) return perform(foe, arena, dt, now);
  if (foe.state === 'chase') {
    m.cd ??= 0.5 + arena.random();
    if ((bomb || m.token === 1) && m.cd <= 0) {
      const d = Math.hypot(foe.at.x - arena.hero.at.x, foe.at.z - arena.hero.at.z);
      // Dealt when it's ready to attack, from the ones it isn't already too close for.
      if (!m.plan) {
        let roll = arena.random();
        m.plan = 1 + twists.findIndex((t) => d >= (t.near ?? 0) && (roll -= t.odds) < 0) || -1;
        m.wait = 0;
      }
      const next = m.plan > 0 ? twists[m.plan - 1] : undefined;
      if (next && d >= (next.near ?? 0) && d <= next.far && inSight(foe, arena)) {
        m.plan = 0;
        m.y = m.yaw = 0;
        set(foe, 'windup', next.name, next.windup);
        halt(foe);
        next.start?.(foe, arena);
        return;
      }
      if ((m.wait = (m.wait ?? 0) + dt) > PATIENCE) m.plan = -1;
    }
    usual(foe, arena, dt);
    if ((foe.state as string) !== 'chase') m.plan = 0;
    return;
  }
  usual(foe, arena, dt);
};

function perform(foe: Foe, arena: Arena, dt: number, move: Twist): void {
  if (foe.state === 'windup') {
    if (move.commit === undefined) halt(foe);
    else if (aim(foe, arena, dt, Math.min(move.commit, foe.span), 6)) move.lock?.(foe, arena, foe.span - foe.time);
    if (foe.time < foe.span) return;
    set(foe, 'attack', move.name, move.active);
    halt(foe);
    move.hit(foe, arena);
    arena.emit({ type: 'foe-attack', at: { ...foe.at }, foe: foe.id, move: move.name });
  } else if (foe.state === 'attack') {
    halt(foe);
    if (!move.during?.(foe, arena, dt) && foe.time < foe.span) return;
    halt(foe);
    foe.mem.away = foe.mem.y = foe.mem.yaw = 0;
    set(foe, 'recover', move.name, move.recover);
  } else rest(foe, move.rest ?? 1);
}
