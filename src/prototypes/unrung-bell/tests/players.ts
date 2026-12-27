/** Seven model players run the whole climb. See run.mjs. */
import { createGame } from '../sim/game';
import { level, sides } from '../sim/level';
import { Enemy } from '../sim/foes/enemy';
import { KINDS } from '../sim/foes';
import type { HitOnFoe, World } from '../sim/ports';
import type { Encounter, Input, SparkId, Vec } from '../types';

declare const process: { env: Record<string, string | undefined> };
const F = 1 / 60;
const idle = (p: Partial<Input> = {}): Input => ({
  moveX: 0, moveZ: 0, sprintHeld: false, dodgePressed: false, lightPressed: false, heavyPressed: false, heavyHeld: false, guardPressed: false, guardHeld: false,
  shootPressed: false, shootHeld: false, tool: null, nextTool: false, lockPressed: false, lockShift: 0, gourdPressed: false, stillPressed: false, spiritPressed: false,
  interactPressed: false, aimYaw: 0, aimPitch: 0, ...p,
});

interface Skill {
  name: string; react: [number, number];
  /** Timing error (s) once a move is learnt, and before. */
  sd: number; rawSd: number; learn: number; lapse: number;
  /** Lights per opening. */
  lights: [number, number];
  style: 'parry' | 'dodge' | 'turtle' | 'kite' | 'mash';
  /** Chance per opening to spend qi. */
  shots: number; heavy: number; spells: number; drinkAt: number; wander: number;
}
export const PLAYERS: Skill[] = [
  { name: 'novice', react: [0.27, 0.32], sd: 0.08, rawSd: 0.15, learn: 4, lapse: 0.15, lights: [1, 2], style: 'parry', shots: 0.35, heavy: 0.4, spells: 0.3, drinkAt: 0.35, wander: 0.5 },
  { name: 'average', react: [0.23, 0.29], sd: 0.062, rawSd: 0.11, learn: 3, lapse: 0.06, lights: [1, 2], style: 'parry', shots: 0.7, heavy: 0.7, spells: 0.7, drinkAt: 0.5, wander: 0.25 },
  { name: 'parrier', react: [0.22, 0.25], sd: 0.045, rawSd: 0.08, learn: 2, lapse: 0.01, lights: [2, 3], style: 'parry', shots: 0.95, heavy: 1, spells: 1, drinkAt: 0.55, wander: 0.05 },
  { name: 'dodger', react: [0.23, 0.29], sd: 0.062, rawSd: 0.11, learn: 3, lapse: 0.06, lights: [1, 2], style: 'dodge', shots: 0.7, heavy: 0.7, spells: 0.7, drinkAt: 0.5, wander: 0.25 },
  { name: 'turtler', react: [0.25, 0.3], sd: 0.07, rawSd: 0.11, learn: 3, lapse: 0.05, lights: [0, 1], style: 'turtle', shots: 0, heavy: 0, spells: 0, drinkAt: 0.5, wander: 0.2 },
  { name: 'kiter', react: [0.23, 0.29], sd: 0.062, rawSd: 0.11, learn: 3, lapse: 0.06, lights: [0, 0], style: 'kite', shots: 1, heavy: 0, spells: 0, drinkAt: 0.5, wander: 0.2 },
  { name: 'masher', react: [0.26, 0.3], sd: 0.1, rawSd: 0.15, learn: 9, lapse: 0.5, lights: [99, 99], style: 'mash', shots: 0, heavy: 0.2, spells: 0, drinkAt: 0.35, wander: 0.5 },
];

/** How close in each long-reach move can't touch, by action name: players learn to stand there. */
const INNER = new Map<string, number>(Object.entries(KINDS).flatMap(([kind, k]) => k.strings.flatMap((s) => s.steps.filter((t) => t.move.inner).map((t) => [`${kind}.${t.move.name}`, t.move.inner!] as const))));

let current: FightLog | null = null;
const realHit = Enemy.prototype.hit;
Enemy.prototype.hit = function (this: Enemy, h: HitOnFoe, w: World) {
  if (current && this.boss && h.how !== 'fatal') { current.poise += h.poise; if (h.how === 'needle' || h.how === 'shell' || h.how === 'thread' || h.how === 'returned') current.shotPoise += h.poise; }
  return realHit.call(this, h, w);
};

