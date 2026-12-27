/**
 * Everything in flight or on the ground: the hero's arm tools, foe shots (which a parry sends home)
 * and hazards.
 *
 * Free aim: the screen-centre ray passes through a pivot over the right shoulder,
 *   P = (x - cos(aimYaw) * 0.6, y + 1.55, z + sin(aimYaw) * 0.6),
 *   d = (sin yaw cos pitch, sin pitch, cos yaw cos pitch).
 * The camera sits behind P along -d, so a shot flies from the arm to whatever P + t*d meets first.
 */
import type { HazardKind, HazardView, Input, ShotKind, ShotView, ToolId, Vec } from '../types';
import type { Foe, World } from './ports';
import { alive, wrap, type Host, type Hero } from './hero';
import { HERO, PARRY, SPARK, SPIRIT, TOOLS } from './tuning';

type FoeShot = Parameters<World['shoot']>[0];
type HazardSpec = Parameters<World['hazard']>[0];

interface Shot extends ShotView {
  damage: number; force: number; poise: number; life: number; homing: number; gravity: number;
  /** Sender, for foe shots and ones sent back. */
  foe: number;
  weakMul: number; topples: boolean; blast: number;
  /** Slipped past the hero once: don't test again. */
  passed: boolean;
  /** A spirit's arrow: finds a new mark if its own falls. */
  seek?: boolean;
  wheel?: Wheel;
}
interface Wheel {
  leg: 'out' | 'linger' | 'back';
  gone: number; t: number; age: number; bites: number;
  /** Foes already cut on this leg. */
  cut: Set<number>;
}
interface Hazard extends HazardView { full: number; warn: number; life: number; age: number; damage: number; foe: number | null; tick: number; done: boolean; started: boolean; /** Hers: burns foes and never her. */ mine?: boolean }
interface Burn { foe: Foe; ticks: number; wait: number }

export interface FireSpec { tool: ToolId; charge: number; weakHair: boolean; aim: Input | null; target: Foe | null }
interface Met { foe: Foe; t: number; weak: boolean }

const weakAt: Vec = { x: 0, y: 0, z: 0 };
const clamp01 = (x: number): number => Math.max(0, Math.min(1, x));

export class Shots {
  readonly views: Shot[] = [];
  readonly hazards: Hazard[] = [];
  private id = 1;
  private readonly burns: Burn[] = [];
  /** Hunter's mark: foe id to the time it wears off. */
  private readonly marks = new Map<number, number>();
  private weakTouch = false;

  constructor(private readonly w: Host, private readonly hero: () => Hero) {}

  clear(): void { this.views.length = 0; this.hazards.length = 0; this.burns.length = 0; this.marks.clear(); }

  wheelOut(): boolean { return this.views.some((s) => s.kind === 'wheel'); }

  marked(foe: number): boolean { return (this.marks.get(foe) ?? 0) > this.w.prog.time; }

  private add(kind: ShotKind, pos: Vec, vel: Vec, radius: number, rest: Partial<Shot>): Shot {
    const s: Shot = {
      id: this.id++, kind, pos, vel, radius, side: 'hero', fury: false, returned: false, charge: 0,
      damage: 0, force: 0, poise: 0, life: 2, homing: 0, gravity: 0, foe: -1, weakMul: 1, topples: false, blast: 0, passed: false, ...rest,
    };
    this.views.push(s);
    return s;
  }

  // ------------------------------------------------------------ the hero's

  /** How far (0-1) along a segment it touches a foe's head sphere or body cylinder; -1 if it doesn't. */
  private touch(f: Foe, ax: number, ay: number, az: number, bx: number, by: number, bz: number, r: number): number {
    const dx = bx - ax, dy = by - ay, dz = bz - az;
    const l2 = dx * dx + dy * dy + dz * dz || 1e-9;
    const flat = dx * dx + dz * dz;
    const wr = f.weak(weakAt) + r;
    const tw = clamp01(((weakAt.x - ax) * dx + (weakAt.y - ay) * dy + (weakAt.z - az) * dz) / l2);
    this.weakTouch = Math.hypot(ax + dx * tw - weakAt.x, ay + dy * tw - weakAt.y, az + dz * tw - weakAt.z) <= wr;
    if (this.weakTouch) return tw;
    const tc = flat > 1e-9 ? clamp01(((f.pos.x - ax) * dx + (f.pos.z - az) * dz) / flat) : clamp01((f.pos.y + f.height / 2 - ay) / (dy || 1));
    const y = ay + dy * tc;
    return Math.hypot(ax + dx * tc - f.pos.x, az + dz * tc - f.pos.z) <= f.radius + r && y >= f.pos.y - r && y <= f.pos.y + f.height + r ? tc : -1;
  }

