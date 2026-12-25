/** Reeling. It runs by itself; good presses hurry it along and bad ones cost a moment. */
import { FISH } from '../data/fish';
import type { Minigame, MinigameKind, Poi, Spot } from '../types';
import type { Catch } from './hold';
import { emit, range, type Derived, type Sim } from './state';

const GOOD = 0.14, GOLD = 0.28, MISS = 0.06, STUN = 0.35;
/** A wreck reels like a fish of this many seconds. */
const WRECK_REEL = 8;
const RING_TURN = 0.45, SWING = 2.7, FALL = 0.62, PICK_TURN = 0.3;

/** What's on the line. */
export interface Line {
  spot: Spot | null; wreck: Poi | null;
  stun: number;
  gold: number;
  /** Pendulum: where in its swing. */
  swing: number;
  /** Catcher: seconds to the next bead. */
  next: number;
  /** Seconds of hard steering, which cuts the line. */
  pull: number;
}

const goldOdds = (sim: Sim) => sim.rng() < 0.12;
const apart = (a: number, b: number) => Math.abs(((a - b + 1.5) % 1) - 0.5);

export function cast(sim: Sim, target: { spot: Spot } | { wreck: Poi }): Line {
  const spot = 'spot' in target ? target.spot : null, wreck = 'wreck' in target ? target.wreck : null;
  const kind: MinigameKind = spot ? FISH[spot.fish].game : 'dredge';
  const game: Minigame = { kind, fish: spot?.fish ?? null, aberrant: !!spot?.aberrant, progress: 0, needle: 0, zones: [], balls: [], lane: 0, streak: 0, sinceHit: 99, sinceMiss: 99 };
  sim.minigame = game;
  const { x, z } = (spot ?? wreck)!;
  emit(sim, { type: 'cast', x, z });
  if (kind === 'ring') {
    const n = sim.rng() < 0.5 ? 2 : 3;
    for (let i = 0; i < n; i++) game.zones.push(ringZone(sim, game, 0.35));
  } else if (kind === 'pendulum') {
    const n = sim.rng() < 0.6 ? 2 : 3, trophy = goldOdds(sim) ? Math.floor(sim.rng() * n) : -1;
    for (let i = 0; i < n; i++) game.zones.push({ at: (i + range(sim, 0.35, 0.65)) / n, size: i === trophy ? 0.09 : 0.15, gold: i === trophy, lane: 0, hit: false });
  } else if (kind === 'dredge') {
    // Gaps alternate lanes more often than not, and are far enough apart to switch between.
    for (let i = 0; i < 5; i++) game.zones.push({ at: 0.18 + i * 0.16, size: 0.07, gold: false, lane: sim.rng() < 0.75 ? i % 2 : 1 - (i % 2), hit: false });
  }
  return { spot, wreck, stun: 0, gold: 0, swing: 0, next: 0, pull: 0 };
}

/** A new zone some way ahead of the needle, clear of the others. */
function ringZone(sim: Sim, game: Minigame, ahead: number): Minigame['zones'][number] {
  let at = 0;
  for (let i = 0; i < 20; i++) {
    at = (game.needle + range(sim, ahead, 0.95)) % 1;
    if (game.zones.every((z) => z.hit || apart(z.at, at) > 0.18)) break;
  }
  const gold = goldOdds(sim);
  return { at, size: gold ? 0.075 : 0.13, gold, lane: 0, hit: false };
}

const speed = (sim: Sim, game: Minigame) => (1 + 0.08 * sim.world.index) * (game.aberrant ? 1.12 : 1);

