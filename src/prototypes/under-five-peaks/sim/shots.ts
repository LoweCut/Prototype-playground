/** Everything in flight, and every patch of ground, air or thread that hurts. */
import type { Foe, GameEvent, Shot, ShotKind, State, Zone, ZoneKind } from '../types';
import { FOES } from '../data/foes';
import { hurtHero } from './hero';
import { hittable, hurtFoe } from './foes';
import { clamp, midY, turn } from './ai/common';

interface Flight {
  r: number; life: number; gravity: number; pierce: number;
  /** Passes through rock. */ ghost?: boolean; bounces?: number;
  /** Bends towards its target, radians a second. */ seeks?: number;
  /** Air drag per second. */ drag?: number; grows?: number; fire?: boolean;
  /** Slows whoever it hits, seconds. */ slows?: number;
  /** Left where it lands: kind, radius, life. */ leaves?: [ZoneKind, number, number]; blast?: number;
}
const FLIGHT: Record<ShotKind, Flight> = {
  windcutter: { r: 0.55, life: 0.75, gravity: 0, pierce: 5 },
  petal: { r: 0.25, life: 1.8, gravity: 0, pierce: 0, seeks: 5 },
  spark: { r: 0.22, life: 0.6, gravity: 18, pierce: 0, fire: true },
  arrow: { r: 0.16, life: 2.4, gravity: 0, pierce: 0 },
  emberling: { r: 0.3, life: 3, gravity: 0, pierce: 0, seeks: 0.9, fire: true },
  webspit: { r: 0.3, life: 2, gravity: 7, pierce: 0, slows: 1.4, leaves: ['web', 1.2, 4] },
  dust: { r: 0.45, life: 3.6, gravity: 3.2, pierce: 0, drag: 1.7, slows: 1.6 },
  coal: { r: 0.32, life: 3.5, gravity: 26, pierce: 0, fire: true, leaves: ['fire', 0.9, 1.6], blast: 1 },
  bellwave: { r: 1.2, life: 2.6, gravity: 0, pierce: 99, ghost: true, grows: 0.25 },
  gavel: { r: 0.8, life: 4, gravity: 34, pierce: 0, leaves: ['shock', 5, 0.45], blast: 2 },
  sandblade: { r: 0.5, life: 2.6, gravity: 0, pierce: 99 },
  needle: { r: 0.16, life: 2.2, gravity: 0, pierce: 0 },
  drip: { r: 0.3, life: 4, gravity: 22, pierce: 0, fire: true, leaves: ['fire', 1, 2.2] },
  shard: { r: 0.3, life: 2.4, gravity: 0, pierce: 0 },
  peachpit: { r: 0.4, life: 5, gravity: 26, pierce: 0, bounces: 3 },
};
/** Whom a piercing shot or a zone has already hit, and when (its own age). 0 is the hero. */
const struck = new WeakMap<Shot | Zone, Map<number, number>>();
const memory = (o: Shot | Zone): Map<number, number> => { let m = struck.get(o); if (!m) struck.set(o, m = new Map()); return m; };
const bounced = new WeakMap<Shot, number>();

export function fire(s: State, shot: Partial<Shot> & Pick<Shot, 'kind' | 'side' | 'x' | 'y' | 'vx' | 'vy' | 'damage'>): Shot {
  const d = FLIGHT[shot.kind], angle = Math.atan2(shot.vy, shot.vx);
  const out: Shot = { id: s.nextId++, r: d.r, life: d.life, age: 0, gravity: d.gravity, pierce: d.pierce, angle, owner: 0, ...shot };
  s.shots.push(out);
  s.events.push({ type: 'shoot', shot: out.kind, x: out.x, y: out.y, angle });
  return out;
}
export function addZone(s: State, zone: Partial<Zone> & Pick<Zone, 'kind' | 'side' | 'x' | 'y' | 'r' | 'life' | 'damage'>): Zone {
  const out: Zone = { id: s.nextId++, x2: zone.x, y2: 0, age: 0, warning: 0, ...zone };
  if (out.kind === 'pillar' && out.y2 < out.y + 0.5) out.y2 = out.y + 5;
  s.zones.push(out);
  if (out.warning <= 0) announce(s, out);
  return out;
}
const announce = (s: State, z: Zone): void => { const e: GameEvent = { type: 'zone', kind: z.kind, x: z.x, y: z.y, r: z.r }; s.events.push(e); };

export function stepShots(s: State, dt: number): void {
  for (let i = s.shots.length - 1; i >= 0; i--) if (!stepShot(s, s.shots[i]!, dt)) s.shots.splice(i, 1);
  for (let i = s.zones.length - 1; i >= 0; i--) if (!stepZone(s, s.zones[i]!, dt)) s.zones.splice(i, 1);
}

