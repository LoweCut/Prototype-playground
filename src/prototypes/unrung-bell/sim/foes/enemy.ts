import type { ActionView, FoeKind, FoeState, Level, SpawnSpec, Vec } from '../../types';
import type { Foe, HitOnFoe, World } from '../ports';
import type { KindSpec, Move, Strung } from './data';
import { FATAL } from '../tuning';

const HERO_RADIUS = 0.35;
/** No turning this close to the blow, so a late step aside is honest. */
const LOCK = 0.12;
/** Seconds left alone before poise starts to drain. */
const POISE_WAIT = 4;

const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
const scratch = { x: 0, z: 0 };
const NO_GATES: ReadonlySet<string> = new Set();

export class Enemy implements Foe {
  id: number; kind: FoeKind; boss: boolean; name: string;
  pos: Vec; yaw: number; vx = 0; vz = 0;
  radius: number; height: number;
  state: FoeState = 'idle'; time = 0; length = Infinity;
  action: ActionView | null = null;
  health: number; maxHealth: number;
  poise = 0; open = false; fatal = false; phase = 1; awake = false;
  worth: number; light: boolean;

  private spec: KindSpec;
  private level: Level;
  private home: { x: number; z: number; yaw: number };
  private arena: { x: number; z: number; radius: number } | null = null;
  private noticeAt: number;
  private act: ActionView = { move: '', anim: 'slashR', phase: 'windup', k: 0, duration: 1, fury: false, charge: 0, reach: 0 };

  // the string in progress
  private string: Strung | null = null;
  private index = 0;
  private phaseTime = 0;
  private struck = false;
  private shotsFired = 0;
  private lungeSpeed = -1;
  private tempo = 1;
  private recent: string[] = [];
  private think = 0.5;
  private rest = 0;

  /** Seconds until blows still to come land: planned strikes, and shots already in the air. */
  private planned: number[] = [];
  private flying: number[] = [];

  private alt = 0;
  private bob = 0;
  private grounded = false;
  private circle = 1;
  private circleTime = 0;
  private stuck = 0;
  private sinceDamage = 0;
  private sinceFlinch = 9;
  private flinches = 0;
  private wasParried = false;
  private seized = false;
  private returning = false;
  private pendingShift = false;
  private drinkSeen = false;
  private slideX = 0; private slideZ = 0; private slide = 0;
  /** Seconds the thread (or wheel) has its shield dragged off line. */
  private dragged = 0;

  constructor(id: number, spec: SpawnSpec, level: Level, data: KindSpec) {
    this.id = id; this.kind = spec.kind; this.spec = data; this.level = level;
    this.boss = data.boss; this.name = data.name; this.radius = data.radius; this.height = data.height;
    this.health = this.maxHealth = data.health; this.worth = data.worth; this.light = data.light;
    this.home = { x: spec.x, z: spec.z, yaw: spec.yaw };
    this.noticeAt = spec.notice ?? 11;
    this.yaw = spec.yaw;
    this.alt = data.hover ?? 0;
    this.bob = id * 1.7;
    this.circle = id % 2 ? 1 : -1;
    this.pos = { x: spec.x, y: level.height(spec.x, spec.z) + this.alt, z: spec.z };
    if (data.boss) {
      for (const e of level.encounters) if (e.arena && Math.hypot(e.arena.x - spec.x, e.arena.z - spec.z) <= e.arena.radius) this.arena = e.arena;
    }
  }

  // ------------------------------------------------------------ small helpers

  private set(state: FoeState, length = Infinity): void {
    this.state = state; this.time = 0; this.length = length;
  }

  private drop(): void {
    this.string = null; this.action = null; this.planned.length = 0;
  }

  private pose(move: string, anim: ActionView['anim'], phase: ActionView['phase'], k: number, duration: number, fury = false, reach = 0): void {
    const a = this.act;
    a.move = move; a.anim = anim; a.phase = phase; a.k = clamp(k, 0, 1); a.duration = duration; a.fury = fury; a.reach = reach;
    this.action = a;
  }

  /** A roar held for `up` seconds then let out over `out`. */
  private roar(move: string, up: number, out: number): void {
    const early = this.time < up;
    this.pose(move, 'roar', early ? 'windup' : 'active', early ? this.time / up : (this.time - up) / out, early ? up : out);
  }

  private alive(): boolean { return this.state !== 'dying' && this.state !== 'dead'; }

