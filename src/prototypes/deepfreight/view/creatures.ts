/** Everything in the water that isn't a fish: draws `view.enemies`, posed from their state alone. */
import * as THREE from 'three';
import type { Enemy, EnemyKind, EliteId, GameView } from '../types';
import { BOSSES } from './creatures/bosses';
import { Builder, Rig, limb, place, type Blueprint } from './creatures/build';
import { Marks } from './creatures/marks';
import { SMALL } from './creatures/small';
import { clamp, easeOut, twitch, type Pose, type Species } from './creatures/species';
import { glow, lights, stepped } from './kit';
import type { ViewPart } from './ports';
import { waterHeight } from './waves';

const SPECIES: Record<EnemyKind, Species> = { ...SMALL, ...BOSSES };
const TINT: Record<EliteId, [string, number]> = { kindled: ['#ff6a2a', 0.42], rimed: ['#a6dcff', 0.4], charged: ['#a78bff', 0.45] };
/** Glowing eyes ignore the fog, so everything dissolves by here instead of leaving eyes in the sky. */
const FAR = 115;

const blueprints = new Map<string, Blueprint>();
/** Geometry is built once per kind (and per length, for serpents) and shared. */
function blueprint(kind: EnemyKind, joints: number): Blueprint {
  const key = kind + joints;
  let b = blueprints.get(key);
  if (!b) {
    const builder = new Builder();
    SPECIES[kind].build(builder, joints);
    blueprints.set(key, (b = builder.finish()));
  }
  return b;
}

/** Hats, one unit across, sitting at their origin. */
function hat(elite: EliteId): THREE.BufferGeometry {
  const b = new Builder(), n = elite === 'kindled' ? 7 : 5;
  if (elite === 'kindled') for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2, x = Math.sin(a) * 0.62, z = Math.cos(a) * 0.62, h = 0.95 + (i % 2) * 0.55;
    b.glow('root', place(new THREE.ConeGeometry(0.36, h, 5), [x, h / 2 - 0.05, z], [Math.cos(a) * 0.2, 0, -Math.sin(a) * 0.2]), '#ff5a1f');
    b.glow('root', place(new THREE.ConeGeometry(0.2, h * 0.6, 4), [x * 1.2, h * 0.3, z * 1.2], [Math.cos(a) * 0.2, 0, -Math.sin(a) * 0.2]), '#ffd977');
  } else if (elite === 'rimed') for (const s of [-1, 1]) {
    b.glow('root', limb([s * 0.25, -0.1, 0], [s * 0.8, 0.75, -0.1], 0.17, 0.12), '#dff6ff');
    b.glow('root', limb([s * 0.8, 0.7, -0.1], [s * 0.75, 1.75, -0.2], 0.12, 0.02), '#dff6ff');
    b.glow('root', limb([s * 0.7, 0.6, -0.1], [s * 1.5, 1.05, 0], 0.11, 0.02), '#a6dcff');
    b.glow('root', limb([s * 0.79, 1.1, -0.13], [s * 1.35, 1.65, -0.1], 0.09, 0.02), '#a6dcff');
    b.glow('root', limb([s * 0.5, 0.4, 0], [s * 0.35, 1.05, 0.15], 0.09, 0.02), '#a6dcff');
  } else {
    b.glow('root', limb([0, -0.1, 0], [0, 0.95, 0], 0.09, 0.07), '#6a55c4');
    for (const [y, r] of [[0.25, 0.75], [0.6, 0.55], [0.95, 0.35]] as const) b.glow('root', place(new THREE.TorusGeometry(r, 0.075, 4, 9), [0, y, 0], [Math.PI / 2 + 0.2, 0, 0]), y === 0.6 ? '#fff3c9' : '#b79cff');
    b.glow('root', place(new THREE.IcosahedronGeometry(0.2, 0), [0, 1.15, 0]), '#ffffff');
  }
  return b.finish().layers.glow!;
}

const HIT = 0.1;
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));

export class Creatures implements ViewPart {
  readonly group = new THREE.Group();
  private live = new Map<number, Rig>();
  private spare = new Map<Blueprint, Rig[]>();
  private marks = new Marks();
  private hats = new Map<EliteId, THREE.BufferGeometry>();
  private hatMaterial = glow('#ffffff', { vertexColors: true, side: THREE.DoubleSide });
  private frustum = new THREE.Frustum();
  private matrix = new THREE.Matrix4();
  private sphere = new THREE.Sphere();
  private tint = new THREE.Color();

  constructor() {
    this.group.add(this.marks.mesh);
  }

