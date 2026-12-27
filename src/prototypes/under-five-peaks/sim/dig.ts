/** Breaking and placing: tiles, back walls, and the things that stand on them. */
import { DIG, MOVE } from '../data/tune';
import { ITEMS } from '../data/items';
import { LIQUID, T, W, type ThingKind, type TileId } from '../ids';
import type { Stack, State, Thing, Vec } from '../types';
import { lookPick } from './bag';
import { SIZE } from './grid';
import { thingDrop, tileDrop, spill, wallDrop } from './loot';
import { deny, mind, SHOULDER, wears } from './mind';

/** In blows of the first pick; better picks count for more. Worldgen uses the same numbers. */
export const THING_HP: Record<ThingKind, number> = {
  tree: 4, bamboo: 2, deadtree: 3, pot: 1, chest: 3, peach: 3, torch: 1, lantern: 1, brazier: 2, workbench: 2, kiln: 3, anvil: 3, loom: 2, still: 2,
  table: 2, chair: 1, bed: 2, door: 2, banner: 1, statue: 3, bell: 5, shrine: 9999, altar: 9999, cocoon: 3, geode: 5,
};
const ORE: Partial<Record<number, 'bronzebar' | 'sunbar' | 'jadebar' | 'emberbar'>> = { [T.bronze]: 'bronzebar', [T.sunore]: 'sunbar', [T.jade]: 'jadebar', [T.ember]: 'emberbar' };
const isOre = (t: number): boolean => ORE[t] !== undefined;
/** Things that keep the ground under them whole. */
const ANCHORED = new Set<ThingKind>(['shrine', 'altar', 'chest']);
const HANGS = new Set<ThingKind>(['lantern', 'banner']);
/** Home's own furniture stays put: the shrine, the altars, and the bell hung beside the shrine (a made bell elsewhere is fair game). */
export const fixed = (s: State, t: Thing): boolean => t.kind === 'shrine' || t.kind === 'altar'
  || (t.kind === 'bell' && !!s.world.marks.shrine && t.y === s.world.marks.shrine.y && Math.abs(t.x - s.world.marks.shrine.x - 10.5) < 1);

export const digTime = (tile: number, tier: number): number => DIG[tile]?.[tier] ?? Infinity;
export const reachOf = (s: State): number => MOVE.reach + (wears(s, 'porter', 2) ? 2 : 0);
/** From the shoulder to the nearest point of a tile. */
export function tileDistance(s: State, x: number, y: number): number {
  const h = s.hero, sx = h.x, sy = h.y + SHOULDER;
  return Math.hypot(Math.max(x - sx, 0, sx - x - 1), Math.max(y - sy, 0, sy - y - 1));
}

// ---------------------------------------------------------------- breaking
const guarded = (s: State, x: number, y: number): boolean => {
  const over = s.world.thing(x, y + 1);
  return over !== null && over.y === y + 1 && (ANCHORED.has(over.kind) || fixed(s, over));
};
/** Can this tile be broken at all, with this pick? */
export function canDig(s: State, x: number, y: number, tier: number): 'yes' | 'tough' | 'no' {
  const t = s.world.tile(x, y);
  if (t === T.air || !s.world.inside(x, y) || t === T.bedrock || guarded(s, x, y)) return 'no';
  return digTime(t, tier) < Infinity ? 'yes' : 'tough';
}
/**
 * Work on a tile for some seconds. Cracks stay where they're left. True if it broke.
 * Nine tenths counts as done, so a tile that needs 0.22 s goes in one blow of 0.2.
 */