  /** First foe a segment meets. */
  private meet(ax: number, ay: number, az: number, bx: number, by: number, bz: number, r: number): Met | null {
    let best: Met | null = null;
    for (const f of this.w.foes) {
      if (!alive(f)) continue;
      const t = this.touch(f, ax, ay, az, bx, by, bz, r);
      if (t >= 0 && (!best || t < best.t)) best = { foe: f, t, weak: this.weakTouch };
    }
    return best;
  }

  /** Where a free shot should go: along the camera's ray, leaning onto a foe that's nearly on it. */
  private aimPoint(i: Input, out: Vec): void {
    const p = this.w.hero.pos, sy = Math.sin(i.aimYaw), cy = Math.cos(i.aimYaw), cp = Math.cos(i.aimPitch);
    const dx = sy * cp, dy = Math.sin(i.aimPitch), dz = cy * cp;
    const ox = p.x - cy * 0.6, oy = p.y + 1.55, oz = p.z + sy * 0.6;
    // How far before the ground or a wall ends the ray.
    let end = 30;
    for (let t = 1; t <= 30; t += 0.5) {
      const x = ox + dx * t, y = oy + dy * t, z = oz + dz * t;
      if (y < this.w.level.height(x, z) || this.w.level.blocked(ox, oz, x, z)) { end = t; break; }
    }
    const at = (t: number): void => { out.x = ox + dx * t; out.y = oy + dy * t; out.z = oz + dz * t; };
    const hit = this.meet(ox + dx * 0.5, oy + dy * 0.5, oz + dz * 0.5, ox + dx * end, oy + dy * end, oz + dz * end, 0);
    if (hit) {
      if (hit.weak) { hit.foe.weak(out); return; }
      at(0.5 + (end - 0.5) * hit.t);
      return;
    }
    let best = Infinity;
    for (const f of this.w.foes) {
      if (!alive(f)) continue;
      const vx = f.pos.x - ox, vy = f.pos.y + f.height * 0.55 - oy, vz = f.pos.z - oz;
      const d = Math.hypot(vx, vy, vz);
      const off = Math.acos(Math.max(-1, Math.min(1, (vx * dx + vy * dy + vz * dz) / (d || 1))));
      const slack = off - Math.atan2(f.radius, d);
      if (d < end + f.radius && slack < TOOLS.assist && slack < best) { best = slack; out.x = f.pos.x; out.y = f.pos.y + f.height * 0.55; out.z = f.pos.z; }
    }
    if (best === Infinity) at(end);
  }