  /** Undefined for foes without a shield. */
  get shielded(): boolean | undefined {
    if (!this.spec.shield) return undefined;
    return this.dragged <= 0 && (this.state === 'move' || this.state === 'idle' || this.state === 'notice');
  }

  weak(out: Vec): number {
    const low = this.state === 'toppled' ? 0.45 : this.state === 'reeling' ? 0.8 : 0.86;
    const forward = this.radius * 0.35;
    out.x = this.pos.x + Math.sin(this.yaw) * forward;
    out.z = this.pos.z + Math.cos(this.yaw) * forward;
    out.y = this.pos.y + this.height * low;
    return this.spec.head;
  }

  private place(x: number, z: number, world: World | null): void {
    if (this.arena) {
      const dx = x - this.arena.x, dz = z - this.arena.z, d = Math.hypot(dx, dz), limit = this.arena.radius - this.radius;
      if (d > limit) { x = this.arena.x + (dx / d) * limit; z = this.arena.z + (dz / d) * limit; }
    }
    // Flyers cross drops and water.
    if (!this.spec.hover || this.alt < 1) {
      scratch.x = x; scratch.z = z;
      this.level.resolve(x, z, this.radius, world ? world.shut : NO_GATES, scratch);
      x = scratch.x; z = scratch.z;
    }
    if (Number.isFinite(x) && Number.isFinite(z)) { this.pos.x = x; this.pos.z = z; }
  }

  private ahead(distance: number, world: World): void {
    this.place(this.pos.x + Math.sin(this.yaw) * distance, this.pos.z + Math.cos(this.yaw) * distance, world);
  }

  private turn(to: number, rate: number, dt: number): void {
    this.yaw = wrap(this.yaw + clamp(wrap(to - this.yaw), -rate * dt, rate * dt));
  }

  private walk(dirX: number, dirZ: number, speed: number, dt: number, world: World): void {
    const x = this.pos.x, z = this.pos.z;
    let mx = dirX * speed, mz = dirZ * speed;
    for (const other of world.foes) {
      if (other === this || other.state === 'dead') continue;
      const dx = x - other.pos.x, dz = z - other.pos.z, d = Math.hypot(dx, dz), want = this.radius + other.radius + 0.5;
      if (d < want && d > 1e-3) { mx += (dx / d) * (want - d) * 4; mz += (dz / d) * (want - d) * 4; }
    }
    const hx = x - world.hero.pos.x, hz = z - world.hero.pos.z, hd = Math.hypot(hx, hz), min = this.radius + HERO_RADIUS + 0.1;
    if (hd < min && hd > 1e-3) { mx += (hx / hd) * (min - hd) * 8; mz += (hz / hd) * (min - hd) * 8; }
    this.place(x + mx * dt, z + mz * dt, world);
    // Scraping along something: go round the other way for a while.
    if (speed > 0.5 && Math.hypot(this.pos.x - x, this.pos.z - z) < speed * dt * 0.3) {
      this.stuck = Math.max(0, this.stuck) + dt;
      if (this.stuck > 0.4) { this.circle = -this.circle; this.stuck = -0.8; }
    } else this.stuck = this.stuck < 0 ? Math.min(0, this.stuck + dt) : 0;
  }

  // ------------------------------------------------------------ waking

  wake(world: World): void {
    if (this.awake || !this.alive()) return;
    this.awake = true;
    if (this.state !== 'idle') return;
    this.set(this.boss ? 'intro' : 'notice', this.boss ? 2 : this.spec.noticeTime ?? 0.55);
    world.emit({ type: 'notice', foe: this.id, kind: this.kind, at: { x: this.pos.x, y: this.pos.y, z: this.pos.z } });
  }

  // ------------------------------------------------------------ the frame

