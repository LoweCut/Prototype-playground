/** Sui: the state machine for moving, striking and shooting, and how a blow against her resolves. */
import type { ActionView, HeroState, HeroView, Input, SpiritId, ToolId } from '../types';
import { AIM_AFTER } from '../types';
import type { Blow, Foe, World } from './ports';
import type { Progress } from './progress';
import type { Shots } from './shots';
import {
  COMBO_GRACE, DODGE, FATAL, GOURD, GUARD, HEAVY, HERO, HURT, LIGHTS, PARRY, RISE, SPARK, SPIRIT, STILL, THREAD_STRIKE, TOOLS, type Move,
} from './tuning';

export interface Host extends World {
  readonly foes: Foe[];
  readonly shots: Shots;
  readonly prog: Progress;
}

export type Buffered = 'dodge' | 'guard' | 'light' | 'heavy' | 'shoot' | 'gourd' | 'still' | 'spirit';
/** Actions in the order they win when several wait at once. */
const ORDER: Buffered[] = ['dodge', 'guard', 'still', 'spirit', 'heavy', 'shoot', 'light', 'gourd'];

/** What the pad is doing now; presses wait in `buffer` until taken or stale. */
export interface Pad {
  input: Input;
  buffer: Record<Buffered, number>;
}

interface Swing {
  m: Move; phase: 'windup' | 'active' | 'recover'; t: number; damage: number; poise: number; topples: boolean; how: 'light' | 'heavy'; hits: Set<number>; vx: number; vz: number;
  /** Set by the first blow that bites: the swing has paid out, and at what strength. */
  bit?: number;
}

export const alive = (f: Foe): boolean => f.health > 0 && f.state !== 'dead' && f.state !== 'dying';
export const wrap = (a: number): number => Math.atan2(Math.sin(a), Math.cos(a));

export class Hero {
  readonly view: HeroView;
  private t = 0;
  private now = 0;
  private swing: Swing | null = null;
  private combo = -1;
  private comboLeft = 0;
  private charge = 0;
  private charging = false;
  private heldFrom = 0;
  private fired = false;
  private zip: { t: number; x: number; z: number; fx: number; fz: number; foe: Foe } | null = null;
  private pressAt = -9;
  private pressWindow = 0;
  private pressFury = 0;
  private pressParried = true;
  private guardHeld = false;
  private dodgeX = 0;
  private dodgeZ = 0;
  private perfected = false;
  private mercy = 0;
  private staminaWait = 0;
  private regainLeft = 0;
  private rebuild = 0;
  private cooldown: Record<ToolId, number> = { needles: 0, lance: 0, thread: 0, wheel: 0 };
  private fatalFoe: Foe | null = null;
  private fatalDone = false;
  private effectDone = false;
  private spared = false;
  private cadence = 0;
  private cadenceLeft = 0;
  private pealDue = false;
  /** Shackles' extra crack, held back a step: the foe is still in the middle of its own blow. */
  private readonly cracks: { foe: number; force: number }[] = [];
  private spirit: { kind: SpiritId; t: number; next: number; x: number; z: number; yaw: number } | null = null;
  private readonly act: ActionView = { move: '', anim: 'slashR', phase: 'windup', k: 0, duration: 0, fury: false, charge: 0, reach: 0 };

  constructor(private readonly w: Host) {
    this.view = {
      pos: { x: 0, y: 0, z: 0 }, yaw: 0, vx: 0, vz: 0, state: 'move', time: 0, length: Infinity, action: null, sprinting: false,
      health: HERO.health, maxHealth: HERO.health, regain: 0, stamina: HERO.stamina, maxStamina: HERO.stamina,
      qi: HERO.qi, maxQi: HERO.qi, focus: 0, gourd: HERO.gourd, maxGourd: HERO.gourd,
      tool: 'needles', tools: w.prog.tools, aiming: false, shotCharge: 0,
      stillCooldown: 0, stillMax: STILL.cooldown, spirit: w.prog.spirit, spirits: w.prog.spirits, spiritCooldown: 0, spiritMax: SPIRIT.cooldown,
      embers: w.prog.embers, chain: 0, invulnerable: false, lock: null, sparks: w.prog.sparks,
    };
    this.refresh();
  }

  private has(id: HeroView['sparks'][number]): boolean { return this.w.prog.sparks.includes(id); }

  /** Re-read what the sparks change. */
  refresh(): void {
    const v = this.view;
    v.maxHealth = HERO.health + (this.has('vigour') ? 25 : 0);
    v.maxStamina = HERO.stamina + (this.has('breath') ? 25 : 0);
    v.maxGourd = HERO.gourd + (this.has('gourd') ? 1 : 0);
    v.maxQi = HERO.qi + (this.has('quiver') ? 2 : 0);
    v.stillMax = STILL.cooldown - (this.has('stillness') ? SPARK.stillness.sooner : 0);
  }

  /** Stand somewhere, fresh: a new game, a revival or a rest. */
  reset(x: number, z: number, yaw: number): void {
    const v = this.view;
    this.refresh();
    v.pos.x = x; v.pos.z = z; v.pos.y = this.w.level.height(x, z);
    v.yaw = yaw; v.vx = v.vz = 0;
    this.restore();
    v.focus = 0; v.chain = 0; v.lock = null;
    v.stillCooldown = 0; v.spiritCooldown = 0;
    this.spirit = null; this.zip = null; this.fatalFoe = null;
    this.pressAt = -9; this.pressParried = true; this.mercy = 0; this.rebuild = 0;
    this.cadence = 0; this.cadenceLeft = 0; this.pealDue = false; this.cracks.length = 0;
    this.enter('move');
  }

  restore(): void {
    const v = this.view;
    v.health = v.maxHealth; v.stamina = v.maxStamina; v.qi = v.maxQi; v.gourd = v.maxGourd; v.regain = 0;
    this.spared = false;
  }

