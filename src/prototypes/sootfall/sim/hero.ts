/** The sootling: movement, combo, dodge, darts and flask. */
import type { Controls, Foe, MeleeDef, RangedDef, Swing, Vec } from '../types';
import type { Game } from './game';
import { ITEMS } from './items';
import { powerScale } from './progression';

export const DODGE = { distance: 3.4, time: 0.26, iframes: 0.3, recharge: 1.6, charges: 2 };
export const FLASK = { fraction: 0.65, time: 0.5, cooldown: 25 };
const SPEED = 5.6;
const BUFFER = 0.15;
const COMBO_IDLE = 0.8;

export const angleTo = (a: Vec, b: Vec) => Math.atan2(b.x - a.x, b.z - a.z);
export const angleDiff = (a: number, b: number) => Math.atan2(Math.sin(a - b), Math.cos(a - b));

/** Private per-run hero timers that don't belong on the shared Hero. */
export class HeroMotor {
  private attackBuffer = 0;
  private dodgeBuffer = 0;
  private wasAttacking = false;
  private comboIdle = 0;
  private dodgeDir: Vec = { x: 0, z: 1 };
  private dodged = new Set<number>();
  private struck = new Set<number>();
  private lunge = 0;
  private reload = 0;
  private echo: { at: Vec; facing: number; swing: Swing; t: number } | null = null;

  reset(): void {
    this.attackBuffer = this.dodgeBuffer = this.reload = this.comboIdle = 0;
    this.echo = null;
  }

  /** Best foe to face: close, and roughly where the player is pushing. */
  target(g: Game, range: number, dir: number, sight = false): Foe | null {
    let best: Foe | null = null;
    let score = Infinity;
    for (const f of g.foes) {
      if (f.state === 'dying' || f.mem.away) continue;
      const d = Math.hypot(f.at.x - g.hero.at.x, f.at.z - g.hero.at.z) - f.radius;
      if (d > range || (sight && !g.grid.clear(g.hero.at, f.at))) continue;
      const s = d + (1 - Math.cos(angleDiff(angleTo(g.hero.at, f.at), dir))) * 1.8 + (f.state === 'spawn' ? 2 : 0);
      if (s < score) {
        score = s;
        best = f;
      }
    }
    return best;
  }

  step(g: Game, dt: number, c: Controls): void {
    const h = g.hero;
    const moveDir = Math.hypot(c.move.x, c.move.z) > 0.1 ? Math.atan2(c.move.x, c.move.z) : null;

    this.attackBuffer = c.attack && !this.wasAttacking ? BUFFER : Math.max(0, this.attackBuffer - dt);
    this.wasAttacking = c.attack;
    this.dodgeBuffer = c.dodge ? BUFFER : Math.max(0, this.dodgeBuffer - dt);
    this.reload = Math.max(0, this.reload - dt);
    h.time += dt;

    if (h.dodgeCharges < h.maxDodgeCharges) {
      h.dodgeCooldown -= dt;
      if (h.dodgeCooldown <= 0) {
        h.dodgeCharges++;
        h.dodgeCooldown = h.dodgeCharges < h.maxDodgeCharges ? g.dodgeRecharge() : 0;
      }
    } else h.dodgeCooldown = 0;

    if (c.flask) this.drink(g);

    if (this.dodgeBuffer > 0 && h.state !== 'dodge' && h.dodgeCharges > 0) {
      this.dodgeBuffer = 0;
      if (h.dodgeCharges === h.maxDodgeCharges) h.dodgeCooldown = g.dodgeRecharge();
      h.dodgeCharges--;
      const a = moveDir ?? h.facing;
      this.dodgeDir = { x: Math.sin(a), z: Math.cos(a) };
      this.dodged.clear();
      h.facing = a;
      h.state = 'dodge';
      h.time = 0;
      h.phase = null;
      h.invulnerable = Math.max(h.invulnerable, DODGE.iframes);
      g.emit({ type: 'dodge', at: { ...h.at }, dir: { ...this.dodgeDir } });
    }

    const speed = SPEED * (1 + g.mods.moveSpeed) * (g.buff('feather') ? 1.35 : 1) * (g.snared ? 0.45 : 1);
    let steer = 1; // how much of the stick still moves the body

    if (h.state === 'dodge') {
      steer = 0;
      // Front-loaded so the burst reads on the first frame.
      const ease = (t: number) => 1 - (1 - t) * (1 - t * 0.4);
      // The clock reads 0 on the press frame, so step from `time` to `time + dt`.
      const t0 = Math.min(1, h.time / DODGE.time), t1 = Math.min(1, (h.time + dt) / DODGE.time);
      const d = (ease(t1) - ease(t0)) * DODGE.distance;
      g.grid.move(h.at, this.dodgeDir.x * d, this.dodgeDir.z * d, h.radius);
      if (g.mods.dodgeBlast > 0) {
        for (const f of g.foes) {
          if (this.dodged.has(f.uid) || f.mem.away || f.state === 'dying') continue;
          if (Math.hypot(f.at.x - h.at.x, f.at.z - h.at.z) > f.radius + h.radius + 0.35) continue;
          this.dodged.add(f.uid);
          g.damageFoe(f, g.mods.dodgeBlast * powerScale(g.loadout.armour.power), { dir: this.dodgeDir, knock: 4, by: 'magic', weight: 0.4 });
        }
      }
      if (h.time >= DODGE.time) {
        h.state = 'idle';
        h.time = 0;
      }
    }

    if (h.state === 'cast') {
      steer = 0.4;
      if (h.time >= 0.2) h.state = 'idle';
    }

    if (h.state === 'shoot') {
      steer = 0.5;
      if (h.time >= 0.18 && !c.shoot) h.state = 'idle';
    }

    if (h.state === 'idle' || h.state === 'move' || h.state === 'shoot' || h.state === 'cast') {
      this.comboIdle += dt;
      if (this.comboIdle > COMBO_IDLE) h.swing = 0;
      if (c.attack || this.attackBuffer > 0) this.startSwing(g, c, moveDir);
      else if (c.shoot && this.reload <= 0) this.fire(g, c, moveDir);
    }

    if (h.state === 'attack') steer = this.swingStep(g, dt, c, moveDir);

    // Quick acceleration: the first frame already covers a third of top speed.
    const k = 1 - Math.exp(-dt / 0.045);
    h.vel.x += (c.move.x * speed * steer - h.vel.x) * k;
    h.vel.z += (c.move.z * speed * steer - h.vel.z) * k;
    if (h.state !== 'dodge') g.grid.move(h.at, h.vel.x * dt, h.vel.z * dt, h.radius);

    if (h.state === 'idle' || h.state === 'move') {
      const next = moveDir === null ? 'idle' : 'move';
      if (next !== h.state) h.time = 0;
      h.state = next;
      if (moveDir !== null) h.facing += angleDiff(moveDir, h.facing) * (1 - Math.exp(-dt / 0.05));
    }

    if (this.echo) {
      this.echo.t -= dt;
      if (this.echo.t <= 0) {
        const e = this.echo;
        this.echo = null;
        this.emitSwing(g, e.swing, e.at, e.facing);
        this.hit(g, e.swing, e.at, e.facing, new Set(), 0.5);
      }
    }
  }

