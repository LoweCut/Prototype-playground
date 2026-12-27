/**
 * Madam Ninefold Loom. She works from above, comes down to cut, and in the last phase works in the dark.
 * f.angle turns the whole body about its middle: 0 upright, PI on the ceiling, ±PI/2 on a wall.
 * mind: perch 0 ground / 1 hanging by a thread / 2 ceiling / 3 wall; ceil (where her thread is tied); eye 0-1 how open the wing-eyes are;
 * co0-co2 cocoon thing ids, coT seconds until they hatch.
 */
import type { Foe, State } from '../../types';
import { spawnFoe } from '../foes';
import { away, begin, blast, ceilingAt, choose, clamp, clearBody, drive, face, floorAt, get, glide, halt, hitBox, lerp, prey, shockwave, shoot, smooth, trudge, zone, type BossBrain, type Moves } from './core';

const ARENA = 15, GROUND = 0, THREAD = 1, CEILING = 2, WALL = 3;
/** How much more a blow does while the lit eye is open. */
const EYE_BONUS = 0.7;
function plan(s: State, f: Foe, x: number, y: number, angle: number, perch: number): void {
  const m = f.mind; m.lx0 = f.x; m.ly0 = f.y; m.lx1 = clamp(x, 5, s.world.w - 5); m.ly1 = y; m.lh = 0; m.a0 = f.angle; m.a1 = angle; m.perch = perch;
}
function travel(f: Foe, k: number): void { glide(f, smooth(k)); f.angle = lerp(get(f, 'a0'), get(f, 'a1'), smooth(k * 1.6)); f.grounded = false; }
/** Where she'd hang over column x: low enough to jump at. */
function hang(s: State, f: Foe, x: number): number { const g = floorAt(s.world, x, get(f, 'ay'), 9), c = ceilingAt(s.world, x, g + 1); f.mind.ceil = c; return Math.max(g + 0.5, Math.min(g + 4.2, c - f.h - 0.6)); }
/** Hold still aloft: sway on the thread, or cling. On the ground, stand. */
function hold(s: State, f: Foe, dt: number): void {
  if (!get(f, 'perch')) { f.angle = 0; halt(s, f, dt); return; }
  f.vx = f.vy = 0; if (get(f, 'perch') === THREAD) f.y = lerp(f.y, hang(s, f, f.x) + Math.sin(s.time * 1.7) * 0.25, Math.min(1, dt * 3));
}
const watch = (s: State, f: Foe, dt: number, k: number): void => { if (k < 0.7) face(s, f); hold(s, f, dt); };