export interface FightLog { poise: number; shotPoise: number; id: string; won: boolean; t: number; parries: number; hurt: number; shotDmg: number; dmg: number; earned: number; spent: number }
export interface Run { deaths: Record<string, number>; fights: FightLog[]; time: number; failed: string | null; kills: Record<string, number> }

export function playRun(skill: Skill, seed: number, only?: string[]): Run {
  let s = seed * 7919 + skill.name.length;
  const rnd = () => (s = (s * 48271) % 2147483647) / 2147483647;
  for (let i = 0; i < 5; i++) rnd();
  const gauss = () => Math.sqrt(-2 * Math.log(rnd() + 1e-9)) * Math.cos(2 * Math.PI * rnd());
  const game = createGame({ seed });
  const view = game.view, hero = view.hero;
  if (process.env.WHY) {
    const sui = (game as unknown as { sui: { strike(b: import('../sim/ports').Blow, shot?: boolean): string; t: number } }).sui;
    const real = sui.strike.bind(sui);
    sui.strike = (b, shot) => {
      const st = hero.state, t0 = sui.t, stam = hero.stamina;
      const r = real(b, shot);
      if (r === 'none') {
        const f = view.foes.find((q) => q.id === b.foe);
        const key = `${f?.kind}.${shot ? 'shot' : f?.action?.move ?? 'hazard'}/${st}${st === 'dodge' ? t0.toFixed(1) : ''}${stam <= 0 ? '/nostam' : ''}`;
        out.kills[key] = (out.kills[key] ?? 0) + 1;
        if (process.env.WHY === '2' && f?.action?.move === 'belleater.heldSlam' && st === 'move' && dbg-- > 0) console.log('hit', f.action.phase, f.action.k.toFixed(2), 'gap', Math.hypot(f.pos.x - hero.pos.x, f.pos.z - hero.pos.z).toFixed(1), 'lastPress', (elapsed - pressedAt).toFixed(2), pressedWhat, hero.stamina.toFixed(0));
      }
      return r as never;
    };
  }
  const out: Run = { deaths: {}, fights: [], time: 0, failed: null, kills: {} };
  const seen = new Map<string, number>();
  let elapsed = 0;
  let log: FightLog | null = null;
  const events = () => {
    for (const e of game.drain()) {
      if (!log) continue;
      if (e.type === 'parry') log.parries++;
      if (e.type === 'hurt') { log.hurt++; if (process.env.TRACE) out.kills[`${log.id}:${lastThreat}`] = (out.kills[`${log.id}:${lastThreat}`] ?? 0) + 1; }
      if (e.type === 'shoot' && e.who === 'hero') out.kills[`~${log.id} shot:${e.shot}`] = (out.kills[`~${log.id} shot:${e.shot}`] ?? 0) + 1;
      if (e.type === 'hit') { out.kills[`~${log.id} how:${e.how}`] = (out.kills[`~${log.id} how:${e.how}`] ?? 0) + e.damage; log.dmg += e.damage; if (e.how === 'needle' || e.how === 'shell' || e.how === 'thread' || e.how === 'returned') log.shotDmg += e.damage; }
    }
  };
  let lastThreat = '', pressedAt = 0, pressedWhat = '', dbg = 12;
  let prevQi = hero.qi;
  const step = (i: Input) => {
    game.step(F, i); events(); elapsed += F;
    if (log) { const d = hero.qi - prevQi; if (d > 0) log.earned += d; else log.spent -= d; }
    prevQi = hero.qi;
  };
  const walk = (x: number, z: number, speed = 4.2) => {
    elapsed += (Math.hypot(x - hero.pos.x, z - hero.pos.z) * 1.15) / speed;
    hero.pos.x = x; hero.pos.z = z; hero.vx = hero.vz = 0;
    step(idle());
  };
  const rest = (shrine: number) => {
    const q = level.shrines[shrine]!;
    walk(q.x + 1.2, q.z);
    step(idle({ interactPressed: true }));
    if ((view.mode as string) !== 'rest') return;
    const order: SparkId[] = ['vigour', 'resonance', 'gourd', 'quiver', 'returning', 'longbell', 'mountain', 'breath', 'saltpetre', 'splitting'];
    for (const id of order) game.kindle(id);
    elapsed += 12;
    game.leaveShrine();
    step(idle());
  };
  const pickup = (id: string) => {
    const k = level.pickups.find((p) => p.id === id)!;
    if (view.taken.has(id)) return;
    walk(k.x, k.z);
    step(idle({ interactPressed: true }));
    elapsed += 3;
  };
  let mine = new Set<number>();
  /** The foes standing on this encounter's marks. */
  const claim = (e: Encounter) => {
    mine = new Set();
    for (const q of e.foes) {
      let best = -1, d = 40;
      for (const f of view.foes) {
        const g = Math.hypot(f.pos.x - q.x, f.pos.z - q.z);
        if (f.kind === q.kind && f.health > 0 && !mine.has(f.id) && g < d) { d = g; best = f.id; }
      }
      if (best >= 0) mine.add(best);
    }
  };
  const alive = (_e: Encounter) => view.foes.filter((f) => mine.has(f.id) && f.health > 0);

  function fight(e: Encounter): boolean {
    const first = e.foes[0]!;
    const c = e.arena ?? { x: first.x, z: first.z, radius: 9 };
    claim(e);
    walk(c.x + Math.sin(first.yaw) * (c.radius - 2.2), c.z + Math.cos(first.yaw) * (c.radius - 2.2));
    log = current = { poise: 0, shotPoise: 0, id: e.id, won: false, t: 0, parries: 0, hurt: 0, shotDmg: 0, dmg: 0, earned: 0, spent: 0 };
    out.fights.push(log);
    prevQi = hero.qi;
    interface Plan { at: number; seen: number; done: boolean; err: number; lapse: boolean; react: number }
    const plans = new Map<string, Plan>();
    const waveR = new Map<number, number>();
    let guardFor = 0, budget = 0, shotsLeft = 0, lastString = '', chargeFor = 0, aim = 0, wanderX = 0, wanderZ = 0, t = 0, swingWait = 0, shotWait = 0;
    const roll = () => {
      budget = skill.lights[0] + Math.floor(rnd() * (skill.lights[1] - skill.lights[0] + 1));
      shotsLeft = rnd() < skill.shots ? 2 + (rnd() < 0.5 ? 1 : 0) : 0;
    };
    roll();
    const plan = (key: string, move: string, wait: number): Plan => {
      let p = plans.get(key);
      if (!p) {
        const n = seen.get(move) ?? 0;
        seen.set(move, n + 1);
        const react = skill.react[0] + rnd() * (skill.react[1] - skill.react[0]);
        let err = gauss() * (n >= skill.learn ? skill.sd : skill.rawSd);
        // A held blow not yet learnt draws an early press.
        if (n < skill.learn && wait > 0.75 && rnd() < 0.4) err -= 0.25;
        p = { at: elapsed, seen: n, done: false, err, lapse: rnd() < skill.lapse, react };
        plans.set(key, p);
      }
      return p;
    };
    for (; t < 300; t += F) {
      const foes = alive(e);
      if (view.mode !== 'play') break;
      if (!foes.length) break;
      let f = foes[0]!, d = Infinity;
      for (const q of foes) { const g = Math.hypot(q.pos.x - hero.pos.x, q.pos.z - hero.pos.z) - q.radius; if (g < d) { d = g; f = q; } }
      const yaw = Math.atan2(f.pos.x - hero.pos.x, f.pos.z - hero.pos.z);
      const i = idle({ aimYaw: yaw });
      if (hero.lock !== f.id && hero.lock === null && d < 20) i.lockPressed = true;
      else if (hero.lock !== f.id && f.fatal) i.lockPressed = true;

      // ---- what is coming, and when
      let soon = 9, press: Plan | null = null, pressFury = false;
      const threat = (key: string, move: string, eta: number, total: number, fury: boolean) => {
        const p = plan(key, move, total);
        if (p.done || p.lapse) return;
        if (elapsed - p.at < p.react) return;
        soon = Math.min(soon, eta);
        // Aim for the middle of the window.
        const lead = skill.style === 'dodge' && !fury ? 0.14 : 0.09;
        if (eta <= lead - p.err) { press = p; pressFury = fury; lastThreat = `${move}${p.seen >= skill.learn ? '' : '?'}`; }
      };
      for (const q of foes) {
        const a = q.action;
        if (!a || q.state !== 'strike' || a.reach <= 0) continue;
        const gap = Math.hypot(q.pos.x - hero.pos.x, q.pos.z - hero.pos.z);
        const inner = INNER.get(a.move);
        // Only once the move has been seen often enough to trust its blind spot.
        if (inner && gap < inner - 0.2 && skill.style !== 'mash' && (seen.get(a.move) ?? 0) > skill.learn) continue;
        const charge = a.move.endsWith('.charge');
        const key = `${q.id}:${a.move}:${Math.round((view.time - (a.phase === 'windup' ? a.k * a.duration : 0)) * 2)}`;
        if (a.phase === 'windup' && gap < a.reach + 5) threat(key, a.move, (1 - a.k) * a.duration + (charge ? Math.max(0, gap - a.reach) / 14 : 0), a.duration, a.fury);
        else if (charge && a.phase === 'active') {
          for (const [k, p] of plans) if (k.startsWith(`${q.id}:${a.move}:`) && !p.done) threat(k, a.move, Math.max(0, gap - a.reach) / 14, 1, true);
        }
      }
      for (const p of view.shots) {
        if (p.side !== 'foe') continue;
        const dist = Math.hypot(p.pos.x - hero.pos.x, p.pos.z - hero.pos.z) - 0.5;
        if (dist > 12) continue;
        const toward = ((hero.pos.x - p.pos.x) * p.vel.x + (hero.pos.z - p.pos.z) * p.vel.z) > 0;
        if (toward) threat(`p${p.id}`, `shot.${p.kind}`, dist / Math.hypot(p.vel.x, p.vel.z), 0.6, false);
      }
      let burning: Vec | null = null;
      for (const z of view.hazards) {
        const dist = Math.hypot(z.pos.x - hero.pos.x, z.pos.z - hero.pos.z);
        if (z.kind !== 'shockwave') { if (dist < z.radius + 0.5) burning = z.pos; continue; }
        const last = waveR.get(z.id);
        waveR.set(z.id, z.radius);
        // A ring is announced by its caster and marked on the ground: it isn't news when it sets off.
        const p = plan(`h${z.id}`, 'wave', 0.6);
        if (last === undefined) p.at -= 0.3;
        if (z.warning) { threat(`h${z.id}`, 'wave', (1 - z.k) * 0.45 + Math.max(0, dist - 0.34) / 11, 0.6, false); continue; }
        const rate = last === undefined ? 11 : (z.radius - last) / F;
        if (rate > 0 && dist > z.radius - 0.1) threat(`h${z.id}`, 'wave', (dist - 0.34 - z.radius) / rate, 0.6, false);
      }

      // ---- what the player does about it
      const acting = hero.state;
      const fPhase = f.state === 'strike' ? f.action?.phase : undefined;
      // A new string is a new opening.
      if (f.state === 'strike' && fPhase === 'windup') {
        const id = `${f.id}`;
        if (lastString !== id) { lastString = id; }
      } else if (lastString && f.state !== 'strike') { lastString = ''; roll(); }
      swingWait -= F; shotWait -= F;

      if (skill.style === 'turtle') i.guardHeld = d < 7 || soon < 1;
      const dfdn = press as Plan | null;
      if (dfdn && skill.style !== 'mash' && skill.style !== 'turtle') {
        dfdn.done = true;
        pressedAt = elapsed; pressedWhat = lastThreat;
          if (skill.style === 'dodge' && !pressFury) {
          i.dodgePressed = true;
          const side = rnd() < 0.5 ? 1 : -1;
          i.moveX = Math.cos(yaw) * side; i.moveZ = -Math.sin(yaw) * side;
        } else if (skill.style === 'kite' && !pressFury && !(f.boss && rnd() < 0.3)) {
          i.dodgePressed = true; i.moveX = -Math.sin(yaw); i.moveZ = -Math.cos(yaw);
        } else { i.guardPressed = true; i.guardHeld = true; guardFor = 0.18; }
        chargeFor = 0;
      }
      if (guardFor > 0) { guardFor -= F; i.guardHeld = true; }

      if (rnd() < F * 2) { wanderX = gauss() * skill.wander; wanderZ = gauss() * skill.wander; }
      const busy = i.guardPressed || i.dodgePressed || guardFor > 0;
      const away = () => {
        // Back off round the arena rather than into its edge.
        let bx = -Math.sin(yaw), bz = -Math.cos(yaw);
        if (Math.hypot(hero.pos.x + bx * 3 - c.x, hero.pos.z + bz * 3 - c.z) > c.radius - 1.5) { bx = Math.cos(yaw); bz = -Math.sin(yaw); }
        i.moveX = bx; i.moveZ = bz; i.sprintHeld = hero.stamina > 30;
      };
      if (burning && skill.style !== 'mash') {
        const a = Math.atan2(hero.pos.x - burning.x, hero.pos.z - burning.z);
        i.moveX = Math.sin(a); i.moveZ = Math.cos(a);
      }
      if (!busy) {
        const inReach = d < (skill.style === 'turtle' ? 1.6 : 1.8) && f.pos.y - hero.pos.y < 1.6;
        // A raised shield, met from the front: break it with a charged heavy, or walk round it.
        const walled = !!f.shielded && Math.sin(f.yaw) * (hero.pos.x - f.pos.x) + Math.cos(f.yaw) * (hero.pos.z - f.pos.z) > 0;
        const threatened = soon < 0.45 || (skill.style !== 'mash' && (fPhase === 'windup' || fPhase === 'active') && d < (f.action?.reach ?? 0) + 0.5);
        const open = f.state === 'hurt' || f.state === 'held' || f.state === 'reeling' || f.state === 'toppled' || (fPhase === 'recover' && (f.action?.duration ?? 0) > 0.6);
        if (hero.health < hero.maxHealth * skill.drinkAt && hero.gourd > 0 && (f.state === 'toppled' || (d > 5 && soon > 1.2) || (open && d > 2.2) || (skill.style === 'mash' && rnd() < 0.05) || (hero.health < 25 && fPhase === 'recover'))) i.gourdPressed = true;
        else if (hero.spirit && hero.spiritCooldown <= 0 && d < 5 && skill.spells > 0 && open && rnd() < 0.1 * skill.spells) i.spiritPressed = true;
        else if (hero.stillCooldown <= 0 && d < 4 && skill.spells > 0 && f.awake && ((f.boss && f.phase === 2) || hero.health < 40 || foes.length > 2) && rnd() < 0.02 * skill.spells) i.stillPressed = true;
        else if (f.fatal && d < 2 && skill.style !== 'kite') i.interactPressed = true;
        else if (skill.style === 'kite') {
          if (d < 8) away(); else if (d > 14) { i.moveX = Math.sin(yaw); i.moveZ = Math.cos(yaw); }
          if (shotWait <= 0 && !threatened) {
            if (hero.tools.includes('lance') && hero.qi >= 2 && rnd() < 0.3) { i.tool = 'lance'; i.shootPressed = true; i.shootHeld = true; chargeFor = 0.8; }
            else { i.tool = 'needles'; i.shootPressed = true; }
            shotWait = 0.3 + rnd() * 0.15;
          }
        } else if (skill.style === 'mash') {
          if (d > 1.4) { i.moveX = Math.sin(yaw); i.moveZ = Math.cos(yaw); }
          if (swingWait <= 0 && d < 3) { if (rnd() < skill.heavy) i.heavyPressed = true; else i.lightPressed = true; swingWait = 0.16; }
          if (rnd() < 0.015) i.dodgePressed = true;
          if (rnd() < 0.02) i.guardPressed = true;
        } else {
          const lance = hero.tools.includes('lance');
          if (d > 1.4 && !(threatened && d < 3)) { i.moveX = Math.sin(yaw) + wanderX; i.moveZ = Math.cos(yaw) + wanderZ; i.sprintHeld = d > 6; }
          else if (skill.style === 'turtle') { i.moveX = 0; i.moveZ = 0; }
          if (walled && skill.style !== 'turtle' && !f.open) {
            if (d < 3 && !threatened && chargeFor <= 0 && acting !== 'heavy') {
              if (inReach && hero.stamina > 30 && rnd() < skill.heavy * 0.04) { i.heavyPressed = true; i.heavyHeld = true; chargeFor = 0.9; }
              else { i.moveX = Math.cos(yaw) + Math.sin(yaw) * 0.25; i.moveZ = -Math.sin(yaw) + Math.cos(yaw) * 0.25; i.sprintHeld = hero.stamina > 40; }
            }
          } else if (f.open && skill.heavy > 0) {
            if (lance && d > 3 && hero.qi >= 2 && aim <= 0) { i.tool = 'lance'; i.shootPressed = true; i.shootHeld = true; chargeFor = 0.8; aim = 1.5; }
            else if (inReach && acting !== 'heavy' && rnd() < skill.heavy) { i.heavyPressed = true; i.heavyHeld = true; chargeFor = 0.9; }
            else if (inReach && chargeFor <= 0) i.lightPressed = swingWait <= 0;
          } else if (chargeFor <= 0 && inReach && !threatened && swingWait <= 0 && hero.stamina > 20 && (budget > 0 || open && f.state !== 'strike') && !(open && f.boss && hero.qi >= 4 && shotsLeft > 0)) {
            if (budget > 0) budget--;
            if (hero.focus >= 1 && acting === 'light' && rnd() < skill.heavy) i.heavyPressed = true;
            else i.lightPressed = true;
            swingWait = 0.3;
          } else if (hero.qi >= 1 && shotWait <= 0 && !threatened && soon > 0.6 && skill.shots > 0 && chargeFor <= 0 &&
            !walled && ((d > 3 && rnd() < skill.shots * 0.1) || (shotsLeft > 0 && (budget <= 0 || hero.qi >= 4) && (open || d > 2.2)) || f.pos.y - hero.pos.y > 1.6)) {
            const useLance = lance && hero.qi >= 4 && f.boss && (open && (f.action?.duration ?? 9) > 1);
            i.tool = useLance ? 'lance' : hero.tools.includes('thread') && d > 6 && !f.boss && rnd() < 0.3 ? 'thread' : 'needles';
            i.shootPressed = true;
            if (useLance) { i.shootHeld = true; chargeFor = 0.8; }
            shotsLeft--; shotWait = 0.3;
          }
          aim -= F;
        }
      }
      if (chargeFor > 0) {
        chargeFor -= F;
        if (i.guardPressed || i.dodgePressed) chargeFor = 0;
        else if (chargeFor > F) {
          if (hero.state === 'heavy' || i.heavyPressed) i.heavyHeld = true;
          else {
            // Aim from the pivot over the right shoulder, as a player looking down the reticle would.
            i.shootHeld = true;
            const ox = hero.pos.x - Math.cos(yaw) * 0.6, oz = hero.pos.z + Math.sin(yaw) * 0.6;
            i.aimYaw = Math.atan2(f.pos.x - ox, f.pos.z - oz);
            i.aimPitch = Math.atan2(f.pos.y + f.height * 0.55 - hero.pos.y - 1.55, Math.hypot(f.pos.x - ox, f.pos.z - oz));
          }
        }
      }
      step(i);
    }
    log.t = t;
    log.won = view.mode === 'play' && !alive(e).length;
    const r = log.won;
    log = null;
    return r;
  }

  const route: (string | { rest: number } | { take: string })[] = [
    { rest: 0 }, 'grove-first', 'grove-pair', { rest: 4 }, 'gaoler', 'grove-lantern', { take: 'embers-font' }, 'grove-warden', { rest: 1 }, 'general', { rest: 1 },
    'stairs-hounds', 'stairs-cranes', { take: 'embers-ledge' }, 'stairs-drum', { take: 'tool-lance' }, 'stairs-mix', { take: 'embers-ash' }, 'stairs-top', { rest: 5 }, 'smith',
    'temple-ambush', { take: 'embers-stele' }, 'temple-drums', 'temple-nook', { take: 'tool-thread' }, { take: 'embers-court' }, 'temple-archers', { rest: 2 }, 'huntress', { rest: 2 }, 'abbot', { rest: 3 },
    'lake-oarsman', 'belleater',
  ];
  let shrine = -1;
  if (only) for (const id of ['tool-lance', 'tool-thread']) if (!only.includes('general')) pickup(id);
  for (let n = 0; n < route.length; n++) {
    const leg = route[n]!;
    if (typeof leg !== 'string') {
      if ('rest' in leg) { rest(leg.rest); shrine = leg.rest; } else pickup(leg.take);
      continue;
    }
    if (only && !only.includes(leg)) continue;
    const e = level.encounters.find((q) => q.id === leg)!;
    out.deaths[leg] = 0;
    while (!fight(e)) {
      if (view.mode !== 'dead') { out.failed = `${leg} (stalled, ${alive(e).map((f) => Math.round(f.health)).join()} hp)`; out.time = elapsed; return out; }
      out.deaths[leg]!++;
      elapsed += 7;
      game.revive(); events(); step(idle());
      // The side arenas are optional: give up on one and carry on up.
      if (out.deaths[leg]! >= 10 && leg in sides) { out.kills[`~gaveup ${leg}`] = 1; break; }
      if (out.deaths[leg]! >= 10) { out.failed = `${leg} (10 deaths, ${alive(e).map((f) => Math.round(f.health)).join()} hp)`; out.time = elapsed; return out; }
      if (view.remains) { const at = view.remains.pos; const q = level.shrines[shrine]; if (q && Math.hypot(at.x - q.x, at.z - q.z) < 40) { walk(at.x, at.z); step(idle({ interactPressed: true })); } }
      if (e.boss && shrine >= 0) rest(shrine);
    }
    if (e.boss) elapsed += 8;
  }
  out.time = elapsed;
  return out;
}

