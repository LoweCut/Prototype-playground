/** Waking, running, leaving and beating the four bosses. Each one's own behaviour is in `boss/`. */
import type { BossId, RelicId, UseId } from '../ids';
import type { Foe, State } from '../types';
import { DAY, WORLD } from '../data/tune';
import { give } from './bag';
import { cinderpaw } from './boss/cinderpaw';
import { ceilingAt, clamp, enter, face, floorAt, get, mend, runMove, trudge, type BossBrain } from './boss/core';
import { loom } from './boss/loom';
import { magistrate } from './boss/magistrate';
import { oldkiln } from './boss/oldkiln';
import { hurtFoe, spawnFoe } from './foes';
import { dropBoss, spill } from './loot';

export const BRAINS: Record<BossId, BossBrain> = { cinderpaw, magistrate, loom, oldkiln };
export const BOSS_RELICS: Record<BossId, RelicId[]> = {
  cinderpaw: ['bellheart', 'bellears', 'belltongue'], magistrate: ['sandseal', 'sandhat', 'sandgavel'], loom: ['loomeye', 'loomthread', 'loomwing'], oldkiln: ['kilncore', 'kilnglaze', 'kilntear'],
};
const SUMMON: Record<BossId, UseId> = { cinderpaw: 'crackedbell', magistrate: 'courtsummons', loom: 'bridallantern', oldkiln: 'coldember' };
const NEAR = 45, LEASH = 60;
/** Where each will come if you aren't at its lair, and what's said if you're nowhere close. */
const HAUNT: Record<BossId, { ok: (s: State) => boolean; why: string }> = {
  cinderpaw: { ok: (s) => s.hero.y > WORLD.loess + 20 && ceilingAt(s.world, s.hero.x, s.hero.y + 2, 24) >= Math.floor(s.hero.y + 2) + 24, why: 'The bell needs open sky above it.' },
  magistrate: { ok: (s) => s.hero.y < WORLD.loess && s.hero.y >= WORLD.silk, why: 'The summons can only be served in the Loess Court.' },
  loom: { ok: (s) => s.hero.y < WORLD.silk && s.hero.y >= WORLD.kiln, why: 'The lantern will not light outside the Silk Hollow.' },
  oldkiln: { ok: (s) => s.hero.y < WORLD.kiln, why: 'The ember only catches in the Kiln Heart.' },
};
/** Kept out of the save on purpose: a boss who was on the way isn't after a reload. */
interface Dusk { night: boolean; coming: number }
const dusks = new WeakMap<State, Dusk>();

const bossOf = (s: State): Foe | null => (s.boss === null ? null : s.foes.find((f) => f.id === s.boss) ?? null);
const deny = (s: State, why: string): false => { s.events.push({ type: 'denied', why }); return false; };

function arrive(s: State, id: BossId, paid: boolean): void {
  const h = s.hero, mark = s.world.marks[id], home = mark && Math.hypot(mark.x - h.x, mark.y - h.y) < NEAR ? mark : null;
  // At its lair it starts from the middle, unless the hero is standing there.
  let x = home?.x ?? h.x + (h.facing || 1) * 9; if (Math.abs(x - h.x) < 7) x = h.x + (x >= h.x ? 9 : -9);
  x = clamp(x, 8, s.world.w - 8); const y = floorAt(s.world, x, home?.y ?? h.y, 16);
  const f = spawnFoe(s, id, x, y), m = f.mind;
  f.boss = true; f.x = x; f.y = y; f.phase = 1; f.armoured = false; f.angle = 0; m.ax = home?.x ?? x; m.ay = home?.y ?? y; m.paid = paid ? 1 : 0; m.last = -1; m.wait = 0.4;
  face(s, f); enter(f, 'intro', BRAINS[id].intro); BRAINS[id].arrive(s, f); s.boss = f.id;
  s.events.push({ type: 'boss', boss: id, foe: f.id, stage: 'enter', x, y });
}
/** Use a summons. False, with a reason, if it can't come here; the caller keeps the item then. */
export function wakeBoss(s: State, id: BossId): boolean {
  if (s.mode === 'dead') return false;
  if (bossOf(s)) return deny(s, 'One at a time.');
  const h = s.hero, mark = s.world.marks[id], by = mark && Math.hypot(mark.x - h.x, mark.y - h.y) < NEAR;
  if (!by && !HAUNT[id].ok(s)) return deny(s, HAUNT[id].why);
  dusks.delete(s); arrive(s, id, true); return true;
}

