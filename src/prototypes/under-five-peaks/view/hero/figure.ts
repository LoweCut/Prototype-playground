/** A dressed monkey on a skeleton: body, armour, weapon, pick, gourd and whatever is in hand. Knows what it wears, not what it does. */
import * as THREE from 'three';
import type { ItemId, Part } from '../../ids';
import type { Look } from '../../types';
import { buildArmour } from '../armour/index';
import { bindFx, newFx, type Fx } from '../kit';
import { skeleton, type ArmourModel, type JointName, type Skeleton, type WeaponModel } from '../rig';
import { buildGourd, buildPick, buildWeapon, disposeGourd } from '../weapons/index';
import { buildMonkey, type Bit, type MonkeyBody, type Stuffing } from './body';
import { Dangles } from './dangle';
import { buildProp, type Prop } from './props';

export type Tool = 'weapon' | 'pick' | 'item' | 'none';
const PARTS: Part[] = ['head', 'body', 'legs'];
interface Piece { key: string; model: ArmourModel; pop: number }

/** Bends a stiff model along its length: tip dragged back (-) or whipped forwards (+), in tiles. */
class Bender {
  private readonly meshes: { a: THREE.BufferAttribute; from: Float32Array }[] = []; private readonly nodes: { n: THREE.Object3D; y: number; z: number }[] = []; private now = 0; private v = 0; private shown = 0;
  constructor(private readonly model: WeaponModel) { for (const c of model.group.children) if (c instanceof THREE.Mesh) { const a = c.geometry.getAttribute('position') as THREE.BufferAttribute; this.meshes.push({ a, from: (a.array as Float32Array).slice() }); c.frustumCulled = false; } else this.nodes.push({ n: c, y: c.position.y, z: c.position.z }); }
  update(goal: number, dt: number): void {
    const h = Math.min(dt, 0.033) / 2; for (let i = 0; i < 2; i++) { this.v += ((goal - this.now) * 1500 - this.v * 17) * h; this.now += this.v * h; }
    if (Math.abs(this.now - this.shown) < 0.006) return; const b = (this.shown = Math.abs(this.now) < 0.006 ? 0 : this.now), l = this.model.length * this.model.length;
    for (const { a, from } of this.meshes) { const p = a.array as Float32Array; for (let i = 1; i < p.length; i += 3) { const y = from[i]!; p[i + 1] = from[i + 1]! + (b * y * y) / l; } a.needsUpdate = true; }
    for (const { n, y, z } of this.nodes) n.position.z = z + (b * y * y) / l;
  }
}