// ---------------------------------------------------------------- shots
const ballHits = (x: number, y: number, r: number, b: { x: number; y: number; w: number; h: number }): boolean => {
  const dx = x - clamp(x, b.x - b.w / 2, b.x + b.w / 2), dy = y - clamp(y, b.y, b.y + b.h);
  return dx * dx + dy * dy < r * r;
};
function prey(s: State, q: Shot): Foe | null {
  let best: Foe | null = null, near = 9;
  for (const f of s.foes) if (hittable(f)) { const d = Math.hypot(f.x - q.x, midY(f) - q.y); if (d < near) { near = d; best = f; } }
  return best;
}
/** False when it's done. */
function stepShot(s: State, q: Shot, dt: number): boolean {
  const d = FLIGHT[q.kind], w = s.world;
  q.age += dt;
  if (q.age > q.life) return false;
  if (d.seeks) {
    const foe = q.side === 'hero' ? prey(s, q) : null, tx = foe ? foe.x : s.hero.x, ty = foe ? midY(foe) : midY(s.hero);
    if (foe || (q.side === 'foe' && s.mode !== 'dead' && q.age < 1.6)) {
      const a = Math.atan2(q.vy, q.vx), v = Math.hypot(q.vx, q.vy), b = a + clamp(turn(a, Math.atan2(ty - q.y, tx - q.x)), -d.seeks * dt, d.seeks * dt);
      q.vx = Math.cos(b) * v; q.vy = Math.sin(b) * v;
    }
  }
  if (d.drag) { const k = Math.exp(-d.drag * dt); q.vx *= k; q.vy *= k; if (q.kind === 'dust') q.vx += Math.sin(q.age * 3 + q.id) * 2.2 * dt; }
  if (d.grows) q.r += d.grows * dt;
  q.vy -= q.gravity * dt;
  if (Math.abs(q.vx) + Math.abs(q.vy) > 0.01) q.angle = Math.atan2(q.vy, q.vx);
  // Small steps, so nothing passes through a wall or a rat.
  const n = Math.max(1, Math.ceil(Math.hypot(q.vx, q.vy) * dt / 0.35)), h = dt / n;
  for (let i = 0; i < n; i++) {
    const ox = q.x, oy = q.y;
    q.x += q.vx * h; q.y += q.vy * h;
    if (!d.ghost && w.solid(Math.floor(q.x), Math.floor(q.y))) {
      const times = bounced.get(q) ?? 0;
      if (d.bounces && times < d.bounces) {
        const flat = w.solid(Math.floor(q.x), Math.floor(oy));
        bounced.set(q, times + 1); q.x = ox; q.y = oy;
        if (flat) q.vx *= -0.8; else { q.vy *= -0.78; q.vx *= 0.95; }
        s.events.push({ type: 'impact', shot: q.kind, x: q.x, y: q.y });
        break;
      }
      q.x = ox; q.y = oy;
      land(s, q, d);
      return false;
    }
    if (q.side === 'foe') {
      if (ballHits(q.x, q.y, q.r, s.hero) && !(q.pierce > 0 && memory(q).has(0))
        && hurtHero(s, q.damage, q.x - Math.sign(q.vx || 1), d.fire ? { fire: true } : undefined)) {
        if (d.slows) s.hero.buffs.slow = Math.max(s.hero.buffs.slow ?? 0, d.slows);
        if (q.pierce > 0) { memory(q).set(0, q.age); s.events.push({ type: 'impact', shot: q.kind, x: q.x, y: q.y }); } else { land(s, q, d); return false; }
      }
    } else for (const f of s.foes) {
      if (!hittable(f) || !ballHits(q.x, q.y, q.r, f)) continue;
      const seen = memory(q);
      if (seen.has(f.id)) continue;
      seen.set(f.id, q.age);
      const v = Math.hypot(q.vx, q.vy) || 1;
      const in_ = hurtFoe(s, f, { damage: q.damage, dx: q.vx / v, dy: q.vy / v, knock: 6, how: 'shot', crit: false, heavy: false });
      if (in_ && d.fire) f.burn = Math.max(f.burn, 2);
      if (!in_ || q.pierce-- <= 0) { s.events.push({ type: 'impact', shot: q.kind, x: q.x, y: q.y }); return false; }
    }
  }
  return true;
}
function land(s: State, q: Shot, d: Flight): void {
  s.events.push({ type: 'impact', shot: q.kind, x: q.x, y: q.y });
  if (d.blast) s.events.push({ type: 'blast', x: q.x, y: q.y, r: d.blast, power: 0.2 * d.blast });
  if (!d.leaves) return;
  const [kind, r, life] = d.leaves;
  // Fire and shocks belong on the floor beneath, if there is one just there.
  let y = q.y;
  if (kind !== 'web') { let i = 0; while (i < 4 && !s.world.solid(Math.floor(q.x), Math.floor(y - 0.05))) { y = Math.floor(y - 0.05); i++; } if (i >= 4) return; y = Math.ceil(y - 0.05); }
  addZone(s, { kind, side: q.side, x: q.x, y, r, life, damage: q.damage * (kind === 'web' ? 0 : kind === 'fire' ? 0.35 : 0.5) });
}

