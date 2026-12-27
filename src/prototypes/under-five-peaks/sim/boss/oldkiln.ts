/**
 * Old Kiln, the Unfired King. A giant, then a gilded giant, then what was inside: a small wet clay ox that never got fired.
 * mind: belly 0-1 how open the furnace door is; heat 0-1; bare seconds until he glazes himself again; quit 1 once he has sat down for good.
 */
import type { Foe, State } from '../../types';
import { aimLeap, away, begin, blast, choose, clamp, clearBody, drive, enter, face, floorAt, get, glide, halt, hitBox, lob, prey, shockwave, shoot, smooth, trudge, zone, type BossBrain, type Moves } from './core';

const ARENA = 21;
const SMALL = { w: 2, h: 2.7 };
const fist = (s: State, f: Foe, r: number, power: number): void => { const x = f.x + f.facing * 4.2; shockwave(s, f, x, r, 0.7); blast(s, x, f.y, 3, power); };
/** Embers left along the floor behind him. */
const trail = (s: State, f: Foe, every: number): void => { const x = Math.round(f.x / every); if (x !== get(f, 'print')) { f.mind.print = x; zone(s, 'fire', f.x, f.y, 0.7, 2.2, 0.35, f.damage * 0.4); } };

const moves: Moves = {
  fist: {
    anim: 'slashA', windup: 0.78, active: 0.14, recover: 0.7, reach: 7,
    wind(s, f, dt, k) { if (k < 0.55) face(s, f); halt(s, f, dt); }, act(s, f, dt) { halt(s, f, dt); hitBox(s, f, 0.5, 7, 0, 4, 1); }, end(s, f) { fist(s, f, 5, 0.6); }, rest: halt,
    next: (s, f) => (away(s, f) < 8 && f.phase === 2 ? 'otherfist' : null),
  },
  otherfist: { anim: 'slashB', windup: 0.5, active: 0.14, recover: 0.95, reach: 7, wind: halt, act(s, f, dt) { halt(s, f, dt); hitBox(s, f, 0.5, 7, 0, 4, 1); }, end(s, f) { fist(s, f, 5, 0.6); }, rest: halt },
  bothfists: {
    anim: 'slam', windup: 1, active: 0.16, recover: 1.35, reach: 7,
    wind(s, f, dt, k) { if (k < 0.6) face(s, f); halt(s, f, dt); }, act(s, f, dt) { halt(s, f, dt); hitBox(s, f, -0.5, 7, 0, 5, 1.35); }, end(s, f) { fist(s, f, 14, 1); }, rest: halt,
  },
  drips: {   // the crown boils over
    anim: 'roar', windup: 0.85, active: 0.9, recover: 0.9, reach: 14, wind(s, f, dt) { face(s, f); halt(s, f, dt); },
    act(s, f, dt, k) {
      halt(s, f, dt); const most = f.phase > 1 ? 8 : 6, n = get(f, 'count'); if (n >= most || k < n / most) return;
      f.mind.count = n + 1; const p = prey(s); lob(s, f, 'drip', f.x + (n % 2 ? 0.7 : -0.7), f.y + f.h + 0.6, p.x + (n === 0 ? 0 : (s.random() - 0.5) * 17), p.y + 0.3, 1.05 + s.random() * 0.35, 0.55, 0.65);
    }, rest: halt,
  },
  furnace: {   // the belly door: get behind him
    anim: 'cast', windup: 0.95, active: 1.3, recover: 1.15, reach: 8,
    wind(s, f, dt, k) { if (k < 0.7) face(s, f); halt(s, f, dt); f.mind.belly = smooth(k); },
    act(s, f, dt) {
      halt(s, f, dt); const m = f.mind; m.belly = 1; m.gust = get(f, 'gust') + dt; hitBox(s, f, 1.5, 8.2, 0, 3.8, 0.8, true);
      if (m.gust > 0.16) { m.gust = 0; const x = f.x + f.facing * (2.6 + s.random() * 5.4); zone(s, 'fire', x, floorAt(s.world, x, f.y, 4), 0.9, 0.7, 0, f.damage * 0.3); }
    },
    rest(s, f, dt, k) { halt(s, f, dt); f.mind.belly = 1 - smooth(k); },
  },
  charge: {
    anim: 'charge', windup: 1, active: 2, recover: 1.1, reach: 4, whole: true,
    wind(s, f, dt, k) { if (k < 0.75) face(s, f); drive(f, k > 0.7 ? -f.facing * 1.5 : 0, dt); trudge(s, f, dt); },
    act(s, f, dt, k) {
      drive(f, f.facing * 16, dt, 42); trudge(s, f, dt); hitBox(s, f, -1.5, 3.6, 0, 5, 1.25); if (f.phase === 2) trail(s, f, 1.6);
      const wall = get(f, 'blocked') > 0.02 || (f.x - get(f, 'ax')) * f.facing > ARENA;
      if (wall && k > 0.1) { f.mind.blocked = 0; blast(s, f.x + f.facing * 3, f.y + 3, 4, 1); shockwave(s, f, f.x, 8, 0.7); enter(f, 'stagger', 1.9); }   // horns in the wall
      else if ((prey(s).x - f.x) * f.facing < -7) f.action!.k = 1;
    }, rest: halt,
  },
  reglaze: { anim: 'guard', windup: 0.9, active: 0.3, recover: 0.3, wind: halt, go(_s, f) { f.armoured = true; f.mind.cracked = 0; }, act: halt, rest: halt },
  shards: {   // flicks loose glaze off his shoulders
    anim: 'slashC', windup: 0.7, active: 0.2, recover: 0.8, reach: 12, wind(s, f, dt) { face(s, f); halt(s, f, dt); },
    go(s, f) { const p = prey(s), y = f.y + 5, at = Math.atan2(p.y + 1 - y, p.x - f.x || 1); for (let i = 0; i < 6; i++) shoot(s, f, 'shard', f.x + f.facing * 2, y, at + (i - 2.5) * 0.2, 16, 0.4, 0.6, 1.8); }, act: halt, rest: halt,
  },
  leapback: {
    anim: 'leap', windup: 0.6, active: 0.7, recover: 0.9, reach: 4, whole: true, wind: halt,
    go(s, f) { const x = f.x + clamp(prey(s).x - f.x, -24, 24); aimLeap(s, f, x, floorAt(s.world, x, prey(s).y, 20), 5); },
    act(s, f, _dt, k) { glide(f, k); if (k > 0.75) hitBox(s, f, -f.w / 2, f.w / 2, -0.4, 2, 1.1); }, end(s, f) { clearBody(s, f, 0.5, 80); shockwave(s, f, f.x, 9, 0.7); blast(s, f.x, f.y, 4, 0.9); }, rest: halt,
  },
  // ---- the small one
  butt: {
    anim: 'charge', windup: 0.5, active: 0.36, recover: 0.42, reach: 3,
    start(_s, f) { f.mind.butts = get(f, 'butts') + 1; },
    wind(s, f, dt, k) { if (k < 0.7) face(s, f); halt(s, f, dt); }, act(s, f, dt) { drive(f, f.facing * 24, dt, 260); trudge(s, f, dt); hitBox(s, f, -0.8, 1.5, 0, 2.6, 0.75); }, rest: halt,
    next: (_s, f) => (get(f, 'butts') < 3 ? 'butt' : 'pant'),
  },
  pant: { anim: 'guard', windup: 0.1, active: 0.1, recover: 1.35, start(_s, f) { f.mind.butts = 0; }, wind: halt, act: halt, rest: halt },
  tantrum: {   // stamps the floor until it stops helping
    anim: 'slam', windup: 0.6, active: 1.35, recover: 1.4, reach: 3, wind(s, f, dt) { face(s, f); halt(s, f, dt); },
    act(s, f, dt, k) { halt(s, f, dt); const n = get(f, 'count'); if (n > 2 || k < n * 0.42) return; f.mind.count = n + 1; f.mind.hit = 0; hitBox(s, f, -1.8, 1.8, 0, 1.4, 0.7); shockwave(s, f, f.x, 9, 0.6, 15); blast(s, f.x, f.y, 1.6, 0.35); }, rest: halt,
  },
  bounce: {
    anim: 'leap', windup: 0.42, active: 0.52, recover: 0.55, reach: 3, whole: true, wind(s, f, dt) { face(s, f); halt(s, f, dt); },
    go(s, f) { const x = f.x + clamp(prey(s).x - f.x, -10, 10); aimLeap(s, f, x, floorAt(s.world, x, prey(s).y, 12), 5); }, act(s, f, _dt, k) { glide(f, k); if (k > 0.55) hitBox(s, f, -1, 1, -0.3, 2, 0.8); },
    end(s, f) { clearBody(s, f, 0.4, 20); for (const d of [-1.6, 1.6]) zone(s, 'fire', f.x + d, floorAt(s.world, f.x + d, f.y, 4), 0.9, 2, 0.3, f.damage * 0.4); blast(s, f.x, f.y, 1.6, 0.4); }, rest: halt,
  },
  spill: {   // the little fire that's left, thrown up in the air
    anim: 'roar', windup: 0.6, active: 0.5, recover: 0.85, reach: 10, wind: halt,
    act(s, f, dt, k) { halt(s, f, dt); const n = get(f, 'count'); if (n > 4 || k < n / 5) return; f.mind.count = n + 1; lob(s, f, 'drip', f.x, f.y + 2.8, prey(s).x + (n - 2) * 3, prey(s).y + 0.3, 0.95, 0.45, 0.55); }, rest: halt,
  },
};