  step(dt: number, world: World): void {
    const x = this.pos.x, z = this.pos.z;
    this.time += dt;
    this.sinceDamage += dt;
    this.sinceFlinch += dt;
    this.rest = Math.max(0, this.rest - dt);
    this.dragged = Math.max(0, this.dragged - dt);
    countDown(this.planned, dt);
    countDown(this.flying, dt);
    const hero = world.hero;
    const dx = hero.pos.x - this.pos.x, dz = hero.pos.z - this.pos.z;
    const dist = Math.hypot(dx, dz), bearing = Math.atan2(dx, dz);
    if (hero.state !== 'drink') this.drinkSeen = false;
    if (!this.open && this.poise > 0 && this.sinceDamage > POISE_WAIT) this.poise = Math.max(0, this.poise - dt * 0.06);

    let air = this.spec.hover ?? 0;
    switch (this.state) {
      case 'idle':
        this.turn(this.home.yaw, 2, dt);
        if (dist < this.noticeAt && hero.state !== 'dead' && !this.level.blocked(this.pos.x, this.pos.z, hero.pos.x, hero.pos.z)) this.wake(world);
        break;
      case 'notice':
      case 'intro':
        this.turn(bearing, 5, dt);
        if (this.state === 'intro') this.roar(`${this.kind}.intro`, 0.8, 1.2);
        if (this.time >= this.length) { this.action = null; this.think = 0.25; this.set('move'); }
        break;
      case 'move':
        if (hero.state !== 'dead') this.roam(dt, world, dist, bearing);
        break;
      case 'strike':
        air = this.fight(dt, world);
        break;
      case 'hurt':
        if (this.grounded) air = 0;
        if (this.time >= this.length) { this.grounded = false; this.action = null; this.think = this.boss ? 0.2 : 0.4; this.set('move'); }
        break;
      case 'held':
        air = this.alt;
        if (this.time >= this.length) {
          this.action = null; this.think = 0.4;
          if (this.open) this.set('reeling', 3); else this.set('move');
        }
        break;
      case 'reeling':
        air = 0;
        if (this.time >= this.length) { this.open = false; this.poise = 0.4; this.think = 0.3; this.set('move'); }
        break;
      case 'toppled':
        air = 0;
        if (this.seized) {
          this.time = Math.min(this.time, 1);
          // A blow that never lands mustn't leave it down for good.
          if (this.sinceDamage > 4) this.seized = false;
        }
        if (this.time >= this.length - 0.8) this.fatal = false;
        if (this.time >= this.length) { this.think = 0.3; this.set('move'); }
        break;
      case 'shift':
        this.roar(`${this.kind}.shift`, 0.9, 1.1);
        this.turn(bearing, 3, dt);
        if (this.time >= this.length) { this.action = null; this.think = 0.15; this.set('move'); }
        break;
      case 'dying':
        air = 0;
        if (this.time >= this.length) this.set('dead');
        break;
      case 'dead':
        air = 0;
        break;
    }

    if (this.pendingShift && this.state === 'move') this.shift();

    if (this.slide > 0) {
      const t = Math.min(dt, this.slide);
      this.slide -= t;
      this.place(this.pos.x + this.slideX * t, this.pos.z + this.slideZ * t, world);
    }

    this.alt += clamp(air - this.alt, -9 * dt, (this.alive() ? 3 : 0) * dt);
    this.bob += dt;
    const sway = this.spec.hover && this.alt > 1 ? Math.sin(this.bob * 2.2) * 0.18 : 0;
    this.pos.y = this.level.height(this.pos.x, this.pos.z) + this.alt + sway;
    this.vx = dt > 0 ? (this.pos.x - x) / dt : 0;
    this.vz = dt > 0 ? (this.pos.z - z) / dt : 0;
  }

  private roam(dt: number, world: World, dist: number, bearing: number): void {
    const hero = world.hero;
    const away = Math.hypot(this.pos.x - this.home.x, this.pos.z - this.home.z);
    // Once it has given up it goes all the way back, or it would dither at the edge of its leash.
    if (!this.boss && (away > 28 || dist > 30)) this.returning = true;
    if (this.returning && (away < 1 || (dist < 8 && away < 20))) {
      this.returning = false;
      if (away < 1 && dist >= 8) { this.awake = false; this.health = this.maxHealth; this.poise = 0; this.set('idle'); return; }
    }
    if (this.returning) {
      const hx = this.home.x - this.pos.x, hz = this.home.z - this.pos.z;
      this.turn(Math.atan2(hx, hz), 6, dt);
      this.walk(hx / away, hz / away, this.spec.speed, dt, world);
      return;
    }
    this.turn(bearing, this.spec.turnRate ?? (this.boss ? 6 : 7), dt);

    this.think -= dt;
    if (this.boss && hero.state === 'drink' && !this.drinkSeen && dist > 3.5) {
      this.drinkSeen = true;
      if (world.random() < 0.65 && this.choose(world, dist, bearing, true)) return;
    }
    if (this.think <= 0 && this.rest <= 0) {
      if (this.choose(world, dist, bearing, false)) return;
      this.think = 0.12;
    }

    this.circleTime -= dt;
    if (this.circleTime <= 0) {
      this.circleTime = 0.9 + world.random() * 1.8;
      if (world.random() < 0.4) this.circle = -this.circle;
    }
    const fx = Math.sin(bearing), fz = Math.cos(bearing);
    // Waiting for a turn, regulars stand further off and feint in and out.
    const waiting = !this.boss && !this.spec.shy && this.busy(world, false);
    const fleeing = this.spec.retreat !== undefined && this.rest > 0;
    const want = fleeing ? this.spec.retreat! : waiting ? 3.8 + (Math.sin(this.bob * 1.9) > 0.6 ? -1.1 : 0.4) : this.spec.range;
    let along = clamp(dist - want, -1, 1), side = 0.55 * this.circle;
    if (this.spec.shy && dist > this.spec.shy && dist < want + 2) along = 0;
    if (dist > want + 3) side *= 0.2;
    if (this.stuck < 0) { along *= 0.3; side = this.circle; }
    const mx = fx * along + fz * side, mz = fz * along - fx * side;
    const length = Math.hypot(mx, mz);
    if (length < 1e-3) return;
    const haste = this.boss && dist > 7 ? 1.4 : along < 0 && !fleeing ? 0.7 : 1;
    this.walk(mx / length, mz / length, this.spec.speed * (this.phase === 2 ? 1.15 : 1) * Math.min(1, length) * haste, dt, world);
  }

