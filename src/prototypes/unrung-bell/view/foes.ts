/** Every foe's body: made, pooled, placed, animated and marked with what state it's in. */
import * as THREE from 'three';
import type { ActionView, FoeKind, FoeView, GameEvent, GameView, ViewPart } from '../types';
import { archer } from './characters/foes/archer';
import { gaoler } from './characters/foes/gaoler';
import { hound } from './characters/foes/hound';
import { huntress } from './characters/foes/huntress';
import { oarsman } from './characters/foes/oarsman';
import { smith } from './characters/foes/smith';
import { warden } from './characters/foes/warden';
import { paint } from './style';
import { abbot } from './characters/foes/abbot';
import { belleater } from './characters/foes/belleater';
import { disposeAtlases, FURY, type Body, type Pose } from './characters/foes/body';
import { crane } from './characters/foes/crane';
import { drummer } from './characters/foes/drummer';
import { general } from './characters/foes/general';
import { howler } from './characters/foes/howler';
import { lantern } from './characters/foes/lantern';
import { Animator, swingLead, type PoseInput } from './characters/poses';
import { Trail } from './characters/trail';

const MAKE: Record<FoeKind, () => Body> = { howler, lantern, crane, drummer, warden, hound, archer, oarsman, general, abbot, belleater, gaoler, smith, huntress };
const FAR = 55, NEAR = 30;
const RED = new THREE.Color(FURY), WHITE = new THREE.Color('#ffffff'), EMBER = new THREE.Color('#ff8a2a'), DRAWN = new THREE.Color('#ffc070');
/** The ribbon behind a swing, and the embers a body leaves. None near the fury, parry or qi signals. */
const HUE: Record<FoeKind, string> = { howler: '#ff9a2c', lantern: '#ff7a1c', crane: '#f0a030', drummer: '#ff8624', general: '#35e08a', abbot: '#a850ff', belleater: '#ff6a14', warden: '#2fd6a0', hound: '#ff5a14', archer: '#ffae1a', oarsman: '#e04a7a', gaoler: '#26e0c0', smith: '#ff7a14', huntress: '#ffae1a' };
const SHARDS = 240;

interface Slot {
  kind: FoeKind;
  body: Body;
  weapon: { front: number; back: number };
  animator: Animator | null;
  trail: Trail;
  glint: THREE.Sprite;
  shadow: THREE.Mesh;
  seen: number;
  flash: number;
  state: FoeView['state'];
  /** Time not yet animated, for throttled far bodies. */
  owed: number;
  skip: number;
  phase: number;
  emitted: number;
  dirX: number; dirZ: number;
}

export class FoeBodies implements ViewPart {
  readonly group = new THREE.Group();
  private slots = new Map<number, Slot>();
  private pool = new Map<FoeKind, Slot[]>();
  private frame = 0;
  private reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  private star = paint(32, 32, (c) => {
    // A four-pointed glint with a soft core.
    const g = c.createRadialGradient(16, 16, 0, 16, 16, 9);
    g.addColorStop(0, 'rgba(255,255,255,1)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = g;
    c.fillRect(0, 0, 32, 32);
    c.fillStyle = '#fff';
    c.beginPath();
    for (const [x, y] of [[16, 0], [18, 14], [32, 16], [18, 18], [16, 32], [14, 18], [0, 16], [14, 14]] as const) c.lineTo(x, y);
    c.fill();
  });
  private blob = paint(64, 64, (c) => {
    const g = c.createRadialGradient(32, 32, 4, 32, 32, 32);
    // Only a contact smudge: the sun throws the real shadow.
    g.addColorStop(0, 'rgba(16,4,26,0.4)');
    g.addColorStop(0.65, 'rgba(16,4,26,0.18)');
    g.addColorStop(1, 'rgba(16,4,26,0)');
    c.fillStyle = g;
    c.fillRect(0, 0, 64, 64);
  });
  private disc = new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2);
  private shadowMaterial = new THREE.MeshBasicMaterial({ map: this.blob, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 });

