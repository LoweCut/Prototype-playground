/**
 * Old Kiln, the Unfired King. A clay ox round a furnace; then the same ox gilded, his seams glowing where a heavy cracks the
 * glaze; then the shell bursts and there is only the small calf that was never fired.
 * mind: belly 0-1 how open the door is, heat 0-1, quit 1 once the calf has sat down for good.
 */
import * as THREE from 'three';
import type { Foe, Frame } from '../../types';
import { bindFx, Build, type V3 } from '../kit';
import type { Lamp } from '../foes/model';
import { BossBody, clamp, gait, lerp, num, Puffs, Scatter, smooth, type Beats, type Pose } from './body';
import { add, mirrorBeats, mirrored } from './a-util';
import { paintKiln, type KilnArt } from './a-kilnart';
import { furnace, giant, grate, look, SKINS, type Look, type Rigger, type Skin } from './a-kilnrig';
import { calf } from './a-kilncalf';
import { ASLEEP, BAWL, BEATS, CALF, COLD, DAZED, IDLE, LYING, ROUSED, SAT, stoop } from './a-kilnposes';

const BEATS_L = mirrorBeats(BEATS);
/** Shares of the change into the calf and of each death at which the shell lets go. */
const BURST = 0.34, CRUMBLE = 0.6, CALF_CRUMBLE = 0.74;
const at = new THREE.Vector3();

export class OldKiln extends BossBody {
  private readonly art: KilnArt = paintKiln(this.atlas);
  private near = 1;
  protected get beats(): Beats { return this.near > 0 ? BEATS : BEATS_L; }
  private readonly swaps: { mesh: THREE.Mesh; geo: Record<Skin, THREE.BufferGeometry> }[] = []; private skin: Skin = 'clay';
  private readonly shell = new Scatter(this.root, 11, 1.25); private readonly crumbs = new Scatter(this.root, 5, 0.55);
  private readonly smoke: Puffs; private readonly wisp: Puffs; private readonly drops: THREE.Mesh[] = [];
  private readonly fire: ReturnType<typeof furnace>; private readonly ember: THREE.Mesh; private readonly stars: THREE.Mesh[] = [];
  private lastX = 0; private lastY = 0;

  constructor() {
    super(512);
    this.joint('giant', this.body, 0, 0, 0); this.joint('calf', this.body, 0, 0, 0).scale.setScalar(1.2);
    const A = this.art, looks = Object.fromEntries(SKINS.map((s) => [s, look(A, s)])) as Record<Skin, Look>;
    const part = (parent: string, draw: (b: Build, k: Look) => void, rest = 0.3): THREE.Mesh => {
      const geo = Object.fromEntries(SKINS.map((s) => { const b = new Build(); draw(b, looks[s]); return [s, b.geometry()]; })) as Record<Skin, THREE.BufferGeometry>;
      const mesh = new THREE.Mesh(geo.clay, this.atlas.material); this.node(parent).add(mesh); this.swaps.push({ mesh, geo }); this.shell.add(mesh, rest); return mesh;
    };
    const rig: Rigger = { joint: (n, p, x, y, z) => this.joint(n, p, x, y, z), part };
    giant(rig, A);
    this.fire = furnace(this.atlas, A); this.node('chest').add(this.fire.cold, this.fire.fire, ...this.fire.tongues, this.fire.jet);
    this.joint('door', 'chest', 0, 0.28, 1.34); part('door', grate, 0.2);
    calf({
      joint: (n, p, x, y, z) => this.joint(n, p, x, y, z),
      bit: (p, draw, rest = 0.2) => { const m = this.mesh(p, draw); this.crumbs.add(m, rest); return m; },
      loose: (p, pos: V3, turn: V3, gain, stiff, damp, draw) => this.loose(p, pos, turn, gain, stiff, damp, draw, true),
    }, A);
    this.ember = new Build().box({ size: [0.24, 0.3, 0.08], rot: [0, 0, 0.5], color: '#ffa23c', glow: 1 }).box({ at: [0.16, -0.2, 0], rot: [0, 0, -0.6], size: [0.07, 0.26, 0.07], color: '#ff7a2c',
      glow: 1 }).box({ at: [-0.12, 0.2, 0], rot: [0, 0, -0.4], size: [0.06, 0.24, 0.07], color: '#ff7a2c', glow: 1 }).mesh(this.atlas);
    this.ember.position.set(0, 0.04, 0.74); this.node('cbody').add(this.ember);
    this.smoke = new Puffs(this.root, this.atlas, 9, 0.82, '#5a4c50', 2.0); this.wisp = new Puffs(this.root, this.atlas, 4, 0.22, '#7a6c6e', 1.2);
    // Gilt running off him as the glaze comes over, and the pips that circle a stunned head.
    const drop = new Build().box({ size: [0.18, 0.44, 0.18], taper: 0.3, color: '#ffd873', glow: 0.7 }).geometry();
    for (let i = 0; i < 10; i++) { const m = new THREE.Mesh(drop, this.atlas.material); m.visible = false; this.root.add(m); this.drops.push(m); }
    const pip = new Build().box({ size: [0.36, 0.36, 0.14], rot: [0, 0, 0.78], color: '#ffd873', glow: 1 }).geometry();
    for (let i = 0; i < 3; i++) { const m = new THREE.Mesh(pip, this.atlas.material); m.visible = false; this.root.add(m); this.stars.push(m); }
    this.ready();
  }

