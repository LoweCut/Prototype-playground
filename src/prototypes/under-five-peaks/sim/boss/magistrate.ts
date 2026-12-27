/**
 * The Dune Magistrate. Distance and patience: he keeps to staff's length, sends clones, then rules from underground.
 * mind: c0 c1 clone ages in seconds (0 none) with c0x c0y c0f (facing); depth 0-1 how far under the sand he is; calm (wait before more twisters).
 */
import type { Foe, State } from '../../types';
import { aimLeap, away, begin, blast, choose, clamp, clearBody, drive, enter, face, floorAt, get, glide, halt, hitBox, hitWorld, lerp, lob, prey, shockwave, shoot, smooth, struck, trudge, zone, type BossBrain, type Moves } from './core';

const TALL = 6.6, EARS = 1.5, ARENA = 19;
export const CLONE = { rise: 0.55, slam: 1.2, crumble: 1.45, gone: 2.1 };
const slam = (s: State, f: Foe, r: number): void => { const x = f.x + f.facing * 4.4; shockwave(s, f, x, r, 0.7); blast(s, x, f.y, 2, 0.5); };
function sink(f: Foe, k: number): void { f.mind.depth = k; f.h = lerp(TALL, EARS, k); }
function popUp(s: State, f: Foe): void { sink(f, 0); f.y = floorAt(s.world, f.x, f.y, 6); f.vx = 0; }
function fan(s: State, f: Foe, y: number, at: number, n: number, gap: number): void { for (let i = 0; i < n; i++) shoot(s, f, 'sandblade', f.x + Math.cos(at) * 1.2, y, at + (i - (n - 1) / 2) * gap, 15, 0.55, 0.75, 1.6); }