export function digTile(s: State, x: number, y: number, by: 'hero' | 'double' | 'blast', seconds: number, tier: number): boolean {
  const w = s.world, t = w.tile(x, y) as TileId, can = canDig(s, x, y, tier);
  if (can !== 'yes') {
    if (by === 'hero' && t !== T.air) {
      s.events.push({ type: 'chip', x: x + 0.5, y: y + 0.5, tile: t, left: 1, tough: true });
      deny(s, guarded(s, x, y) ? 'Something is standing on that' : t === T.bedrock ? "That's the bottom of the world" : 'Too hard for this pick');
    }
    return false;
  }
  const i = y * w.w + x, done = (w.cracks.get(i) ?? 0) + seconds / digTime(t, tier);
  if (done < 0.9) {
    w.cracks.set(i, done); w.touch(i);
    s.events.push({ type: 'chip', x: x + 0.5, y: y + 0.5, tile: t, left: 1 - done, tough: false });
    return false;
  }
  w.setTile(x, y, T.air);
  s.events.push({ type: 'break', x: x + 0.5, y: y + 0.5, tile: t });
  s.tally.dug++;
  const bar = ORE[t];
  if (bar && s.bag.weapon.id === 'kilnpoker') spill(s, { id: bar, n: 1 }, x + 0.5, y + 0.5);
  else tileDrop(s, t, x, y);
  // whatever stood on it, hung from it or was pinned to it comes down
  for (const [dx, dy] of [[0, 1], [0, -1], [1, 0], [-1, 0]] as const) {
    const thing = w.thing(x + dx, y + dy);
    if (thing && !stands(s, thing)) breakThing(s, thing);
  }
  return true;
}
export function digWall(s: State, x: number, y: number): boolean {
  const wall = s.world.wall(x, y);
  if (wall === W.none) return false;
  s.world.setWall(x, y, W.none);
  s.events.push({ type: 'wallbreak', x: x + 0.5, y: y + 0.5, wall });
  wallDrop(s, wall, x, y);
  const pinned = s.world.thing(x, y);
  if (pinned && !stands(s, pinned)) breakThing(s, pinned);
  return true;
}
function floorUnder(s: State, x: number, y: number, w: number): boolean {
  for (let i = 0; i < w; i++) if (!s.world.solid(x + i, y - 1) && !s.world.platform(x + i, y - 1)) return false;
  return true;
}
/** Is a thing of this kind held up at this spot? */
export function held(s: State, kind: ThingKind, x: number, y: number, w: number, h: number): boolean {
  const g = s.world;
  if (kind === 'torch') return g.solid(x, y - 1) || g.platform(x, y - 1) || g.solid(x - 1, y) || g.solid(x + 1, y) || g.wall(x, y) !== W.none;
  if (HANGS.has(kind)) return g.solid(x, y + h) || g.platform(x, y + h) || (kind === 'banner' && g.wall(x, y + h - 1) !== W.none);
  if (kind === 'door') return g.solid(x, y - 1) && g.solid(x, y + h);
  return floorUnder(s, x, y, w);
}
function stands(s: State, t: Thing): boolean {
  if (fixed(s, t)) return true;
  // cocoons hang wherever the web took them, and trees only need their own root
  if (t.kind === 'cocoon' || t.kind === 'geode') return true;
  return held(s, t.kind, t.x, t.y, t.w, t.h);
}
export function breakThing(s: State, t: Thing): void {
  if (!s.world.things.has(t.id)) return;
  s.world.removeThing(t.id);
  s.events.push({ type: 'thingbreak', id: t.id, thing: t.kind, x: t.x + t.w / 2, y: t.y + t.h / 2, w: t.w, h: t.h, biome: t.biome });
  thingDrop(s, t);
}
/** True if it gave way. */
export function hitThing(s: State, t: Thing, damage: number): boolean {
  if (fixed(s, t)) return false;
  if (t.kind === 'chest') {
    if (t.loot === undefined) { deny(s, 'Open it first'); return false; }
    if (t.loot.some(Boolean)) { deny(s, 'Empty it first'); return false; }
  }
  t.hp -= damage; t.hit = 0;
  s.events.push({ type: 'thinghit', id: t.id, thing: t.kind, x: t.x + t.w / 2, y: t.y + Math.min(t.h / 2, 1.2) });
  if (t.hp > 0.001) return false;
  breakThing(s, t);
  return true;
}
const BUILT = new Set<number>([T.planks, T.bamboo, T.brick, T.rooftile, T.platform]);
/** Breaks what's in a circle, as far as the pick's tier allows, and spares what people built. `seconds` is how hard. */
export function blastTiles(s: State, x: number, y: number, r: number, seconds: number, tier: number): number {
  let n = 0;
  for (let ty = Math.floor(y - r); ty <= Math.floor(y + r); ty++) for (let tx = Math.floor(x - r); tx <= Math.floor(x + r); tx++) {
    if (Math.hypot(tx + 0.5 - x, ty + 0.5 - y) > r) continue;
    if (!BUILT.has(s.world.tile(tx, ty)) && canDig(s, tx, ty, tier) === 'yes' && digTile(s, tx, ty, 'blast', seconds, tier)) n++;
  }
  return n;
}