  heal(amount: number): void {
    const v = this.view;
    if (v.state === 'dead') return;
    v.health = Math.min(v.maxHealth, v.health + amount);
    v.regain = Math.min(v.regain, v.maxHealth - v.health);
  }

  enter(state: HeroState, length = Infinity): void {
    const v = this.view;
    v.state = state; v.time = 0; v.length = length;
    this.t = 0;
    v.action = null; v.aiming = state === 'aim'; v.shotCharge = 0;
    if (state !== 'light' && state !== 'heavy') this.swing = null;
    if (state !== 'heavy') this.charging = false;
    this.zip = null;
  }

  private empty(): false { this.w.emit({ type: 'empty' }); return false; }

  private spend(stamina: number): void {
    this.view.stamina = Math.max(0, this.view.stamina - stamina);
    this.staminaWait = HERO.staminaDelay;
  }

  addFocus(x: number): void {
    const v = this.view;
    const before = Math.floor(v.focus + 1e-6);
    v.focus = Math.min(HERO.focus, v.focus + x);
    const after = Math.floor(v.focus + 1e-6);
    if (after > before) this.w.emit({ type: 'focus', points: after });
  }

  /** A staff hit or a parry, towards an empty gourd's next sip. */
  private earnSip(): void {
    const v = this.view;
    if (v.gourd > 0) { this.rebuild = 0; return; }
    if (++this.rebuild >= GOURD.rebuild) { v.gourd = 1; this.rebuild = 0; }
  }

  private locked(): Foe | null {
    const id = this.view.lock;
    return id === null ? null : this.w.foes.find((f) => f.id === id) ?? null;
  }

  fatalTarget(): Foe | null {
    const p = this.view.pos;
    let best: Foe | null = null, d = Infinity;
    for (const f of this.w.foes) {
      if (!f.fatal || !alive(f) || Math.abs(f.pos.y - p.y) > 1.8) continue;
      const e = Math.hypot(f.pos.x - p.x, f.pos.z - p.z) - f.radius;
      if (e < FATAL.reach && e < d) { d = e; best = f; }
    }
    return best;
  }

  /** True while the hero could stop to do something: talk, rest, or land a fatal blow. */
  free(): boolean {
    const s = this.view.state;
    if (s === 'move' || s === 'parry' || s === 'guard' || s === 'aim') return true;
    if (s === 'light' || s === 'heavy') return this.swing?.phase === 'recover';
    if (s === 'dodge') return this.t >= DODGE.cancel;
    if (s === 'shoot') return this.fired && !this.zip;
    return false;
  }

  startFatal(): boolean {
    const f = this.fatalTarget();
    if (!f || !this.free()) return false;
    const v = this.view;
    const dx = v.pos.x - f.pos.x, dz = v.pos.z - f.pos.z;
    const d = Math.hypot(dx, dz) || 1;
    const stand = f.radius + 0.75;
    v.pos.x = f.pos.x + (dx / d) * stand;
    v.pos.z = f.pos.z + (dz / d) * stand;
    v.yaw = Math.atan2(-dx, -dz);
    v.vx = v.vz = 0;
    this.enter('fatal', FATAL.time);
    this.fatalFoe = f;
    this.fatalDone = false;
    v.invulnerable = true;
    f.seize(this.w);
    this.w.emit({ type: 'fatal', foe: f.id, at: { x: f.pos.x, y: f.pos.y + f.height * 0.5, z: f.pos.z }, phase: 'start' });
    return true;
  }

  // ------------------------------------------------------------ choosing

  private can(a: Buffered): boolean {
    const s = this.view.state, ph = this.swing?.phase;
    switch (s) {
      case 'move': case 'parry': return true;
      case 'guard': return true;
      case 'light':
        if (ph === 'recover') {
          // The string flows at once, but its big ender has to be sat through a moment.
          if (a === 'light') return this.combo < LIGHTS.length - 1 || this.swing!.t >= 0.18;
          return a === 'still' || a === 'spirit' || a === 'gourd' ? this.swing!.t >= 0.12 : true;
        }
        // The quick wind-up can still be thrown away for a defence.
        return ph === 'windup' && (a === 'dodge' || a === 'guard') && this.swing!.m !== RISE;
      case 'heavy':
        if (this.charging) return a === 'dodge' || a === 'guard';
        return ph === 'recover' && (a !== 'still' && a !== 'spirit' && a !== 'gourd' ? true : this.swing!.t >= 0.2);
      case 'dodge':
        if (a === 'dodge') return this.t >= DODGE.chain;
        return this.t >= DODGE.cancel;
      case 'shoot':
        if (this.zip) return a === 'dodge';
        if (a === 'dodge' || a === 'guard') return true;
        return this.fired;
      case 'aim': return a === 'dodge' || a === 'guard' || a === 'light' || a === 'heavy';
      case 'drink': return a === 'dodge';
      case 'still': case 'spirit': return this.effectDone && (a === 'dodge' || a === 'guard');
      case 'hurt': return this.t >= HURT.escape && (a === 'dodge' || a === 'guard');
      case 'down': return this.t >= HURT.downEscape && a === 'dodge';
      default: return false;
    }
  }