export const oldkiln: BossBrain = {
  moves, phases: [0.66, 0.3], intro: 2.4, shift: 2.6, death: 6.5,
  arrive() { /* built where he stands */ },
  entering(s, f, dt, k) { face(s, f); halt(s, f, dt); f.mind.heat = smooth((k - 0.4) * 2); if (k > 0.62 && !get(f, 'landed')) { f.mind.landed = 1; fist(s, f, 4, 0.9); } },
  change(s, f) { const m = f.mind; m.wait = 0.2; m.belly = 0; f.vx = 0; if (f.phase === 2) return; f.armoured = false; m.butts = 0; f.w = SMALL.w; f.h = SMALL.h; blast(s, f.x, f.y + 4, 7, 1); },
  changing(s, f, dt, k) { halt(s, f, dt); if (f.phase === 2 && k > 0.7) f.armoured = true; },
  think(s, f, dt) {
    const m = f.mind, d = away(s, f); face(s, f); m.wait = get(f, 'wait') - dt;
    if (f.phase < 3) {
      drive(f, d > 5.5 ? f.facing * 4.4 : 0, dt, 24); trudge(s, f, dt); if (m.wait > 0 || !f.grounded) return;
      m.wait = 0.4 + s.random() * 0.5;
      if (get(f, 'blocked') > 0.4 || d > 24 || prey(s).y > f.y + 7 || prey(s).y < f.y - 5) { m.blocked = 0; begin(s, f, moves, 'leapback'); return; }
      if (f.phase === 2 && !f.armoured && get(f, 'bare') <= 0) { begin(s, f, moves, 'reglaze'); return; }
      const near = d < 8;
      begin(s, f, moves, choose(s, f, moves, [['fist', near ? 4 : 0], ['bothfists', near ? 2 : 0.5], ['furnace', near ? 2.2 : 0.6], ['charge', near ? 1 : 4], ['drips', near ? 1 : 2.4], ['shards', f.phase === 2 ? 1.6 : 0]]));
      return;
    }
    // Nearly out. He sits down; hit him, or wait and he goes cold by himself.
    if (f.health < f.maxHealth * 0.035) { if (!get(f, 'quit')) { m.quit = 1; m.cold = 11; } halt(s, f, dt); m.cold = m.cold! - dt; if (m.cold <= 0) m.spent = 1; return; }
    drive(f, d > 3 ? f.facing * 9 : d < 1.6 ? -f.facing * 6 : 0, dt, 60); trudge(s, f, dt); if (m.wait > 0 || !f.grounded) return;
    m.wait = 0.25 + s.random() * 0.35;
    if (get(f, 'blocked') > 0.2 || prey(s).y > f.y + 5) { m.blocked = 0; begin(s, f, moves, 'bounce'); return; }
    begin(s, f, moves, choose(s, f, moves, [['butt', 4], ['tantrum', d < 6 ? 2 : 0.6], ['bounce', 2.4], ['spill', 1.4]]));
  },
  always(_s, f, dt) {
    const m = f.mind; m.bare = Math.max(0, get(f, 'bare') - dt);
    // foes.ts drops `armoured` when a heavy gets through. The crack staggers him and leaves him bare a while.
    if (f.phase === 2 && get(f, 'glazed') && !f.armoured && f.state !== 'dying') { m.bare = 11; m.belly = 0; enter(f, 'stagger', 3); f.vx = 0; }
    m.glazed = f.armoured ? 1 : 0; if (!f.action && get(f, 'belly')) m.belly = Math.max(0, m.belly! - dt * 3);
  },
  dying(s, f, dt) { halt(s, f, dt); },
};