// ---------------------------------------------------------------- choosing what to dig
const pick = (x: number, y: number): Vec => ({ x, y });
/** The sensible tile that way: ore first, then whatever stands in the way of walking on. */
export function smartDig(s: State, dirX: number, dirY: number, skip = 0): Vec | null {
  const h = s.hero, g = s.world, reach = reachOf(s), tier = tierOf(s);
  const len = Math.hypot(dirX, dirY) || 1, ux = dirX / len, uy = dirY / len;
  const ok = (x: number, y: number): boolean => {
    if (tileDistance(s, x, y) > reach) return false;
    const t = g.tile(x, y);
    if (t === T.platform) return uy < -0.7 && canDig(s, x, y, tier) === 'yes';
    if (t === T.air || canDig(s, x, y, tier) !== 'yes') { const th = g.thing(x, y); return th !== null && CLEAR.has(th.kind) && !fixed(s, th); }
    return skip-- <= 0;
  };
  // ore in a cone ahead, nearest first, as long as nothing much is in between
  const cx = Math.floor(h.x), cy = Math.floor(h.y + 1.2);
  let best: Vec | null = null, near = Math.min(reach, 4.2);
  for (let y = cy - 5; y <= cy + 5; y++) for (let x = cx - 5; x <= cx + 5; x++) {
    if (!isOre(g.tile(x, y)) || canDig(s, x, y, tier) !== 'yes') continue;
    const dx = x + 0.5 - h.x, dy = y + 0.5 - h.y - 1.2, d = tileDistance(s, x, y);
    if (d >= near || (dx * ux + dy * uy) / (Math.hypot(dx, dy) || 1) < 0.5 || !bare(s, x, y)) continue;
    near = d; best = pick(x, y);
  }
  if (best && skip <= 0) return best;
  const feet = Math.floor(h.y + 0.1), left = Math.floor(h.x - h.w / 2 + 0.02), right = Math.floor(h.x + h.w / 2 - 0.02), far = Math.ceil(reach);
  if (Math.abs(ux) < 0.38) {
    // a shaft as wide as the body, nearest row first, middle first
    const a = Math.floor(h.x), b = a === left ? right : left;
    for (let i = 0; i < far + 1; i++) {
      const y = uy < 0 ? feet - 1 - i : feet + 2 + i;
      if (ok(a, y)) return pick(a, y);
      if (b !== a && ok(b, y)) return pick(b, y);
    }
    return null;
  }
  const side = ux > 0 ? 1 : -1, front = side > 0 ? right : left, stairs = uy > 0.38 ? 1 : uy < -0.38 ? -1 : 0;
  if (stairs > 0) for (let x = left; x <= right; x++) if (ok(x, feet + 3)) return pick(x, feet + 3);   // room to step up
  for (let c = 1; c <= far; c++) {
    const x = front + side * c, floor = feet + stairs * c, top = floor + (stairs < 0 ? 3 : 2);
    for (let y = top; y >= floor; y--) if (ok(x, y)) return pick(x, y);
  }
  return null;
}
/** Things the pick clears without being asked twice. */
const CLEAR = new Set<ThingKind>(['tree', 'bamboo', 'deadtree', 'pot', 'peach', 'cocoon', 'geode']);
const bare = (s: State, x: number, y: number): boolean => { const g = s.world; return !g.solid(x - 1, y) || !g.solid(x + 1, y) || !g.solid(x, y - 1) || !g.solid(x, y + 1); };
/** The pick in hand; with the weapon out, the best carried (blasts and smashes still break rock). */
export const tierOf = (s: State): number => ITEMS[lookPick(s)].tier ?? 0;