  /** Try to start a waiting action. True if the press is used up. */
  private attempt(a: Buffered, pad: Pad): boolean {
    const v = this.view, i = pad.input;
    switch (a) {
      case 'dodge': {
        if (v.stamina <= 0) { this.empty(); return true; }
        this.spend(DODGE.cost);
        const len = Math.hypot(i.moveX, i.moveZ);
        const back = len < 0.2;
        this.dodgeX = back ? -Math.sin(v.yaw) : i.moveX / len;
        this.dodgeZ = back ? -Math.cos(v.yaw) : i.moveZ / len;
        if (!back && !this.locked()) v.yaw = Math.atan2(this.dodgeX, this.dodgeZ);
        this.enter('dodge', DODGE.time);
        this.perfected = false;
        this.combo = -1;
        this.w.emit({ type: 'dodge', at: { ...v.pos }, dirX: this.dodgeX, dirZ: this.dodgeZ });
        return true;
      }
      case 'guard': {
        const mashed = !this.pressParried && this.now - this.pressAt < PARRY.mashTime;
        const wide = this.has('longbell') ? PARRY.longbell : 0;
        this.pressAt = this.now;
        this.pressParried = false;
        this.pressWindow = mashed ? PARRY.mashed : PARRY.window + wide;
        this.pressFury = mashed ? PARRY.mashed : PARRY.furyWindow + wide;
        this.enter('guard');
        return true;
      }
      case 'light': {
        if (this.startFatal()) return true;
        if (v.stamina <= 0) { this.empty(); return true; }
        const next = this.comboLeft > 0 || v.state === 'light' ? (this.combo + 1) % LIGHTS.length : 0;
        this.combo = next;
        this.strikeWith(LIGHTS[next]!, pad, 'light', LIGHTS[next]!.damage, LIGHTS[next]!.poise, false);
        return true;
      }
      case 'heavy': {
        if (v.stamina <= 0) { this.empty(); return true; }
        const midString = v.state === 'light' || (this.comboLeft > 0 && this.combo >= 0);
        if (midString && v.focus >= 1) {
          v.focus -= 1;
          this.combo = -1;
          const bonus = this.has('mountain') ? 1.3 : 1;
          this.strikeWith(RISE, pad, 'heavy', RISE.damage * bonus, RISE.poise, true);
          return true;
        }
        this.combo = -1;
        this.enter('heavy');
        this.charging = true;
        this.charge = 0;
        this.swing = null;
        return true;
      }
      case 'shoot': return this.startShot(pad);
      case 'gourd': {
        if (v.gourd <= 0 || v.health >= v.maxHealth) return this.empty() || true;
        this.enter('drink', GOURD.time);
        this.effectDone = false;
        return true;
      }
      case 'still': {
        if (v.stillCooldown > 0 || !this.stillTargets().length) return this.empty() || true;
        v.stillCooldown = v.stillMax;
        this.enter('still', STILL.cast);
        this.effectDone = false;
        return true;
      }
      case 'spirit': {
        if (!v.spirit || v.spiritCooldown > 0) return this.empty() || true;
        v.spiritCooldown = v.spiritMax;
        const t = this.locked();
        if (t) v.yaw = Math.atan2(t.pos.x - v.pos.x, t.pos.z - v.pos.z);
        this.enter('spirit', SPIRIT.cast);
        this.effectDone = false;
        this.spirit = { kind: v.spirit, t: 0, next: 0, x: v.pos.x, z: v.pos.z, yaw: v.yaw };
        this.w.emit({ type: 'spirit', spirit: v.spirit, at: { ...v.pos }, yaw: v.yaw });
        return true;
      }
    }
  }

  // ------------------------------------------------------------ strikes

  /** The foe a strike should lean towards: the lock if near, else the best in front. */
  private magnet(pad: Pad, reach: number): Foe | null {
    const v = this.view, i = pad.input;
    const locked = this.locked();
    if (locked && alive(locked) && Math.hypot(locked.pos.x - v.pos.x, locked.pos.z - v.pos.z) - locked.radius < reach + 1.5) return locked;
    const want = Math.hypot(i.moveX, i.moveZ) > 0.2 ? Math.atan2(i.moveX, i.moveZ) : v.yaw;
    let best: Foe | null = null, score = Infinity;
    for (const f of this.w.foes) {
      if (!alive(f) || f.pos.y - v.pos.y > 1.8) continue;
      const dx = f.pos.x - v.pos.x, dz = f.pos.z - v.pos.z;
      const d = Math.hypot(dx, dz) - f.radius;
      const off = Math.abs(wrap(Math.atan2(dx, dz) - want));
      if (d > reach + 1.2 || off > 1.2) continue;
      const s = d + off * 1.5;
      if (s < score) { score = s; best = f; }
    }
    return best;
  }

  private strikeWith(m: Move, pad: Pad, how: 'light' | 'heavy', damage: number, poise: number, topples: boolean): void {
    const v = this.view, i = pad.input;
    const target = this.magnet(pad, m.reach);
    let dist = m.step * 0.6;
    if (target) {
      v.yaw = Math.atan2(target.pos.x - v.pos.x, target.pos.z - v.pos.z);
      const gap = Math.hypot(target.pos.x - v.pos.x, target.pos.z - v.pos.z) - target.radius - 1.1;
      dist = Math.max(0, Math.min(gap, m.step + 0.55));
    } else if (Math.hypot(i.moveX, i.moveZ) > 0.2) {
      v.yaw = Math.atan2(i.moveX, i.moveZ);
      dist = m.step;
    }
    this.spend(m.cost);
    const speed = dist / (m.windup + m.active);
    this.enter(how, m.windup + m.active + m.recover);
    this.swing = { m, phase: 'windup', t: 0, damage, poise, topples, how, hits: new Set(), vx: Math.sin(v.yaw) * speed, vz: Math.cos(v.yaw) * speed };
    this.show();
  }

  private releaseHeavy(pad: Pad): void {
    const v = this.view;
    const k = Math.min(1, this.charge / HEAVY.charge);
    const full = k >= 1;
    let damage: number, poise: number;
    if (full) {
      const points = Math.floor(v.focus + 1e-6);
      v.focus -= points;
      const bonus = points > 0 && this.has('mountain') ? 1.3 : 1;
      damage = (HEAVY.charged + HEAVY.perPoint * points) * bonus;
      poise = HEAVY.chargedPoise + HEAVY.pointPoise * points;
    } else {
      const part = Math.max(0, (k - 0.25) / 0.75);
      damage = HEAVY.damage + (HEAVY.charged - HEAVY.damage) * part;
      poise = HEAVY.poise + (HEAVY.chargedPoise - HEAVY.poise) * part;
    }
    const m: Move = {
      move: 'heavy', anim: full ? 'slam' : 'overhead', windup: full ? HEAVY.chargedWindup : HEAVY.tapWindup, active: HEAVY.active, recover: HEAVY.recover,
      damage, poise, reach: HEAVY.reach + (full ? 0.3 : 0), arc: HEAVY.arc, step: HEAVY.step, cost: HEAVY.cost, focus: 0, power: full ? 1 : 0.6,
    };
    this.charging = false;
    this.strikeWith(m, pad, 'heavy', damage, poise, full);
    this.charge = full ? 1 : k;
    this.show();
  }

