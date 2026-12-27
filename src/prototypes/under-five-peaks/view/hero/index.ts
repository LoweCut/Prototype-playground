/**
 * The hero on screen, his hair clones and his straw decoy; and `Doll`, the same figure for the bag screen and icons.
 * Everything is read from `State`: nothing here changes how the game plays.
 */
import * as THREE from 'three';
import { MOVE } from '../../data/tune';
import type { ItemId } from '../../ids';
import type { Action, Body, Double, Frame, Hero, Look, ViewPart } from '../../types';
import { buildBoulder, type Face } from './body';
import { Figure, type Tool } from './figure';
import { Ghosts } from './ghosts';
import { poseHumanoid, snapPose, stepGait, turnRoot, wrap, type Carry, type Mood } from './poses';

export { poseHumanoid, stepGait, turnRoot, snapPose } from './poses';

/** What an actor is up to, beyond what its body says. */
interface Doing { action: Action | null; mood?: Mood; k?: number; aim?: number; tool: Tool; item?: ItemId | null; focus?: number; face?: Face }
/** A figure that moves like a body in the world: gait, turning, easing up steps, landing. */
class Actor {
  private gait = 0; private turn = 1; private x = 0; private y = 0; private lift = 0; private airborne = 0; private skid = 0; private vx = 0; private fall = 0; private squash = 0; private squashV = 0; private from = 0; private fresh = true; private clock = 0;
  constructor(readonly fig: Figure, private readonly seed = 0) {}
  reset(): void { this.fresh = true; }
  update(b: Body, d: Doing, dt: number): void {
    const { fig } = this; this.clock += dt; const time = this.clock;
    if (this.fresh || Math.hypot(b.x - this.x, b.y - this.y) > 5) { this.fresh = false; this.x = b.x; this.y = b.y; this.turn = b.facing; this.lift = 0; this.vx = b.vx; fig.dangles.reset(); snapPose(fig.rig); }
    const dx = b.x - this.x, dy = b.y - this.y, speed = Math.min(1.25, Math.abs(b.vx) / MOVE.run); this.x = b.x; this.y = b.y;
    // walking up a ledge moves the body a whole tile at once: carry the difference and let it drain
    if (b.grounded && this.airborne < 0.05 && dy > Math.max(0.2, b.vy * dt + 0.1) && dy < 1.3) this.lift -= dy; this.lift *= Math.exp(-dt / 0.055);
    this.turn += Math.max(-dt / 0.045, Math.min(dt / 0.045, b.facing - this.turn));
    if (b.grounded || b.inWeb) { if (this.airborne > 0.05 && this.fall < -8) this.squashV = Math.max(-7, this.fall * 0.24); this.airborne = 0; this.fall = 0; } else { this.airborne += dt; this.fall = b.vy; }
    this.squashV += (-this.squash * 420 - this.squashV * 24) * Math.min(dt, 0.03); this.squash += this.squashV * Math.min(dt, 0.03);
    if (dt > 0) { const ax = (b.vx - this.vx) / dt; this.vx = b.vx; const braking = b.grounded && Math.abs(b.vx) > 2.5 && (b.vx * b.facing < 0 || ax * b.vx < -Math.abs(b.vx) * 45); this.skid = braking ? 0.07 : Math.max(0, this.skid - dt); }
    this.gait = d.mood === 'climb' ? this.gait + dy / 1.5 : stepGait(this.gait, dx * b.facing, speed);
    const a = d.action, plunge = a?.anim === 'slam', carry: Carry = d.tool === 'weapon' ? 'staff' : d.tool === 'pick' ? 'low' : d.tool === 'item' ? 'item' : 'none', wet = b.inLiquid > 0 && !b.grounded;
    if (a?.anim === 'pillar' && a.phase === 'windup') this.from = b.y;
    const mood = d.mood ?? (a ? undefined : b.inWeb ? 'tangled' : wet ? 'swim' : undefined);
    fig.hold(d.tool, d.item ?? null); fig.sip(d.mood === 'sip');
    poseHumanoid(fig.rig, { time, dt, seed: this.seed, speed: mood === 'climb' || mood === 'dodge' ? 0 : b.inWeb ? speed * 0.5 : speed, gait: this.gait, facing: b.facing, action: a, carry,
      ...(this.airborne > 0.05 && !wet && mood !== 'climb' ? { air: b.vy } : {}), ...(this.skid > 0 && !a && !mood ? { skid: true } : {}), ...(d.aim === undefined ? {} : { aim: d.aim }), ...(mood ? { mood } : {}), ...(d.k === undefined ? {} : { k: d.k }), tweak: (p) => { this.stretch = p.sq; } });
    fig.root.position.set(b.x, b.y + this.lift, 0); turnRoot(fig.root, this.turn, 1, this.stretch + Math.max(-0.28, Math.min(0.12, this.squash)));
    const heavy = a?.anim === 'smash' || plunge, bend = !a ? 0 : a.phase === 'active' ? (heavy ? -0.75 : a.anim === 'thrust' ? 0 : -0.32) : a.phase === 'windup' && heavy ? -0.16 * a.charge : 0;
    const reach = a?.anim === 'pillar' && a.phase === 'active' && fig.weapon ? Math.max(1, Math.min(3.4, (b.y + 0.05 - this.from) / fig.weapon.length)) : 1;
    fig.settle(dt, time, { speed, focus: d.focus ?? 0, charge: a?.phase === 'windup' ? a.charge : 0, bend, reach });
    fig.body.face(d.face ?? (((time + this.seed) * 0.37) % 1 < 0.05 ? 'blink' : 'rest'));
  }
  private stretch = 0;
}

