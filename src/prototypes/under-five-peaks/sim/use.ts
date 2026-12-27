/** Hands: digging and placing on hold, using what's in the hotbar, and the thing in front of you worth pressing a key for. */
import { ITEMS } from '../data/items';
import { POWERS } from '../data/powers';
import { DIG_BEAT, PICK } from '../data/tune';
import { T, W, type BossId, type ItemId, type ThingKind } from '../ids';
import type { Foe, Input, State, Thing, Vec } from '../types';
import { eat, openChest, take } from './bag';
import { wakeBoss } from './bosses';
import { canDig, digTile, digTime, digWall, fixed, footing, hitThing, placeItem, reachOf, smartDig, smartPlace, tierOf, tileDistance, toggleDoor, whyNot } from './dig';
import { SIZE } from './grid';
import { hittable, hurtFoe } from './foes';
import { clamp, deny, heal, mind, SHOULDER, turn } from './mind';
import { teach } from './powers';
import { aimAngle } from './strikes';

const SUMMONS: Partial<Record<ItemId, BossId>> = { crackedbell: 'cinderpaw', courtsummons: 'magistrate', bridallantern: 'loom', coldember: 'oldkiln' };

/** Which way the hands should work when there's no exact point. */
function heading(s: State, input: Input): Vec {
  const h = s.hero, x = input.aimX - h.x, y = input.aimY - h.y - SHOULDER;
  if (Math.hypot(x, y) > 0.4) return { x, y };
  return Math.hypot(input.moveX, input.moveY) > 0.3 ? { x: input.moveX, y: input.moveY } : { x: h.facing, y: 0 };
}
export function stepHands(s: State, input: Input, dt: number): void {
  const h = s.hero, m = mind(h);
  if (m.digWait > 0) m.digWait -= dt;
  if (m.placeWait > 0) m.placeWait -= dt;
  const stack = h.hand >= 0 ? s.bag.slots[h.hand] ?? null : null, kind = stack ? ITEMS[stack.id].kind : null;
  // a pick digs for as long as the strike (or the shortcut that took it in hand) is held
  const held = input.strikeHeld && !m.strikeLock, wielding = kind === 'pick' && (held || input.digHeld);
  const act = h.action;
  if ((h.state === 'dig' || h.state === 'place') && act) {
    act.k += dt / act.duration;
    if (act.k >= 1) { if (act.phase === 'active') { act.phase = 'recover'; act.k = 0; act.duration = Math.max(0.05, h.length - act.duration); } else act.k = 1; }
    if (h.time >= h.length && !(wielding && h.state === 'dig' && m.digWait > 0)) { h.state = 'move'; h.time = 0; h.length = Infinity; h.action = null; }
  }
  const free = h.state === 'move' || h.state === 'dig' || h.state === 'place' || h.state === 'climb';
  if (stack && (kind === 'block' || kind === 'wall' || kind === 'thing')) {
    const way = heading(s, input), at = input.precise ? { x: Math.floor(input.aimX), y: Math.floor(input.aimY) } : smartPlace(s, way.x, way.y, stack);
    if (!at) { h.target = null; if (input.strikePressed) deny(s, 'Nowhere to put it that way'); return; }
    const why = whyNot(s, stack, at.x, at.y, input.wall), thing = ITEMS[stack.id].thing;
    if (kind === 'thing' && thing) { const [w, th] = SIZE[thing], foot = footing(s, thing, at.x, at.y); h.target = { x: foot.x, y: foot.y, w, h: th, mode: 'place', ok: !why, tough: false }; }
    else h.target = { x: at.x, y: at.y, w: 1, h: 1, mode: kind === 'wall' || input.wall ? 'wall' : 'place', ok: !why, tough: false };
    if (!free || !(held || input.strikePressed) || m.placeWait > 0) return;
    if (why) { if (input.strikePressed) deny(s, why); return; }
    placeItem(s, stack, at.x, at.y, input.wall);
    m.strikeBuffer = 0;
    m.placeWait = kind === 'thing' ? 0.25 : 0.055;
    show(s, 'place', 0.16, at.x + 0.5, at.y + 0.5);
    return;
  }
  // -- digging, only with a pick in hand. The cursor is then always set, dug or not
  if (kind !== 'pick') { h.target = null; return; }
  // strikeBuffer catches a tap made mid-dodge or between two blows
  const dig = (wielding || m.strikeBuffer > 0) && free;
  const way = heading(s, input);
  if (input.wall) {
    const at = input.precise ? { x: Math.floor(input.aimX), y: Math.floor(input.aimY) } : wallAhead(s, way);
    h.target = at ? { x: at.x, y: at.y, w: 1, h: 1, mode: 'wall', ok: s.world.wall(at.x, at.y) !== W.none && !s.world.solid(at.x, at.y) && tileDistance(s, at.x, at.y) <= reachOf(s), tough: false } : null;
    if (!dig || m.digWait > 0) return;
    const near = inSwing(s, input), work = at && h.target?.ok ? at : null;
    if (!work && !near.length) return;
    if (work) digWall(s, work.x, work.y);
    m.strikeBuffer = 0; m.digWait = 0.16 / (1 + h.stats.dig);
    show(s, 'dig', 0.16, work ? work.x + 0.5 : near[0]!.x, work ? work.y + 0.5 : near[0]!.y + near[0]!.h / 2);
    jab(s, near);
    return;
  }
  let at = dugAt(s, input, way);
  const tier = tierOf(s);
  aim(s, at, tier);
  if (!dig) return;
  m.digPose = 0.3;
  if (m.digWait > 0) return;
  if (!h.target?.ok && !h.target?.tough) at = null;
  const near = inSwing(s, input);
  if (!at && !near.length) return;
  m.strikeBuffer = 0;
  const beat = (DIG_BEAT[tier] ?? 0.2) / (1 + h.stats.dig);
  let left = DIG_BEAT[tier] ?? 0.2, blows = 0;
  show(s, 'dig', beat, at ? at.x + 0.5 : near[0]!.x, at ? at.y + 0.5 : near[0]!.y + near[0]!.h / 2);
  jab(s, near);
  while (at && left > 0.02 && blows < 3) {
    const thing = s.world.thing(at.x, at.y), t = s.world.tile(at.x, at.y);
    if (t === T.air && thing) { hitThing(s, thing, 1 + tier * 0.5); m.digWait = beat; return; }
    const need = digTime(t, tier) * (1 - (s.world.cracks.get(at.y * s.world.w + at.x) ?? 0));
    if (blows > 0 && left < need * 0.5) break;
    if (!digTile(s, at.x, at.y, 'hero', left, tier)) break;
    left -= need; blows++;
    if (input.precise) break;
    at = smartDig(s, way.x, way.y);
    if (at && s.world.tile(at.x, at.y) === T.air) break;
  }
  // a good pick in soft ground doesn't wait for the full beat
  m.digWait = input.precise && blows ? Math.max(beat * 0.5, beat - Math.max(0, left) / (1 + h.stats.dig)) : beat;
}
/** Foes a pick blow would reach: the one under the pointer, or whoever is right in front. */
function inSwing(s: State, input: Input): Foe[] {
  const h = s.hero, sx = h.x, sy = h.y + SHOULDER, angle = aimAngle(s, input);
  return s.foes.filter((f) => {
    if (!hittable(f) || f.health <= 0) return false;
    const x = clamp(sx, f.x - f.w / 2, f.x + f.w / 2), y = clamp(sy, f.y, f.y + f.h), d = Math.hypot(x - sx, y - sy);
    const under = input.precise && Math.abs(input.aimX - f.x) < f.w / 2 + 0.3 && input.aimY > f.y - 0.3 && input.aimY < f.y + f.h + 0.3;
    const front = d <= PICK.reach && (d < 0.8 || Math.abs(turn(Math.atan2(f.y + f.h / 2 - sy, f.x - sx) - angle)) < PICK.arc || Math.abs(turn(Math.atan2(y - sy, x - sx) - angle)) < PICK.arc);
    return (front || (under && d <= PICK.aimed)) && (s.world.sees(sx, sy, x, y) || s.world.sees(sx, sy, f.x, f.y + f.h / 2));
  });
}
/** The pick's own small hurt. Not `strikeFoe`: nothing the weapon does carries over to it. */
function jab(s: State, foes: Foe[]): void {
  const h = s.hero, m = mind(h), base = (PICK.damage + tierOf(s) * PICK.perTier) * (1 + h.stats.damage);
  for (const f of foes) {
    if (s.time < (m.picked.get(f.id) ?? 0)) continue;
    m.picked.set(f.id, s.time + PICK.again);
    const crit = s.random() < h.stats.crit;
    hurtFoe(s, f, { damage: base * (0.85 + s.random() * 0.3) * (crit ? 2 : 1), dx: Math.sign(f.x - h.x) || h.facing, dy: 0.25, knock: PICK.knock, how: 'light', crit, heavy: false });
  }
}
function dugAt(s: State, input: Input, way: Vec): Vec | null {
  if (!input.precise) return smartDig(s, way.x, way.y);
  const x = Math.floor(input.aimX), y = Math.floor(input.aimY);
  // pointing past the end of your arm still digs that way
  return tileDistance(s, x, y) > reachOf(s) ? smartDig(s, way.x, way.y) : { x, y };
}
function aim(s: State, at: Vec | null, tier: number): void {
  const h = s.hero;
  if (!at) { h.target = null; return; }
  const thing = s.world.thing(at.x, at.y);
  if (thing && s.world.tile(at.x, at.y) === T.air) { h.target = { x: thing.x, y: thing.y, w: thing.w, h: thing.h, mode: 'dig', ok: !fixed(s, thing), tough: false }; return; }
  const can = canDig(s, at.x, at.y, tier);
  h.target = { x: at.x, y: at.y, w: 1, h: 1, mode: 'dig', ok: can === 'yes', tough: can === 'tough' };
}
function wallAhead(s: State, way: Vec): Vec | null {
  const h = s.hero, d = Math.hypot(way.x, way.y) || 1;
  for (let r = 0; r <= reachOf(s); r += 0.5) { const x = Math.floor(h.x + (way.x / d) * r), y = Math.floor(h.y + SHOULDER + (way.y / d) * r); if (s.world.wall(x, y) !== W.none && !s.world.solid(x, y)) return { x, y }; }
  return null;
}
function show(s: State, state: 'dig' | 'place', length: number, x: number, y: number): void {
  const h = s.hero;
  if (h.state !== 'climb') { h.state = state; h.time = 0; h.length = length; }
  if (Math.abs(x - h.x) > 0.4 && mind(h).climbing === 0) h.facing = x > h.x ? 1 : -1;
  h.action = { move: state, anim: state, phase: 'active', k: 0, duration: length * 0.45, angle: Math.atan2(y - h.y - SHOULDER, x - h.x), charge: 0, reach: Math.hypot(x - h.x, y - h.y - SHOULDER) };
}
/** Eat, drink, burn incense, wake something. */
export function useHand(s: State, slot: number): void {
  const stack = s.bag.slots[slot];
  if (!stack) return;
  const h = s.hero, boss = SUMMONS[stack.id];
  if (boss) { if (wakeBoss(s, boss)) take(s, stack.id, 1); return; }      // it says why if it can't
  if (stack.id === 'homeincense') {
    if (s.boss !== null) { deny(s, 'Not while it is watching'); return; }
    h.x = s.world.spawn.x; h.y = s.world.spawn.y; h.vx = h.vy = 0; h.fallFrom = h.y; h.invulnerable = Math.max(h.invulnerable, 1);
    s.events.push({ type: 'respawn', x: h.x, y: h.y });
    return;
  }
  if (eat(s, stack.id)) show(s, 'place', 0.25, h.x + h.facing, h.y + 1.6);
}