const args: string[] = (globalThis as { simArgs?: string[] }).simArgs ?? [];
const who = args[0] && args[0] !== 'all' ? args[0].split(',') : PLAYERS.map((p) => p.name);
const seeds = Number(args[1] ?? 6);
const only = args[2]?.split(',');
const avg = (a: number[]) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : NaN);
for (const p of PLAYERS.filter((q) => who.includes(q.name))) {
  const runs = Array.from({ length: seeds }, (_, k) => playRun(p, k + 1, only));
  console.log(`\n== ${p.name}: finished ${runs.filter((r) => !r.failed).length}/${seeds}, run ${(avg(runs.filter((r) => !r.failed).map((r) => r.time)) / 60).toFixed(1)} min`);
  for (const e of level.encounters) {
    const fs = runs.flatMap((r) => r.fights.filter((f) => f.id === e.id));
    if (!fs.length) continue;
    const wins = fs.filter((f) => f.won);
    const reached = runs.filter((r) => e.id in r.deaths);
    const sum = (k: 'dmg' | 'shotDmg' | 'earned' | 'spent' | 'poise' | 'shotPoise') => wins.reduce((a, f) => a + f[k], 0);
    console.log(`  ${e.id.padEnd(14)} won ${(100 * wins.length / fs.length).toFixed(0).padStart(3)}% of ${String(fs.length).padStart(3)}  deaths ${avg(reached.map((r) => r.deaths[e.id]!)).toFixed(1).padStart(4)} [${reached.map((r) => r.deaths[e.id]).join('')}]  win t ${avg(wins.map((f) => f.t)).toFixed(0).padStart(3)}s  hurt ${avg(wins.map((f) => f.hurt)).toFixed(1).padStart(4)}  parry ${avg(wins.map((f) => f.parries)).toFixed(0).padStart(2)}  ranged ${(100 * sum('shotDmg') / (sum('dmg') || 1)).toFixed(0)}%/${(100 * sum('shotPoise') / (sum('poise') || 1)).toFixed(0)}%  qi ${sum('spent').toFixed(0)}/${(sum('earned')).toFixed(0)}`);
  }
  const bad = runs.filter((r) => r.failed).map((r) => r.failed);
  if (bad.length) console.log('  failed:', bad.join(' | '));
  if (process.env.TRACE) {
    const all: Record<string, number> = {};
    for (const r of runs) for (const [k, v] of Object.entries(r.kills)) all[k] = (all[k] ?? 0) + v;
    console.log(Object.entries(all).sort((a, b) => b[1] - a[1]).filter(([k]) => !k.startsWith('~')).slice(0, 30).map(([k, v]) => `${k} ${v}`).join(', '));
  }
}