  /** Keep `view.action` in step with the swing or the charge. */
  private show(): void {
    const v = this.view, a = this.act, s = this.swing;
    a.fury = false;
    if (this.charging) {
      a.move = 'heavycharge'; a.anim = 'overhead'; a.phase = 'windup';
      a.k = a.charge = Math.min(1, this.charge / HEAVY.charge); a.duration = HEAVY.charge / (this.has('whitehot') ? SPARK.whitehot.rate : 1); a.reach = HEAVY.reach;
    } else if (s) {
      const dur = s.m[s.phase];
      let k = Math.min(1, s.t / dur);
      a.move = s.m.move; a.anim = s.m.anim; a.phase = s.phase; a.duration = dur; a.reach = s.m.reach;
      a.charge = s.m.move === 'heavy' ? this.charge : 0;
      // A released charge carries on from where the pose got to instead of winding up again.
      if (s.m.move === 'heavy' && s.phase === 'windup') k = this.charge + (1 - this.charge) * k;
      a.k = k;
    } else return;
    v.action = a;
  }

  private stepSwing(h: number): void {
    const s = this.swing!, v = this.view;
    s.t += h;
    if (s.phase === 'windup' && s.t >= s.m.windup) {
      s.t -= s.m.windup; s.phase = 'active';
      this.w.emit({ type: 'swing', who: 'hero', move: s.m.move, anim: s.m.anim, at: { ...v.pos }, fury: false, power: s.m.power });
    }
    if (s.phase === 'active') {
      this.sweep(s);
      if (s.t >= s.m.active) { s.t -= s.m.active; s.phase = 'recover'; }
    } else if (s.phase === 'recover' && s.t >= s.m.recover) {
      if (s.how === 'light') this.comboLeft = COMBO_GRACE;
      this.enter('move');
      return;
    }
    this.show();
  }

  private sweep(s: Swing): void {
    const v = this.view;
    for (const f of this.w.foes) {
      if (s.hits.has(f.id) || !alive(f) || Math.abs(f.pos.y - v.pos.y) > 1.8) continue;
      const dx = f.pos.x - v.pos.x, dz = f.pos.z - v.pos.z;
      const d = Math.hypot(dx, dz);
      if (d - f.radius > s.m.reach) continue;
      // A wide body is easier to clip with the edge of the arc.
      if (d > f.radius + 0.2 && Math.abs(wrap(Math.atan2(dx, dz) - v.yaw)) > s.m.arc + Math.asin(Math.min(1, f.radius / d))) continue;
      s.hits.add(f.id);
      const nx = d > 1e-3 ? dx / d : Math.sin(v.yaw), nz = d > 1e-3 ? dz / d : Math.cos(v.yaw);
      const beat = s.bit ?? (this.has('cadence') ? 1 + Math.min(SPARK.cadence.max, SPARK.cadence.step * this.cadence) : 1);
      const dealt = f.hit({
        damage: s.damage * beat * (this.w.shots.marked(f.id) ? SPARK.huntersmark.damage : 1), poise: s.poise, dirX: nx, dirZ: nz, power: s.m.power, how: s.how, weak: false, topples: s.topples,
        at: { x: f.pos.x - nx * f.radius, y: f.pos.y + Math.min(f.height * 0.6, 1.4), z: f.pos.z - nz * f.radius },
      }, this.w);
      if (s.bit !== undefined || dealt <= 0) continue;
      s.bit = beat;
      this.cadence++;
      this.cadenceLeft = SPARK.cadence.hold;
      this.addFocus(s.m.focus);
      this.earnSip();
      if (v.regain > 0) {
        const back = Math.min(v.regain, 4 + dealt * 0.4);
        v.regain -= back;
        v.health = Math.min(v.maxHealth, v.health + back);
      }
    }
  }

  // ------------------------------------------------------------ shooting

  private startShot(pad: Pad): boolean {
    const v = this.view, tool = v.tool;
    // Stays buffered until ready; there is only the one wheel to throw.
    if (this.cooldown[tool] > 0 || (tool === 'wheel' && this.w.shots.wheelOut())) return false;
    if (tool === 'needles') {
      if (v.qi < TOOLS.needles.cost && v.stamina <= 0) return this.empty() || true;
    } else if (v.qi < TOOLS[tool].cost) return this.empty() || true;
    this.enter('shoot');
    this.fired = false;
    this.heldFrom = 0;
    const t = this.locked();
    v.yaw = t ? Math.atan2(t.pos.x - v.pos.x, t.pos.z - v.pos.z) : v.yaw;
    if (!pad.input.shootHeld) this.heldFrom = -1; // already let go: a tap
    this.showShot('windup', 0, TOOLS.tapWindup);
    return true;
  }

  private showShot(phase: ActionView['phase'], k: number, duration: number): void {
    const a = this.act, tool = this.view.tool;
    a.move = `shot-${tool}`; a.anim = tool === 'thread' || tool === 'wheel' ? 'throw' : 'shoot'; a.phase = phase; a.k = Math.min(1, k); a.duration = duration;
    a.charge = tool === 'lance' ? this.view.shotCharge : 0; a.fury = false; a.reach = 0;
    this.view.action = a;
  }