// ---------------------------------------------------------------- the thing in front of you
const STATION: Partial<Record<ThingKind, string>> = { workbench: 'Craft', kiln: 'Smelt', anvil: 'Forge', loom: 'Weave', still: 'Brew' };
export function stepPrompt(s: State, input: Input): void {
  const h = s.hero, g = s.world, cx = Math.floor(h.x), y0 = Math.floor(h.y + 0.1);
  let best: Thing | null = null, near = 2.7;
  for (let y = y0 - 1; y <= y0 + 3; y++) for (let x = cx - 3; x <= cx + 3; x++) {
    const t = g.thing(x, y);
    if (!t || t === best || !(t.kind === 'chest' || t.kind === 'door' || t.kind === 'shrine' || (t.kind === 'altar' && t.power) || STATION[t.kind])) continue;
    const ahead = (t.x + t.w / 2 - h.x) * h.facing > 0 ? 0 : 0.6;
    const d = Math.max(0, Math.abs(t.x + t.w / 2 - h.x) - t.w / 2) + ahead + (t.kind === 'shrine' ? 0.8 : 0);
    if (d < near) { near = d; best = t; }
  }
  let npc = null, close = 2.6;
  for (const n of s.npcs) { const d = Math.hypot(n.x - h.x, n.y - h.y); if (d < close && d < near + 0.8) { close = d; npc = n; } }
  if (npc) s.prompt = { kind: 'talk', label: `Talk to ${npc.name}`, x: npc.x, y: npc.y + npc.h + 0.4, npc: npc.id };
  else if (best) {
    const t = best, kind = t.kind === 'chest' || t.kind === 'door' || t.kind === 'shrine' || t.kind === 'altar' ? t.kind : 'station';
    const label = t.kind === 'chest' ? 'Open' : t.kind === 'door' ? (t.open ? 'Close' : 'Open') : t.kind === 'shrine' ? 'Rest' : t.kind === 'altar' ? `Learn ${POWERS[t.power!].name}` : STATION[t.kind]!;
    s.prompt = { kind, label, x: t.x + t.w / 2, y: t.y + t.h + 0.4, thing: t.id };
  } else s.prompt = null;
  if (!input.interactPressed || npc || !best) return;     // talking belongs to the interface
  if (best.kind === 'chest') openChest(s, best);
  else if (best.kind === 'door') toggleDoor(s, best);
  else if (best.kind === 'altar' && best.power) { teach(s, best.power); delete best.power; }
  else if (best.kind === 'shrine') rest(s);
}
function rest(s: State): void {
  const h = s.hero;
  if (s.foes.some((f) => f.state !== 'dying' && Math.hypot(f.x - h.x, f.y - h.y) < 14)) { deny(s, "You can't rest with company"); return; }
  if (h.health >= h.maxHealth && h.sips >= h.maxSips) { deny(s, "You're rested already"); return; }
  heal(s, h.maxHealth); h.sips = h.maxSips; h.sipWait = 0; delete h.buffs.burn; delete h.buffs.poison;
  s.events.push({ type: 'sip', x: h.x, y: h.y + 1.9 });
}
/** Doors open to a shoulder and close behind it. */
export function doors(s: State, input: Input): void {
  const h = s.hero, m = mind(h), g = s.world;
  if (m.autoDoor) {
    const t = g.things.get(m.autoDoor);
    if (!t || !t.open) m.autoDoor = 0; else if (Math.abs(t.x + 0.5 - h.x) > 1.5) toggleDoor(s, t, false);
  }
  if (Math.abs(input.moveX) < 0.3) return;
  const side = input.moveX > 0 ? 1 : -1, t = g.thing(Math.floor(h.x + side * (h.w / 2 + 0.25)), Math.floor(h.y + 0.5));
  if (t?.kind === 'door' && !t.open && toggleDoor(s, t, true)) m.autoDoor = t.id;
}