export class Figure {
  readonly rig: Skeleton = skeleton(); readonly root = this.rig.root; readonly fx: Fx = newFx(); readonly body: MonkeyBody; readonly dangles = new Dangles();
  weapon: WeaponModel | null = null; pick: WeaponModel | null = null; private gourd: THREE.Group | null = null; private prop: Prop | null = null;
  private readonly pieces: Partial<Record<Part, Piece>> = {}; private look: Look | null = null; private tool: Tool = 'weapon'; private bender: Bender | null = null; private toolPop = 1; private sipping = false;
  constructor(readonly stuffing: Stuffing = 'fur') {
    this.body = buildMonkey(this.rig, stuffing); this.dangles.add(this.body.dangles, this.root); this.rig.belt.position.set(-0.29, 0.08, -0.1);   // the gourd rides on the near hip, where it can be seen
    lift(this.root); bindFx(this.root, this.fx);
  }
  /** Change what's worn. Only what differs is rebuilt, and it lands with a pop. */
  setLook(look: Look, pop = true): boolean {
    const old = this.look; let changed = false;
    for (const part of PARTS) {
      const set = look[part], key = set ? `${set}.${part}` : ''; if ((this.pieces[part]?.key ?? '') === key) continue; changed = true;
      const was = this.pieces[part]; if (was) { this.dangles.remove(was.model.dangles); for (const o of Object.values(was.model.on)) o?.removeFromParent(); was.model.dispose(); delete this.pieces[part]; }
      if (set) { const model = buildArmour(`${set}.${part}`); for (const [at, o] of Object.entries(model.on) as [JointName | 'back', THREE.Object3D][]) (at === 'back' ? this.rig.back : this.rig.joints[at]).add(o); this.dangles.add(model.dangles, this.root); this.pieces[part] = { key, model, pop: pop ? 0 : 1 }; }
    }
    if (old?.weapon !== look.weapon || !this.weapon) { changed = true; this.drop(this.weapon); this.weapon = buildWeapon(look.weapon); this.dangles.add(this.weapon.dangles, this.weapon.group); this.bender = new Bender(this.weapon); this.toolPop = pop ? 0 : 1; }
    if (old?.pick !== look.pick || !this.pick) { changed = true; this.drop(this.pick); this.pick = buildPick(look.pick); this.dangles.add(this.pick.dangles, this.pick.group); }
    if (old?.gourd !== look.gourd || !this.gourd) { changed = true; if (this.gourd) disposeGourd(this.gourd); this.gourd = buildGourd(look.gourd); (this.sipping ? this.rig.joints.handL : this.rig.belt).add(this.gourd); }
    if (!changed) return false;
    this.look = { ...look }; const hide = new Set<Bit>(); for (const p of Object.values(this.pieces)) for (const b of p.model.hides) hide.add(b);
    if (this.pieces.head) hide.add('cloth'); if (this.pieces.legs) hide.add('skirt'); this.body.hide(hide); this.stow(); lift(this.root); bindFx(this.root, this.fx); for (const m of [this.weapon, this.pick]) if (m) { lift(m.group); bindFx(m.group, this.fx); } if (this.gourd) lift(this.gourd); return true;
  }
  private drop(m: WeaponModel | null): void { if (m) { this.dangles.remove(m.dangles); m.group.removeFromParent(); m.dispose(); } }
  /** What's in the right hand. The weapon goes on the back when it isn't. */
  hold(tool: Tool, item: ItemId | null = null): void {
    if (this.prop && this.prop.id !== item) { this.prop.dispose(); this.prop = null; }
    if (item && !this.prop) { this.prop = buildProp(item); this.rig.grip.add(this.prop.group); lift(this.prop.group); bindFx(this.prop.group, this.fx); this.toolPop = 0; }
    if (tool === this.tool) return; this.tool = tool; this.toolPop = 0; this.stow();
  }
  private stow(): void {
    const w = this.weapon?.group, p = this.pick?.group; if (!w || !p) return;
    if (this.tool === 'weapon') { this.rig.grip.add(w); w.position.set(0, 0, 0); w.rotation.set(0, 0, 0); } else { this.rig.back.add(w); w.rotation.set(0, Math.PI / 2, 0); w.quaternion.premultiply(TILT); w.position.set(0.32, -0.42, this.pieces.body?.model.on.back ? -0.42 : -0.3); }
    w.scale.set(1, 1, 1); if (this.tool === 'pick') this.rig.grip.add(p); else p.removeFromParent();
  }
  sip(on: boolean): void { if (on === this.sipping || !this.gourd) return; this.sipping = on; (on ? this.rig.joints.handL : this.rig.belt).add(this.gourd); if (on) { this.gourd.position.set(0, -0.12, 0.1); this.gourd.rotation.set(2.2, 0, 0); } else { this.gourd.position.set(0, 0, 0); this.gourd.rotation.set(0, 0, 0); } }
  /** After posing: springs, pops, glows. `reach` stretches the weapon (a planted pole meets the ground). */
  settle(dt: number, time: number, o: { speed?: number; focus?: number; charge?: number; bend?: number; reach?: number } = {}): void {
    for (const p of Object.values(this.pieces)) if (p.pop < 1) { p.pop = Math.min(1, p.pop + dt / 0.28); const s = 1 + 0.5 * Math.sin(p.pop * Math.PI * 1.5) * (1 - p.pop); for (const x of Object.values(p.model.on)) x?.scale.set(s, s, s); }
    if (this.toolPop < 1) this.toolPop = Math.min(1, this.toolPop + dt / 0.22); const k = this.toolPop, s = 1 - (1 - k) ** 3 * 0.75 + 0.2 * Math.sin(k * Math.PI) * (1 - k);
    if (this.weapon) { this.weapon.update?.(o.focus ?? 0, time, o.charge ?? 0); if (dt > 0) this.bender?.update(o.bend ?? 0, dt); if (this.tool === 'weapon') this.weapon.group.scale.set(s, s * (o.reach ?? 1), s); } if (this.tool === 'pick') this.pick?.group.scale.set(s, s, s);
    if (this.prop) { this.prop.group.scale.set(s, s, s); this.prop.update?.(time); }
    this.root.updateMatrixWorld(true); this.dangles.update(dt, time, o.speed ?? 0, this.root);
  }
  /** World position of the end of whatever is in hand. */
  tip(out: THREE.Vector3): THREE.Vector3 { const m = this.tool === 'pick' ? this.pick : this.weapon; return m ? out.set(0, m.length, 0).applyMatrix4(m.group.matrixWorld) : out.copy(this.root.position); }
  /** Where held light comes from, if there is any. */
  light(out: THREE.Vector3): boolean { if (this.tool !== 'item' || !this.prop?.light) return false; out.set(0, 0.4, 0).applyMatrix4(this.prop.group.matrixWorld); return true; }
  dispose(): void { for (const p of Object.values(this.pieces)) { for (const o of Object.values(p.model.on)) o?.removeFromParent(); p.model.dispose(); } this.weapon?.dispose(); this.pick?.dispose(); if (this.gourd) disposeGourd(this.gourd); this.prop?.dispose(); this.body.dispose(); this.root.removeFromParent(); }
}
/** The hero never quite goes dark: a share of his own colour shows whatever the light, so he reads against anything. */
const FLOOR = 0.2;
function lift(root: THREE.Object3D): void {
  root.traverse((n) => { if (!(n instanceof THREE.Mesh)) return; const t = n.geometry.getAttribute('tone') as THREE.BufferAttribute | undefined; if (!t) return; const a = t.array as Float32Array; for (let i = 3; i < a.length; i += 4) if (a[i]! < FLOOR) { a[i] = FLOOR; t.needsUpdate = true; } });
}
const TILT = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), 0.62);