  private isCalf(f: Foe): boolean { return f.phase >= 3 && !(f.state === 'shift' && f.time < f.length * BURST); }

  // ---------------------------------------------------------------- how it holds itself
  protected idle(f: Foe): Pose {
    const breath = Math.sin(this.t * 1.7), moving = Math.abs(f.vx) > 0.6 && f.grounded;
    if (this.isCalf(f)) {
      if (num(f, 'quit')) return add(SAT, { cneck: [breath * 0.03, 0, 0] });
      const quick = Math.sin(this.t * 5.2);
      if (!moving) return add(CALF, { 'cbody@': [0, quick * 0.025, 0], cneck: [quick * 0.04, 0, 0], chead: [0, Math.sin(this.t * 0.9) * 0.2, Math.sin(this.t * 0.6) * 0.1] });
      const g = gait(this.stride, 2.4);
      return add(CALF, { 'cbody@': [0, g.bob * 0.18, 0], cbody: [g.l * 0.06, 0, 0], cneck: [0.15 + g.bob * 0.1, 0, 0], cfl: [g.l * 0.7, 0, 0], cbr: [g.l * 0.7, 0, 0], cfr: [g.r * 0.7, 0, 0],
        cbl: [g.r * 0.7, 0, 0], cfl2: [g.upL * 1.2, 0, 0], cbr2: [g.upL, 0, 0], cfr2: [g.upR * 1.2, 0, 0], cbl2: [g.upR, 0, 0] });
    }
    if (!moving) return add(IDLE, { 'chest@': [0, breath * 0.09, 0], chest: [breath * 0.03, 0, 0], head: [-breath * 0.03, Math.sin(this.t * 0.5) * 0.08, 0], armL: [0, 0, breath * 0.04], armR: [0, 0,
      -breath * 0.04] });
    const g = gait(this.stride, 5.4);
    return add(IDLE, {
      'hips@': [0, g.bob * 0.28 - 0.18, 0], hips: [0, g.l * 0.1, g.l * 0.09], chest: [g.bob * 0.07, -g.l * 0.14, -g.l * 0.12], head: [-g.bob * 0.1, g.l * 0.08, g.l * 0.08],
      legL: [g.l * 0.5, 0, 0], legR: [g.r * 0.5, 0, 0], shinL: [g.upL * 0.9, 0, 0], shinR: [g.upR * 0.9, 0, 0], footL: [-g.upL * 0.4, 0, 0], footR: [-g.upR * 0.4, 0, 0],
      armL: [g.r * 0.38, 0, 0], armR: [g.l * 0.38, 0, 0], foreL: [-Math.max(0, g.l) * 0.35, 0, 0], foreR: [-Math.max(0, g.r) * 0.35, 0, 0],
    });
  }
  protected override special(f: Foe, k: number): Pose | null {
    const small = this.isCalf(f), side = (p: Pose): Pose => (this.near > 0 ? p : mirrored(p));
    if (f.state === 'intro') return k < 0.4 ? ASLEEP : k < 0.56 ? side(add(stoop(0.2), BEATS.fist!.up)) : k < 0.74 ? side(BEATS.fist!.hit) : k < 0.95 ? ROUSED : null;
    if (f.state === 'stagger') return small ? SAT : add(DAZED, { chest: [Math.sin(this.t * 2.2) * 0.05, Math.sin(this.t * 1.8) * 0.18, 0], head: [0, Math.sin(this.t * 2.6) * 0.25,
      Math.sin(this.t * 2.1) * 0.2] });
    if (f.state === 'shift') {
      if (f.phase === 2) return k < 0.3 ? COLD : k < 0.66 ? add(COLD, { head: [0.1, Math.sin(this.t * 16) * 0.08, 0], chest: [0, Math.sin(this.t * 19) * 0.05, 0] }) : k < 0.95 ? ROUSED : null;
      return k < BURST ? add(COLD, { head: [-0.6, Math.sin(this.t * 22) * 0.16, 0], chest: [-0.4, Math.sin(this.t * 25) * 0.1, 0], jaw: [1.0, 0, 0] }) : k < 0.7 ? LYING : k < 0.85 ? SAT : null;
    }
    if (f.state === 'dying') {
      // Giving up and going is not dying: he only settles.
      if (num(f, 'left')) return small ? SAT : ASLEEP;
      if (small) return k < 0.16 ? BAWL : k < 0.45 ? SAT : add(LYING, { chead: [smooth((k - 0.5) / 0.2) * 0.2, 0, 0] });
      return k < 0.18 ? ROUSED : COLD;
    }
    return null;
  }
  protected override flourish(f: Foe): void {
    const hurt = f.flash < 0.14 ? 1 - f.flash / 0.14 : 0;
    this.node('head').rotation.x -= hurt * 0.2; this.node('chest').rotation.x -= hurt * 0.08; this.node('chead').rotation.x -= hurt * 0.4; this.node('cneck').rotation.x -= hurt * 0.2;
    // The horns that stuck in the wall stay shaking.
    if (f.action?.move === 'charge' && f.action.phase === 'windup' && f.action.k > 0.4) this.node('legR').rotation.x += Math.sin(this.t * 13) * 0.35;
    if (f.action?.move === 'pant') this.node('cbody').rotation.z += Math.sin(this.t * 11) * 0.04;
  }
  protected override begin(f: Foe): void { this.near = f.facing; this.lastX = f.x; this.lastY = f.y; this.smoke.clear(); this.wisp.clear(); }
  override update(f: Foe, frame: Frame, lamp: Lamp): void {
    this.near = f.facing; this.yawTo = f.state === 'dying' && !num(f, 'left') && f.time > f.length * 0.2 ? 0.6 : 1.0; super.update(f, frame, lamp);
  }