  // Ink shards and embers, one draw for all of them.
  private shardGeometry = new THREE.BufferGeometry();
  private shardMaterial = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide });
  private shards: THREE.InstancedMesh;
  private bits = Array.from({ length: SHARDS }, () => ({ p: new THREE.Vector3(), v: new THREE.Vector3(), r: new THREE.Euler(), spin: 0, life: 0, size: 0, ground: 0, hot: false }));
  private next = 0;
  private colour = new THREE.Color();

  /** Reused every frame, one foe after another. */
  private input: PoseInput = { speed: 0, heading: 0, state: 'idle', time: 0, length: 1, action: null };
  private pose = {} as Pose;
  private v1 = new THREE.Vector3();
  private v2 = new THREE.Vector3();
  private probe = new THREE.Vector3();
  private shove = {} as ActionView;
  private matrix = new THREE.Matrix4();
  private quat = new THREE.Quaternion();
  private scale = new THREE.Vector3();

  constructor() {
    // A long sliver, pointed both ends.
    this.shardGeometry.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 1, 0.22, 0, 0, -0.22, 0, 0, 0, 0, -0.55, -0.22, 0, 0, 0.22, 0, 0], 3));
    this.shards = new THREE.InstancedMesh(this.shardGeometry, this.shardMaterial, SHARDS);
    this.shards.frustumCulled = false;
    this.matrix.makeScale(0, 0, 0);
    for (let i = 0; i < SHARDS; i++) {
      this.shards.setMatrixAt(i, this.matrix);
      this.shards.setColorAt(i, this.colour);
    }
    this.shards.visible = false;
    this.group.add(this.shards);
  }

  private burst(at: THREE.Vector3, spread: number, count: number, dirX: number, dirZ: number, ground: number, hue: string, cloth = false): void {
    for (let i = 0; i < count; i++) {
      const n = this.next, b = this.bits[n]!;
      this.next = (n + 1) % SHARDS;
      b.hot = Math.random() < 0.4;
      b.p.set(at.x + (Math.random() - 0.5) * spread, at.y + (Math.random() - 0.5) * spread, at.z + (Math.random() - 0.5) * spread);
      // Out from the middle, then down.
      b.v.set((b.p.x - at.x) * 3 + (Math.random() - 0.5) * 2 + dirX * 2, 1 + Math.random() * 3.2, (b.p.z - at.z) * 3 + (Math.random() - 0.5) * 2 + dirZ * 2);
      b.r.set(Math.random() * 6, Math.random() * 6, Math.random() * 6);
      b.spin = (Math.random() - 0.5) * 14;
      b.life = 0.7 + Math.random() * 1.1;
      b.size = b.hot ? 0.04 + Math.random() * 0.06 : 0.09 + Math.random() * 0.16;
      b.ground = ground;
      // Embers run over 1 so they bloom.
      if (b.hot) this.colour.set(hue).multiplyScalar(1.7);
      else this.colour.set(cloth && i % 2 ? '#7c1024' : i % 5 ? '#12081a' : '#3a1850');
      this.shards.setColorAt(n, this.colour);
    }
    this.shards.instanceColor!.needsUpdate = true;
    this.shards.visible = true;
  }

  private stepShards(dt: number): void {
    if (!this.shards.visible) return;
    let live = false;
    for (let i = 0; i < SHARDS; i++) {
      const b = this.bits[i]!;
      if (b.life <= 0) continue;
      b.life -= dt;
      live = true;
      if (b.p.y > b.ground + 0.02) {
        // Stone and ink drop fast; embers hang in their own heat.
        b.v.y = Math.max(b.hot ? -0.7 : -7, b.v.y - (b.hot ? 4 : 11) * dt);
        b.v.x *= 1 - dt * 1.8;
        b.v.z *= 1 - dt * 1.8;
        b.p.addScaledVector(b.v, dt);
        b.r.x += b.spin * dt;
        b.r.z += b.spin * 0.6 * dt;
      } else b.r.x = b.r.z = 0;
      const s = b.life > 0 ? b.size * Math.min(1, b.life * 2) : 0;
      this.matrix.compose(b.p, this.quat.setFromEuler(b.r), this.scale.setScalar(s));
      this.shards.setMatrixAt(i, this.matrix);
    }
    this.shards.instanceMatrix.needsUpdate = true;
    this.shards.visible = live;
  }

  private take(foe: FoeView): Slot {
    let slot = this.pool.get(foe.kind)?.pop();
    if (slot) slot.body.reset();
    else {
      const body = MAKE[foe.kind]();
      const glint = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.star, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, depthTest: false, fog: false }));
      glint.renderOrder = 5;
      const shadow = new THREE.Mesh(this.disc, this.shadowMaterial);
      slot = { weapon: reachOf(body), kind: foe.kind, body, animator: null, trail: new Trail(HUE[foe.kind], foe.boss ? 24 : 16), glint, shadow, seen: 0, flash: 0, state: 'idle', owed: 0, skip: 0, phase: 1, emitted: 0, dirX: 0, dirZ: 0 };
    }
    const { body } = slot;
    const boss = foe.boss;
    slot.animator = body.isCreature ? null : new Animator(body.rig, {
      hold: body.style.hold as 'staff' | 'blade' | 'glaive' | 'empty', weight: body.style.weight,
      hunch: body.style.hunch, armSpread: body.style.armSpread, float: body.style.float !== undefined,
      boss, weapon: slot.weapon, pair: foe.kind === 'huntress',
    });
    slot.flash = slot.owed = slot.emitted = slot.dirX = slot.dirZ = 0;
    slot.phase = 1;
    slot.glint.visible = false;
    this.group.add(body.group, slot.trail.mesh, slot.glint, slot.shadow);
    this.slots.set(foe.id, slot);
    return slot;
  }

  private release(id: number, slot: Slot): void {
    slot.body.group.removeFromParent();
    slot.trail.mesh.removeFromParent();
    slot.trail.mesh.visible = false;
    slot.glint.removeFromParent();
    slot.shadow.removeFromParent();
    this.slots.delete(id);
    let free = this.pool.get(slot.kind);
    if (!free) this.pool.set(slot.kind, (free = []));
    free.push(slot);
  }

  handle(events: readonly GameEvent[]): void {
    for (const e of events) {
      if (e.type === 'hit') {
        const slot = this.slots.get(e.foe);
        if (slot) {
          slot.flash = 0.08;
          if (slot.state === 'reeling' || slot.state === 'toppled') slot.animator?.jolt();
        }
      } else if (e.type === 'kill') {
        const slot = this.slots.get(e.foe);
        if (slot) { slot.dirX = e.dirX; slot.dirZ = e.dirZ; }
      } else if (e.type === 'fatal' && e.phase === 'blow') {
        const slot = this.slots.get(e.foe);
        if (!slot) continue;
        slot.flash = 0.12;
        this.burst(this.v1.set(e.at.x, e.at.y + 1, e.at.z), 0.5, 26, 0, 0, e.at.y, HUE[slot.kind]);
      }
    }
  }

  update(view: GameView, dt: number, time: number): void {
    this.frame++;
    const hero = view.hero.pos;
    for (const foe of view.foes) {
      if (foe.state === 'dead') continue;
      const dist = Math.hypot(foe.pos.x - hero.x, foe.pos.z - hero.z);
      const slot = this.slots.get(foe.id) ?? (dist < FAR ? this.take(foe) : null);
      if (!slot) continue;
      slot.seen = this.frame;
      const shown = dist < FAR;
      slot.body.group.visible = slot.shadow.visible = shown;
      if (!shown) { slot.glint.visible = false; slot.trail.mesh.visible = false; continue; }
      this.place(slot, foe, view, dt, time, dist);
    }
    for (const [id, slot] of this.slots) if (slot.seen !== this.frame) this.release(id, slot);
    this.stepShards(dt);
  }

  private place(slot: Slot, foe: FoeView, view: GameView, dt: number, time: number, dist: number): void {
    const { body } = slot;
    const { group, tint, glowTint, weaponTint, outline, outlineWidth } = body;
    const state = foe.state, action = foe.action;
    const size = foe.height / body.height;
    const still = state === 'held';
    group.position.set(foe.pos.x, foe.pos.y, foe.pos.z);
    group.rotation.set(0, foe.yaw, 0);
    group.scale.setScalar(size);
    slot.state = state;
    const ground = view.level.height(foe.pos.x, foe.pos.z);

    // Dying: bosses stagger first; everything then goes over backwards, away from the blow, and comes apart.
    let dissolve = 0;
    if (state === 'dying') {
      const t = foe.time / (foe.length || 1);
      dissolve = THREE.MathUtils.clamp((t - 0.55) / 0.45, 0, 1);
      const due = Math.floor(dissolve * (foe.boss ? 150 : 34));
      if (due > slot.emitted) {
        const lie = 0.4 * foe.height;
        this.v1.set(foe.pos.x - Math.sin(foe.yaw) * lie, ground + 0.3 * size + 0.15, foe.pos.z - Math.cos(foe.yaw) * lie);
        this.burst(this.v1, foe.height * 0.55, due - slot.emitted, slot.dirX, slot.dirZ, ground, HUE[foe.kind]);
        slot.emitted = due;
      }
    }

    // Animate; further bodies only every third frame.
    slot.owed += dt;
    const animate = dist < NEAR || ++slot.skip % 3 === 0;
    const speed = Math.hypot(foe.vx, foe.vz);
    if (animate) {
      const step = Math.min(0.1, slot.owed);
      slot.owed = 0;
      if (slot.animator) {
        const input = this.input;
        input.speed = speed / size;
        input.heading = speed > 0.05 ? wrap(Math.atan2(foe.vx, foe.vz) - foe.yaw) : 0;
        input.state = state;
        input.time = foe.time;
        input.length = foe.length;
        input.action = action;
        // The Oracle's robe hides the legs: the shove is read off the censer staff instead.
        if (foe.kind === 'abbot' && action?.anim === 'kick') input.action = Object.assign(this.shove, action, { anim: 'thrust' as const });
        input.lookYaw = 0;
        if (state === 'move') input.lookYaw = THREE.MathUtils.clamp(wrap(Math.atan2(view.hero.pos.x - foe.pos.x, view.hero.pos.z - foe.pos.z) - foe.yaw), -1, 1);
        if (state === 'dying') {
          if (foe.boss && foe.time < 1.3) input.state = 'reeling';
          else {
            input.state = 'down';
            input.time = foe.time - (foe.boss ? 1.3 : 0);
            input.length = 1e6;
            input.action = null;
          }
        }
        slot.animator.update(input, step);
      }
      body.shielded = foe.shielded;
      if (body.extra) {
        body.extra(this.fill(body, foe, step, time));
      }
      if (body.onShield || body.onPhase) {
        const p = this.fill(body, foe, step, time);
        body.onShield?.(!!foe.shielded, p);
        body.onPhase?.(foe.phase, p);
      }
      // The General loses his banner and half his mask part way through the change.
      if (slot.kind === 'general' && foe.phase > 1 && slot.phase === 1 && (state !== 'shift' || foe.time > 0.9)) {
        slot.phase = 2;
        this.v1.set(foe.pos.x, foe.pos.y + foe.height * 0.75, foe.pos.z);
        this.burst(this.v1, 0.9, 48, -Math.sin(foe.yaw), -Math.cos(foe.yaw), ground, HUE.general, true);
        for (const name of ['cape', 'maskOff']) body.bone(name).scale.setScalar(0.0001);
        body.bone('bared').scale.setScalar(1);
      }
      // Stable ragged edges: sprung bones are left where they are while held.
      if (!still) {
        group.updateWorldMatrix(true, true);
        for (const chain of body.chains) if (slot.phase === 1 || slot.kind !== 'general' || !isCape(body, chain)) chain.update(step, ground);
      }
    }
    if (body.isCreature && !body.ownPosture) collapse(group, foe, size);
    group.updateWorldMatrix(true, true);
    this.reachFor(slot, foe, view);

    // How it's marked.
    slot.flash = Math.max(0, slot.flash - dt);
    const winding = action !== null && action.phase === 'windup';
    const fury = !!action?.fury && action.phase !== 'recover';
    tint.uFlash.value = glowTint.uFlash.value = weaponTint.uFlash.value = slot.flash > 0 ? (slot.flash > 0.09 ? 0.45 : 0.7) : 0;
    tint.uHeld.value = glowTint.uHeld.value = weaponTint.uHeld.value = still ? 0.9 : 0;
    tint.uDissolve.value = glowTint.uDissolve.value = weaponTint.uDissolve.value = dissolve;
    body.plainLine();
    body.markWeapon(null);
    body.solid(dissolve <= 0);
    outline.visible = dissolve <= 0;
    tint.uRim.value = glowTint.uRim.value = 0;
    // Shaded sides sink into the maroon rock of the stair, so foes there are raised a little; bosses too, to keep their colours when backlit.
    tint.uLift.value = weaponTint.uLift.value = view.level.area(foe.pos.x, foe.pos.z) === 'stairs' ? 0.12 : foe.boss ? 0.09 : 0;
    // The weapon heats as the blow is drawn back, so the thing that will hit is the thing you watch.
    weaponTint.uRimColor.value.copy(DRAWN);
    weaponTint.uRim.value = winding && !still ? 0.25 + action.k * 0.9 : 0;
    if (fury) {
      tint.uRimColor.value.copy(RED);
      glowTint.uRimColor.value.copy(RED);
      weaponTint.uRimColor.value.copy(RED);
      tint.uRim.value = 0.7;
      glowTint.uRim.value = 1;
      weaponTint.uRim.value = 1.8;
      this.line(outline, outlineWidth, RED, 0.04 / size);
      body.markWeapon(RED);
    } else if (state === 'reeling' || (state === 'toppled' && foe.fatal)) {
      // A white edge that flares as it breaks, breathes while it is open, and quickens and thins as that closes.
      const left = state === 'reeling' ? foe.length - foe.time : foe.length - 0.8 - foe.time;
      const closing = 1 - THREE.MathUtils.clamp(left / 1.2, 0, 1);
      const flare = Math.max(0, 1 - foe.time / 0.22);
      const pulse = this.reduced ? 0.5 : 0.5 + 0.5 * Math.sin(foe.time * (closing > 0 ? 15 : 5));
      tint.uRimColor.value.copy(WHITE);
      // Thin limbs are all rim: past the flare the line carries the signal and the colours stay.
      tint.uRim.value = flare * 0.55 + pulse * (state === 'reeling' ? 0.1 : 0.04);
      // A multiple of the body's own line, so finely built figures aren't buried in white.
      this.line(outline, outlineWidth, WHITE, body.inkWidth * (1.15 + flare + pulse * 0.45 - closing * 0.4));
      body.markWeapon(WHITE);
    } else if (dissolve > 0) {
      // Burns in from the edges as it comes apart.
      tint.uRimColor.value.set(HUE[foe.kind]);
      glowTint.uRimColor.value.set(HUE[foe.kind]);
      tint.uRim.value = 0.6 + dissolve;
    }

    // The glint on the weapon as a blow is drawn back.
    const since = winding ? action.k * action.duration : 9;
    const glint = slot.glint;
    const pop = action?.fury ? 0.42 : 0.24;
    glint.visible = winding && !still;
    if (glint.visible) {
      body.tip.getWorldPosition(glint.position);
      const t = Math.min(1, since / pop);
      const burst = this.reduced ? 0.7 : Math.sin(Math.PI * Math.min(1, t * 0.8 + 0.1));
      const s = action!.fury ? (since < pop ? 0.55 + burst * 0.85 : 0.6) : since < pop ? 0.18 + burst * 0.5 : 0.16 + action!.k * 0.12;
      // A shot or a spell has no weapon to watch, so its light swells instead.
      const cast = action!.anim === 'shoot' || action!.anim === 'throw' || action!.anim === 'cast';
      glint.scale.setScalar((cast ? 0.25 + action!.k * action!.k * 0.75 : s) * Math.max(1, size));
      const material = glint.material as THREE.SpriteMaterial;
      material.color.copy(action!.fury ? RED : cast ? EMBER : WHITE);
      material.rotation = this.reduced ? 0 : t * 0.8;
    }

    // Ribbon behind a swing.
    const swinging = action !== null && action.reach > 0 && !still && (action.phase === 'active' || (action.phase === 'windup' && (1 - action.k) * action.duration < swingLead(action)));
    slot.trail.setColor(action?.fury ? FURY : HUE[foe.kind]);
    body.base.getWorldPosition(this.v1);
    body.tip.getWorldPosition(this.v2);
    slot.trail.update(this.v1, this.v2, swinging, dt);

    const high = Math.max(0, foe.pos.y - ground);
    const shade = body.shade * size * Math.max(0.4, 1 - high * 0.13) * (1 - dissolve);
    slot.shadow.position.set(foe.pos.x, ground + 0.025, foe.pos.z);
    slot.shadow.scale.setScalar(shade);
  }

  /**
   * The sim's blow is a circle and an arc; the pose is only a swing. Lean the whole body into it, so whatever
   * strikes arrives on the hero the moment the blow lands.
   */
  private reachFor(slot: Slot, foe: FoeView, view: GameView): void {
    const action = foe.action;
    if (!action || action.reach <= 0 || foe.state !== 'strike') return;
    const lead = swingLead(action), left = (1 - action.k) * action.duration;
    let weight = 0;
    if (action.phase === 'windup') weight = THREE.MathUtils.clamp(1 - left / (lead * 1.8), 0, 1);
    else if (action.phase === 'active') weight = action.anim === 'charge' ? 1 : 1 - THREE.MathUtils.smoothstep(action.k, 0.4, 1);
    if (weight <= 0) return;
    const hero = view.hero.pos, { body } = slot, { group } = body;
    const dx = hero.x - foe.pos.x, dz = hero.z - foe.pos.z, far = Math.hypot(dx, dz);
    if (far > action.reach + 1.2 || far < 0.2) return;
    const a = this.v1, b = this.v2;
    if (action.anim === 'kick' && foe.kind !== 'abbot') { body.bone('footR').getWorldPosition(a); b.copy(a); }
    else { body.base.getWorldPosition(a); body.tip.getWorldPosition(b); }
    // The part of the weapon nearest the hero, favouring its business end.
    let best = 1e9, px = 0, pz = 0;
    for (let i = 3; i <= 10; i++) {
      this.probe.lerpVectors(a, b, i / 10);
      const d = Math.hypot(this.probe.x - hero.x, this.probe.z - hero.z) + (10 - i) * 0.04;
      if (d < best) { best = d; px = this.probe.x - foe.pos.x; pz = this.probe.z - foe.pos.z; }
    }
    const out = Math.hypot(px, pz);
    const turn = out > 0.3 ? THREE.MathUtils.clamp(wrap(Math.atan2(dx, dz) - Math.atan2(px, pz)), -0.8, 0.8) : 0;
    // Never so far that the body itself runs the hero over.
    const step = THREE.MathUtils.clamp(far - out, -0.6, Math.max(0, far - foe.radius * 0.8 - 0.3));
    group.rotation.y += turn * weight;
    group.position.x += (dx / far) * step * weight;
    group.position.z += (dz / far) * step * weight;
    group.updateWorldMatrix(true, true);
  }

  private fill(body: Body, foe: FoeView, dt: number, time: number): Pose {
    const p = this.pose, action = foe.action;
    p.body = body; p.dt = dt; p.time = time + foe.id * 1.7; p.state = foe.state; p.k = foe.time / (foe.length || 1); p.stateTime = foe.time;
    p.phase = foe.phase; p.windup = action?.phase === 'windup' ? action.k : -1; p.active = action?.phase === 'active'; p.fury = !!action?.fury;
    p.anim = action?.anim ?? null; p.speed = Math.hypot(foe.vx, foe.vz); p.reduced = this.reduced;
    return p;
  }

  private line(outline: THREE.SkinnedMesh, width: { value: number }, colour: THREE.Color, w: number): void {
    outline.visible = true;
    width.value = w;
    (outline.material as THREE.MeshBasicMaterial).color.copy(colour);
  }

  dispose(): void {
    const all = [...this.slots.values(), ...[...this.pool.values()].flat()];
    for (const slot of all) {
      slot.body.dispose();
      slot.trail.dispose();
      (slot.glint.material as THREE.SpriteMaterial).dispose();
    }
    this.slots.clear();
    this.pool.clear();
    this.shardGeometry.dispose();
    this.shardMaterial.dispose();
    this.shards.dispose();
    this.disc.dispose();
    this.shadowMaterial.dispose();
    this.star.dispose();
    this.blob.dispose();
    disposeAtlases();
    this.group.removeFromParent();
  }
}