// ---------------------------------------------------------------- zones
/** Does the zone reach this body now? */
function covers(s: State, z: Zone, b: { x: number; y: number; w: number; h: number }): boolean {
  const half = b.w / 2, dx = Math.abs(b.x - z.x);
  switch (z.kind) {
    case 'shock': {
      const k = (z.age - z.warning) / Math.max(0.01, z.life - z.warning), front = z.r * k;
      // The wave is about a tile thick; anything over its crest is safe. Walls stop it.
      return b.y < z.y + 1.1 && b.y + b.h > z.y - 0.6 && dx < front + half + 0.3 && dx > front - half - 0.9 && s.world.sees(z.x, z.y + 0.5, b.x, z.y + 0.5);
    }
    case 'twister': return dx < z.r + half && b.y < z.y + 4.5 && b.y + b.h > z.y;
    case 'fire': return dx < z.r + half * 0.6 && b.y < z.y + 1.2 && b.y + b.h > z.y - 0.3;
    case 'pillar': return dx < z.r + half * 0.7 && b.y < z.y2 && b.y + b.h > z.y - 0.3;
    case 'thread': {
      const ex = z.x2 - z.x, ey = z.y2 - z.y, l = ex * ex + ey * ey || 1;
      // Three points up the body are near enough for a line.
      for (let i = 0; i < 3; i++) {
        const px = b.x, py = b.y + b.h * (0.15 + i * 0.35), t = clamp(((px - z.x) * ex + (py - z.y) * ey) / l, 0, 1);
        if (Math.hypot(px - z.x - ex * t, py - z.y - ey * t) < z.r + half * 0.8) return true;
      }
      return false;
    }
    default: return ballHits(z.x, z.y, z.r, b);
  }
}
const SLOWING = new Set<ZoneKind>(['web', 'sandcloud']);
const ONCE = new Set<ZoneKind>(['shock', 'pillar']);
function stepZone(s: State, z: Zone, dt: number): boolean {
  const before = z.age;
  z.age += dt;
  if (z.age > z.life) return false;
  if (z.age < z.warning) return true;
  if (z.warning > 0 && before < z.warning) announce(s, z);
  // A twister has no far end, so y2 is its speed: tiles a second, signed.
  if (z.kind === 'twister' && z.y2 !== 0) {
    z.x += z.y2 * dt;
    const x = Math.floor(z.x), foot = Math.floor(z.y + 0.05);
    if (s.world.solid(x, foot)) { if (!s.world.solid(x, foot + 1)) z.y = foot + 1; else z.y2 = -z.y2; } else if (!s.world.solid(x, foot - 1)) z.y -= 12 * dt;
  }
  const hero = s.hero, hot = z.kind === 'fire' || z.kind === 'firering' || (z.kind === 'pillar' && z.side === 'hero');
  if (z.side === 'hero' && (z.kind === 'firering' || z.kind === 'bloom') && s.mode === 'play' && covers(s, z, hero)) hero.health = Math.min(hero.maxHealth, hero.health + Math.max(4, hero.maxHealth * 0.025) * dt);
  if (z.side === 'foe' && s.mode !== 'dead' && covers(s, z, hero)) {
    if (SLOWING.has(z.kind)) hero.buffs.slow = Math.max(hero.buffs.slow ?? 0, 0.3);
    if (z.kind === 'twister') hero.vx += clamp((z.x - hero.x) * 14, -20, 20) * dt;
    if (z.damage > 0 && !(ONCE.has(z.kind) && memory(z).has(0)) && hurtHero(s, z.damage, z.x, hot ? { fire: true } : undefined)) memory(z).set(0, z.age);
  }
  if (z.side === 'hero') for (const f of s.foes) {
    if (!hittable(f) || !covers(s, z, f)) continue;
    if (SLOWING.has(z.kind)) f.slow = Math.max(f.slow, 0.4);
    if (z.damage <= 0) continue;
    const seen = memory(z), last = seen.get(f.id);
    if (last !== undefined && (ONCE.has(z.kind) || z.age - last < 0.5)) continue;
    seen.set(f.id, z.age);
    const once = ONCE.has(z.kind), away = Math.sign(f.x - z.x) || 1;
    const hit = hurtFoe(s, f, { damage: z.damage, dx: once ? away * 0.35 : 0, dy: 1, knock: once ? 11 : z.kind === 'twister' ? 6 : 0, how: 'zone', crit: false, heavy: false });
    if (hit && hot && !FOES[f.kind].fireproof) f.burn = Math.max(f.burn, 1.5);
  }
  return true;
}