  // ---------------------------------------------------------------- fire, smoke, glaze and ruin
  protected override live(f: Foe, frame: Frame, lamp: Lamp): void {
    const k = clamp(f.time / Math.max(0.01, f.length)), shift = f.state === 'shift', dying = f.state === 'dying' && !num(f, 'left'), small = this.isCalf(f), dt = this.dt;
    const skin: Skin = f.phase >= 2 && f.armoured ? 'gold' : f.phase === 2 && !(shift && k < 0.7) ? 'crack' : f.phase >= 3 ? 'gold' : 'clay';
    if (skin !== this.skin) { this.skin = skin; for (const s of this.swaps) s.mesh.geometry = s.geo[skin]; }
    this.ruin(f, k, small);
    // How much fire is left in him.
    let heat = small ? 0.7 : f.state === 'intro' ? num(f, 'heat') : 1;
    if (dying) heat *= 1 - smooth((k - 0.1) / 0.5);
    const belly = f.action?.move === 'furnace' ? num(f, 'belly') : shift && f.phase === 2 ? smooth(k * 3) * (1 - smooth((k - 0.85) * 7)) : 0;
    const flicker = frame.calm ? 0 : Math.sin(this.t * 13) * 0.5 + Math.sin(this.t * 7.3) * 0.5;
    this.node('door').rotation.x = belly * 1.75;
    this.fire.fire.visible = heat > 0.12; this.fire.cold.visible = !this.fire.fire.visible;
    this.fire.tongues.forEach((m, i) => { m.visible = heat > 0.12; m.scale.y = heat * (0.55 + belly * 0.8 + (frame.calm ? 0 : Math.sin(this.t * (9 + i * 2.3) + i * 2) * 0.22));
      m.position.z = 1.0 + belly * (0.6 + (i % 2) * 0.3); m.scale.x = 1 + belly * 0.4; });
    // Door down, it roars out sideways at the hero.
    const roar = f.action?.move === 'furnace' && f.action.phase === 'active', jet = this.fire.jet; jet.visible = roar;
    if (roar) { const grow = smooth(f.action!.k * 6) * (1 - smooth((f.action!.k - 0.85) / 0.15) * 0.5); jet.scale.set(1, 1, grow);
      jet.children.forEach((c, i) => { c.scale.setScalar(frame.calm ? 1 : 1 + Math.sin(this.t * 22 + i * 1.9) * 0.22); c.rotation.z = Math.floor(this.t * 16) * 0.6 + i; }); }
    const flame = small ? 0 : heat * (0.55 + belly * 0.45 + flicker * 0.06);
    if (flame > 0.05) { at.set(0, 0.9, 1.6); this.node('chest').updateWorldMatrix(true, false); at.applyMatrix4(this.node('chest').matrixWorld);
      lamp(at.x, at.y, 1.4, 6 + belly * 4, '#ff8a3c', flame); }
    // The calf's ember: breathing, and going out.
    const glow = dying ? 1 - smooth((k - 0.15) / 0.5) : num(f, 'quit') ? 0.55 : 1;
    this.ember.visible = glow > 0.08; this.ember.scale.setScalar(glow * (1 + (frame.calm ? 0 : Math.sin(this.t * 4) * 0.18)));
    if (small && glow > 0.08) lamp(f.x + f.facing * 0.7, f.y + 1.3, 1.2, 4, '#ff9a4a', glow * 0.55);
    // Grey as it goes cold.
    if (dying) { const cold = smooth((k - 0.2) / 0.5), t = this.fx.tint; t[0] = 0.55; t[1] = 0.5; t[2] = 0.5; t[3] = cold * 0.62; }
    this.smoking(f, heat, small, dt); this.gilding(f, k); this.seeing(f);
    this.lastX = f.x; this.lastY = f.y;
  }
  private ruin(f: Foe, k: number, small: boolean): void {
    const big = this.node('giant'), little = this.node('calf'), shift = f.state === 'shift' && f.phase === 3, dying = f.state === 'dying' && !num(f, 'left');
    little.visible = small; const away = -this.near;
    if (shift && k >= BURST) { this.shell.release(away); const a = f.time - f.length * BURST; this.shell.fly(a, smooth((a - 1.1) / 0.6)); this.showShell(a < 1.7); big.visible = false; return; }
    if (dying && !small && k >= CRUMBLE) { this.shell.release(away); const a = f.time - f.length * CRUMBLE; this.shell.fly(a, smooth((a - 1.4) / 1.2) * 0.6); return; }
    if (dying && small && k >= CALF_CRUMBLE) { this.crumbs.release(away); const a = f.time - f.length * CALF_CRUMBLE; this.crumbs.fly(a * 0.7, smooth((a - 1) / 1) * 0.6); return; }
    if (small && !shift) { this.showShell(false); big.visible = false; return; }
    this.shell.restore(); this.showShell(true); this.crumbs.restore(); big.visible = !small;
  }
  private showShell(on: boolean): void { for (const s of this.swaps) s.mesh.visible = on; }
  private smoking(f: Foe, heat: number, small: boolean, dt: number): void {
    const dx = f.x - this.lastX, dy = f.y - this.lastY, boil = f.action?.move === 'drips' || f.action?.move === 'spill';
    const top = (joint: string, x: number, y: number) => { const n = this.node(joint); n.updateWorldMatrix(true, false); return at.set(x, y, 0).applyMatrix4(n.matrixWorld).sub(this.root.position); };
    this.smoke.update(dt, top('crown', 0.04, 1.6), small ? 0 : heat * (boil ? 9 : 3.2), dx, dy);
    this.wisp.update(dt, top('chead', 0.05, 1.15), small && f.state !== 'dying' ? (num(f, 'quit') ? 0.8 : 2.5) : small && f.time < 3 ? 1.4 : 0, dx, dy);
  }
  /** Gold pouring over him as he changes; and the crown boiling up before it spits. */
  private gilding(f: Foe, k: number): void {
    const pour = f.state === 'shift' && f.phase === 2 && k > 0.22 && k < 0.82, boil = f.action?.move === 'drips' && f.action.phase !== 'recover';
    let crownX = 0, crownY = 0;
    if (boil) { const c = this.node('crown'); c.updateWorldMatrix(true, false); at.set(0, 1.45, 0).applyMatrix4(c.matrixWorld).sub(this.root.position); crownX = at.x; crownY = at.y; }
    for (let i = 0; i < this.drops.length; i++) {
      const m = this.drops[i]!; m.visible = pour || boil; if (!m.visible) continue;
      const t = (this.t * 1.5 + i * 0.37) % 1, x = ((i * 7) % 10) / 9 - 0.5;
      if (boil) { m.position.set(crownX + x * (0.6 + t * 2.4), crownY + Math.sin(t * Math.PI) * (0.6 + (i % 3) * 0.5), 1.4); m.scale.setScalar(0.8 + (1 - t) * f.action!.k); }
      else { m.position.set(x * 4.6, lerp(7.2 - Math.abs(x) * 2.6, 1.4, t * t), 2.0 - Math.abs(x)); m.scale.set(1, 0.6 + t * 1.2, 1); }
    }
  }
  private seeing(f: Foe): void {
    const on = f.state === 'stagger';
    for (let i = 0; i < 3; i++) {
      const m = this.stars[i]!; m.visible = on; if (!on) continue; const head = this.node('head'); head.updateWorldMatrix(true, false);
        at.set(0, 1.9, 0).applyMatrix4(head.matrixWorld).sub(this.root.position);
      const a = this.t * 4 + (i / 3) * Math.PI * 2; m.position.set(at.x + Math.cos(a) * 1.4, at.y + Math.sin(a) * 0.3 + 0.3, 1.4 + Math.sin(a) * 0.3); m.rotation.z = a;
    }
  }
  override reset(f: Foe): void {
    this.shell.restore(); this.crumbs.restore(); super.reset(f); this.showShell(true); this.smoke.clear(); this.wisp.clear();
    for (const m of this.drops) m.visible = false; for (const m of this.stars) m.visible = false; bindFx(this.root, this.fx);
  }
  override dispose(): void { for (const s of this.swaps) for (const n of SKINS) s.geo[n].dispose(); super.dispose(); }
}