  /** Whether the attack tokens are taken: two regulars at most, one up close and one from afar. */
  private busy(world: World, ranged: boolean): boolean {
    let count = 0, same = false;
    for (const other of world.foes) {
      if (other === this || !(other instanceof Enemy) || other.boss || other.state !== 'strike' || !other.string) continue;
      count++;
      if (other.ranged(other.string) === ranged) same = true;
    }
    return same || count >= 2;
  }

  private ranged(s: Strung): boolean { return s.steps[0]!.move.volley !== undefined; }

  private choose(world: World, dist: number, bearing: number, punishing: boolean): boolean {
    const behind = Math.abs(wrap(bearing - this.yaw)) > 1.9;
    const seen = !this.level.blocked(this.pos.x, this.pos.z, world.hero.pos.x, world.hero.pos.z);
    let total = 0;
    const weights = this.spec.strings.map((s) => {
      if ((s.phase && s.phase !== this.phase) || dist < s.min || dist > s.max) return 0;
      if (punishing && !s.punish) return 0;
      if (!seen && this.ranged(s)) return 0;
      let w = s.weight;
      if (s.turn) w *= behind ? 6 : 0.6;
      if (this.recent[0] === s.id) w *= 0.1; else if (this.recent[1] === s.id) w *= 0.4;
      // Phase two's own strings are what the second half should feel like.
      if (s.phase === 2) w *= 1.4;
      total += w;
      return w;
    });
    if (total <= 0) return false;
    let pick = world.random() * total;
    let chosen: Strung | null = null;
    for (let i = 0; i < weights.length; i++) {
      if (!weights[i]) continue;
      chosen = this.spec.strings[i]!;
      pick -= weights[i]!;
      if (pick <= 0) break;
    }
    if (!chosen || (!this.boss && this.busy(world, this.ranged(chosen)))) return false;
    this.tempo = this.phase === 2 ? 0.85 : 1;
    if (!this.clearToStart(chosen, world, dist)) return false;

    this.string = chosen;
    this.recent.unshift(chosen.id);
    this.recent.length = Math.min(this.recent.length, 2);
    this.planned.length = 0;
    this.impacts(chosen, dist, this.planned);
    this.index = 0;
    this.set('strike');
    this.begin(world);
    return true;
  }

  private impacts(s: Strung, dist: number, out: number[]): number[] {
    let t = 0;
    const rise = this.alt + this.height * 0.7 - 0.8;
    for (const { move, gap } of s.steps) {
      if (move.reach) out.push(t + move.windup);
      if (move.volley) for (const at of move.volley.at) out.push(t + move.windup + at + Math.hypot(Math.max(0, dist - this.radius - 0.3), rise) / move.volley.speed);
      // Shockwaves arrive when their front reaches the hero.
      if (move.ground) for (const g of move.ground) if (g.kind === 'shockwave' && dist < g.radius) out.push(t + move.windup + g.warn + (dist / g.radius) * g.life);
      t += move.windup + move.active + gap * this.tempo;
    }
    return out;
  }