  private fire(pad: Pad, aimed: boolean): void {
    const v = this.view, tool = v.tool;
    const charge = tool === 'lance' ? v.shotCharge : 0;
    let weakHair = false;
    if (tool === 'needles' && v.qi < TOOLS.needles.cost) { weakHair = true; this.spend(TOOLS.empty.stamina); }
    else v.qi -= TOOLS[tool].cost;
    this.cooldown[tool] = weakHair ? TOOLS.empty.cooldown : TOOLS[tool].cooldown;
    if (aimed) v.yaw = pad.input.aimYaw;
    this.w.shots.fire(this.w, { tool, charge, weakHair, aim: aimed ? pad.input : null, target: aimed ? null : this.locked() });
    this.fired = true;
    this.enter('shoot', TOOLS.recover);
    this.showShot('recover', 0, TOOLS.recover);
  }

  /** The thread has caught something too heavy to move: go to it and strike. */
  zipTo(f: Foe): void {
    const v = this.view;
    const dx = v.pos.x - f.pos.x, dz = v.pos.z - f.pos.z;
    const d = Math.hypot(dx, dz) || 1;
    const x = f.pos.x + (dx / d) * (f.radius + 1), z = f.pos.z + (dz / d) * (f.radius + 1);
    const from = { ...v.pos };
    this.enter('shoot', TOOLS.thread.flight);
    this.fired = true;
    this.zip = { t: 0, x, z, fx: from.x, fz: from.z, foe: f };
    v.yaw = Math.atan2(f.pos.x - v.pos.x, f.pos.z - v.pos.z);
    this.w.emit({ type: 'thread', foe: f.id, from, to: { x, y: f.pos.y, z }, pulled: 'hero' });
    this.showShot('active', 0, TOOLS.thread.flight);
  }

  private stillTargets(): Foe[] {
    const v = this.view;
    return this.w.foes.filter((f) => {
      if (!alive(f) || !f.awake) return false;
      const dx = f.pos.x - v.pos.x, dz = f.pos.z - v.pos.z;
      const d = Math.hypot(dx, dz) - f.radius;
      return d < STILL.radius && (d < STILL.near || Math.abs(wrap(Math.atan2(dx, dz) - v.yaw)) < STILL.cone) && !this.w.level.blocked(v.pos.x, v.pos.z, f.pos.x, f.pos.z);
    });
  }

  private stepSpirit(h: number): void {
    const s = this.spirit!;
    s.t += h;
    if (s.kind === 'abbot') {
      if (s.t >= 0.2) { this.w.shots.ring(this.w); this.spirit = null; }
      return;
    }
    if (s.kind === 'gaoler') {
      if (s.t >= SPIRIT.gaoler.at) { this.chains(s.x, s.z); this.spirit = null; }
      return;
    }
    if (s.kind === 'smith') {
      if (s.t >= SPIRIT.smith.at) { this.hammer(s.x, s.z, s.yaw); this.spirit = null; }
      return;
    }
    if (s.kind === 'huntress') {
      const a = SPIRIT.huntress;
      while (s.next < a.arrows && s.t >= a.at + s.next * a.every) this.w.shots.arrow(this.w, s.next++);
      if (s.next >= a.arrows) this.spirit = null;
      return;
    }
    const g = SPIRIT.general;
    if (s.t < g.hits[s.next]!) return;
    const fx = Math.sin(s.yaw), fz = Math.cos(s.yaw);
    for (const f of this.w.foes) {
      if (!alive(f)) continue;
      const dx = f.pos.x - s.x, dz = f.pos.z - s.z;
      const along = dx * fx + dz * fz, across = Math.abs(dx * fz - dz * fx);
      if (along < -f.radius || along > g.length + f.radius || across > g.width + f.radius || this.w.level.blocked(s.x, s.z, f.pos.x, f.pos.z)) continue;
      f.hit({ damage: g.damage, poise: g.poise, dirX: fx, dirZ: fz, power: 0.7, how: 'spirit', weak: false, topples: false, at: { x: f.pos.x, y: f.pos.y + f.height * 0.5, z: f.pos.z } }, this.w);
    }
    if (++s.next >= g.hits.length) this.spirit = null;
  }

  /** Every foe within `radius` of a point, walls permitting, struck outwards from it. */
  private burst(x: number, y: number, z: number, radius: number, rise: number, damage: number, poise: number, power: number, then?: (f: Foe, dx: number, dz: number, d: number) => void): void {
    for (const f of this.w.foes) {
      if (!alive(f) || Math.abs(f.pos.y - y) > rise) continue;
      const dx = f.pos.x - x, dz = f.pos.z - z, d = Math.hypot(dx, dz) || 1e-3;
      if (d - f.radius > radius || this.w.level.blocked(x, z, f.pos.x, f.pos.z)) continue;
      f.hit({ damage, poise, dirX: dx / d, dirZ: dz / d, power, how: 'spirit', weak: false, topples: false, at: { x: f.pos.x, y: f.pos.y + f.height * 0.5, z: f.pos.z } }, this.w);
      then?.(f, dx, dz, d);
    }
  }

  private chains(x: number, z: number): void {
    const a = SPIRIT.gaoler, y = this.view.pos.y;
    this.w.emit({ type: 'blast', at: { x, y, z }, radius: a.radius, power: a.power });
    this.burst(x, y, z, a.radius, 3.6, a.damage, a.poise, a.power, (f, dx, dz, d) => {
      const stand = f.radius + a.stand;
      if (!f.light || f.fatal || !alive(f) || d <= stand) return;
      const tx = x + (dx / d) * stand, tz = z + (dz / d) * stand;
      this.w.emit({ type: 'thread', foe: f.id, from: { ...f.pos }, to: { x: tx, y, z: tz }, pulled: 'foe' });
      f.pull(tx, tz, this.w);
    });
  }

