/**
 * Abbot Cinderpaw. Slow, close, honest: the boss that teaches reading a windup. His bell is on his back until half health;
 * then it's on a rope. mind: bell 0 worn / 1 loose, held 1 while he swings it, bx by (middle of its rim), bvx bvy, ba (tilt),
 * ring (seconds since it rang), deaf (cooldown on stunning him), roll (radians turned as a ball).
 */
import type { Foe, State } from '../../types';
import { aimLeap, away, begin, blast, choose, clamp, clearBody, drive, enter, face, floorAt, get, glide, halt, hitBox, hitWorld, lerp, prey, shockwave, shoot, smooth, struck, trudge, type BossBrain, type Moves } from './core';

const ROPE = 5.2, ARENA = 19;
/** Paw height the bell swings round. */
export const PIVOT = 3.4;
/** Bell on its rope at `a` radians round the paw: 0 = straight ahead, PI/2 up, PI behind. */
function swingBell(f: Foe, a: number, r: number): void { const m = f.mind; m.bx = f.x + Math.cos(a) * r * f.facing; m.by = Math.max(f.y, f.y + PIVOT - 1.1 + Math.sin(a) * r); m.ba = (a - Math.PI / 2) * f.facing; m.bvx = m.bvy = 0; m.held = 1; }
function ringBell(s: State, f: Foe): void { f.mind.ring = 0; s.events.push({ type: 'swing', who: f.id, move: 'bellring', anim: 'roar', x: get(f, 'bx'), y: get(f, 'by') + 1, angle: 0, reach: 3, charge: 1 }); }
const lunge = (s: State, f: Foe, dt: number, speed: number): void => { drive(f, f.facing * speed, dt, 160); trudge(s, f, dt); };