  fire(w: Host, spec: FireSpec): void {
    const h = w.hero, p = h.pos;
    // The wheel leaves from, and comes home to, her left hand.
    const side = spec.tool === 'wheel' ? -HERO.side : HERO.side;
    const from = { x: p.x - Math.cos(h.yaw) * side, y: p.y + HERO.shoulder, z: p.z + Math.sin(h.yaw) * side };
    const to = { x: from.x + Math.sin(h.yaw) * 20, y: from.y, z: from.z + Math.cos(h.yaw) * 20 };
    const speed = TOOLS[spec.tool].speed;
    let target = spec.target;
    if (!spec.aim && !target) {
      // No lock: lean to whatever is roughly ahead, cranes included.
      let best = 0.3;
      for (const f of w.foes) {
        if (!alive(f) || Math.hypot(f.pos.x - p.x, f.pos.z - p.z) > 22) continue;
        const off = Math.abs(wrap(Math.atan2(f.pos.x - p.x, f.pos.z - p.z) - h.yaw));
        if (off < best && !w.level.blocked(p.x, p.z, f.pos.x, f.pos.z)) { best = off; target = f; }
      }
    }
    if (spec.aim) this.aimPoint(spec.aim, to);
    else if (target) {
      const t = Math.hypot(target.pos.x - from.x, target.pos.z - from.z) / speed;
      to.x = target.pos.x + target.vx * t;
      to.y = target.pos.y + target.height * 0.6;
      to.z = target.pos.z + target.vz * t;
    }
    const dx = to.x - from.x, dy = to.y - from.y, dz = to.z - from.z;
    const d = Math.hypot(dx, dy, dz) || 1;
    const dir = { x: dx / d, y: dy / d, z: dz / d };
    const vel = (turn: number): Vec => {
      const c = Math.cos(turn), s = Math.sin(turn);
      return { x: (dir.x * c + dir.z * s) * speed, y: dir.y * speed, z: (dir.z * c - dir.x * s) * speed };
    };
    const has = (id: typeof h.sparks[number]): boolean => h.sparks.includes(id);
    if (spec.tool === 'needles') {
      const n = TOOLS.needles;
      if (spec.weakHair) this.add('needle', { ...from }, vel(0), 0.08, { damage: TOOLS.empty.damage, poise: TOOLS.empty.poise, force: 0.1, life: n.life, weakMul: n.weak });
      else {
        const half = has('splitting') ? 2 : 1;
        for (let k = -half; k <= half; k++) this.add('needle', { ...from }, vel(k * n.spread), 0.1, { damage: n.damage, poise: n.poise, force: 0.2, life: n.life, weakMul: n.weak });
      }
    } else if (spec.tool === 'lance') {
      const l = TOOLS.lance, k = spec.charge, more = has('saltpetre') ? 1.3 : 1;
      this.add('shell', { ...from }, vel(0), 0.22, {
        charge: k, damage: (l.tapDamage + (l.damage - l.tapDamage) * k) * more, poise: l.tapPoise + (l.poise - l.tapPoise) * k, force: 0.7,
        life: l.life, weakMul: l.weak, topples: k >= 1, blast: (l.tapBlast + (l.blast - l.tapBlast) * k) * more,
      });
    } else if (spec.tool === 'wheel') {
      const t = TOOLS.wheel;
      this.add('wheel', { ...from }, vel(0), t.radius, { damage: t.damage, poise: t.poise, force: t.power, wheel: { leg: 'out', gone: 0, t: 0, age: 0, bites: 0, cut: new Set() } });
    } else {
      const t = TOOLS.thread, barbs = has('barbs');
      this.add('thread', { ...from }, vel(0), 0.25, { damage: barbs ? 22 : t.damage, poise: barbs ? 0.3 : t.poise, force: 0.3, life: t.range / speed });
    }
    w.emit({ type: 'shoot', who: 'hero', shot: spec.tool === 'needles' ? 'needle' : spec.tool === 'lance' ? 'shell' : spec.tool, at: from, dir, charge: spec.charge });
  }

  /** The abbot's gift: a ring of fire beads. */
  ring(w: Host): void {
    const p = w.hero.pos, a = SPIRIT.abbot;
    for (let k = 0; k < a.beads; k++) {
      const yaw = (k / a.beads) * Math.PI * 2;
      const from = { x: p.x + Math.sin(yaw) * 0.6, y: p.y + 0.9, z: p.z + Math.cos(yaw) * 0.6 };
      const vel = { x: Math.sin(yaw) * a.speed, y: 0, z: Math.cos(yaw) * a.speed };
      this.add('bead', from, vel, 0.3, { damage: a.damage, poise: a.poise, force: 0.5, life: 1.1, charge: 1 });
    }
    w.emit({ type: 'shoot', who: 'hero', shot: 'bead', at: { x: p.x, y: p.y + 0.9, z: p.z }, dir: { x: 0, y: 0, z: 1 }, charge: 1 });
  }

  /** One of the huntress's arrows: up off her shoulders in a fan, then each finds a foe. */
  arrow(w: Host, k: number): void {
    const a = SPIRIT.huntress, h = w.hero, p = h.pos;
    const yaw = h.yaw + (k / (a.arrows - 1) - 0.5) * a.fan;
    const from = { x: p.x, y: p.y + 1.7, z: p.z };
    const flat = Math.cos(a.lift), dir = { x: Math.sin(yaw) * flat, y: Math.sin(a.lift), z: Math.cos(yaw) * flat };
    const marks = this.prey();
    this.add('arrow', from, { x: dir.x * a.speed, y: dir.y * a.speed, z: dir.z * a.speed }, 0.2, {
      damage: a.damage, poise: a.poise, force: a.power, life: a.life, homing: a.homing, seek: true, charge: 1,
      foe: marks.length ? marks[k % marks.length]!.id : -1,
    });
    w.emit({ type: 'shoot', who: 'hero', shot: 'arrow', at: { ...from }, dir, charge: 1 });
  }