const moves: Moves = {
  gavel: {
    anim: 'smash', windup: 0.74, active: 0.14, recover: 0.85, reach: 6,
    wind(s, f, dt, k) { if (k < 0.6) face(s, f); halt(s, f, dt); }, act(s, f, dt) { halt(s, f, dt); hitBox(s, f, 0.6, 6, 0, 3.4, 1.05); }, end(s, f) { slam(s, f, 5); }, rest: halt,
  },
  order: {   // three quick raps, each a step nearer
    anim: 'smash', windup: 0.6, active: 0.14, recover: 0.2, reach: 6,
    wind(s, f, dt, k) { if (k < 0.5) face(s, f); drive(f, away(s, f) > 3 ? f.facing * 7 : 0, dt, 60); trudge(s, f, dt); }, act(s, f, dt) { halt(s, f, dt); hitBox(s, f, 0.6, 6, 0, 3.4, 0.85); },
    end(s, f) { slam(s, f, 3); f.mind.raps = get(f, 'raps') + 1; }, rest: halt, next: (_s, f) => (get(f, 'raps') < 3 ? 'order' : 'adjourn'),
  },
  adjourn: { anim: 'guard', windup: 0.1, active: 0.1, recover: 1, wind: halt, act: halt, rest: halt },
  throwgavel: {
    anim: 'throw', windup: 0.62, active: 0.5, recover: 0.65, reach: 14,
    wind(s, f, dt) { face(s, f); halt(s, f, dt); },
    act(s, f, dt, k) {
      halt(s, f, dt); const n = get(f, 'count'), most = f.phase > 1 ? 3 : 2; if (n >= most || k < n / most) return;
      f.mind.count = n + 1; face(s, f); const p = prey(s); lob(s, f, 'gavel', f.x + f.facing * 1.4, f.y + 5.2, p.x + n * 2.6 * (s.hero.vx > 0 ? 1 : -1), p.y + 0.8, 0.75 + n * 0.12, 0.7, 0.8);
    }, rest: halt,
  },
  hop: {   // over the hero's head, so he's never cornered
    anim: 'leap', windup: 0.42, active: 0.62, recover: 0.5, reach: 3, whole: true,
    wind: halt,
    go(s, f) { const x = clamp(prey(s).x + (prey(s).x > f.x ? 5 : -5), get(f, 'ax') - ARENA, get(f, 'ax') + ARENA); aimLeap(s, f, x, floorAt(s.world, x, prey(s).y, 10), 6); },
    act(s, f, _dt, k) { glide(f, k); if (k > 0.8) hitBox(s, f, -1.2, 1.2, -0.5, 1.6, 0.8); }, end(s, f) { clearBody(s, f, 0.5, 40); face(s, f); blast(s, f.x, f.y, 1.5, 0.25); }, rest: halt,
  },
  clones: {
    anim: 'cast', windup: 0.8, active: 0.3, recover: 1, reach: 8,
    wind(s, f, dt) { face(s, f); halt(s, f, dt); },
    go(s, f) { const m = f.mind, x = prey(s).x; for (let i = 0; i < 2; i++) { const d = i ? 5 : -5; m[`c${i}`] = 0.001; m[`c${i}x`] = x + d; m[`c${i}y`] = floorAt(s.world, x + d, prey(s).y, 9); m[`c${i}f`] = -Math.sign(d); } }, act: halt, rest: halt,
  },
  burrow: {
    anim: 'dive', windup: 0.7, active: 2, recover: 0.02, reach: 2, whole: true,
    wind(s, f, dt, k) { halt(s, f, dt); sink(f, smooth(k)); f.mind.hp0 = f.health; },
    act(s, f, dt, k) {   // only the ears show. They lean the way he's going, and they can be hit
      sink(f, 1); const d = prey(s).x - f.x; drive(f, clamp(d * 4, -10.5, 10.5), dt, 45); if (Math.abs(d) > 1) f.facing = d > 0 ? 1 : -1;
      f.x = clamp(f.x + f.vx * dt, 5, s.world.w - 5); f.y = lerp(f.y, floorAt(s.world, f.x, prey(s).y, 8), Math.min(1, dt * 14)); f.grounded = true;
      if (f.health < get(f, 'hp0') - 0.5) { popUp(s, f); enter(f, 'stagger', 1.9); blast(s, f.x, f.y, 2, 0.5); }
      else if (k > 0.35 && Math.abs(d) < 0.8 && s.hero.grounded) f.action!.k = 1;
    }, rest() { /* still under */ }, next: () => 'erupt',
  },
  erupt: {
    anim: 'leap', windup: 0.6, active: 0.6, recover: 1.15, reach: 3, whole: true,
    wind(_s, f) { f.vx = 0; sink(f, 1); },
    go(s, f) { popUp(s, f); hitBox(s, f, -2.3, 2.3, 0, 7, 1.25); blast(s, f.x, f.y, 3, 0.9); aimLeap(s, f, f.x + f.facing * 0.5, f.y, 5); fan(s, f, f.y + 3, Math.PI / 2, f.phase > 2 ? 7 : 5, 0.42); },
    act(s, f, _dt, k) { glide(f, k); if (k < 0.3) hitBox(s, f, -2, 2, -2, 6, 1.25); }, end(s, f) { clearBody(s, f, 0.5, 40); }, rest: halt,
  },
  blades: {
    anim: 'slashC', windup: 0.72, active: 0.2, recover: 0.85, reach: 10,
    wind(s, f, dt, k) { if (k < 0.8) face(s, f); halt(s, f, dt); },
    go(s, f) { const p = prey(s); fan(s, f, f.y + 2.6, Math.atan2(p.y + 1.2 - f.y - 2.6, (p.x - f.x) || 1), f.phase > 2 ? 5 : 4, 0.3); }, act: halt, rest: halt,
  },
  twisters: {
    anim: 'roar', windup: 1, active: 1.6, recover: 1.1, reach: 20,
    wind: halt,
    go(s, f) { f.mind.calm = 9; for (let i = 0; i < 2; i++) { const d = i ? -1 : 1, x = clamp(get(f, 'ax') - d * (ARENA + i * 6), 3, s.world.w - 3); zone(s, 'twister', x, floorAt(s.world, x, get(f, 'ay'), 10), 1.3, 6.4, 0.8, f.damage * 0.9, x, d * 7.5); } },
    act: halt, rest: halt,
  },
};