  private hammer(x: number, z: number, yaw: number): void {
    const a = SPIRIT.smith;
    const reach = a.ahead * this.w.level.clear(x, z, x + Math.sin(yaw) * a.ahead, z + Math.cos(yaw) * a.ahead, 0.3);
    const hx = x + Math.sin(yaw) * reach, hz = z + Math.cos(yaw) * reach;
    const at = { x: hx, y: this.w.level.height(hx, hz), z: hz };
    this.w.emit({ type: 'blast', at, radius: a.radius, power: a.power });
    this.burst(hx, at.y, hz, a.radius, 2.5, a.damage, a.poise, a.power);
    this.w.shots.blaze(at);
  }

  /** What a parry set off, a step later so the blow that rang it has finished. */
  private answer(): void {
    for (const c of this.cracks) this.w.foes.find((f) => f.id === c.foe)?.parried(c.force, this.w);
    this.cracks.length = 0;
    if (!this.pealDue) return;
    this.pealDue = false;
    const a = SPARK.peal, p = this.view.pos;
    this.w.emit({ type: 'peal', at: { ...p }, radius: a.radius });
    this.burst(p.x, p.y, p.z, a.radius, a.rise, a.damage, a.poise, a.power);
  }

  /** Borrowed breath: once a rest, a killing blow doesn't. */
  private spare(): boolean {
    if (this.spared || !this.has('secondwind')) return false;
    this.spared = true;
    this.view.health = SPARK.secondwind.health;
    this.mercy = SPARK.secondwind.mercy;
    this.w.emit({ type: 'secondwind', at: { ...this.view.pos } });
    return true;
  }

  // ------------------------------------------------------------ being hit

  strike(blow: Blow, shot = false): 'none' | 'guard' | 'parry' | 'missed' {
    const v = this.view, w = this.w;
    if (v.state === 'dead' || v.state === 'fatal' || v.state === 'rest' || this.mercy > 0) return 'missed';
    if (v.state === 'dodge' && !blow.fury) {
      const extra = this.has('afterimage') ? 0.04 : 0;
      if (this.t >= DODGE.iFrom && this.t <= DODGE.iTo + extra) {
        const eye = this.has('foresight');
        if (!this.perfected && this.t <= (eye ? SPARK.foresight.perfect : DODGE.perfect)) {
          this.perfected = true;
          this.addFocus(this.has('afterimage') ? 2 : 1);
          // Slipping a blow close in is an answer too, and keeps a dodger's arm loaded. From range it isn't.
          const by = w.foes.find((f) => f.id === blow.foe);
          if (eye || (by && Math.hypot(by.pos.x - v.pos.x, by.pos.z - v.pos.z) - by.radius < DODGE.qiRange)) v.qi = Math.min(v.maxQi, v.qi + DODGE.qi);
          w.emit({ type: 'perfectdodge', at: { ...v.pos }, yaw: v.yaw });
        }
        return 'missed';
      }
    }
    const inStance = v.state === 'guard' || v.state === 'parry';
    const toward = Math.atan2(-blow.dirX, -blow.dirZ);
    if (!blow.raw && inStance && this.now - this.pressAt <= (blow.fury ? this.pressFury : this.pressWindow) + 1e-6) {
      this.pressParried = true;
      v.chain++;
      v.qi = Math.min(v.maxQi, v.qi + (this.has('resonance') ? 2 : 1));
      this.addFocus(PARRY.focus);
      v.stillCooldown = Math.max(0, v.stillCooldown - PARRY.stillRefund);
      this.earnSip();
      if (blow.dirX || blow.dirZ) v.yaw = toward;
      // A shot sent home carries its own extra weight (see `Shots.send`).
      if (!shot && blow.foe !== null && this.has('shackles')) this.cracks.push({ foe: blow.foe, force: (blow.fury ? PARRY.furyForce : PARRY.force) * SPARK.shackles.poise });
      if (this.has('peal') && v.chain % SPARK.peal.every === 0) this.pealDue = true;
      this.shove(blow, 0.35);
      this.enter('parry', PARRY.recover);
      w.emit({ type: 'parry', foe: blow.foe, at: this.front(blow), chain: v.chain, fury: blow.fury, shot });
      return 'parry';
    }
    const guarding = v.state === 'guard' || (v.state === 'parry' && this.guardHeld);
    if (!blow.raw && !blow.fury && guarding) {
      const rim = this.has('phalanx');
      const through = blow.damage * (rim ? SPARK.phalanx.through : GUARD.through);
      v.health -= through;
      v.regain += through;
      this.regainLeft = HERO.regainLife;
      this.spend((GUARD.staminaBase + blow.damage * GUARD.staminaPerDamage) * (rim ? SPARK.phalanx.stamina : 1));
      if (blow.dirX || blow.dirZ) v.yaw = toward;
      this.shove(blow, 0.6);
      this.mercy = 0.05;
      w.emit({ type: 'guard', foe: blow.foe, at: this.front(blow), damage: through });
      if (v.health <= 0 && !this.spare()) this.die();
      else if (v.stamina <= 0) {
        this.enter('broken', GUARD.broken);
        w.emit({ type: 'guardbreak', at: { ...v.pos } });
      }
      return 'guard';
    }
    v.health -= blow.damage;
    w.emit({ type: 'hurt', at: { ...v.pos }, dirX: blow.dirX, dirZ: blow.dirZ, damage: blow.damage, power: blow.force });
    this.cadence = 0;
    if (v.health <= 0 && !this.spare()) { v.health = 0; this.die(); return 'none'; }
    // Standing in fire burns but doesn't stagger.
    if (blow.raw && blow.damage < 12) return 'none';
    v.regain = 0;
    v.chain = 0;
    this.combo = -1;
    const down = blow.down || blow.damage >= 30;
    this.enter(down ? 'down' : 'hurt', down ? HURT.downTime : HURT.time);
    this.mercy = Math.max(this.mercy, down ? HURT.downTime : HERO.mercy);
    this.shove(blow, blow.push ?? (down ? 2 : 0.5));
    return 'none';
  }

  /** Slide `metres` along the blow; friction turns speed into that distance. */
  private shove(blow: Blow, metres: number): void {
    const speed = Math.sqrt(2 * HERO.friction * 0.5 * Math.max(0, metres));
    this.view.vx = blow.dirX * speed;
    this.view.vz = blow.dirZ * speed;
  }