  /** Who the arrows go for: the lock, then whoever is up and nearest. Sleepers only if close. */
  private prey(): Foe[] {
    const a = SPIRIT.huntress, h = this.w.hero, p = h.pos;
    const far = (f: Foe): number => (f.id === h.lock ? -1 : Math.hypot(f.pos.x - p.x, f.pos.z - p.z));
    return this.w.foes.filter((f) => alive(f) && far(f) < (f.awake ? a.reach : a.asleep) && !this.w.level.blocked(p.x, p.z, f.pos.x, f.pos.z)).sort((x, y) => far(x) - far(y));
  }

  /** The smith's leavings: fire that is on her side. */
  blaze(at: Vec): void {
    const f = SPIRIT.smith.fire;
    this.hazards.push({
      id: this.id++, kind: 'fire', pos: { ...at }, radius: f.radius, k: 0, warning: false,
      full: f.radius, warn: 0, life: f.life, age: 0, damage: f.damage, foe: null, tick: f.tick, done: false, started: true, mine: true,
    });
  }

  /** A shot of hers that bit leaves the hunter's mark. */
  private mark(f: Foe): void {
    if (this.w.hero.sparks.includes('huntersmark')) this.marks.set(f.id, this.w.prog.time + SPARK.huntersmark.time);
  }

  /** Set alight, or stoked: it never stacks. */
  private kindle(f: Foe): void {
    const k = SPARK.kindling, b = this.burns.find((q) => q.foe === f);
    if (b) b.ticks = k.ticks;
    else this.burns.push({ foe: f, ticks: k.ticks, wait: k.time / k.ticks });
  }

  private scorch(f: Foe, damage: number): void {
    f.hit({ damage, poise: 0, dirX: 0, dirZ: 0, at: { x: f.pos.x, y: f.pos.y + f.height * 0.5, z: f.pos.z }, power: 0, how: 'spirit', weak: false, topples: false, quiet: true }, this.w);
  }

  private stepBurn(b: Burn, h: number): boolean {
    if (!alive(b.foe)) return false;
    if ((b.wait -= h) > 1e-6) return true;
    const k = SPARK.kindling;
    b.wait += k.time / k.ticks;
    this.scorch(b.foe, k.damage / k.ticks);
    return --b.ticks > 0;
  }

  // ------------------------------------------------------------ the wheel

  /** Every foe the rim passes through, once each leg. */
  private cut(s: Shot, ax: number, ay: number, az: number, radius: number, damage: number): void {
    const p = s.pos, done = s.wheel!.cut;
    for (const f of this.w.foes) {
      if (done.has(f.id) || !alive(f) || this.touch(f, ax, ay, az, p.x, p.y, p.z, radius) < 0 || this.w.level.blocked(ax, az, f.pos.x, f.pos.z)) continue;
      done.add(f.id);
      const still = s.wheel!.leg === 'linger';
      const dx = still ? f.pos.x - p.x : s.vel.x, dz = still ? f.pos.z - p.z : s.vel.z, d = Math.hypot(dx, dz) || 1;
      // 'thread' reads as a light bite to the view and passes a raised shield.
      if (f.hit({ damage, poise: s.poise, dirX: dx / d, dirZ: dz / d, at: { ...p }, power: s.force, how: 'thread', weak: false, topples: false }, this.w) > 0) this.mark(f);
    }
  }

  private turnBack(s: Shot, leg: Wheel['leg']): void {
    const w = s.wheel!;
    w.leg = leg; w.t = 0; w.cut.clear();
    s.charge = leg === 'linger' ? 1 : 0;
  }