  /** Don't begin something that would land on top of another blow already on its way. */
  private clearToStart(s: Strung, world: World, dist: number): boolean {
    const mine = this.impacts(s, dist, []);
    if (!mine.length) return true;
    // Its own shots must all be done with before it follows them up.
    if (this.flying.length && Math.min(...mine) < Math.max(...this.flying) + 0.4) return false;
    for (const other of world.foes) {
      if (other === this || !(other instanceof Enemy)) continue;
      for (const list of [other.planned, other.flying]) if (list.some((t) => mine.some((m) => Math.abs(m - t) < 0.34))) return false;
    }
    return true;
  }

  // ------------------------------------------------------------ a string

  private begin(world: World): void {
    const m = this.string!.steps[this.index]!.move;
    this.phaseTime = 0; this.struck = false; this.shotsFired = 0; this.lungeSpeed = -1;
    this.pose(`${this.kind}.${m.name}`, m.anim, 'windup', 0, m.windup, !!m.fury, m.reach);
    world.emit({ type: 'tell', foe: this.id, kind: this.kind, fury: !!m.fury, at: { x: this.pos.x, y: this.pos.y, z: this.pos.z } });
  }

  /** Runs the string; returns the height to fly at. */
  private fight(dt: number, world: World): number {
    const s = this.string, a = this.act, hover = this.spec.hover ?? 0;
    if (!s) { this.action = null; this.set('move'); return hover; }
    const current = s.steps[this.index]!, m = current.move, last = this.index === s.steps.length - 1;
    const hero = world.hero;
    const dx = hero.pos.x - this.pos.x, dz = hero.pos.z - this.pos.z;
    const dist = Math.hypot(dx, dz), bearing = Math.atan2(dx, dz);
    this.phaseTime += dt;
    let air = m.dive ? 0 : hover;

    if (a.phase === 'windup') {
      const left = m.windup - this.phaseTime;
      if (left > LOCK) this.turn(bearing, this.boss ? 7 : 6, dt);
      if (m.dive) air = left > 0.45 ? hover : 0;
      if (m.lunge && left <= m.lunge.lead) {
        // Follows the hero until the lock, never faster than the move's own reach allows.
        if (this.lungeSpeed < 0 || left > LOCK) {
          const stop = m.lunge.stop ?? Math.max(this.radius + 0.7, m.reach * 0.6);
          this.lungeSpeed = Math.min(Math.max(0, dist - stop) / Math.max(left, dt), m.lunge.dist / m.lunge.lead);
        }
        if (this.lungeSpeed > 0 && dist > this.radius + HERO_RADIUS + 0.3) this.ahead(this.lungeSpeed * dt, world);
        if (m.lunge.air) air = this.alt = Math.sin(Math.PI * clamp(1 - left / m.lunge.lead, 0, 1)) * m.lunge.air;
      }
      a.k = clamp(this.phaseTime / m.windup, 0, 1);
      if (this.phaseTime >= m.windup) {
        a.phase = 'active'; a.k = 0; a.duration = m.active; this.phaseTime = 0;
        if (m.lunge?.air) air = this.alt = 0;
        this.release(m, world);
        // The blow lands on the frame the swing starts, so the rhythm can be learnt.
        this.contact(m, world);
      }
    } else if (a.phase === 'active') {
      if (m.rush && !this.struck && dist > this.radius + HERO_RADIUS) this.ahead(m.rush * dt, world);
      this.contact(m, world);
      // A parry may have ended the string under our feet.
      if (this.string !== s) return air;
      a.k = clamp(this.phaseTime / m.active, 0, 1);
      if (this.phaseTime >= m.active) {
        a.phase = 'recover'; a.k = 0; this.phaseTime = 0;
        a.duration = last ? s.opening : current.gap * this.tempo;
      }
    } else {
      // A diver stays low for most of its recovery: that's the chance to hit it.
      if (m.dive) air = this.phaseTime < a.duration - 0.3 ? 0 : hover;
      else if (!last) this.turn(bearing, 5, dt);
      a.k = clamp(this.phaseTime / a.duration, 0, 1);
      if (this.phaseTime >= a.duration) {
        if (last) this.finish(world);
        else { this.index++; this.begin(world); }
      }
    }
    return air;
  }

  private contact(m: Move, world: World): void {
    if (m.volley) this.fire(m, world);
    if (m.reach && !this.struck) this.strike(m, world);
  }

