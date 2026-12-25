/**
 * The rhythm every newer boss shares: a fixed rotation per phase so it can be learned, a truthful
 * warning before each blow, and a long recover after it, which is the player's turn.
 */
import type { Arena, Foe, FoeDef } from '../types';
import { aim, angleTo, dist, go, halt, set, toHero, turn, type Brain } from './brain';

export interface BossMove {
  /** Seconds. Keep windup >= 0.8, recover >= 1.2. */ windup: number; active: number; recover: number;
  /** Only starts when the hero is this close. */ reach?: number;
  /** Aim at the hero, then lock facing this many seconds before the blow and call `lock`. Unset = never turns. */ commit?: number;
  /** Wind-up begins. Warn here for anything that doesn't depend on aim. */ start?(foe: Foe, arena: Arena): void;
  /** Facing is final: draw the warning. `left` is the time until the blow. */ lock?(foe: Foe, arena: Arena, left: number): void;
  /** The blow itself. */ hit(foe: Foe, arena: Arena): void;
  /** Every frame of `active`. The boss stands still unless this moves it. Return true to end early. */
  during?(foe: Foe, arena: Arena, dt: number): boolean | void;
  /** Total blows in a row, by phase (1-based), each re-aimed after `gap` seconds of new wind-up. */ combo?: { count(phase: number): number; gap: number };
}

export interface BossPlan<M extends string> {
  def: FoeDef;
  /** Phase 1, 2 (below 66% health) and 3 (below 33%). */ rotation: [M[], M[], M[]];
  moves: Record<M, BossMove>;
  /** Stops walking in at this distance. */ hold?: number;
}

export function makeBoss<M extends string>({ def, rotation, moves, hold = 3.2 }: BossPlan<M>): Brain {
  const release = (foe: Foe, arena: Arena, name: M) => {
    set(foe, 'attack', name, moves[name].active);
    halt(foe);
    moves[name].hit(foe, arena);
    arena.emit({ type: 'foe-attack', at: { ...foe.at }, foe: foe.id, move: name });
  };
  const finish = (foe: Foe, arena: Arena, name: M) => {
    const move = moves[name];
    const left = (foe.mem.combo ?? 1) - 1;
    foe.mem.combo = left;
    if (left > 0 && move.combo) {
      set(foe, 'windup', name, move.combo.gap);
      move.start?.(foe, arena);
    } else {
      foe.mem.away = 0;
      set(foe, 'recover', name, move.recover * (foe.phase >= 3 ? 0.85 : 1));
    }
    halt(foe);
  };
  return (foe, arena, dt) => {
    foe.phase ||= 1;
    foe.mem.cd ??= 1.2;
    const want = foe.hp <= foe.maxHp * 0.33 ? 3 : foe.hp <= foe.maxHp * 0.66 ? 2 : 1;
    // Change between moves only, never yanking a telegraphed attack away.
    if (want > foe.phase && (foe.state === 'chase' || foe.state === 'recover')) {
      foe.phase = want;
      foe.mem.step = 0;
      halt(foe);
      set(foe, 'recover', 'roar', 1.6);
      arena.emit({ type: 'boss', what: 'phase', phase: want });
    }
    const name = foe.move as M;
    if (foe.state === 'windup') {
      const { commit, lock } = moves[name];
      if (commit === undefined) halt(foe);
      else if (aim(foe, arena, dt, Math.min(commit, foe.span), 3.5)) lock?.(foe, arena, foe.span - foe.time);
      if (foe.time >= foe.span) release(foe, arena, name);
    } else if (foe.state === 'attack') {
      halt(foe);
      if (moves[name].during?.(foe, arena, dt) || foe.time >= foe.span) finish(foe, arena, name);
    } else if (foe.state === 'recover') {
      halt(foe);
      if (foe.time < foe.span) return;
      foe.mem.cd = foe.phase >= 3 ? 0.2 : 0.5;
      set(foe, 'chase', foe.move);
    } else {
      const list = rotation[foe.phase - 1] ?? rotation[0];
      const next = list[(foe.mem.step ?? 0) % list.length]!;
      const d = dist(foe.at, arena.hero.at);
      if ((foe.mem.cd ?? 0) <= 0 && d < (moves[next].reach ?? Infinity)) {
        foe.mem.step = (foe.mem.step ?? 0) + 1;
        foe.mem.combo = moves[next].combo?.count(foe.phase) ?? 1;
        set(foe, 'windup', next, moves[next].windup * (foe.phase >= 3 ? 0.85 : 1));
        halt(foe);
        moves[next].start?.(foe, arena);
        return;
      }
      // Kited too long: skip to the next move rather than plodding after the hero.
      if ((foe.mem.cd ?? 0) <= -2.5) {
        foe.mem.step = (foe.mem.step ?? 0) + 1;
        foe.mem.cd = 0;
      }
      turn(foe, angleTo(foe.at, arena.hero.at), 3, dt);
      if (d > hold) go(foe, toHero(foe, arena), def.speed);
      else halt(foe);
    }
  };
}