  private drink(g: Game): void {
    const h = g.hero;
    if (h.flaskCooldown > 0) return g.emit({ type: 'denied', why: 'Flask is still brewing' });
    if (h.hp >= h.maxHp) return g.emit({ type: 'denied', why: 'Already warm' });
    h.flaskCooldown = h.flaskTime = FLASK.cooldown * Math.max(0.3, 1 - g.mods.flask);
    g.flaskLeft = FLASK.time;
    g.emit({ type: 'heal', at: { ...h.at }, amount: Math.round(Math.min(h.maxHp - h.hp, h.maxHp * FLASK.fraction)), by: 'flask' });
  }

  private def(g: Game): MeleeDef {
    return ITEMS[g.loadout.melee.def] as MeleeDef;
  }

  private startSwing(g: Game, c: Controls, moveDir: number | null): void {
    const h = g.hero;
    const swings = this.def(g).swings;
    h.swing %= swings.length;
    const s = swings[h.swing]!;
    this.attackBuffer = 0;
    const dir = moveDir ?? h.facing;
    if (c.aim) h.facing = angleTo(h.at, c.aim);
    else {
      const t = this.target(g, s.reach + 2.5, dir);
      h.facing = t ? angleTo(h.at, t.at) : dir;
    }
    this.lunge = s.lunge;
    h.state = 'attack';
    h.phase = 'windup';
    h.phaseT = 0;
    h.time = 0;
    this.struck.clear();
    this.comboIdle = 0;
  }

  private emitSwing(g: Game, s: Swing, at: Vec, facing: number): void {
    g.emit({
      type: 'swing', shape: s.shape, at: { ...at }, facing, reach: s.reach, arc: s.arc, radius: s.radius ?? 0,
      side: s.side ?? 1, weight: s.weight, weapon: this.def(g).id, time: s.active,
    });
  }