  private finish(world: World): void {
    this.drop();
    this.set('move');
    const r = world.random();
    this.think = this.boss ? (this.phase === 2 ? 0.1 + r * 0.45 : 0.25 + r * 0.7) : 0.3 + r * 0.6;
    this.rest = this.boss ? 0 : (0.9 + r) * (this.spec.rest ?? 1);
  }

  private release(m: Move, world: World): void {
    world.emit({ type: 'swing', who: this.id, move: this.act.move, anim: m.anim, at: { x: this.pos.x, y: this.pos.y, z: this.pos.z }, fury: !!m.fury, power: clamp(m.damage / 32, 0.2, 1) });
    if (m.blink) this.blink(m.blink, world);
    if (m.hop) this.push(-Math.sin(this.yaw) * (m.hop / 0.25), -Math.cos(this.yaw) * (m.hop / 0.25), 0.25);
    if (!m.ground) return;
    for (const g of m.ground) {
      const at = g.where === 'hero' ? world.hero.pos : this.pos, ahead = g.ahead ?? 0;
      const cx = at.x + Math.sin(this.yaw) * ahead, cz = at.z + Math.cos(this.yaw) * ahead;
      for (let i = 0; i <= (g.extra ?? 0); i++) {
        const angle = i * 2.3 + world.random(), spread = i ? 2.2 + world.random() * 1.6 : 0;
        const x = cx + Math.sin(angle) * spread, z = cz + Math.cos(angle) * spread;
        world.hazard({ kind: g.kind, at: { x, y: this.level.height(x, z), z }, radius: g.radius, warn: g.warn + i * 0.15, life: g.life, damage: g.damage, foe: this.id });
      }
    }
  }

  private blink(away: number, world: World): void {
    const hero = world.hero;
    for (let i = 0; i < 8; i++) {
      // In front of the hero when closing in, so the follow-up can be read.
      const angle = away < 5 ? hero.yaw + (world.random() - 0.5) * 1.6 : world.random() * Math.PI * 2;
      const x = hero.pos.x + Math.sin(angle) * away, z = hero.pos.z + Math.cos(angle) * away;
      if (i < 7 && (this.level.blocked(hero.pos.x, hero.pos.z, x, z) || (this.arena && Math.hypot(x - this.arena.x, z - this.arena.z) > this.arena.radius - 1))) continue;
      this.place(x, z, world);
      break;
    }
    this.yaw = Math.atan2(hero.pos.x - this.pos.x, hero.pos.z - this.pos.z);
  }

  private fire(m: Move, world: World): void {
    const v = m.volley!;
    while (this.shotsFired < v.at.length && this.phaseTime >= v.at[this.shotsFired]!) {
      const hero = world.hero;
      const side = (this.shotsFired % 2 ? 0.5 : -0.5) * this.radius;
      const out = this.radius + 0.3;
      const from = {
        x: this.pos.x + Math.sin(this.yaw) * out - Math.cos(this.yaw) * side,
        y: this.pos.y + this.height * 0.7,
        z: this.pos.z + Math.cos(this.yaw) * out + Math.sin(this.yaw) * side,
      };
      const dx = hero.pos.x - from.x, dy = hero.pos.y + 0.8 - from.y, dz = hero.pos.z - from.z;
      const d = Math.hypot(dx, dy, dz) || 1;
      const dir = { x: dx / d, y: dy / d, z: dz / d };
      const lift = 0.5 * (v.gravity ?? 0) * (d / v.speed);
      world.shoot({ kind: v.kind, foe: this.id, from, vel: { x: dir.x * v.speed, y: dir.y * v.speed + lift, z: dir.z * v.speed }, radius: v.radius, damage: v.damage, force: v.force, homing: v.homing, gravity: v.gravity, life: 5 });
      world.emit({ type: 'shoot', who: this.id, shot: v.kind, at: from, dir, charge: 0 });
      this.flying.push(d / v.speed);
      this.shotsFired++;
    }
  }

  private strike(m: Move, world: World): void {
    const hero = world.hero;
    const dx = hero.pos.x - this.pos.x, dz = hero.pos.z - this.pos.z;
    const d = Math.hypot(dx, dz);
    if (d > m.reach + HERO_RADIUS || (m.inner && d < m.inner)) return;
    if (d > this.radius + HERO_RADIUS + 0.2 && Math.abs(wrap(Math.atan2(dx, dz) - this.yaw)) > m.arc) return;
    // A diver still high up can't touch anyone.
    if (this.pos.y - hero.pos.y > 1.8) return;
    // One blow per strike: if it was slipped, it was slipped.
    this.struck = true;
    const nx = d > 1e-3 ? dx / d : Math.sin(this.yaw), nz = d > 1e-3 ? dz / d : Math.cos(this.yaw);
    this.wasParried = false;
    const result = world.strikeHero({ damage: m.damage, force: m.force, fury: !!m.fury, foe: this.id, dirX: nx, dirZ: nz, at: { x: hero.pos.x, y: hero.pos.y + 1, z: hero.pos.z }, push: m.push, down: m.down });
    if (result === 'parry' && !this.wasParried) this.parried(m.fury ? 0.4 : 0.2, world);
  }