  private stepWheel(s: Shot, h: number): boolean {
    const w = s.wheel!, t = TOOLS.wheel, spokes = SPARK.spokes;
    const p = s.pos, ax = p.x, ay = p.y, az = p.z;
    if ((w.age += h) > t.life) return false;
    if (w.leg === 'linger') {
      w.t += h;
      if (w.bites < spokes.hits.length && w.t >= spokes.hits[w.bites]!) {
        w.bites++;
        w.cut.clear();
        this.cut(s, ax, ay, az, spokes.reach, spokes.damage);
      }
      if (w.t >= spokes.linger) this.turnBack(s, 'back');
      return true;
    }
    if (w.leg === 'back') {
      const hero = this.w.hero, yaw = hero.yaw;
      const dx = hero.pos.x + Math.cos(yaw) * HERO.side - p.x, dy = hero.pos.y + HERO.shoulder - p.y, dz = hero.pos.z - Math.sin(yaw) * HERO.side - p.z;
      const d = Math.hypot(dx, dy, dz);
      if (d <= t.speed * h + t.catch) return false;
      s.vel.x = (dx / d) * t.speed; s.vel.y = (dy / d) * t.speed; s.vel.z = (dz / d) * t.speed;
    }
    p.x += s.vel.x * h; p.y += s.vel.y * h; p.z += s.vel.z * h;
    if (w.leg === 'out') {
      if (this.w.level.blocked(ax, az, p.x, p.z)) {
        p.x = ax; p.y = ay; p.z = az;
        this.w.emit({ type: 'impact', shot: 'wheel', at: { ...p } });
        this.turnBack(s, this.spokes() ? 'linger' : 'back');
        return true;
      }
      // It skims rising ground rather than burying itself.
      p.y = Math.max(p.y, this.w.level.height(p.x, p.z) + t.clear);
    }
    this.cut(s, ax, ay, az, s.radius, s.damage);
    if (w.leg === 'out' && (w.gone += t.speed * h) >= t.range - 1e-6) this.turnBack(s, this.spokes() ? 'linger' : 'back');
    return true;
  }

  private spokes(): boolean { return this.w.hero.sparks.includes('spokes'); }

  private land(s: Shot, met: Met): void {
    const f = met.foe;
    const d = Math.hypot(s.vel.x, s.vel.z) || 1;
    const dirX = s.vel.x / d, dirZ = s.vel.z / d;
    if (s.kind === 'shell' && !s.returned) { this.blast(s, f, met.weak); return; }
    const how = s.returned ? 'returned' : s.kind === 'thread' ? 'thread' : s.kind === 'needle' ? 'needle' : 'spirit';
    const dealt = f.hit({
      damage: s.damage * (met.weak ? s.weakMul : 1), poise: s.poise, dirX, dirZ, at: { ...s.pos }, power: s.force,
      how, weak: met.weak, topples: s.topples,
    }, this.w);
    if (dealt > 0 && how !== 'spirit') this.mark(f);
    // The worn quill is too poor to carry a flame.
    if (dealt > 0 && how === 'needle' && met.weak && s.damage > TOOLS.empty.damage && this.w.hero.sparks.includes('kindling') && alive(f)) this.kindle(f);
    if (s.kind !== 'thread' || s.returned || !alive(f)) return;
    const h = this.w.hero;
    if (h.state === 'dead') return;
    if (f.light) {
      const x = h.pos.x + Math.sin(h.yaw) * (f.radius + 1), z = h.pos.z + Math.cos(h.yaw) * (f.radius + 1);
      this.w.emit({ type: 'thread', foe: f.id, from: { ...f.pos }, to: { x, y: h.pos.y, z }, pulled: 'foe' });
      f.pull(x, z, this.w);
    } else if (h.state === 'shoot' || h.state === 'move') this.hero().zipTo(f);
  }

  private blast(s: Shot, direct: Foe | null, weak: boolean): void {
    const at = { ...s.pos };
    this.w.emit({ type: 'blast', at, radius: s.blast, power: 0.5 + s.charge * 0.5 });
    for (const f of this.w.foes) {
      if (!alive(f)) continue;
      const flat = Math.max(0, Math.hypot(f.pos.x - at.x, f.pos.z - at.z) - f.radius);
      const up = Math.max(0, f.pos.y - at.y, at.y - f.pos.y - f.height);
      if (f !== direct && Math.hypot(flat, up) > s.blast) continue;
      const bonus = f === direct && weak;
      const dx = f.pos.x - at.x, dz = f.pos.z - at.z, d = Math.hypot(dx, dz) || 1;
      if (f.hit({ damage: s.damage * (bonus ? s.weakMul : 1), poise: s.poise, dirX: dx / d, dirZ: dz / d, at, power: s.force, how: 'shell', weak: bonus, topples: s.topples }, this.w) > 0) this.mark(f);
    }
  }

  // ------------------------------------------------------------ the foes'

  foeShot(spec: FoeShot): void {
    const from = { ...spec.from };
    this.add(spec.kind, from, { ...spec.vel }, spec.radius, {
      side: 'foe', fury: !!spec.fury, damage: spec.damage, force: spec.force, foe: spec.foe,
      homing: spec.homing ?? 0, gravity: spec.gravity ?? 0, life: spec.life ?? 4,
    });
  }