const moves: Moves = {
  swipe: {
    anim: 'slashA', windup: 0.62, active: 0.16, recover: 0.12, reach: 5.5,
    wind(s, f, dt, k) { if (k < 0.5) face(s, f); halt(s, f, dt); },
    act(s, f, dt) { lunge(s, f, dt, 11); hitBox(s, f, 0.5, 5.4, 0, 4.4, 1); }, rest: halt, next: () => 'backswipe',
  },
  backswipe: {
    anim: 'slashB', windup: 0.4, active: 0.16, recover: 0.95, reach: 5.8,
    wind: halt, act(s, f, dt) { lunge(s, f, dt, 13); hitBox(s, f, 0.3, 5.6, 0, 3.6, 1.1); }, rest: halt,
  },
  bellyslam: {
    anim: 'slam', windup: 0.8, active: 0.6, recover: 1.1, reach: 4, whole: true,
    wind(s, f, dt, k) { if (k < 0.6) face(s, f); halt(s, f, dt); },
    go(s, f) { const x = f.x + clamp(prey(s).x - f.x, -9, 9); aimLeap(s, f, x, floorAt(s.world, x, prey(s).y, 9), 4.2); },
    act(s, f, _dt, k) { glide(f, k); if (k > 0.72) hitBox(s, f, -2.6, 2.6, -0.4, 2.6, 1.2); },
    end(s, f) { clearBody(s, f, 0.5, 60); hitBox(s, f, -3.4, 3.4, 0, 1.6, 1.2); shockwave(s, f, f.x, 10, 0.8); blast(s, f.x, f.y + 0.3, 4, 0.8); }, rest: halt,
  },
  bellroll: {
    anim: 'charge', windup: 0.9, active: 2.6, recover: 1.35, reach: 3, whole: true,
    wind(s, f, dt, k) { if (k < 0.7) face(s, f); drive(f, k > 0.6 ? -f.facing * 2 : 0, dt); trudge(s, f, dt); },
    go(_s, f) { f.mind.turns = 0; f.mind.roll = 0; },
    act(s, f, dt, k) {
      const m = f.mind; drive(f, f.facing * 17, dt, 46); trudge(s, f, dt); m.roll = get(f, 'roll') + (f.vx * dt) / 2.1; hitBox(s, f, -2, 2, 0, 3.9, 1.15);
      // One bounce back off the arena's edge or a wall, then he runs out of puff.
      const past = (prey(s).x - f.x) * f.facing < -9, edge = (f.x - get(f, 'ax')) * f.facing > ARENA, wall = get(f, 'blocked') > 0.05;
      if (!past && !edge && !wall) return;
      if (get(f, 'turns') > 0) { if (k > 0.25) f.action!.k = 1; return; }
      m.turns = 1; m.hit = 0; f.facing = f.facing > 0 ? -1 : 1; f.vx = f.facing * 5; m.blocked = 0; blast(s, f.x - f.facing * 2, f.y + 1, 2, 0.4);
    }, rest: halt,
  },
  // ---- the bell on its rope
  overhead: {
    anim: 'smash', windup: 0.95, active: 0.26, recover: 1.3, reach: 7, whole: true,
    wind(s, f, dt, k) { if (k < 0.6) face(s, f); halt(s, f, dt); swingBell(f, Math.PI - smooth(k) * 0.9, lerp(3.4, 5, k)); },
    act(s, f, dt, k) { halt(s, f, dt); swingBell(f, lerp(Math.PI - 0.9, -0.36, k * k), 6); const m = f.mind; hitWorld(s, f, m.bx! - 1.6, m.bx! + 1.6, m.by! - 0.3, m.by! + 2.8, 1.35); },
    end(s, f) { const m = f.mind; m.by = floorAt(s.world, m.bx!, f.y, 6); m.ba = 0; m.held = 0; ringBell(s, f); shockwave(s, f, m.bx!, 11, 0.75); blast(s, m.bx!, m.by, 3, 0.9); }, rest: halt,
  },
  lowswing: {   // along the ground from behind to in front: jump it
    anim: 'slashC', windup: 0.8, active: 0.42, recover: 0.95, reach: 7, whole: true,
    wind(s, f, dt, k) { if (k < 0.55) face(s, f); halt(s, f, dt); swingBell(f, Math.PI, 5); const m = f.mind; m.by = lerp(m.by!, f.y + 0.1, Math.min(1, k * 2)); m.ba = -0.5 * f.facing; },
    act(s, f, dt, k) { const m = f.mind; drive(f, f.facing * 5, dt, 90); trudge(s, f, dt); m.bx = f.x + lerp(-5, 6.4, smooth(k)) * f.facing; m.by = f.y + 0.15; m.ba = 0.5 * f.facing; m.held = 1; hitWorld(s, f, m.bx - 1.5, m.bx + 1.5, m.by, m.by + 2.2, 1.2); },
    end(s, f) { const m = f.mind; m.held = 0; m.ba = 0; ringBell(s, f); blast(s, m.bx!, m.by!, 2, 0.4); }, rest: halt,
  },
  toll: {
    anim: 'roar', windup: 0.9, active: 1.5, recover: 1.15, reach: 12, whole: true,
    wind(s, f, dt, k) { face(s, f); halt(s, f, dt); const m = f.mind; m.held = 1; m.bx = lerp(get(f, 'bx'), f.x + f.facing * 2.9, Math.min(1, k * k)); m.by = lerp(get(f, 'by'), f.y + 0.9, Math.min(1, k * k)); m.ba = 0; },
    act(s, f, dt, k) {
      halt(s, f, dt); const m = f.mind; m.bx = f.x + f.facing * 2.9; m.by = f.y + 0.9; m.ba = Math.sin(get(f, 'ring') * 22) * 0.25 * Math.exp(-get(f, 'ring') * 3);
      // Low, low, high: jump, jump, then stay put.
      const n = get(f, 'count'); if (n > 2 || k < n * 0.36) return;
      m.count = n + 1; ringBell(s, f); for (const d of [0, Math.PI]) shoot(s, f, 'bellwave', m.bx + (d ? -1 : 1), f.y + (n === 2 ? 5.6 : 1.2), d, 12, 1.2, 0.8, 2);
    },
    end(_s, f) { f.mind.held = 0; }, rest: halt,
  },
};