  private front(blow: Blow): { x: number; y: number; z: number } {
    const p = this.view.pos;
    return { x: p.x - blow.dirX * 0.55, y: p.y + 1, z: p.z - blow.dirZ * 0.55 };
  }

  private die(): void {
    const v = this.view;
    v.health = 0; v.regain = 0; v.vx = v.vz = 0; v.chain = 0;
    this.spirit = null;
    this.enter('dead');
  }

  // ------------------------------------------------------------ the step

  /** Only the clock, for lying dead or sitting. */
  idle(h: number): void { this.t += h; this.view.time = this.t; }

  update(h: number, pad: Pad): void {
    const v = this.view, i = pad.input;
    this.now += h;
    this.t += h;
    this.guardHeld = i.guardHeld;
    this.timers(h);
    this.answer();

    for (const a of ORDER) {
      if (pad.buffer[a] <= 0 || !this.can(a)) continue;
      if (this.attempt(a, pad)) { pad.buffer[a] = 0; break; }
    }
    // Held guard with nothing else to do raises it, without a parry window.
    if (v.state === 'move' && i.guardHeld) { this.enter('guard'); }

    let speedX = 0, speedZ = 0, steer = false, face: number | null = null;
    const target = this.locked();
    const toTarget = target ? Math.atan2(target.pos.x - v.pos.x, target.pos.z - v.pos.z) : null;
    const len = Math.min(1, Math.hypot(i.moveX, i.moveZ));
    const walkAt = (speed: number): void => { speedX = i.moveX * speed; speedZ = i.moveZ * speed; steer = true; };
    v.sprinting = false;

    switch (v.state) {
      case 'move': {
        v.sprinting = i.sprintHeld && len > 0.3 && v.stamina > 0;
        walkAt(v.sprinting ? HERO.sprint / Math.max(len, 0.01) : HERO.walk);
        face = toTarget !== null && !v.sprinting ? toTarget : len > 0.1 ? Math.atan2(i.moveX, i.moveZ) : null;
        break;
      }
      case 'guard': {
        walkAt(HERO.slow);
        face = toTarget ?? (len > 0.1 ? Math.atan2(i.moveX, i.moveZ) : null);
        const open = Math.max(this.pressWindow, PARRY.window);
        if (!i.guardHeld && this.now - this.pressAt > open) this.enter('move');
        break;
      }
      case 'parry':
        walkAt(HERO.slow);
        if (this.t >= PARRY.recover) this.enter(i.guardHeld ? 'guard' : 'move');
        break;
      case 'dodge': {
        const k = Math.min(1, this.t / DODGE.time);
        const speed = DODGE.end + (DODGE.speed - DODGE.end) * (1 - k) * (1 - k * 0.3);
        v.vx = this.dodgeX * speed; v.vz = this.dodgeZ * speed;
        steer = false;
        face = toTarget;
        if (this.t >= DODGE.time) this.enter('move');
        break;
      }
      case 'light': case 'heavy': {
        if (this.charging) {
          walkAt(HEAVY.holdSpeed);
          face = toTarget ?? (len > 0.1 ? Math.atan2(i.moveX, i.moveZ) : null);
          const before = this.charge;
          this.charge += h * (this.has('whitehot') ? SPARK.whitehot.rate : 1);
          if (before < HEAVY.charge && this.charge >= HEAVY.charge) this.w.emit({ type: 'chargeready' });
          if (!i.heavyHeld && this.charge >= HEAVY.minHold) this.releaseHeavy(pad);
          else this.show();
        } else if (this.swing) {
          const s = this.swing;
          if (s.phase !== 'recover') { v.vx = s.vx; v.vz = s.vz; if (toTarget !== null && s.phase === 'windup') face = toTarget; }
          this.stepSwing(h);
        }
        break;
      }
      case 'shoot': {
        if (this.zip) {
          const z = this.zip;
          z.t += h;
          const k = Math.min(1, z.t / TOOLS.thread.flight);
          const nx = z.fx + (z.x - z.fx) * k, nz = z.fz + (z.z - z.fz) * k;
          v.vx = v.vz = 0;
          v.pos.x = nx; v.pos.z = nz;
          this.showShot('active', k, TOOLS.thread.flight);
          if (k >= 1) {
            const m = THREAD_STRIKE;
            v.yaw = Math.atan2(z.foe.pos.x - v.pos.x, z.foe.pos.z - v.pos.z);
            this.enter('light', m.windup + m.active + m.recover);
            this.swing = { m, phase: 'windup', t: 0, damage: m.damage, poise: m.poise, topples: false, how: 'light', hits: new Set(), vx: 0, vz: 0 };
            this.show();
          }
          break;
        }
        walkAt(HERO.slow);
        face = toTarget;
        if (this.fired) {
          this.showShot('recover', this.t / TOOLS.recover, TOOLS.recover);
          if (this.t >= TOOLS.recover) this.enter('move');
          break;
        }
        const held = this.heldFrom >= 0 && i.shootHeld;
        if (!held) this.heldFrom = -1;
        if (v.tool === 'lance') v.shotCharge = Math.min(1, this.t / TOOLS.lance.charge);
        if (!held && this.t >= TOOLS.tapWindup) this.fire(pad, false);
        else if (held && this.t >= AIM_AFTER) {
          const t = this.t;
          this.enter('aim');
          this.t = t;
        } else this.showShot('windup', this.t / AIM_AFTER, AIM_AFTER);
        break;
      }
      case 'aim': {
        walkAt(HERO.slow);
        face = i.aimYaw;
        if (v.tool === 'lance') {
          const before = v.shotCharge;
          v.shotCharge = Math.min(1, this.t / TOOLS.lance.charge);
          if (before < 1 && v.shotCharge >= 1) this.w.emit({ type: 'chargeready' });
        }
        this.showShot('windup', v.tool === 'lance' ? v.shotCharge : 1, v.tool === 'lance' ? TOOLS.lance.charge : AIM_AFTER);
        if (!i.shootHeld) this.fire(pad, true);
        break;
      }
      case 'drink':
        walkAt(HERO.slow);
        if (!this.effectDone && this.t >= GOURD.at) {
          this.effectDone = true;
          v.gourd--;
          const amount = Math.min(v.maxHealth - v.health, v.maxHealth * GOURD.heal);
          v.health += amount;
          v.regain = Math.min(v.regain, v.maxHealth - v.health);
          this.w.emit({ type: 'drink', at: { ...v.pos }, amount });
        }
        if (this.t >= GOURD.time) this.enter('move');
        break;
      case 'still':
        if (!this.effectDone && this.t >= STILL.effect) {
          this.effectDone = true;
          const held = this.stillTargets();
          const longer = this.has('stillness') ? SPARK.stillness.longer : 0;
          for (const f of held) f.hold((f.boss ? STILL.bossTime : STILL.time) + longer, this.w);
          this.w.emit({ type: 'still', at: { ...v.pos }, foes: held.map((f) => f.id) });
        }
        this.showCast('still', STILL.effect, STILL.cast);
        if (this.t >= STILL.cast) this.enter('move');
        break;
      case 'spirit':
        this.effectDone = this.t >= 0.2;
        this.showCast('spirit', 0.2, SPIRIT.cast);
        if (this.t >= SPIRIT.cast) this.enter('move');
        break;
      case 'fatal': {
        const f = this.fatalFoe;
        this.showCast('fatal', FATAL.blow, FATAL.time, 'thrust');
        v.vx = v.vz = 0;
        if (f && !this.fatalDone && this.t >= FATAL.blow) {
          this.fatalDone = true;
          const at = { x: f.pos.x, y: f.pos.y + f.height * 0.45, z: f.pos.z };
          const kind = this.has('quietus'), q = SPARK.quietus;
          if (kind) { this.heal(q.heal); v.qi = Math.min(v.maxQi, v.qi + q.qi); }
          f.hit({ damage: (f.boss ? f.maxHealth * FATAL.boss : FATAL.other) * (kind ? q.damage : 1), poise: 0, dirX: Math.sin(v.yaw), dirZ: Math.cos(v.yaw), at, power: 1, how: 'fatal', weak: true, topples: false }, this.w);
          this.w.emit({ type: 'fatal', foe: f.id, at, phase: 'blow' });
        }
        if (this.t >= FATAL.time) { this.fatalFoe = null; this.mercy = 0.35; this.enter('move'); }
        break;
      }
      case 'hurt': case 'down': case 'broken':
        if (this.t >= v.length) this.enter('move');
        break;
      default: break;
    }

    if (this.spirit) this.stepSpirit(h);
    this.move(h, speedX, speedZ, steer);
    if (face !== null) v.yaw = wrap(v.yaw + Math.max(-HERO.turn * h, Math.min(HERO.turn * h, wrap(face - v.yaw))));
    v.time = this.t;
    v.invulnerable = this.mercy > 0 || (v.state as HeroState) === 'fatal' || (v.state === 'dodge' && this.t >= DODGE.iFrom && this.t <= DODGE.iTo);
    v.embers = this.w.prog.embers;
    v.spirit = this.w.prog.spirit;
  }