const moves: Moves = {
  climb: {
    anim: 'leap', windup: 0.3, active: 0.8, recover: 0.2, whole: true, wind: hold,
    go(s, f) {
      const m = f.mind, r = s.random(), ax = get(f, 'ax'), side = prey(s).x > ax ? -1 : 1, g = floorAt(s.world, f.x, get(f, 'ay'), 9), c = ceilingAt(s.world, f.x, g + 1);
      m.aloft = 0;
      if (r < 0.25 && c - g > 8 && c - g < 18) { m.ceil = c; plan(s, f, f.x, c - f.h, Math.PI, CEILING); return; }
      if (r < 0.5) for (let i = 4; i < 26; i++) { const tx = Math.floor(ax + side * i); if (!s.world.solid(tx, g + 5) || !s.world.solid(tx, g + 6)) continue; plan(s, f, side > 0 ? tx - 2.2 : tx + 3.2, g + 3.4, (side * Math.PI) / 2, WALL); return; }
      const x = clamp(prey(s).x + side * 5, ax - ARENA, ax + ARENA); plan(s, f, x, hang(s, f, x), 0, THREAD);
    },
    act(_s, f, _dt, k) { travel(f, k); }, rest: hold,
  },
  threads: {   // seams drawn round the hero: seen for 0.8 s, then pulled tight. There is always a gap of about three tiles
    anim: 'cast', windup: 0.6, active: 0.3, recover: 0.9, reach: 12, wind: watch,
    go(s, f) {
      const p = prey(s), g = floorAt(s.world, p.x, p.y, 6), n = f.phase > 1 ? 6 : 5, at = p.x - ((n - 1) / 2) * 3.4 + (s.random() - 0.5) * 2.5, lean = (s.random() - 0.5) * 5;
      for (let i = 0; i < n; i++) { const x = at + i * 3.4; zone(s, 'thread', x, g - 0.3, 0.32, 1.45, 0.8, f.damage * 0.85, x + lean, g + 9); }
      if (f.phase > 1) zone(s, 'thread', p.x - 11, g + 3.4, 0.32, 1.45, 0.8, f.damage * 0.85, p.x + 11, g + 3.4 + (s.random() - 0.5) * 2);
    }, act: hold, rest: hold,
  },
  needles: {
    anim: 'throw', windup: 0.65, active: 0.62, recover: 0.75, reach: 14, wind: watch,
    act(s, f, dt, k) {
      face(s, f); hold(s, f, dt); const n = get(f, 'count'); if (n >= 2 || k < n * 0.8) return;
      f.mind.count = n + 1; const p = prey(s), x = f.x + f.facing * 1.6, y = f.y + f.h * 0.55, at = Math.atan2(p.y + 1.2 - y, p.x - x), many = f.phase > 1 ? 5 : 4;
      for (let i = 0; i < many; i++) shoot(s, f, 'needle', x, y, at + (i - (many - 1) / 2) * 0.17 + (n ? 0.085 : 0), 19, 0.35, 0.6, 1.8);
    }, rest: hold,
  },
  pounce: {
    anim: 'dive', windup: 0.8, active: 0.34, recover: 0.65, reach: 3, whole: true,
    wind(s, f, dt, k) { face(s, f); f.vx = f.vy = 0; f.y += (k < 0.7 ? 1.4 : -1) * dt; f.angle = lerp(f.angle, 0, Math.min(1, dt * 8)); if (k < 0.7) f.x += clamp(prey(s).x - f.x, -1, 1) * 9 * dt; },
    go(s, f) { const x = f.x + clamp(prey(s).x - f.x, -3, 3); plan(s, f, x, floorAt(s.world, x, prey(s).y, 9), 0, GROUND); },
    act(s, f, _dt, k) { glide(f, k * k); f.angle = 0; hitBox(s, f, -2, 2, -0.4, 2, 1.2); }, end(s, f) { f.angle = 0; clearBody(s, f, 0.5, 40); shockwave(s, f, f.x, 5, 0.7); blast(s, f.x, f.y, 2.5, 0.6); }, rest: hold,
  },
  shears: {
    anim: 'slashA', windup: 0.55, active: 0.14, recover: 0.14, reach: 5,
    wind(s, f, dt, k) { if (k < 0.6) face(s, f); hold(s, f, dt); }, act(s, f, dt) { drive(f, f.facing * 12, dt, 170); trudge(s, f, dt); hitBox(s, f, 0.3, 4.8, 0, 3.8, 0.95); }, rest: hold, next: () => 'snip',
  },
  snip: {
    anim: 'thrust', windup: 0.36, active: 0.14, recover: 1.05, reach: 6,
    wind: hold, act(s, f, dt) { drive(f, f.facing * 15, dt, 200); trudge(s, f, dt); hitBox(s, f, 0.3, 5.8, 0.3, 2.8, 1.1); }, rest: hold,
  },
  cocoons: {
    anim: 'cast', windup: 0.9, active: 0.3, recover: 0.9, reach: 9, wind: watch,
    go(s, f) {
      const m = f.mind, w = s.world; m.coT = 2.8; let made = 0;
      for (const d of [-6, 6, 10, -10]) {
        const x = Math.floor(prey(s).x + d), y = floorAt(w, x, prey(s).y, 7); if (made > 2) break;
        if (w.solid(x + 1, y) || w.solid(x + 1, y + 1) || w.thing(x, y) || w.thing(x + 1, y) || w.thing(x, y + 1) || w.thing(x + 1, y + 1)) continue;
        const id = s.nextId++; w.addThing({ id, kind: 'cocoon', x, y, w: 2, h: 2, hp: 18, variant: 1, open: false, biome: 'silk', hit: 0 }); m[`co${made++}`] = id;
      }
    }, act: hold, rest: hold,
  },
  // ---- in the dark. The wing-eyes light for each of these, and while they're lit she can be hurt properly
  swoop: {
    anim: 'dive', windup: 0.9, active: 0.8, recover: 1.5, reach: 4, whole: true,
    wind(s, f, dt, k) { face(s, f); f.angle = lerp(f.angle, 0, Math.min(1, dt * 8)); if (k < 0.75) f.y = lerp(f.y, hang(s, f, f.x) + 0.8, Math.min(1, dt * 4)); f.x -= f.facing * 1.5 * dt; },
    go(s, f) { const p = prey(s), x = clamp(p.x + f.facing * 8, get(f, 'ax') - ARENA - 3, get(f, 'ax') + ARENA + 3); plan(s, f, x, floorAt(s.world, x, p.y, 9), 0, GROUND); f.mind.dip = p.y + 0.3; },
    act(s, f, _dt, k) { glide(f, k); f.y = lerp(lerp(get(f, 'ly0'), get(f, 'dip'), smooth(k * 2)), get(f, 'ly1'), smooth(k * 2 - 1)); f.grounded = false; hitBox(s, f, -2.1, 2.1, 0.1, 3, 1.15); }, end(s, f) { clearBody(s, f, 0.5, 40); face(s, f); }, rest: hold,
  },
  pinwheel: {   // needles every way at once, then the same again turned half a gap
    anim: 'spin', windup: 0.9, active: 0.9, recover: 1.2, reach: 12, wind: watch,
    act(s, f, dt, k) { hold(s, f, dt); const n = get(f, 'count'); if (n > 1 || k < n * 0.7) return; f.mind.count = n + 1; for (let i = 0; i < 12; i++) { const a = ((i + n / 2) / 12) * Math.PI * 2; shoot(s, f, 'needle', f.x + Math.cos(a), f.y + f.h / 2 + Math.sin(a), a, 11, 0.35, 0.65, 2.4); } }, rest: hold,
  },
};