// ---------------------------------------------------------------- placing
const free = (s: State, x: number, y: number): boolean => { const t = s.world.tile(x, y); return s.world.inside(x, y) && (t === T.air || t === T.web) && !s.world.thing(x, y); };
const covers = (b: { x: number; y: number; w: number; h: number }, x: number, y: number): boolean => b.x + b.w / 2 > x + 0.03 && b.x - b.w / 2 < x + 0.97 && b.y + b.h > y + 0.03 && b.y < y + 0.97;
/** Bottom-left tile a thing would take if the pointer is on (x, y): centred, and let down onto a floor just below. */
export function footing(s: State, kind: ThingKind, x: number, y: number): Vec {
  const [w, h] = SIZE[kind], left = x - Math.floor((w - 1) / 2);
  if (kind === 'torch') return { x: left, y };
  if (HANGS.has(kind)) { for (let up = 0; up < 3; up++) if (held(s, kind, left, y - h + 1 + up, w, h)) return { x: left, y: y - h + 1 + up }; return { x: left, y: y - h + 1 }; }
  for (let down = 0; down < 4; down++) if (held(s, kind, left, y - down, w, h)) return { x: left, y: y - down };
  return { x: left, y };
}
/** null if it can go there, or why not. */
export function whyNot(s: State, stack: Stack, x: number, y: number, wall: boolean): string | null {
  const info = ITEMS[stack.id], g = s.world;
  if (tileDistance(s, x, y) > reachOf(s)) return 'Too far away';
  if (info.kind === 'wall' || (wall && info.wall)) {
    if (g.wall(x, y) === info.wall) return 'Already there';
    return g.inside(x, y) && (g.wall(x, y) !== W.none || touching(s, x, y, true)) ? null : 'Nothing to fix it to';
  }
  if (info.kind === 'block') {
    if (!free(s, x, y)) return "Something's in the way";
    if (info.tile !== T.platform) {
      if (covers(s.hero, x, y)) return "You're standing there";
      for (const f of s.foes) if (f.state !== 'dying' && covers(f, x, y)) return "Something's in the way";
      for (const n of s.npcs) if (covers(n, x, y)) return "Somebody's standing there";
    }
    return touching(s, x, y, false) ? null : 'Nothing to fix it to';
  }
  if (info.kind === 'thing' && info.thing) {
    const [w, h] = SIZE[info.thing], at = footing(s, info.thing, x, y);
    for (let ty = at.y; ty < at.y + h; ty++) for (let tx = at.x; tx < at.x + w; tx++) if (!free(s, tx, ty)) return 'Not enough room';
    if (g.liquid[y * g.w + x]! > 0 && info.thing === 'torch') return "It won't burn in there";
    return held(s, info.thing, at.x, at.y, w, h) ? null : info.thing === 'torch' ? 'Nothing to fix it to' : HANGS.has(info.thing) ? 'It needs a ceiling' : info.thing === 'door' ? 'A door needs floor below and a beam above' : 'It needs flat ground';
  }
  return "That can't be placed";
}
export const canPlace = (s: State, stack: Stack, x: number, y: number, wall: boolean): boolean => whyNot(s, stack, x, y, wall) === null;
function touching(s: State, x: number, y: number, wall: boolean): boolean {
  const g = s.world;
  if (wall ? g.solid(x, y) : g.wall(x, y) !== W.none) return true;
  for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) if (g.solid(x + dx, y + dy) || g.platform(x + dx, y + dy) || (wall && g.wall(x + dx, y + dy) !== W.none)) return true;
  return false;
}
/** Puts one of the stack down and uses it up. `stack` is a slot in the bag. */
export function placeItem(s: State, stack: Stack, x: number, y: number, wall: boolean): boolean {
  if (!canPlace(s, stack, x, y, wall)) return false;
  const info = ITEMS[stack.id], g = s.world;
  if (info.kind === 'wall' || (wall && info.wall)) {
    g.setWall(x, y, info.wall ?? W.none);
    s.events.push({ type: 'place', x: x + 0.5, y: y + 0.5, tile: null, thing: null, wall: info.wall ?? W.none });
  } else if (info.kind === 'block') {
    const i = y * g.w + x;
    if (info.tile !== T.platform) { g.liquid[i] = 0; g.liquidKind[i] = LIQUID.none; }
    g.setTile(x, y, info.tile ?? T.dirt);
    s.events.push({ type: 'place', x: x + 0.5, y: y + 0.5, tile: info.tile ?? T.dirt, thing: null, wall: 0 });
  } else if (info.thing) {
    const kind = info.thing, [w, h] = SIZE[kind], at = footing(s, kind, x, y);
    g.addThing({ id: s.nextId++, kind, x: at.x, y: at.y, w, h, hp: THING_HP[kind], variant: Math.floor(s.random() * 4), open: false, biome: g.biome(at.x, at.y), hit: 9, ...(kind === 'chest' ? { loot: [] } : {}) });
    s.events.push({ type: 'place', x: at.x + w / 2, y: at.y + h / 2, tile: null, thing: kind, wall: 0 });
  }
  s.tally.placed++;
  if (--stack.n <= 0) { const i = s.bag.slots.indexOf(stack); if (i >= 0) s.bag.slots[i] = null; }
  return true;
}
/** Where a block would help, that way: under the next step, under the feet, or against whatever is ahead. */
export function smartPlace(s: State, dirX: number, dirY: number, stack: Stack): Vec | null {
  const h = s.hero, len = Math.hypot(dirX, dirY) || 1, ux = dirX / len, uy = dirY / len, side = ux >= 0 ? 1 : -1;
  const kind = ITEMS[stack.id].kind, feet = Math.floor(h.y + 0.1), x0 = Math.floor(h.x), reach = reachOf(s);
  const ok = (x: number, y: number) => canPlace(s, stack, x, y, false);
  if (kind === 'block') {
    if (uy < -0.6) { for (let d = 1; d <= 3; d++) if (ok(x0, feet - d)) return { x: x0, y: feet - d }; return null; }
    if (Math.abs(uy) <= 0.45) for (let c = 0; c <= 4; c++) if (ok(x0 + side * c, feet - 1)) return { x: x0 + side * c, y: feet - 1 };
  }
  if (kind === 'thing' && ITEMS[stack.id].thing !== 'torch' && !HANGS.has(ITEMS[stack.id].thing!)) {
    const w = SIZE[ITEMS[stack.id].thing!][0];
    for (let c = 1; c <= 4; c++) { const x = x0 + side * (c + Math.floor(w / 2)); if (ok(x, feet)) return { x, y: feet }; }
  }
  for (let d = kind === 'wall' ? 0 : 1; d <= reach; d += 0.5) {
    const x = Math.floor(h.x + ux * d), y = Math.floor(h.y + SHOULDER + uy * d);
    if (ok(x, y)) return { x, y };
    if (s.world.solid(x, y)) break;
  }
  return null;
}
/** Shuts or opens a door. It won't close on anyone. */
export function toggleDoor(s: State, t: Thing, open = !t.open): boolean {
  if (t.open === open) return false;
  if (!open) {
    const over = (b: { x: number; y: number; w: number; h: number }) => b.x + b.w / 2 > t.x && b.x - b.w / 2 < t.x + 1 && b.y + b.h > t.y && b.y < t.y + t.h;
    if (over(s.hero) || s.foes.some(over) || s.npcs.some(over)) return false;
  }
  t.open = open;
  for (let y = t.y; y < t.y + t.h; y++) s.world.touch(y * s.world.w + t.x);
  s.events.push({ type: 'open', thing: 'door', x: t.x + 0.5, y: t.y + 1.5, open });
  mind(s.hero).autoDoor = 0;
  return true;
}