  private showCast(move: string, peak: number, total: number, anim: ActionView['anim'] = 'cast'): void {
    const a = this.act;
    const before = this.t < peak;
    a.move = move; a.anim = anim; a.phase = before ? 'windup' : 'recover';
    a.duration = before ? peak : total - peak;
    a.k = Math.min(1, before ? this.t / peak : (this.t - peak) / (total - peak));
    a.fury = false; a.charge = 0; a.reach = 0;
    this.view.action = a;
  }

  private timers(h: number): void {
    const v = this.view;
    this.mercy = Math.max(0, this.mercy - h);
    this.comboLeft = Math.max(0, this.comboLeft - h);
    if (this.cadenceLeft > 0 && (this.cadenceLeft -= h) <= 0) this.cadence = 0;
    v.stillCooldown = Math.max(0, v.stillCooldown - h);
    v.spiritCooldown = Math.max(0, v.spiritCooldown - h);
    for (const k in this.cooldown) this.cooldown[k as ToolId] = Math.max(0, this.cooldown[k as ToolId] - h);
    if (this.regainLeft > 0 && (this.regainLeft -= h) <= 0) v.regain = 0;
    this.staminaWait = Math.max(0, this.staminaWait - h);
    if (this.staminaWait <= 0 && !v.sprinting) {
      const rate = v.state === 'guard' ? HERO.staminaGuardRate : HERO.staminaRate * (this.has('breath') ? 1.3 : 1);
      v.stamina = Math.min(v.maxStamina, v.stamina + rate * h);
    }
    // Sprinting only costs where there's a fight: quiet walks stay quiet.
    if (v.sprinting && this.w.foes.some((f) => f.awake && alive(f) && Math.hypot(f.pos.x - v.pos.x, f.pos.z - v.pos.z) < 20)) this.spend(HERO.sprintCost * h);
  }

  private move(h: number, x: number, z: number, steer: boolean): void {
    const v = this.view;
    const striking = (v.state === 'light' || v.state === 'heavy') && this.swing !== null && this.swing.phase !== 'recover';
    if (!striking && v.state !== 'dodge') {
      const want = steer && (x || z);
      const rate = (want ? HERO.accel : HERO.friction) * h;
      const dx = (want ? x : 0) - v.vx, dz = (want ? z : 0) - v.vz;
      const d = Math.hypot(dx, dz);
      if (d <= rate) { v.vx += dx; v.vz += dz; }
      else { v.vx += (dx / d) * rate; v.vz += (dz / d) * rate; }
    }
    v.pos.x += v.vx * h;
    v.pos.z += v.vz * h;
  }
}