export const magistrate: BossBrain = {
  moves, phases: [0.68, 0.34], intro: 2, shift: 1.8, death: 4.4,
  arrive(_s, f) { sink(f, 1); },
  entering(s, f, _dt, k) { face(s, f); sink(f, 1 - smooth((k - 0.35) / 0.4)); if (k > 0.36 && !get(f, 'landed')) { f.mind.landed = 1; blast(s, f.x, f.y, 3, 0.8); } },
  change(s, f) { popUp(s, f); f.mind.wait = 0.1; f.mind.tempo = f.phase > 2 ? 0.86 : 0.94; f.mind.boom = 0; },
  changing(s, f, dt, k) { halt(s, f, dt); if (k > 0.55 && !get(f, 'boom')) { f.mind.boom = 1; slam(s, f, 9); } },
  think(s, f, dt) {
    const m = f.mind, d = away(s, f); face(s, f); m.wait = get(f, 'wait') - dt; m.raps = 0;
    drive(f, d > 5.6 ? f.facing * 6.4 : d < 3 ? -f.facing * 4 : 0, dt, 40); trudge(s, f, dt);
    if (m.wait > 0 || !f.grounded) return;
    m.wait = 0.35 + s.random() * 0.45;
    if (get(f, 'blocked') > 0.3 || prey(s).y > f.y + 7) { m.blocked = 0; begin(s, f, moves, 'hop'); return; }
    const near = d < 6.5, clones = get(f, 'c0') || get(f, 'c1') ? 0 : 1;
    begin(s, f, moves, choose(s, f, moves, f.phase === 1 ? [['gavel', near ? 4 : 0.5], ['throwgavel', near ? 1.4 : 4], ['clones', clones * 2], ['hop', d < 2.6 ? 1.6 : 0.3]]
      : f.phase === 2 ? [['burrow', 3], ['blades', 2], ['order', near ? 3 : 0.5], ['throwgavel', near ? 0.6 : 2], ['clones', clones], ['hop', d < 2.6 ? 1 : 0.2]]
      : [['twisters', get(f, 'calm') ? 0 : 6], ['burrow', 2.5], ['blades', 2], ['order', near ? 3 : 1], ['clones', clones * 1.5], ['hop', 0.4]]));
  },
  always(s, f, dt) {
    const m = f.mind; m.calm = Math.max(0, get(f, 'calm') - dt);
    if (f.state !== 'strike' && f.state !== 'intro' && get(f, 'depth') > 0) popUp(s, f);
    for (let i = 0; i < 2; i++) {
      const c = `c${i}`, age = get(f, c); if (!age) continue;
      const x = m[`${c}x`]!, y = m[`${c}y`]!, dir = m[`${c}f`]!, to = age + dt; m[c] = to;
      if (age < CLONE.crumble && age > 0.25 && struck(s, f, `${c}s`, x, y, 1.8, 5)) { m[c] = CLONE.crumble; blast(s, x, y + 2, 1.5, 0.2); }   // one tap and they're sand
      else if (age < CLONE.slam && to >= CLONE.slam) { const hit = get(f, 'hit'); m.hit = 0; hitWorld(s, f, dir > 0 ? x : x - 4.8, dir > 0 ? x + 4.8 : x, y, y + 3, 0.75, x); m.hit = hit; blast(s, x + dir * 3.6, y, 1.6, 0.35); }
      if (to > CLONE.gone || f.state === 'dying') m[c] = 0;
    }
  },
  dying(s, f, dt, k) { halt(s, f, dt); if (k > 0.55 && !get(f, 'thud')) { f.mind.thud = 1; blast(s, f.x, f.y, 2.5, 0.6); for (const z of s.zones) if (z.kind === 'twister') z.life = Math.min(z.life, z.age); } },
};