const aimFrom = (h: Hero): number => wrap(h.facing === 1 ? h.aim : Math.PI - h.aim);
const PICK_LINGER = 0.4;

export class HeroBody implements ViewPart {
  readonly group = new THREE.Group();
  private readonly fig = new Figure(); private readonly actor = new Actor(this.fig); private readonly ghosts = new Ghosts(); private readonly ball = buildBoulder();
  private readonly doubles = new Map<number, { actor: Actor; fig: Figure; age: number }>(); private readonly spare: Figure[] = [];
  private digging = 0; private trail = 0; private gold = 0; private roll = 0; private rollX = 0; private round = 0; private stone = 0; private time = 0; private hurt = 9;
  constructor() { this.group.add(this.fig.root, this.ghosts.group, this.ball.mesh); this.ball.mesh.visible = false; }

  update(frame: Frame): void {
    const { state, dt } = frame, h = state.hero, { fig } = this; this.time += dt;
    for (const e of frame.events) {
      if (e.type === 'power' && e.power === 'bind') this.gold = 1; else if (e.type === 'respawn') { this.actor.reset(); this.stone = 0; } else if (e.type === 'hurt') this.hurt = 0;
      else if (e.type === 'power' && e.power === 'cloudstep') { this.ghosts.leave(fig.root, [0.83, 0.86, 0.9]); this.actor.reset(); } else if (e.type === 'dodge') this.trail = 0;
    }
    fig.setLook(h.look);
    const dead = h.state === 'dead', boulder = h.state === 'boulder', digs = h.state === 'dig'; this.digging = digs ? PICK_LINGER : h.state === 'move' ? this.digging - dt : 0;
    const held = h.hand >= 0 ? state.bag.slots[h.hand]?.id ?? null : null, tool: Tool = this.digging > 0 ? 'pick' : h.state === 'climb' || boulder ? 'none' : h.state === 'strike' || h.state === 'heavy' || dead || h.state === 'cast' ? 'weapon' : held ? 'item' : 'weapon';
    const mood: Mood | undefined = dead ? 'dead' : h.state === 'dodge' ? 'dodge' : h.state === 'climb' ? 'climb' : h.state === 'sip' ? 'sip' : h.state === 'hurt' ? 'hurt' : undefined, swing = h.action && h.state !== 'cast' ? h.action : null;
    this.hurt += dt; const face: Face | undefined = dead ? 'dead' : h.state === 'hurt' || this.hurt < 0.3 ? 'hurt' : swing || h.state === 'climb' || h.state === 'dodge' ? 'effort' : h.state === 'sip' ? 'blink' : undefined;
    this.actor.update(h, { action: dead || boulder || mood ? null : h.action, ...(mood ? { mood, k: dead ? h.time / 1.5 : h.length < Infinity && h.length > 0 ? h.time / h.length : 0 } : {}), aim: aimFrom(h), tool, item: tool === 'item' ? held : null, focus: h.focus, ...(face ? { face } : {}) }, dt);

    // turning to stone, gold for bind, a flicker while nothing can hurt him
    this.stone = dead ? Math.min(1, this.stone + dt / 0.9 * (h.time > 0.7 ? 1 : 0)) : 0; this.gold = Math.max(0, this.gold - dt / 0.6);
    const b = h.buffs, t = fig.fx.tint, wash = (r: number, g: number, bl: number, a: number): void => { t[0] = r; t[1] = g; t[2] = bl; t[3] = a; };
    if (this.stone > 0) wash(0.86, 0.85, 0.8, Math.floor(this.stone * 5) / 5); else if (this.gold > 0) wash(1.25, 0.95, 0.45, this.gold * 0.8); else if ((b.burn ?? 0) > 0) wash(1.3, 0.75, 0.4, 0.3 + 0.15 * Math.sin(this.time * 20)); else if ((b.poison ?? 0) > 0) wash(0.75, 1, 0.6, 0.4); else wash(1, 1, 1, 0);
    fig.fx.flash = this.hurt < 0.09 ? 0.85 : 0; fig.fx.fade = h.invulnerable > 0 && h.state !== 'dodge' && this.hurt < MOVE.iframes + 0.1 && Math.floor(this.time * 14) % 2 ? 0.55 : 1;

    // after-images through a dodge
    if (h.state === 'dodge') { this.trail -= dt; if (this.trail <= 0) { this.trail = 0.055; this.ghosts.leave(fig.root, h.time < 0.06 ? [0.95, 0.55, 0.42] : [0.78, 0.36, 0.3]); } } this.ghosts.update(dt);

    // the boulder
    this.round += ((boulder ? 1 : 0) - this.round) * (1 - Math.exp(-dt / 0.045)); const { mesh } = this.ball; mesh.visible = this.round > 0.15; fig.root.visible = this.round < 0.5;
    if (boulder) { const r = h.w / 2; this.roll -= Math.max(-1.2, Math.min(1.2, h.x - this.rollX)) / r; const wob = Math.min(1, Math.abs(h.vx) / 14) * 0.03; mesh.position.set(h.x, h.y + r, 0.1); mesh.rotation.z = this.roll; mesh.scale.setScalar(r * this.round * (1.03 + Math.sin(this.roll * 2) * wob)); } else { this.roll = 0; mesh.scale.multiplyScalar(0.8); mesh.position.set(h.x, h.y + 0.9, 0.1); } this.rollX = h.x;

    this.updateDoubles(state.doubles, dt);
  }
  private updateDoubles(list: readonly Double[], dt: number): void {
    for (const d of list) {
      let g = this.doubles.get(d.id);
      if (!g) { const kind = d.kind === 'hair' ? 'hair' : 'straw', i = this.spare.findIndex((f) => f.stuffing === kind), fig = i >= 0 ? this.spare.splice(i, 1)[0]! : new Figure(kind); this.group.add(fig.root); fig.root.visible = true; g = { fig, actor: new Actor(fig, (d.id % 7) * 1.3), age: 0 }; this.doubles.set(d.id, g); }
      g.age += dt; const straw = d.kind === 'decoy'; g.fig.setLook(straw ? { ...d.look, head: null, body: null, legs: null, weapon: 'laundrypole' } : d.look, false);
      const dig = d.action?.anim === 'dig'; g.actor.update(d, { action: d.action, tool: straw ? 'none' : dig ? 'pick' : 'weapon', focus: 0, ...(straw ? { mood: 'tpose' as const } : {}), ...(d.action ? { face: 'effort' as const } : {}) }, dt);
      g.fig.weapon!.group.visible = !straw; const s = Math.min(1, g.age / 0.16), pop = s < 1 ? 0.4 + 0.6 * s + 0.35 * Math.sin(s * Math.PI) : 1; g.fig.root.scale.multiplyScalar(pop); if (straw) g.fig.root.rotation.z = Math.sin(this.time * 9) * 0.05 * Math.exp(-g.age * 1.5);
      const tint = g.fig.fx.tint; tint[0] = 0.98; tint[1] = 0.92; tint[2] = 0.8; tint[3] = straw ? 0 : 0.3; g.fig.fx.fade = d.life < 0.7 ? Math.max(0.1, d.life / 0.7) : 1; g.fig.fx.flash = g.age < 0.07 ? 0.8 : 0;
    }
    if (this.doubles.size > list.length) for (const [id, g] of this.doubles) if (!list.some((d) => d.id === id)) { g.fig.root.removeFromParent(); this.doubles.delete(id); if (this.spare.length < 4) this.spare.push(g.fig); else g.fig.dispose(); }
  }
  /** Weapon (or pick) tip in the world, for trails. */
  tip(out: THREE.Vector3): THREE.Vector3 { return this.fig.tip(out); }
  /** Where a torch or lantern in hand glows from. False if there is none. */
  light(out: THREE.Vector3): boolean { return this.fig.light(out); }
  dispose(): void { for (const g of this.doubles.values()) g.fig.dispose(); for (const f of this.spare) f.dispose(); this.fig.dispose(); this.ghosts.dispose(); this.ball.dispose(); this.group.removeFromParent(); }
}