  update(view: GameView, _dt: number, _time: number, camera: THREE.Camera): void {
    camera.updateMatrixWorld();
    this.frustum.setFromProjectionMatrix(this.matrix.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
    this.marks.begin(view.time);
    const seen = new Set<number>();
    let boarder = 0, lamps = 0;
    for (const e of view.enemies) {
      seen.add(e.id);
      const s = SPECIES[e.kind];
      let rig = this.live.get(e.id);
      // Ids start again with a new run.
      if (rig && rig.kind !== e.kind) { this.release(e.id, rig); rig = undefined; }
      rig ??= this.take(e);
      const far = Math.hypot(e.x - camera.position.x, e.z - camera.position.z);
      const slot = e.state === 'attached' ? boarder++ : -1;
      const size = e.r / s.r;
      this.sphere.center.set(e.x, e.boss ? 6 : 1.5, e.z);
      this.sphere.radius = (e.boss ? 15 : 5) * size;
      rig.group.visible = far < FAR && (!!e.body || !!s.own || this.frustum.intersectsSphere(this.sphere));
      if (!rig.group.visible) continue;
      this.pose(rig, e, s, size, view, slot, s.own ? 1 : clamp((FAR - far) / 25));
      if (e.state !== 'dying' && view.dark > 0.15) lamps += this.light(e, view, lamps);
    }
    for (const [id, rig] of this.live) if (!seen.has(id)) this.release(id, rig);
    this.marks.end();
  }

  private take(e: Enemy): Rig {
    const b = blueprint(e.kind, e.body?.length ?? 0), rig = this.spare.get(b)?.pop() ?? new Rig(b);
    rig.kind = e.kind;
    this.live.set(e.id, rig);
    this.group.add(rig.group);
    const tint = e.elite && TINT[e.elite];
    if (tint) { this.tint.set(tint[0]); rig.uniforms.uTint.value.set(this.tint.r, this.tint.g, this.tint.b, tint[1]); } else rig.uniforms.uTint.value.set(0, 0, 0, 0);
    if (e.elite) {
      if (!this.hats.has(e.elite)) this.hats.set(e.elite, hat(e.elite));
      rig.hat = new THREE.Mesh(this.hats.get(e.elite)!, this.hatMaterial);
      const { bone, at, size } = b.hat, pivot = b.bones.find((x) => x.name === bone)!.at;
      rig.hat.position.set(at[0] - pivot[0], at[1] - pivot[1], at[2] - pivot[2]);
      rig.hat.scale.setScalar(size);
      rig.bone(bone).add(rig.hat);
    }
    return rig;
  }
  private release(id: number, rig: Rig): void {
    this.live.delete(id);
    this.group.remove(rig.group);
    rig.hat?.removeFromParent();
    rig.hat = null;
    const list = this.spare.get(rig.blueprint) ?? [];
    list.push(rig);
    this.spare.set(rig.blueprint, list);
  }

  private pose(rig: Rig, e: Enemy, s: Species, size: number, view: GameView, slot: number, near: number): void {
    const { state } = e, k = clamp(e.dur > 0 ? e.t / e.dur : 1);
    // A phantom is half a second behind itself.
    const t = view.time - (e.phantom ? 0.5 : 0) + (e.id % 17) * 1.7;
    const p: Pose = {
      t, s: stepped(t), k,
      wind: state === 'windup' ? easeOut(k * 1.4) : 0,
      hit: state === 'attack' ? 1 : state === 'recover' ? 1 - easeOut(k * 2) : 0,
      droop: state === 'recover' ? Math.sin(k * Math.PI) : state === 'stun' ? 0.75 : 0,
      look: clamp(wrap(Math.atan2(view.boat.x - e.x, view.boat.z - e.z) - e.heading), -1, 1),
      twitch: (i) => (state === 'windup' || state === 'stun' ? 0 : twitch(t, (e.id % 97) * 13 + i)),
      captain: view.captain, dark: view.dark,
    };
    const swell = waterHeight(e.x, e.z, view.time - (e.phantom ? 0.5 : 0));
    const g = rig.group;
    rig.reset();
    rig.express(state === 'stun' ? 'dizzy' : state === 'dying' ? 'cross' : state === 'windup' || state === 'attack' ? 'pin' : state === 'recover' ? 'shut' : 'idle');

    // Squash: along the ground when hurt, tall while leaping out of the water.
    const hurt = !s.own && e.sinceHurt < 0.2 ? Math.cos((e.sinceHurt / 0.2) * Math.PI * 0.5) * (e.boss ? 0.05 : 0.22) : 0;
    const pop = !s.own && state === 'arrive' ? Math.sin(k * Math.PI) * 0.18 : 0;
    g.scale.set(size * (1 + hurt - pop), size * (1 - hurt + pop * 1.4), size * (1 + hurt - pop));
    g.position.set(e.x, e.y * (e.boss && state === 'arrive' ? 1.8 : 1) + swell * s.ride, e.z);
    g.rotation.set(0, e.heading, 0);
    if (s.ride > 0 && state !== 'attached') {
      const h = 0.8 * e.r, ahead = waterHeight(e.x + Math.sin(e.heading) * h, e.z + Math.cos(e.heading) * h, view.time), side = waterHeight(e.x + Math.cos(e.heading) * h, e.z - Math.sin(e.heading) * h, view.time);
      g.rotation.x = (-(ahead - swell) / h) * s.ride;
      g.rotation.z = ((side - swell) / h) * s.ride;
    }
    if (state === 'attached') this.board(g, view, slot, size);
    if (state === 'stun') { g.rotation.z += Math.sin(p.s * 5) * 0.18; g.rotation.y += Math.sin(p.s * 2.5) * 0.2; }
    if (e.body) { g.position.set(0, 0, 0); g.rotation.set(0, 0, 0); g.scale.setScalar(1); }
    s.pose(rig, e, p);

    let dark = 1, fade = near;
    if (state === 'dying' && s.own) fade *= clamp((1 - k) * 6);
    else if (state === 'dying') {
      dark = 1 - easeOut(k) * 0.65;
      fade *= clamp((1 - k) * 4);
      if (e.kind === 'hush') dark = 1 + k * 1.5;
      else if (e.kind === 'bellmaw') dark = 1.4;
      else if (!e.body) {
        // Topple, then go under.
        const over = easeOut(k * 1.6), way = e.id % 2 ? 1 : -1;
        g.rotation.z += way * over * (e.boss ? 0.5 : 1.35);
        g.rotation.x += over * (e.boss ? 0.2 : -0.3);
        g.position.y -= k * k * (e.boss ? 13 : s.r * 2.4) + (e.kind === 'lampwisp' ? k * 1.6 : 0);
      }
    } else if (state === 'arrive' && e.kind === 'lampwisp') fade *= k;
    if (e.phantom) {
      fade *= 0.8;
      // Look closely: its face is on upside down.
      for (const id of rig.blueprint.faces) rig.bone(id).rotation.z += Math.PI;
    }
    rig.fade(fade);
    rig.uniforms.uDark.value = dark;
    rig.uniforms.uFlash.value = e.sinceHurt < HIT && state !== 'dying' ? (e.boss ? 0.22 : 1) : 0; // a boss fills the screen, so it only pales: no strobing
    if (rig.hat) {
      rig.hat.rotation.y = e.elite === 'rimed' ? 0 : p.s * (e.elite === 'charged' ? 5 : 1.2);
      const base = rig.blueprint.hat.size;
      rig.hat.scale.set(base, base * (e.elite === 'kindled' ? 1 + Math.sin(p.s * 11) * 0.15 : 1), base);
      rig.hat.visible = state !== 'dying';
    }

    if (e.body) {
      for (const j of e.body) if (j.y > -2.4 && j.y < 2.6) this.marks.foam(j.x, j.z, j.r * 1.25, fade);
    } else if (s.mark && state !== 'attached') {
      if (e.kind === 'lampwisp' || e.kind === 'hush') this.marks.shadow(e.x, e.z, s.mark * size, fade);
      else if (g.position.y - swell > -2.5 * size) this.marks.foam(e.x, e.z, s.mark * size, fade, e.kind === 'stitcher' ? 2.4 : e.kind === 'trawler' ? 1.45 : 1, e.heading);
    }
  }

  /** Round the gunwale, faces inward, hands over the side. */
  private board(g: THREE.Object3D, view: GameView, slot: number, size: number): void {
    const { boat } = view, a = 0.7 + slot * 2.4, x = Math.sin(a) * 1.15, z = Math.cos(a) * 1.75;
    const s = Math.sin(boat.heading), c = Math.cos(boat.heading), wx = boat.x + x * c + z * s, wz = boat.z - x * s + z * c;
    g.position.set(wx, waterHeight(boat.x, boat.z, view.time) + 0.55, wz);
    g.rotation.set(-0.45, Math.atan2(boat.x - wx, boat.z - wz), 0);
    g.scale.setScalar(size * 0.9);
  }

  /** Few lamps exist, so only the ones that matter. Returns how many it used. */
  private light(e: Enemy, view: GameView, used: number): number {
    if (e.phantom) return 0;
    if (e.kind === 'bellmother') lights.add(e.x, e.z, e.move === 2 && e.state === 'windup' ? 5 : 17, 0.8);
    else if (e.kind === 'breakwater') lights.add(e.x + Math.sin(e.heading) * 5, e.z + Math.cos(e.heading) * 5, 13, 0.7);
    else if (e.kind === 'kilnworm') lights.add(e.x, e.z, 9, 0.7);
    else if (e.kind === 'consignee') lights.add(e.x, e.z, 8, 0.5);
    else if (e.kind === 'trawler') lights.add(e.x + Math.sin(e.heading) * 3.2, e.z + Math.cos(e.heading) * 3.2, 10, 0.9);
    else if (e.kind === 'lampwisp' && used < 4 && Math.hypot(e.x - view.boat.x, e.z - view.boat.z) < 45) lights.add(e.x, e.z, e.state === 'windup' ? 5 * (1 - e.t / Math.max(e.dur, 0.01)) + 1.5 : 5, 0.7);
    else return 0;
    return 1;
  }

  dispose(): void {
    for (const rig of [...this.live.values(), ...[...this.spare.values()].flat()]) rig.dispose();
    for (const b of blueprints.values()) for (const g of Object.values(b.layers)) g.dispose();
    blueprints.clear();
    for (const g of this.hats.values()) g.dispose();
    this.hatMaterial.dispose();
    this.marks.dispose();
  }
}