  /** A parried shot goes home, harder. */
  private send(s: Shot): void {
    const sender = this.w.foes.find((f) => f.id === s.foe && alive(f));
    const loud = this.w.hero.sparks.includes('returning');
    const speed = Math.max(16, Math.hypot(s.vel.x, s.vel.y, s.vel.z) * 1.5);
    let dx = -s.vel.x, dy = -s.vel.y, dz = -s.vel.z;
    if (sender) {
      sender.weak(weakAt);
      dx = sender.pos.x - s.pos.x; dy = sender.pos.y + sender.height * 0.6 - s.pos.y; dz = sender.pos.z - s.pos.z;
    }
    const d = Math.hypot(dx, dy, dz) || 1;
    s.vel.x = (dx / d) * speed; s.vel.y = (dy / d) * speed; s.vel.z = (dz / d) * speed;
    s.side = 'hero'; s.returned = true; s.fury = false;
    s.damage = Math.max(14, s.damage * 2.5) * (loud ? 1.7 : 1);
    s.poise = (loud ? 0.6 : 0.45) * (this.w.hero.sparks.includes('shackles') ? 1 + SPARK.shackles.poise : 1);
    s.force = 0.8; s.gravity = 0; s.homing = 8; s.life = 3; s.weakMul = 1.4;
  }

  private steer(s: Shot, h: number): void {
    let tx: number, ty: number, tz: number;
    if (s.side === 'foe') { const p = this.w.hero.pos; tx = p.x; ty = p.y + 0.9; tz = p.z; }
    else {
      const f = this.w.foes.find((q) => q.id === s.foe && alive(q));
      if (!f) return;
      tx = f.pos.x; ty = f.pos.y + f.height * 0.6; tz = f.pos.z;
    }
    const v = s.vel;
    const speed = Math.hypot(v.x, v.y, v.z) || 1;
    let dx = tx - s.pos.x, dy = ty - s.pos.y, dz = tz - s.pos.z;
    const d = Math.hypot(dx, dy, dz) || 1;
    dx /= d; dy /= d; dz /= d;
    const off = Math.acos(Math.max(-1, Math.min(1, (v.x * dx + v.y * dy + v.z * dz) / speed)));
    // A foe's shot that has gone by doesn't come back round.
    if (off < 1e-3 || (s.side === 'foe' && (s.passed || off > 1.6))) return;
    const k = Math.min(1, (s.homing * h) / off);
    let x = v.x / speed + (dx - v.x / speed) * k, y = v.y / speed + (dy - v.y / speed) * k, z = v.z / speed + (dz - v.z / speed) * k;
    const n = Math.hypot(x, y, z) || 1;
    x /= n; y /= n; z /= n;
    v.x = x * speed; v.y = y * speed; v.z = z * speed;
  }

  private stepShot(s: Shot, h: number): boolean {
    if (s.wheel) return this.stepWheel(s, h);
    s.life -= h;
    if (s.seek && !this.w.foes.some((f) => f.id === s.foe && alive(f))) s.foe = this.prey()[0]?.id ?? -1;
    if (s.homing) this.steer(s, h);
    s.vel.y -= s.gravity * h;
    const p = s.pos, ax = p.x, ay = p.y, az = p.z;
    p.x += s.vel.x * h; p.y += s.vel.y * h; p.z += s.vel.z * h;
    if (s.side === 'hero') {
      const met = this.meet(ax, ay, az, p.x, p.y, p.z, s.radius);
      // A wall between here and the foe stops it first.
      if (met && !this.w.level.blocked(ax, az, ax + (p.x - ax) * met.t, az + (p.z - az) * met.t)) {
        p.x = ax + (p.x - ax) * met.t; p.y = ay + (p.y - ay) * met.t; p.z = az + (p.z - az) * met.t;
        this.land(s, met);
        return false;
      }
    } else if (!s.passed) {
      const hero = this.w.hero.pos;
      const dx = p.x - ax, dz = p.z - az;
      const t = clamp01(((hero.x - ax) * dx + (hero.z - az) * dz) / (dx * dx + dz * dz || 1e-9));
      const y = ay + (p.y - ay) * t;
      if (Math.hypot(ax + dx * t - hero.x, az + dz * t - hero.z) <= HERO.radius + s.radius && y >= hero.y - s.radius && y <= hero.y + HERO.height + s.radius) {
        const flat = Math.hypot(s.vel.x, s.vel.z) || 1;
        const r = this.hero().strike({ damage: s.damage, force: s.force, fury: s.fury, foe: s.foe, dirX: s.vel.x / flat, dirZ: s.vel.z / flat, at: { ...p } }, true);
        if (r === 'parry') { this.send(s); return true; }
        if (r !== 'missed') return false;
        s.passed = true;
      }
    }
    const ground = this.w.level.height(p.x, p.z);
    if (p.y < ground || this.w.level.blocked(ax, az, p.x, p.z) || s.life <= 0) {
      const solid = s.life > 0;
      if (s.kind === 'shell' && s.side === 'hero' && !s.returned) { p.y = Math.max(p.y, ground + 0.2); this.blast(s, null, false); }
      else if (solid) this.w.emit({ type: 'impact', shot: s.kind, at: { ...p } });
      return false;
    }
    return true;
  }