/** Called by stepFoes for bosses, in every state. foe.time is ticked there; `mind.t` is ours. */
export function stepBoss(s: State, f: Foe, dt: number): void {
  const b = BRAINS[f.kind as BossId], m = f.mind; if (!b) return;
  m.t = get(f, 't') + dt; const k = Math.min(1, m.t / Math.max(0.01, f.length));
  if (f.state === 'dying') { if (!get(f, 'left')) { b.always?.(s, f, dt); b.dying?.(s, f, dt, k); spoils(s, f, k); } return; }
  b.always?.(s, f, dt);
  if (f.state === 'intro') { b.entering(s, f, dt, k); if (k >= 1) enter(f, 'move', 1); return; }
  if (f.state === 'shift') { b.changing?.(s, f, dt, k); if (k >= 1) enter(f, 'move', 1); return; }
  const next = b.phases[f.phase - 1], a = f.action;
  if (next !== undefined && f.health <= f.maxHealth * next && !(a && b.moves[a.move]?.whole && a.phase !== 'recover')) {
    f.phase++; enter(f, 'shift', b.shift); b.change(s, f); s.events.push({ type: 'boss', boss: f.kind as BossId, foe: f.id, stage: 'shift', x: f.x, y: f.y + f.h / 2 }); return;
  }
  if (f.state === 'stagger') { if (!get(f, 'perch')) { f.vx *= Math.exp(-dt * 8); trudge(s, f, dt); } if (k >= 1) enter(f, 'move', 1); return; }
  if (f.action) { runMove(s, f, dt, b.moves); return; }
  if (s.mode === 'dead') { f.vx = 0; if (!get(f, 'perch')) trudge(s, f, dt); return; }
  // Lost him: come in again wherever he's dug to.
  if (Math.abs(s.hero.x - f.x) > 30 || Math.abs(s.hero.y - f.y) > 18) m.lost = get(f, 'lost') + dt; else m.lost = 0;
  if (m.lost > 1.2) {
    f.x = clamp(s.hero.x - f.facing * 10, 5, s.world.w - 5); f.y = floorAt(s.world, f.x, s.hero.y, 12); f.angle = 0; f.vx = f.vy = 0;
    m.lost = 0; m.ax = s.hero.x; m.ay = floorAt(s.world, s.hero.x, s.hero.y, 12); m.perch = 0; m.landed = 0; enter(f, 'intro', b.intro); b.arrive(s, f); return;
  }
  b.think(s, f, dt);
  if (get(f, 'spent')) { m.spent = 0; f.health = 1; f.defence = 0; hurtFoe(s, f, { damage: 99, dx: 0, dy: 0, knock: 0, how: 'burn', crit: false, heavy: false }); }
}

/** It leaves if the hero dies or gives up; and the first of them sometimes comes without being asked. */
export function stepBossRules(s: State, dt: number): void {
  const f = bossOf(s), h = s.hero;
  if (f) {
    if (f.state === 'dying') return;
    const m = f.mind, gone = s.mode === 'dead' || h.state === 'dead' || (Math.hypot(h.x - get(f, 'ax'), h.y - get(f, 'ay')) > LEASH && Math.hypot(h.x - f.x, h.y - f.y) > 22);
    m.leave = gone ? get(f, 'leave') + dt : 0; if (m.leave > 1.6) leave(s, f); return;
  }
  if (s.boss !== null) s.boss = null;
  let d = dusks.get(s); if (!d) dusks.set(s, (d = { night: s.night, coming: 0 }));
  const fell = s.night && !d.night; d.night = s.night;
  if (!fell && d.coming <= 0) return;
  const ready = !s.beaten.includes('cinderpaw') && (h.maxHealth >= 140 || h.stats.defence >= 9), up = h.y > WORLD.surface - 40 && HAUNT.cinderpaw.ok(s);
  if (fell && ready && up && !s.redMoon && s.day >= 2 && s.random() < 0.6 && s.clock < DAY.dayPart + 0.05) { d.coming = 40; s.events.push({ type: 'boss', boss: 'cinderpaw', foe: 0, stage: 'coming', x: h.x, y: h.y }); }
  if (d.coming <= 0) return;
  if (!s.night || !ready) { d.coming = 0; return; }
  if (up || d.coming > 1) d.coming -= dt;
  if (d.coming <= 0 && s.mode === 'play') arrive(s, 'cinderpaw', false);
}
function leave(s: State, f: Foe): void {
  const id = f.kind as BossId; enter(f, 'dying', 1.4); f.mind.left = 1; s.boss = null;
  if (get(f, 'paid')) {
    const over = give(s, { id: SUMMON[id], n: 1 }); // with a full bag it waits at home, not where you fell
    if (over > 0) { const at = s.hero.state === 'dead' ? s.world.spawn : s.hero; spill(s, { id: SUMMON[id], n: over }, at.x, at.y + 1); } }
  s.events.push({ type: 'boss', boss: id, foe: f.id, stage: 'left', x: f.x, y: f.y }); mend(s);
}

/** hurtFoe calls this once, at no health. The corpse's own timeline (`spoils`) hands things over. */
export function beatBoss(s: State, f: Foe): void {
  const id = f.kind as BossId; f.health = 0; f.armoured = false; enter(f, 'dying', BRAINS[id].death); f.mind.first = s.beaten.includes(id) ? 0 : 1;
  if (get(f, 'depth') > 0) { f.mind.depth = 0; f.h = 6.6; }
  if (!s.beaten.includes(id)) s.beaten.push(id);
  for (const shot of s.shots) if (shot.side === 'foe') shot.life = Math.min(shot.life, shot.age);
  for (const z of s.zones) if (z.side === 'foe') z.life = Math.min(z.life, z.age);
  for (const o of s.foes) if (o.kind === 'spiderling' && o.state !== 'dying') { o.state = 'dying'; o.time = 0; o.length = 0.6; o.action = null; }
  s.events.push({ type: 'boss', boss: id, foe: f.id, stage: 'beaten', x: f.x, y: f.y + f.h / 2 });
}
function spoils(s: State, f: Foe, k: number): void {
  const id = f.kind as BossId, m = f.mind;
  if (k > 0.55 && !get(f, 'paidout')) { m.paidout = 1; dropBoss(s, f); }
  if (k < 0.97 || get(f, 'done')) return;
  m.done = 1; s.boss = null; mend(s);
  if (!s.hero.relics.some((r) => BOSS_RELICS[id].includes(r))) { s.offer = { boss: id, relics: [...BOSS_RELICS[id]] }; s.events.push({ type: 'relicoffer', boss: id }); }
  if (id === 'oldkiln' && get(f, 'first')) s.events.push({ type: 'won' });
}