/** How far the weapon runs either way from the fist, read off its mesh. */
function reachOf(body: Body): { front: number; back: number } {
  let front = 0, back = 0;
  for (const child of body.rig.grip.children) {
    const g = (child as THREE.Mesh).geometry;
    if (!g) continue;
    g.computeBoundingBox();
    front = Math.max(front, g.boundingBox!.max.z);
    back = Math.max(back, -g.boundingBox!.min.z);
  }
  return { front, back };
}

/** For a creature with no posture of its own: it staggers, then goes down on its side, and picks itself up. */
function collapse(group: THREE.Group, foe: FoeView, size: number): void {
  const t = foe.time;
  if (foe.state === 'reeling') {
    const into = Math.min(1, t / 0.25) * Math.min(1, Math.max(0, (foe.length - t) / 0.6));
    group.rotation.z = (0.13 + Math.sin(t * 3) * 0.08) * into;
    group.rotation.x = -Math.sin(Math.min(1, t / 0.35) * Math.PI) * 0.25;
    group.position.y -= 0.08 * size * into;
  } else if (foe.state === 'toppled') {
    const down = Math.min(1, t / 0.32) ** 2 * THREE.MathUtils.smoothstep(foe.length - t, 0, 0.7);
    group.rotation.z = down * 1.15 + Math.sin(Math.min(1, Math.max(0, (t - 0.32) / 0.3)) * Math.PI) * -0.12;
    group.position.y -= 0.05 * size * down;
  }
}

const wrap = (a: number): number => Math.atan2(Math.sin(a), Math.cos(a));
const isCape = (body: Body, chain: { first: THREE.Object3D }): boolean => chain.first.parent === body.bone('cape');