  // ------------------------------------------------------------ on the ground

  hazard(spec: HazardSpec): void {
    this.hazards.push({
      id: this.id++, kind: spec.kind as HazardKind, pos: { ...spec.at }, radius: spec.kind === 'shockwave' ? 0 : spec.radius, k: 0, warning: spec.warn > 0,
      full: spec.radius, warn: spec.warn, life: spec.life, age: 0, damage: spec.damage, foe: spec.foe, tick: 0, done: false, started: false,
    });
  }

  private stepHazard(z: Hazard, h: number): boolean {
    z.age += h;
    z.warning = z.age < z.warn;
    if (z.warning) { z.k = z.age / z.warn; return true; }
    const k = clamp01((z.age - z.warn) / z.life);
    z.k = k;
    if (z.mine) {
      if ((z.tick -= h) <= 0) {
        z.tick += SPIRIT.smith.fire.tick;
        for (const f of this.w.foes) if (alive(f) && Math.abs(f.pos.y - z.pos.y) < 1.5 && Math.hypot(f.pos.x - z.pos.x, f.pos.z - z.pos.z) < z.full + f.radius) this.scorch(f, z.damage);
      }
      return z.age < z.life;
    }
    const p = this.w.hero.pos;
    const d = Math.hypot(p.x - z.pos.x, p.z - z.pos.z);
    const level = Math.abs(p.y - z.pos.y) < 1.5;
    if (!z.started) {
      z.started = true;
      if (z.kind === 'shockwave') this.w.emit({ type: 'shock', at: { ...z.pos }, radius: z.full });
    }
    const dirX = d > 1e-3 ? (p.x - z.pos.x) / d : 0, dirZ = d > 1e-3 ? (p.z - z.pos.z) / d : 1;
    if (z.kind === 'shockwave') {
      z.radius = z.full * k;
      // The front has reached her: it passes once.
      if (!z.done && level && d - HERO.radius <= z.radius) {
        z.done = true;
        if (d + HERO.radius >= z.radius - z.full * (h / z.life) - 0.3) {
          const r = this.hero().strike({ damage: z.damage, force: 0.6, fury: false, foe: z.foe, dirX, dirZ, at: { ...p }, push: 1 });
          if (r === 'parry') this.w.foes.find((f) => f.id === z.foe)?.parried(PARRY.force, this.w);
        }
      }
    } else {
      z.tick -= h;
      if (z.tick <= 0 && level && d < z.full + HERO.radius * 0.5) {
        const r = this.hero().strike({ damage: z.damage, force: 0.2, fury: false, raw: true, foe: z.foe, dirX: 0, dirZ: 0, at: { ...p } });
        if (r !== 'missed') z.tick = 0.5;
      }
    }
    return z.age < z.warn + z.life;
  }

  update(h: number): void {
    for (let i = 0; i < this.burns.length; i++) {
      const b = this.burns[i]!;
      if (!this.stepBurn(b, h) && this.burns[i] === b) this.burns.splice(i--, 1);
    }
    // Index loops: a hit can add shots and hazards, or clear the lot when it kills the hero.
    for (let i = 0; i < this.views.length; i++) {
      const s = this.views[i]!;
      if (!this.stepShot(s, h) && this.views[i] === s) this.views.splice(i--, 1);
    }
    for (let i = 0; i < this.hazards.length; i++) {
      const z = this.hazards[i]!;
      if (!this.stepHazard(z, h) && this.hazards[i] === z) this.hazards.splice(i--, 1);
    }
  }
}