export const cinderpaw: BossBrain = {
  moves, phases: [0.5], intro: 1.9, shift: 2, death: 4.2,
  // He falls in from beyond the edge of the screen, and the bell has the last word.
  arrive(s, f) { const m = f.mind; m.ring = 9; const x = f.x; f.x = clamp(x + (x > s.hero.x ? 13 : -13), 5, s.world.w - 5); aimLeap(s, f, x, get(f, 'ay'), 9); m.lh = 9; },
  entering(s, f, dt, k) {
    face(s, f); if (k < 0.45) { glide(f, k / 0.45); return; }
    if (!get(f, 'landed')) { f.mind.landed = 1; glide(f, 1); clearBody(s, f, 0.5, 60); f.mind.bx = f.x; f.mind.by = f.y + 3; ringBell(s, f); blast(s, f.x, f.y, 4, 1); }
    halt(s, f, dt);
  },
  change(_s, f) { const m = f.mind; f.vx = 0; m.bell = 1; m.held = 0; m.bx = f.x - f.facing * 1.6; m.by = f.y + 3.2; m.bvx = -f.facing * 4; m.bvy = 9; m.ba = 0; m.wait = 0.2; }, changing: halt,
  think(s, f, dt) {
    const m = f.mind, d = away(s, f); face(s, f); m.wait = get(f, 'wait') - dt;
    drive(f, d > 4 ? f.facing * (f.phase > 1 ? 6.2 : 5.2) : 0, dt, 30); trudge(s, f, dt);
    if (m.wait > 0 || !f.grounded || (d > 8 && m.wait > -1.1)) return;
    m.wait = f.phase > 1 ? 0.35 + s.random() * 0.4 : 0.5 + s.random() * 0.5;
    if (get(f, 'blocked') > 0.4 || prey(s).y > f.y + 5) { m.blocked = 0; begin(s, f, moves, 'bellyslam'); return; }
    const near = d < 6;
    begin(s, f, moves, choose(s, f, moves, f.phase === 1
      ? [['swipe', near ? 5 : 0], ['bellyslam', near ? 2 : 3], ['bellroll', near ? 1 : 4]]
      : [['overhead', d < 9 ? 3 : 1], ['lowswing', d < 9 ? 3 : 1], ['toll', 2.2], ['swipe', near ? 2 : 0], ['bellyslam', near ? 1 : 3]]));
  },
  always(s, f, dt) {
    const m = f.mind; m.ring = get(f, 'ring') + dt; m.deaf = Math.max(0, get(f, 'deaf') - dt);
    if (!get(f, 'bell')) return;
    if (!get(f, 'held')) {   // loose: it falls, tumbles upright, and drags behind him
      const ground = floorAt(s.world, m.bx!, m.by!, 12); m.bvy = get(f, 'bvy') - 50 * dt; m.bx = m.bx! + get(f, 'bvx') * dt; m.by = m.by! + m.bvy * dt;
      if (m.by <= ground) { if (m.bvy < -8) { ringBell(s, f); blast(s, m.bx, ground, 2, 0.5); m.bvy *= -0.25; } else m.bvy = 0; m.by = ground; m.bvx = get(f, 'bvx') * Math.exp(-dt * 6); }
      m.ba = get(f, 'ba') * Math.exp(-dt * 7);
      const gap = m.bx - f.x; if (Math.abs(gap) > ROPE && f.state !== 'dying') { m.bx = f.x + Math.sign(gap) * ROPE; m.ba = Math.sign(gap) * -0.22; }
    }
    // Strike the bell while he's beside it and he can't hear himself pray.
    if (f.state === 'dying' || f.state === 'shift' || (get(f, 'held') && f.action?.phase === 'active') || !struck(s, f, 'gong', m.bx!, m.by!, 2.6, 2.8)) return;
    ringBell(s, f); s.events.push({ type: 'clank', foe: f.id, x: m.bx!, y: m.by! + 1.4 });
    if (!get(f, 'deaf') && Math.abs(m.bx! - f.x) < 7.5) { m.deaf = 9; m.held = 0; enter(f, 'stagger', 2.7); blast(s, m.bx!, m.by! + 1.2, 3, 0.7); }
  },
  dying(s, f, dt, k) { halt(s, f, dt); if (k > 0.5 && !get(f, 'thud')) { f.mind.thud = 1; blast(s, f.x, f.y, 4, 1); if (get(f, 'bell')) ringBell(s, f); } },
};
