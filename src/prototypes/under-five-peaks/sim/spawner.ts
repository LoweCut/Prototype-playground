/** Who turns up, where and how often. Always out of sight, always somewhere they could have come from. */
import { W, type SmallFoe } from '../ids';
import type { Foe, State } from '../types';
import { ELITE, FOES, HAUNTS, type Haunt, type HauntKey } from '../data/foes';
import { HOME_CALM, SPAWN } from '../data/tune';
import { spawnFoe } from './foes';
import { footing, mind, rnd } from './ai/common';

/** The screen is about 17 tiles either way and 9.5 up; nothing may appear inside this. */
const NEAR_X = 18, NEAR_Y = 11, FAR_X = 32, FAR_Y = 19;

interface Clock {
  /** Until the next try. */ wait: number;
  /** The guaranteed first frog. */ frog: boolean;
  /** Red moon: still to come in this wave, and how many waves so far. */ left: number; waves: number; lull: number;
}
const clocks = new WeakMap<State, Clock>();

const surfaceBiome = (b: State['biome']): b is 'grove' | 'snow' | 'dunes' => b === 'grove' || b === 'snow' || b === 'dunes';
const surfaceAt = (s: State, x: number): number => s.world.surface[Math.max(0, Math.min(s.world.w - 1, Math.floor(x)))] ?? 0;
/** Brutes fill more of the cap, threads less. */
const bulk = (f: Foe): number => f.kind === 'spiderling' ? 0.4 : FOES[f.kind].weight === 2 ? 1.8 : 1;
const offScreen = (s: State, x: number, y: number): boolean => Math.abs(x - s.hero.x) > NEAR_X || Math.abs(y - s.hero.y) > NEAR_Y;

export function stepSpawner(s: State, dt: number): void {
  let c = clocks.get(s);
  if (!c) clocks.set(s, c = { wait: s.time < 60 ? 14 : 4, frog: s.time < 60 && s.tally.kills === 0, left: 0, waves: 0, lull: 3 });
  prune(s, dt);
  if (s.mode !== 'play' || s.boss !== null) { c.wait = Math.max(c.wait, 3); return; }

  const above = s.hero.y > surfaceAt(s, s.hero.x) - 9, red = s.redMoon && s.night && above;
  // The first frog brings the first hat, so it comes whatever else happens.
  if (c.frog && s.time > 6) {
    if (s.foes.some((f) => f.kind === 'frog') || s.tally.kills > 0) c.frog = false;
    else {
      const f = above ? place(s, 'frog', false, 24) : null;
      if (f) { c.frog = false; const m = mind(f); m.awake = 1; m.lost = -40; f.state = 'move'; m.cool = 1; }
    }
  }
  let load = 0;
  for (const f of s.foes) if (!f.boss && f.state !== 'dying' && !f.mind.summoned) load += bulk(f);
  if (red) return redMoon(s, c, load, dt);
  c.waves = 0; c.left = 0; c.lull = 3;

  c.wait -= dt;
  if (c.wait > 0) return;
  const here = s.world.biome(s.hero.x, s.hero.y), rate = SPAWN[surfaceBiome(here) ? (s.night ? 'night' : 'day') : here];
  let calm = 1;
  if (above) {
    let near = 0;
    for (const n of s.npcs) if (n.home && Math.abs(n.home.x - s.hero.x) < 36 && Math.abs(n.home.y - s.hero.y) < 20) near++;
    calm = near >= 2 ? HOME_CALM : near === 1 ? 0.65 : 1;
  }
  // A gentle first morning, and the last of it for whoever is badly hurt.
  const early = s.day <= 1 && !s.night && s.time < 150, cap = Math.max(1, Math.round((early ? 2 : rate.cap) * (calm < 0.5 ? 0.5 : 1)));
  c.wait = rate.every * rnd(s, 0.7, 1.3) / calm * (s.hero.health < s.hero.maxHealth * 0.3 ? 1.5 : 1);
  if (load >= cap) { c.wait = Math.min(c.wait, 2.5); return; }
  const key = (surfaceBiome(here) ? `${here}.${s.night ? 'night' : 'day'}` : here) as HauntKey, pick = choose(s, HAUNTS[key], load > 1.7);
  if (!pick) return;
  let got = false;
  for (let i = 0; i < (pick.pack ?? 1); i++) got = !!place(s, pick.kind, !pick.pack && s.time > 200 && s.random() < ELITE.chance * (1 + s.hero.stats.luck)) || got;
  if (!got) c.wait = 0.6;                      // no room there: try somewhere else soon
}