export const loom: BossBrain = {
  moves, phases: [0.66, 0.33], intro: 2.1, shift: 2, death: 4.6,
  arrive(s, f) { f.mind.perch = THREAD; const y = hang(s, f, f.x); f.y = Math.min(Math.max(y, get(f, 'ceil') - 1), y + 9); f.mind.from = f.y; },
  entering(s, f, _dt, k) { face(s, f); f.y = lerp(get(f, 'from'), hang(s, f, f.x), smooth(k / 0.75)); f.vx = f.vy = 0; },
  change(s, f) { const m = f.mind; m.wait = 0.1; m.aloft = 0; plan(s, f, f.x, hang(s, f, f.x), 0, THREAD); if (f.phase > 2) m.tempo = 0.88; },
  changing(s, f, dt, k) { if (k < 0.5) travel(f, k * 2); else hold(s, f, dt); },
  think(s, f, dt) {
    const m = f.mind, d = away(s, f), perch = get(f, 'perch'); face(s, f); m.wait = get(f, 'wait') - dt;
    if (perch === GROUND) {
      f.angle = 0; drive(f, d > 3.4 ? f.facing * 8 : 0, dt, 50); trudge(s, f, dt); if (m.wait > 0 || (d > 6 && m.wait > -0.7)) return;
      m.wait = 0.3 + s.random() * 0.3;
      if (get(f, 'cuts') >= 2 || get(f, 'blocked') > 0.3 || d > 9 || prey(s).y > f.y + 5) { m.cuts = 0; m.blocked = 0; begin(s, f, moves, 'climb'); } else { m.cuts = get(f, 'cuts') + 1; begin(s, f, moves, 'shears'); }
      return;
    }
    if (perch === THREAD) { const x = clamp(prey(s).x - f.facing * 4.5, get(f, 'ax') - ARENA, get(f, 'ax') + ARENA); f.x += clamp(x - f.x, -1, 1) * 3.5 * dt; }
    hold(s, f, dt); if (m.wait > 0) return;
    m.wait = 0.35 + s.random() * 0.45; m.aloft = get(f, 'aloft') + 1;
    if (get(f, 'aloft') > (perch === THREAD ? 3 : 2)) { m.aloft = 0; m.cuts = 0; begin(s, f, moves, f.phase > 2 && s.random() < 0.6 ? 'swoop' : 'pounce'); return; }
    const brood = s.foes.filter((o) => o.kind === 'spiderling' && o.state !== 'dying').length;
    begin(s, f, moves, choose(s, f, moves, f.phase === 1 ? [['threads', 3], ['needles', 3]]
      : f.phase === 2 ? [['cocoons', get(f, 'coT') > 0 || brood > 3 ? 0 : 4], ['threads', 3], ['needles', 2]]
      : [['pinwheel', 3], ['threads', 3], ['swoop', perch === THREAD ? 2.5 : 0], ['needles', 1]]));
  },
  always(s, f, dt) {
    const m = f.mind, a = f.action;
    // Lit whenever she must look to work: the end of each windup, and the pause after.
    const lit = f.phase > 2 && (f.state === 'stagger' || (a !== null && (a.phase === 'recover' ? a.duration > 0.6 && a.k < 0.85 : a.phase === 'active' || a.k > 0.35)));
    m.eye = clamp(get(f, 'eye') + (lit ? 5 : -4) * dt, 0, 1);
    const hurt = (m.hp0 ?? f.health) - f.health;
    if (lit && m.eye > 0.5 && hurt > 0 && f.health > 1) { const more = Math.min(f.health - 1, Math.round(hurt * EYE_BONUS)); f.health -= more; s.events.push({ type: 'hit', foe: f.id, kind: f.kind, x: f.x, y: f.y + f.h * 0.7, dx: f.facing, dy: 0, damage: more, power: 0.9, crit: true, how: 'heavy' }); }
    m.hp0 = f.health;
    if (get(f, 'coT') > 0 && (m.coT = m.coT! - dt) <= 0) for (let i = 0; i < 3; i++) {
      const id = get(f, `co${i}`), t = s.world.things.get(id); m[`co${i}`] = 0; if (!id || !t) continue;   // cut open in time: nothing hatches
      s.world.removeThing(id); s.events.push({ type: 'thingbreak', id, thing: 'cocoon', x: t.x, y: t.y, w: 2, h: 2, biome: 'silk' });
      if (f.state !== 'dying') for (let j = 0; j < 2; j++) spawnFoe(s, 'spiderling', t.x + 0.6 + j * 0.8, t.y + 0.1).mind.summoned = 1;
    }
  },
  // The thread holds a moment, then doesn't.
  dying(s, f, dt, k) {
    f.mind.coT = Math.min(get(f, 'coT'), 0.01); f.vx = 0; if (k < 0.25) { f.vy = 0; f.grounded = false; return; }
    f.angle = lerp(f.angle, 0, Math.min(1, dt * 3)); trudge(s, f, dt); if (f.grounded && !get(f, 'thud')) { f.mind.thud = 1; blast(s, f.x, f.y, 3, 0.7); }
  },
};