  // ------------------------------------------------------------ what's done to it

  parried(force: number, world: World): void {
    this.wasParried = true;
    if (!this.alive() || this.open) return;
    const s = this.string;
    // Only a blow parried at arm's length throws it off; a returned shot or wave just costs poise.
    const contact = this.state === 'strike' && s !== null && this.act.phase === 'active' && s.steps[this.index]!.move.reach > 0;
    this.stagger(force, world);
    if (this.open || !contact) return;
    if (this.light) this.flinch(0.75);
    // Heavier ones keep their rhythm, and only give ground when the string is spent.
    else if (this.index === s.steps.length - 1) this.flinch(Math.min(2, s.opening + 0.2));
  }

  private flinch(seconds: number): void {
    this.drop();
    this.set('hurt', seconds);
  }

  private stagger(poise: number, world: World): void {
    this.sinceDamage = 0;
    if (this.open || this.state === 'toppled' || this.state === 'shift') return;
    this.poise = Math.min(1, this.poise + poise * this.spec.poiseMul);
    if (this.poise < 0.999) return;
    this.poise = 1; this.open = true; this.grounded = false;
    this.drop();
    this.set('reeling', 5);
    world.emit({ type: 'reel', foe: this.id, at: { x: this.pos.x, y: this.pos.y, z: this.pos.z } });
  }

  hit(hit: HitOnFoe, world: World): number {
    if (!this.alive() || this.state === 'shift' || this.state === 'intro') return 0;
    // The veil works both ways: a boss can't be worn down from outside its arena.
    const a = this.arena, hero = world.hero.pos;
    if (a && Math.hypot(hero.x - a.x, hero.z - a.z) > a.radius + 0.5) return 0;
    // Catches the rim: without this the free strike after a thread pull would only ring off the bronze.
    if (hit.how === 'thread' && this.spec.shield) this.dragged = 1.2;
    if (this.turned(hit)) return this.block(hit, world);
    const fatal = hit.how === 'fatal';
    let damage = hit.damage;
    if (fatal) damage = this.boss ? Math.max(damage, this.maxHealth * FATAL.boss) : this.spec.elite ? damage : Math.max(damage, this.health);
    damage = Math.min(damage, this.health);
    this.health -= damage;
    this.sinceDamage = 0;
    world.emit({ type: 'hit', foe: this.id, kind: this.kind, at: hit.at, dirX: hit.dirX, dirZ: hit.dirZ, damage, power: hit.power, weak: hit.weak, how: hit.how });

    if (this.health <= 0.5) { this.die(hit, world); return damage; }
    if (!this.awake) this.wake(world);
    if ((this.state as FoeState) === 'intro') return damage;
    if (this.boss && this.phase === 1 && this.health <= this.maxHealth * 0.5) this.pendingShift = true;

    if (fatal) {
      this.seized = false; this.open = false; this.fatal = false; this.poise = 0;
      this.drop();
      // Stays down a moment, then gets up.
      this.set('toppled', 1.4);
      this.time = 0.61;
      return damage;
    }
    if (this.state === 'toppled') return damage;
    if (this.open && hit.topples) {
      this.open = false; this.fatal = true; this.poise = 0;
      this.drop();
      // 3.5 s down to be struck, and 0.8 s more getting up.
      this.set('toppled', 4.3);
      world.emit({ type: 'topple', foe: this.id, at: { x: this.pos.x, y: this.pos.y, z: this.pos.z } });
      return damage;
    }
    if (this.pendingShift && !this.open) { this.shift(); return damage; }
    this.stagger(hit.poise, world);
    if (this.open || this.state === 'held') return damage;
    // Burn and fire ticks never flinch.
    if (hit.quiet) return damage;

    // A crane caught low comes down.
    if (this.spec.hover && (this.alt < this.spec.hover - 1 || hit.how === 'thread')) { this.ground(); return damage; }

    const phase = this.state === 'strike' ? this.act.phase : undefined;
    const shot = hit.how === 'needle' || hit.how === 'shell' || hit.how === 'returned';
    if (hit.weak && shot && phase === 'windup' && !this.act.fury && (!this.boss || this.poise >= 0.7)) { this.flinch(this.boss ? 1.1 : 0.8); return damage; }
    if (this.boss) return damage;
    // A charged blow or shell knocks a raised shield aside.
    if (this.spec.shield && this.shielded && (hit.topples || hit.power >= 0.9)) { this.flinch(1.1); return damage; }
    if (this.sinceFlinch > 2) this.flinches = 0;
    const heavy = hit.power >= (this.light ? 0.5 : 0.9);
    // Lights only interrupt a foe that isn't committed, and not for ever.
    const loose = this.light && (this.state === 'move' || this.state === 'notice' || this.state === 'hurt' || phase === 'recover');
    if (phase !== 'active' && (heavy || (loose && this.flinches < 3))) {
      this.sinceFlinch = 0; this.flinches++;
      this.flinch(heavy ? 0.65 : 0.3);
    }
    return damage;
  }