/** Waves with a breath between them, each a bit bigger; every third is led by somebody with a name. */
function redMoon(s: State, c: Clock, load: number, dt: number): void {
  c.wait -= dt;
  if (c.left <= 0) {
    c.lull -= load < 2 ? dt * 2 : dt;
    if (c.lull > 0) return;
    c.waves++; c.left = Math.min(9, 3 + c.waves); c.lull = 13; c.wait = 0;
  }
  if (c.wait > 0 || load >= SPAWN.red.cap) return;
  c.wait = SPAWN.red.every * rnd(s, 0.35, 0.65);
  const pick = choose(s, HAUNTS.red, false);
  const f = pick && place(s, pick.kind, c.waves % 3 === 0 && c.left === 1);
  if (f) { c.left--; mind(f).awake = 1; f.state = 'move'; mind(f).cool = 1; }
}

function choose(s: State, list: Haunt[], noBrutes: boolean): Haunt | null {
  let sum = 0;
  const many = (k: SmallFoe): number => { let n = 0; for (const f of s.foes) if (f.kind === k && f.state !== 'dying') n++; return n; };
  const ok = (h: Haunt): boolean => (h.from ?? 0) <= s.day && (h.most === undefined || many(h.kind) < h.most) && !(noBrutes && FOES[h.kind].weight === 2 && s.foes.some((f) => f.kind === h.kind));
  for (const h of list) if (ok(h)) sum += h.weight;
  let r = s.random() * sum;
  for (const h of list) if (ok(h) && (r -= h.weight) <= 0) return h;
  return null;
}

// Open tiles joined to the hero's, within this window round him. Worked out only when something is about to come.
const RW = 76, RH = 48, reached = new Uint8Array(RW * RH), queue = new Int16Array(RW * RH);
let rx = 0, ry = 0;
function flood(s: State): void {
  const w = s.world;
  rx = Math.floor(s.hero.x) - RW / 2; ry = Math.floor(s.hero.y) - RH / 2;
  reached.fill(0);
  let head = 0, tail = 0;
  const add = (x: number, y: number): void => {
    if (x < 0 || y < 0 || x >= RW || y >= RH) return;
    const i = y * RW + x;
    if (reached[i] || w.solid(rx + x, ry + y)) return;
    reached[i] = 1; queue[tail++] = i;
  };
  add(RW / 2, RH / 2 + 1);
  while (head < tail) { const i = queue[head++]!, x = i % RW, y = (i - x) / RW; add(x + 1, y); add(x - 1, y); add(x, y + 1); add(x, y - 1); }
}
const joined = (x: number, y: number): boolean => { const cx = Math.floor(x) - rx, cy = Math.floor(y) - ry; return cx >= 0 && cy >= 0 && cx < RW && cy < RH && reached[cy * RW + cx] === 1; };