  /** Advance the current swing; returns how much the stick may move the hero. */
  private swingStep(g: Game, dt: number, c: Controls, moveDir: number | null): number {
    const h = g.hero;
    const swings = this.def(g).swings;
    const s = swings[h.swing % swings.length]!;
    const rate = 1 + g.mods.attackSpeed;
    const wind = s.windup / rate, act = s.active / rate, rec = s.recover / rate;

    // Lunge through windup and active, stopping short of a body.
    if (this.lunge > 0 && h.time <= wind + act) {
      const step = Math.min(this.lunge, (s.lunge * dt) / Math.max(dt, wind + act));
      const fx = Math.sin(h.facing), fz = Math.cos(h.facing);
      const blocked = g.foes.some((f) => {
        const dx = f.at.x - h.at.x, dz = f.at.z - h.at.z;
        return f.state !== 'dying' && !f.mem.away && dx * fx + dz * fz > 0 && Math.hypot(dx, dz) < f.radius + h.radius + 0.25;
      });
      if (!blocked) g.grid.move(h.at, fx * step, fz * step, h.radius);
      this.lunge -= step;
    }

    if (h.time < wind) {
      h.phase = 'windup';
      h.phaseT = h.time / wind;
      return 0;
    }
    if (h.phase === 'windup') {
      h.phase = 'active';
      this.emitSwing(g, s, h.at, h.facing);
      this.hit(g, s, h.at, h.facing, this.struck, 1);
      if (g.buff('mirror')) this.echo = { at: { ...h.at }, facing: h.facing, swing: s, t: 0.16 };
    }
    if (h.time < wind + act) {
      h.phase = 'active';
      h.phaseT = (h.time - wind) / act;
      this.hit(g, s, h.at, h.facing, this.struck, 1);
      return s.shape === 'spin' ? 0.5 : 0;
    }
    h.phase = 'recover';
    h.phaseT = Math.min(1, (h.time - wind - act) / Math.max(rec, 1e-3));
    const last = h.swing % swings.length === swings.length - 1;
    const wantsMore = c.attack || this.attackBuffer > 0;
    if (wantsMore && h.phaseT >= (last ? 1 : 0.55)) {
      h.swing = (h.swing + 1) % swings.length;
      this.startSwing(g, c, moveDir);
      return 0;
    }
    if (h.phaseT >= 1 || (!wantsMore && moveDir !== null && h.phaseT > 0.6)) {
      h.swing = (h.swing + 1) % swings.length;
      h.state = 'idle';
      h.phase = null;
      h.time = 0;
      this.comboIdle = 0;
      return 1;
    }
    return 0.3;
  }

  /** Everything inside the swing's shape takes it once; also pots and hostile shots. */
  private hit(g: Game, s: Swing, from: Vec, facing: number, done: Set<number>, scale: number): void {
    const fx = Math.sin(facing), fz = Math.cos(facing);
    const inside = (p: Vec, r: number): boolean => {
      const dx = p.x - from.x, dz = p.z - from.z;
      const d = Math.hypot(dx, dz);
      if (s.shape === 'slam') return Math.hypot(dx - fx * s.reach, dz - fz * s.reach) <= (s.radius ?? 1.5) + r;
      if (d > s.reach + r) return false;
      if (s.shape === 'spin' || d < r + 0.4) return true;
      if (s.shape === 'thrust') return dx * fx + dz * fz > 0 && Math.abs(dx * fz - dz * fx) <= 0.45 + r;
      return Math.abs(angleDiff(Math.atan2(dx, dz), facing)) <= s.arc / 2 + Math.asin(Math.min(1, r / d));
    };
    const base = g.weaponDamage() * s.damage * scale;
    for (const f of g.foes) {
      if (done.has(f.uid) || f.mem.away || f.state === 'dying' || !inside(f.at, f.radius)) continue;
      if (s.shape !== 'slam' && !g.grid.clear(from, f.at)) continue;
      done.add(f.uid);
      const d = Math.hypot(f.at.x - from.x, f.at.z - from.z) || 1;
      const dir = { x: (f.at.x - from.x) / d, z: (f.at.z - from.z) / d };
      g.damageFoe(f, base, { dir, knock: s.knock, by: 'melee', weight: s.weight });
    }
    for (const p of g.level.pots) if (!g.brokenPots.has(p.id) && inside(p.at, 0.4)) g.breakPot(p);
    for (const shot of g.shots) {
      if (shot.from !== 'foe' || shot.lob || !inside(shot.at, shot.radius)) continue;
      shot.left = 0;
    }
  }

  private fire(g: Game, c: Controls, moveDir: number | null): void {
    const h = g.hero;
    const def = ITEMS[g.loadout.ranged.def] as RangedDef;
    this.reload = def.rate / (1 + g.mods.attackSpeed);
    if (h.darts <= 0) return g.emit({ type: 'empty' });
    h.darts--;
    let target: Vec;
    if (c.aim) target = c.aim;
    else {
      const dir = moveDir ?? h.facing;
      const t = this.target(g, def.range, dir, !def.blast);
      target = t ? t.at : { x: h.at.x + Math.sin(dir) * def.range * 0.7, z: h.at.z + Math.cos(dir) * def.range * 0.7 };
    }
    h.facing = angleTo(h.at, target);
    h.state = 'shoot';
    h.phase = null;
    h.time = 0;
    g.heroShot(def, h.facing, target);
    g.emit({ type: 'shoot', at: { ...h.at }, facing: h.facing, kind: def.shot });
  }
}