  /** Whether a raised shield meets this blow: quick, light things from its front half. */
  private turned(hit: HitOnFoe): boolean {
    if (hit.quiet || !this.shielded || (hit.how !== 'light' && hit.how !== 'needle')) return false;
    return hit.dirX * Math.sin(this.yaw) + hit.dirZ * Math.cos(this.yaw) < 0;
  }

  /** It costs a little, so hammering at the shield is slow rather than useless. */
  private block(hit: HitOnFoe, world: World): number {
    const damage = Math.min(hit.damage * 0.1, this.health);
    this.health -= damage;
    this.sinceDamage = 0;
    world.emit({ type: 'block', foe: this.id, at: hit.at, dirX: hit.dirX, dirZ: hit.dirZ });
    if (this.health <= 0.5) { this.die(hit, world); return damage; }
    if (!this.awake) this.wake(world);
    this.stagger(hit.poise * 0.15, world);
    // Nothing got through: no focus, no health back.
    return 0;
  }

  private shift(): void {
    this.pendingShift = false;
    this.phase = 2; this.poise = 0; this.open = false; this.fatal = false;
    this.drop();
    this.recent.length = 0;
    this.set('shift', 2);
  }

  private ground(): void {
    this.grounded = true;
    this.flinch(2);
  }

  private die(hit: HitOnFoe, world: World): void {
    this.health = 0; this.open = false; this.fatal = false; this.poise = 0; this.seized = false; this.pendingShift = false;
    this.drop();
    // Face the blow and fall away from it.
    if (hit.dirX || hit.dirZ) this.yaw = Math.atan2(-hit.dirX, -hit.dirZ);
    this.push(hit.dirX * (this.boss ? 0.3 : 2.5), hit.dirZ * (this.boss ? 0.3 : 2.5), 0.3);
    this.set('dying', this.boss ? 3 : 1.2);
    world.emit({ type: 'kill', foe: this.id, kind: this.kind, at: { x: this.pos.x, y: this.pos.y, z: this.pos.z }, dirX: hit.dirX, dirZ: hit.dirZ, embers: this.worth, boss: this.boss });
  }

  private push(vx: number, vz: number, seconds: number): void {
    this.slideX = vx; this.slideZ = vz; this.slide = seconds;
  }

  hold(seconds: number, world: World): void {
    if (!this.alive() || this.state === 'shift' || this.state === 'intro' || this.state === 'toppled') return;
    if (!this.awake) this.wake(world);
    // The pose is left as it was, frozen mid-blow.
    this.string = null; this.planned.length = 0; this.slide = 0;
    this.set('held', seconds);
  }

  seize(_world: World): void {
    if (this.state !== 'toppled' || !this.fatal) return;
    this.seized = true; this.sinceDamage = 0; this.slide = 0;
  }

  pull(x: number, z: number, _world: World): void {
    if (!this.alive() || !this.light) return;
    this.awake = true;
    const seconds = 0.25;
    this.push((x - this.pos.x) / seconds, (z - this.pos.z) / seconds, seconds);
    if (this.open) return;
    if (this.spec.hover) this.ground();
    else this.flinch(0.9);
  }
}

function countDown(list: number[], dt: number): void {
  let n = 0;
  for (const t of list) if (t - dt > -0.05) list[n++] = t - dt;
  list.length = n;
}