/** Finds a spot for one and puts it there. `within` keeps it closer, for the first frog. */
function place(s: State, kind: SmallFoe, elite: boolean, within = FAR_X): Foe | null {
  const w = s.world, hero = s.hero, size = elite ? ELITE.size : 1, bw = FOES[kind].w * size, bh = FOES[kind].h * size;
  const topside = hero.y > surfaceAt(s, hero.x) - 9, flies = kind === 'crow' || kind === 'bat' || kind === 'moth' || kind === 'lantern';
  if (!topside) flood(s);
  for (let i = 0; i < 26; i++) {
    const side = s.random() < 0.5 ? -1 : 1;
    let x: number, y: number;
    if (topside) {
      x = hero.x + side * rnd(s, NEAR_X + 1, within);
      if (x < 4 || x > w.w - 4) x = hero.x - side * rnd(s, NEAR_X + 1, within);
      y = Math.min(w.h - 8, surfaceAt(s, x) + 8);
      while (y > 6 && !footing(s, Math.floor(x), y - 1)) y--;
      if (Math.abs(y - surfaceAt(s, x)) > 9) continue;          // fell down a shaft
      if (flies) y += rnd(s, 3, 6);
    } else {
      const a = s.random() * Math.PI * 2;
      x = hero.x + Math.cos(a) * rnd(s, NEAR_X, FAR_X); y = Math.floor(hero.y + Math.sin(a) * rnd(s, NEAR_Y, FAR_Y));
      if (kind === 'worm') {
        x = hero.x + side * rnd(s, NEAR_X, 26); y = Math.floor(hero.y - rnd(s, 2, 8));
        if (!offScreen(s, x, y) || !w.inside(Math.floor(x), y) || !w.solid(Math.floor(x), y) || !w.solid(Math.floor(x), y + 2)) continue;
        const f = spawnFoe(s, kind, x, y, { elite }); f.mind.roam = 1; return f;
      }
      if (w.solid(Math.floor(x), y)) continue;
      if (kind === 'bat' || kind === 'spider') {
        let up = 0; while (up < 12 && !w.solid(Math.floor(x), y + 1)) { y++; up++; }
        if (up >= 12) continue;
        y = y + 1 - bh - 0.02;
      } else if (!flies) {
        let down = 0; while (down < 14 && !footing(s, Math.floor(x), y - 1)) { y--; down++; }
        if (down >= 14) continue;
      }
    }
    x = Math.floor(x) + 0.5;
    if (!offScreen(s, x, y) || !roomFor(s, x, y, bw, bh)) continue;
    // Not onto the wrong layer: an ox belongs with the oxen.
    if (!topside && kind !== 'bat' && w.biome(x, y) !== w.biome(hero.x, hero.y)) continue;
    // Somewhere with a way through, if there is such a place.
    if (!topside && kind !== 'lantern' && i < 20 && !joined(x, y + 0.5)) continue;
    const f = spawnFoe(s, kind, x, y, { elite });
    f.mind.roam = 1;
    if (kind === 'spider') { f.mind.nx = 0; f.mind.ny = -1; f.angle = Math.PI; }
    return f;
  }
  return null;
}
/** Free of rock and liquid, and not in anyone's house. */
function roomFor(s: State, x: number, y: number, bw: number, bh: number): boolean {
  const w = s.world, x0 = Math.floor(x - bw / 2), x1 = Math.floor(x + bw / 2 - 0.01), y0 = Math.floor(y + 0.01), y1 = Math.floor(y + bh - 0.01);
  for (let ty = y0; ty <= y1; ty++) for (let tx = x0; tx <= x1; tx++) {
    if (!w.inside(tx, ty) || w.solid(tx, ty) || w.wall(tx, ty) >= W.planks || w.liquid[ty * w.w + tx]! > 0) return false;
  }
  return true;
}

/** Lets go of whoever is far behind or has lost interest out of sight. */
function prune(s: State, dt: number): void {
  const hero = s.hero, foes = s.foes;
  for (let i = foes.length - 1; i >= 0; i--) {
    const f = foes[i]!;
    if (f.boss || f.state === 'dying') continue;
    const m = mind(f), dx = Math.abs(f.x - hero.x), dy = Math.abs(f.y - hero.y);
    if (dx > 62 || dy > 45) { foes.splice(i, 1); continue; }
    if (dx < NEAR_X && dy < NEAR_Y) { m.away = 0; continue; }
    // Elites wait about a while longer: they're worth going back for.
    const late = !s.night && f.y > surfaceAt(s, f.x) - 9 && (f.kind === 'wolf' || f.kind === 'lantern') ? 6 : 1;
    m.away += dt * (m.awake ? 0.6 : 1) * (f.elite ? 0.35 : 1) * late;
    if (m.away > 22) foes.splice(i, 1);
  }
}