/** A posable hero, facing right in three-quarter view, feet at the root's origin. */
export class Doll {
  private readonly fig = new Figure(); private last = -1;
  constructor(look: Look) { this.fig.setLook(look, false); }
  get root(): THREE.Group { return this.fig.root; }
  setLook(look: Look): void { this.fig.setLook(look); }
  /** Call every frame with a running clock, or once for a still. 'tpose' leaves the weapon out. */
  pose(name: 'idle' | 'proud' | 'tpose', time: number): void {
    const first = this.last < 0, dt = first ? 0 : Math.max(0, Math.min(0.05, time - this.last)); this.last = time; if (first) snapPose(this.fig.rig);
    this.fig.hold(name === 'tpose' ? 'none' : 'weapon'); if (this.fig.weapon) this.fig.weapon.group.visible = name !== 'tpose'; poseHumanoid(this.fig.rig, { time, dt, carry: name === 'tpose' ? 'none' : 'staff', smooth: first, ...(name === 'idle' ? {} : { mood: name }) }); turnRoot(this.fig.root, 1);
    this.fig.settle(first ? 1e-4 : dt, time); const blink = (time * 0.37) % 1; this.fig.body.face(blink > 0.95 && name !== 'tpose' ? 'blink' : 'rest');
  }
  dispose(): void { this.fig.dispose(); }
}