/** True once it's in. */
export function stepLine(sim: Sim, d: Derived, line: Line, dt: number): boolean {
  const game = sim.minigame!, pace = speed(sim, game) * dt;
  game.sinceHit = Math.min(99, game.sinceHit + dt);
  game.sinceMiss = Math.min(99, game.sinceMiss + dt);
  line.stun = Math.max(0, line.stun - dt);
  if (!line.stun) game.progress += (dt * d.reel) / (game.fish ? FISH[game.fish].reel : WRECK_REEL);

  if (game.kind === 'ring') game.needle = (game.needle + RING_TURN * pace) % 1;
  else if (game.kind === 'pendulum') {
    const before = line.swing;
    line.swing += SWING * pace;
    game.needle = 0.5 - 0.5 * Math.cos(line.swing);
    if (Math.floor(line.swing / Math.PI) !== Math.floor(before / Math.PI)) for (const z of game.zones) z.hit = false;
  } else if (game.kind === 'catcher') {
    for (const b of game.balls) b.at += FALL * pace;
    game.balls = game.balls.filter((b) => b.at < 1.12);
    if ((line.next -= pace) <= 0) {
      game.balls.push({ id: sim.nextId++, at: 0, gold: goldOdds(sim) });
      line.next = range(sim, 0.42, 0.85);
    }
  } else {
    const before = game.needle;
    game.needle += PICK_TURN * pace;
    for (const z of game.zones) {
      const start = z.at - z.size / 2, end = z.at + z.size / 2;
      if (!z.hit && z.lane === game.lane && game.needle > start && game.needle < end) {
        z.hit = true;
        miss(sim, game, line);
      }
      if (before < end && game.needle >= end && !z.hit) good(sim, game, line, false, 0.07);
    }
    if (game.needle >= 1) {
      game.needle -= 1;
      for (const z of game.zones) { z.hit = false; if (sim.rng() < 0.4) z.lane = 1 - z.lane; }
    }
  }
  game.progress = Math.min(1, Math.max(0, game.progress));
  return game.progress >= 1;
}

export function press(sim: Sim, line: Line): void {
  const game = sim.minigame!;
  if (game.kind === 'dredge') {
    game.lane = game.lane ? 0 : 1;
    return;
  }
  // A double tap right after a hit isn't a mistake.
  if (line.stun || game.sinceHit < 0.12) return;
  if (game.kind === 'catcher') {
    const bead = game.balls.filter((b) => Math.abs(b.at - 1) < 0.085).sort((a, b) => Math.abs(a.at - 1) - Math.abs(b.at - 1))[0];
    if (!bead) return miss(sim, game, line);
    game.balls = game.balls.filter((b) => b !== bead);
    return good(sim, game, line, bead.gold);
  }
  const ring = game.kind === 'ring', off = (at: number) => (ring ? apart(at, game.needle) : Math.abs(at - game.needle));
  const zone = game.zones.find((z) => off(z.at) < z.size / 2 + 0.015);
  if (!zone) return miss(sim, game, line);
  if (zone.hit) return;
  zone.hit = true;
  good(sim, game, line, zone.gold);
  if (ring) game.zones[game.zones.indexOf(zone)] = ringZone(sim, game, 0.3);
}

function good(sim: Sim, game: Minigame, line: Line, gold: boolean, amount = gold ? GOLD : GOOD): void {
  game.progress += amount;
  game.streak++;
  game.sinceHit = 0;
  if (gold) line.gold++;
  emit(sim, { type: 'reel', good: true, gold, streak: game.streak });
}
function miss(sim: Sim, game: Minigame, line: Line): void {
  game.progress = Math.max(0, game.progress - MISS);
  game.streak = 0;
  game.sinceMiss = 0;
  line.stun = STUN;
  emit(sim, { type: 'reel', good: false, gold: false, streak: 0 });
}

/** The fish on the line, as something to stow. Each golden hit makes it a bit more of a trophy. */
export const landed = (sim: Sim, line: Line): Catch => ({
  id: sim.nextId++, kind: 'fish', fish: line.spot!.fish, aberrant: line.spot!.aberrant, fresh: 1,
  trophy: 1 + 0.15 * Math.min(3, line.gold), shape: FISH[line.spot!.fish].shape, rot: 0, x: 0, y: 0,
});
