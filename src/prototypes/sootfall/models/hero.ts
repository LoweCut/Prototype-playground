/**
 * The sootling in play. Hero and armour are one skinned mesh (plus one unlit mesh for eyes and
 * ember, sharing its skeleton); each frame a target pose is worked out from the sim and eased into.
 */
import * as THREE from 'three';
import { ITEMS } from '../sim/items';
import type { ArmourId, Hero, Loadout, MeleeDef, Swing } from '../types';
import { BONES, EMBER_AT, RIG, mergeParts, sootMatte, sootling, wardrobe, type BoneName, type P3, type Wardrobe } from './armour';
import { Aura, Motes, WeaponGlow, glowingArmour, tempersOf } from './enchant';
import { Spring, dispose, ease, easeAngle, glow, type FlashMaterial } from './kit';
import { createMelee, createRanged } from './weapons';

export { createArmour, createArmourPreview } from './armour';

const TAU = Math.PI * 2;
const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
const smooth = (x: number) => { const t = clamp01(x); return t * t * (3 - 2 * t); };
const out = (x: number) => 1 - (1 - clamp01(x)) ** 3;
const lerp = THREE.MathUtils.lerp;
/** How far below the grip the second hand holds a two-handed weapon. */
const SECOND_HAND = 0.17;

interface HandPose { pos: THREE.Vector3; blade: THREE.Vector3; face: THREE.Vector3 }
const handPose = (): HandPose => ({ pos: new THREE.Vector3(), blade: new THREE.Vector3(0, 1, 0), face: new THREE.Vector3(0, 0, 1) });
function setHand(h: HandPose, px: number, py: number, pz: number, bx: number, by: number, bz: number, fx = 0, fy = 0, fz = 1): void {
  h.pos.set(px, py, pz);
  h.blade.set(bx, by, bz).normalize();
  h.face.set(fx, fy, fz);
}

/** Everything a frame wants the body to do, before easing. */
interface Pose {
  lift: number; pitch: number; roll: number; twist: number;
  sx: number; sy: number; sz: number;
  headPitch: number; headRoll: number;
  eyes: number; ember: number;
}
const rest = (): Pose => ({ lift: 0, pitch: 0, roll: 0, twist: 0, sx: 1, sy: 1, sz: 1, headPitch: 0, headRoll: 0, eyes: 1, ember: 1 });
const POSE_KEYS = Object.keys(rest()) as (keyof Pose)[];

const basis = new THREE.Matrix4();
const bx = new THREE.Vector3(), by = new THREE.Vector3(), bz = new THREE.Vector3();
/** Rotation that points a weapon's +Y along `blade` with its flat (+Z) as near `face` as it can. */
function orient(h: HandPose, into: THREE.Quaternion): THREE.Quaternion {
  by.copy(h.blade).normalize();
  bz.copy(h.face).addScaledVector(by, -h.face.dot(by));
  if (bz.lengthSq() < 1e-4) bz.set(by.y, -by.x, 0);
  bz.normalize();
  bx.crossVectors(by, bz);
  return into.setFromRotationMatrix(basis.makeBasis(bx, by, bz));
}

/** A random spot on one of these meshes, in the world. */
function onMesh(meshes: THREE.Mesh[], into: THREE.Vector3): boolean {
  const mesh = meshes[Math.floor(Math.random() * meshes.length)];
  if (!mesh) return false;
  const position = mesh.geometry.getAttribute('position');
  into.fromBufferAttribute(position, Math.floor(Math.random() * position.count)).applyMatrix4(mesh.matrixWorld);
  return true;
}

export class HeroModel {
  readonly root = new THREE.Group();
  private readonly bones = {} as Record<BoneName, THREE.Bone>;
  private readonly home = {} as Record<BoneName, THREE.Vector3>;
  private readonly skeleton: THREE.Skeleton;
  private readonly lit: FlashMaterial = sootMatte();
  private readonly unlit = glow();
  // Tempered gear glows: one set of uniforms for the armour, one material each for blade and gun.
  private readonly flash = { value: 0 };
  private readonly meleeGlow = new WeaponGlow(this.flash);
  private readonly gunGlow = new WeaponGlow(this.flash);
  private readonly armourAura = new Aura();
  private readonly motes = new Motes();
  private tempers = [0, 0, 0];
  private gearFrom = 0;
  private readonly body: THREE.SkinnedMesh;
  private readonly lights: THREE.SkinnedMesh;
  private emberFrom = 0;
  private emberColours = new Float32Array();
  private armour: ArmourId | null = null;
  private worn: Wardrobe = { parts: [] };
  private meleeId = '';
  private rangedId = '';
  private main: THREE.Object3D | null = null;
  private off: THREE.Object3D | null = null;
  private gun: THREE.Object3D | null = null;

  private readonly now = rest();
  private readonly want = rest();
  private readonly right = handPose();
  private readonly left = handPose();
  private readonly idleRight = handPose();
  private readonly idleLeft = handPose();
  private readonly quat = new THREE.Quaternion();
  private readonly plumeX = new Spring(0, 90, 7);
  private readonly plumeZ = new Spring(0, 90, 7);
  private readonly trailX = new Spring(0, 70, 8);
  private readonly trailZ = new Spring(0, 70, 8);
  private readonly lid = new Spring(0, 260, 9);
  private readonly kick = new Spring(0, 300, 18);
  private spin = 0;
  private fresh = true;
  private darts = 0;
  private lastTime = 0;
  private lastHurt = 0;
  private speedWas = 0;
  private dodging = 0;

  constructor() {
    const inverses: THREE.Matrix4[] = [];
    for (const name of BONES) {
      const [parent, at] = RIG[name] as readonly [BoneName | null, P3];
      const bone = new THREE.Bone();
      const home = new THREE.Vector3(...at);
      if (parent) home.sub(new THREE.Vector3(...(RIG[parent][1] as P3)));
      bone.position.copy(home);
      (parent ? this.bones[parent] : this.root).add(bone);
      this.bones[name] = bone;
      this.home[name] = home;
      inverses.push(new THREE.Matrix4().makeTranslation(-at[0], -at[1], -at[2]));
    }
    this.skeleton = new THREE.Skeleton(BONES.map((n) => this.bones[n]), inverses);
    const skinned = (material: THREE.Material) => {
      const m = new THREE.SkinnedMesh(new THREE.BufferGeometry(), material);
      m.bind(this.skeleton, new THREE.Matrix4());
      m.frustumCulled = false; // poses reach far outside the bind-pose bounds
      this.root.add(m);
      return m;
    };
    glowingArmour(this.lit, this.armourAura);
    this.body = skinned(this.lit);
    this.root.add(this.motes.points);
    this.lights = skinned(this.unlit);
    this.wear('soot');
  }

  equip(loadout: Loadout): void {
    this.wear(loadout.armour.def as ArmourId);
    const melee = loadout.melee.def;
    if (melee !== this.meleeId) {
      this.meleeId = melee;
      this.meleeGlow.strip();
      this.drop(this.main);
      this.drop(this.off);
      const made = createMelee(melee as MeleeDef['id'], this.meleeGlow.body);
      this.main = made.getObjectByName('main') ?? made;
      this.off = made.getObjectByName('off') ?? null;
      this.bones.handR.add(this.main);
      if (this.off) this.bones.handL.add(this.off);
      this.meleeGlow.dress(this.main, this.off);
    }
    const ranged = loadout.ranged.def;
    if (ranged !== this.rangedId) {
      this.rangedId = ranged;
      this.gunGlow.strip();
      this.drop(this.gun);
      this.gun = createRanged(ranged as Parameters<typeof createRanged>[0], this.gunGlow.body);
      this.gunGlow.dress(this.gun);
      this.gun.visible = false;
      this.bones.handR.add(this.gun);
    }
    this.enchant(loadout);
  }

  /** Tempering changes an item without changing what it is, so watch the tempers too. */
  private enchant({ melee, ranged, armour }: Loadout): void {
    const was = this.tempers;
    const m = tempersOf(melee), r = tempersOf(ranged), a = tempersOf(armour);
    if (m !== was[0]) this.meleeGlow.set(melee);
    if (r !== was[1]) this.gunGlow.set(ranged);
    if (a !== was[2]) this.armourAura.set(armour);
    was[0] = m; was[1] = r; was[2] = a;
  }

  private drop(weapon: THREE.Object3D | null): void {
    if (!weapon) return;
    weapon.removeFromParent();
    weapon.traverse((node) => {
      const m = node as THREE.Mesh;
      m.geometry?.dispose();
      if (m.material && m.material !== this.meleeGlow.body && m.material !== this.gunGlow.body) for (const each of [m.material].flat()) each.dispose();
    });
  }

  private wear(id: ArmourId): void {
    if (id === this.armour) return;
    this.armour = id;
    this.worn = wardrobe(id);
    const own = sootling();
    const parts = [...own, ...this.worn.parts];
    this.gearFrom = own.filter((p) => p.lit !== false).reduce((n, p) => n + (p.g.index ?? p.g.getAttribute('position')).count, 0);
    const lit = parts.filter((p) => p.lit !== false);
    const unlit = parts.filter((p) => p.lit === false);
    this.body.geometry.dispose();
    this.body.geometry = mergeParts(lit);
    const gear = new Float32Array(this.body.geometry.getAttribute('position').count).fill(1, this.gearFrom);
    this.body.geometry.setAttribute('gear', new THREE.BufferAttribute(gear, 1));
    this.lights.geometry.dispose();
    this.lights.geometry = mergeParts(unlit);
    // Remember where the ember's vertices are so their brightness can follow the glow meter.
    const skin = this.lights.geometry.getAttribute('skinIndex');
    const ember = BONES.indexOf('ember');
    let first = -1, count = 0;
    for (let i = 0; i < skin.count; i++) {
      if (skin.getX(i) !== ember) continue;
      if (first < 0) first = i;
      count++;
    }
    this.emberFrom = first;
    this.emberColours = (this.lights.geometry.getAttribute('color').array as Float32Array).slice(first * 3, (first + count) * 3);
  }

  update(hero: Hero, loadout: Loadout, dt: number, time: number, calm: boolean): void {
    if (loadout.armour.def !== this.armour || loadout.melee.def !== this.meleeId || loadout.ranged.def !== this.rangedId) this.equip(loadout);
    else this.enchant(loadout);
    const def = ITEMS[loadout.melee.def] as MeleeDef;
    const step = Math.max(dt, 1e-4);

    this.root.scale.setScalar(1.18); // bigger than life, to stand out in a crowd
    this.root.position.set(hero.at.x, 0, hero.at.z);
    const was = this.root.rotation.y;
    this.root.rotation.y = this.fresh ? hero.facing : easeAngle(was, hero.facing, dt, 0.035);
    const turning = this.fresh ? 0 : Math.atan2(Math.sin(this.root.rotation.y - was), Math.cos(this.root.rotation.y - was)) / step;
    // Velocity in the model's own frame: +z ahead, +x to its left.
    const sin = Math.sin(this.root.rotation.y), cos = Math.cos(this.root.rotation.y);
    const ahead = hero.vel.x * sin + hero.vel.z * cos;
    const aside = hero.vel.x * cos - hero.vel.z * sin;

    const shooting = hero.state === 'shoot';
    if (shooting && (hero.darts < this.darts || hero.time < this.lastTime)) this.kick.velocity += 3.5;
    this.darts = hero.darts;
    this.lastTime = hero.time;
    this.dodging = hero.state === 'dodge' ? hero.time : 0;

    this.pose(hero, def, time, calm);

    // Ease: blows snap, everything else settles.
    const tau = this.fresh ? 1e-6 : hero.state === 'attack' || hero.state === 'dodge' ? 0.025 : 0.07;
    for (const key of POSE_KEYS) this.now[key] = ease(this.now[key], this.want[key], dt || 1e-6, tau);
    const k = this.fresh ? 1 : 1 - Math.exp(-dt / tau);
    for (const [bone, target] of [['handR', this.right], ['handL', this.left]] as const) {
      this.bones[bone].position.lerp(target.pos, k);
      this.bones[bone].quaternion.slerp(orient(target, this.quat), k);
      this.bones[bone].scale.setScalar(1);
    }
    this.apply(hero, time, calm, dt, ahead, aside, turning);
    this.weapons(shooting, hero.state);

    const flash = Math.min(0.85, hero.hurt * 5) ** 2; // a pop, then gone
    this.lit.userData.flash.value = flash;
    this.flash.value = flash;
    this.glimmer(hero, dt, time, calm);
    this.fresh = false;
  }

  dispose(): void {
    this.drop(this.main);
    this.drop(this.off);
    this.drop(this.gun);
    dispose(this.root);
    this.meleeGlow.dispose();
    this.gunGlow.dispose();
    this.skeleton.dispose();
    this.root.removeFromParent();
  }

  // ---------- Enchantment ----------

  private glimmer(hero: Hero, dt: number, time: number, calm: boolean): void {
    this.meleeGlow.tick(time, calm);
    this.gunGlow.tick(time, calm);
    this.armourAura.tick(time, calm);
    if (calm || hero.state === 'dead') {
      this.motes.clear();
      this.motes.points.visible = false;
      return;
    }
    const held = this.gun?.visible ? this.gunGlow : this.meleeGlow;
    const power = held.aura.strength;
    if (power > 0) this.motes.shed(0, dt, 3 + power * 9, held.aura, this.gun?.visible ? this.onGun : this.onBlade);
    if (this.armourAura.strength > 0) this.motes.shed(1, dt, 0.8 + this.armourAura.strength * 2, this.armourAura, this.onArmour);
    this.motes.update(dt);
  }

  private readonly onBlade = (into: THREE.Vector3): boolean => onMesh(this.meleeGlow.meshes, into);
  private readonly onGun = (into: THREE.Vector3): boolean => onMesh(this.gunGlow.meshes, into);
  private readonly onArmour = (into: THREE.Vector3): boolean => {
    const count = this.body.geometry.getAttribute('position').count;
    if (count <= this.gearFrom) return false;
    const i = this.gearFrom + Math.floor(Math.random() * (count - this.gearFrom));
    this.body.applyBoneTransform(i, into.fromBufferAttribute(this.body.geometry.getAttribute('position'), i));
    into.applyMatrix4(this.body.matrixWorld);
    return true;
  };

  // ---------- Poses ----------

  /** How the weapon is carried when nothing else is going on. */
  private carry(def: MeleeDef, r: HandPose, l: HandPose, bob: number, moving: number): void {
    const s = this.worn.spread ?? 0;
    if (def.grip === 'two') {
      // Resting over the right shoulder, both mitts on the handle.
      setHand(r, -0.22 - s, 0.5 + bob, 0.3, -0.55, 0.72, -0.42, -0.4, 0.4, 0.8);
      l.pos.copy(r.pos).addScaledVector(r.blade, -SECOND_HAND);
      l.blade.copy(r.blade);
      l.face.copy(r.face);
    } else if (def.grip === 'twin') {
      const low = moving * 0.7;
      setHand(r, -0.45 - s, 0.45 + bob, 0.14 - low * 0.14, -0.55, 0.55 - low * 0.4, 0.62 - low * 1.2, -0.6, 0.4, 0.4);
      setHand(l, 0.45 + s, 0.45 - bob, 0.14 - low * 0.14, 0.55, 0.55 - low * 0.4, 0.62 - low * 1.2, 0.6, 0.4, 0.4);
    } else {
      // Running drags the blade out behind.
      setHand(r, -0.46 - s, 0.46 + bob, 0.14 - moving * 0.18, -0.45, 0.72 - moving * 0.45, 0.5 - moving * 1.25, -0.6, 0.35, 0.5);
      setHand(l, 0.44 + s, 0.43 - bob, 0.1 - moving * 0.16, 0.1, 1, -moving * 0.6, 0, 0, 1);
    }
  }

  private pose(hero: Hero, def: MeleeDef, time: number, calm: boolean): void {
    const w = this.want, r = this.right, l = this.left;
    const s = this.worn.spread ?? 0;
    Object.assign(w, rest());
    this.spin = 0;
    const speed = Math.hypot(hero.vel.x, hero.vel.z);
    const moving = hero.state === 'move' ? Math.min(1, speed / 3.5) : 0;
    const beat = calm ? 0 : Math.sin(time * (moving ? 11 : 2.4));
    const bob = beat * (moving ? 0.03 : 0.022);
    w.lift = (calm ? 0 : bob * 1.3) + moving * 0.03;
    w.ember = 0.75 + 0.35 * clamp01(hero.glow / (hero.maxGlow || 1));
    this.carry(def, r, l, bob, moving);
    w.pitch = moving * 0.24;
    w.roll = calm ? 0 : Math.sin(time * 5.5) * 0.04 * moving;
    w.headPitch = -moving * 0.1;
    if (!calm && !moving) w.headRoll = Math.sin(time * 0.7) * 0.06;

    switch (hero.state) {
      case 'attack': this.strike(hero, def); break;
      case 'shoot': {
        const back = this.kick.value;
        setHand(r, -0.2 - s * 0.6, 0.56, 0.5 - back * 0.9, 0, 0.06 + back, 1, 0, 1, 0);
        setHand(l, 0.06 + s * 0.6, 0.5, 0.34 - back * 1.4, 0.2, 0.9, 0.3);
        w.twist = -0.3;
        w.pitch = 0.08 + moving * 0.12 - back * 1.2;
        break;
      }
      case 'cast': {
        const up = out(hero.time / 0.16);
        setHand(l, 0.34 + s, 0.55 + up * 0.72, 0.18, 0.2, 1, 0.1);
        setHand(r, -0.46 - s, 0.4, -0.05, -0.6, 0.2, -0.5);
        w.headPitch = -0.24 * up;
        w.pitch = -0.12 * up;
        w.lift += 0.08 * up;
        w.ember = 2.1;
        w.eyes = 1.3;
        break;
      }
      case 'dodge': {
        const p = clamp01(hero.time / 0.2);
        const stretch = calm ? 0 : Math.sin(p * Math.PI);
        w.sx = 1 - stretch * 0.24;
        w.sy = 1 - stretch * 0.32;
        w.sz = 1 + stretch * 0.6;
        w.pitch = 0.65;
        w.headPitch = -0.35;
        w.eyes = 0.45;
        setHand(r, -0.34 - s, 0.42, -0.3, -0.3, 0.2, -1, -0.5, 1, 0);
        if (def.grip === 'two') { l.pos.copy(r.pos).addScaledVector(r.blade, -SECOND_HAND); l.blade.copy(r.blade); l.face.copy(r.face); }
        else setHand(l, 0.34 + s, 0.42, -0.3, 0.3, 0.2, -1, 0.5, 1, 0);
        break;
      }
      case 'victory': {
        this.spin = calm ? 0 : smooth(hero.time / 0.85) * TAU;
        const up = out((hero.time - 0.4) / 0.3);
        const hop = calm ? 0 : Math.abs(Math.sin(hero.time * 4)) * 0.07;
        w.lift = 0.06 + hop;
        w.headPitch = -0.2;
        setHand(r, -0.45 - s, lerp(0.6, 1.22, up), 0.14, -0.14, 1, 0.05, -0.3, 0, 1);
        if (def.grip === 'two') {
          setHand(r, -0.2 - s * 0.5, lerp(0.6, 1.22, up), 0.28, -0.1, 1, 0, 0, 0, 1);
          l.pos.copy(r.pos).addScaledVector(r.blade, -SECOND_HAND); l.blade.copy(r.blade); l.face.copy(r.face);
        } else if (def.grip === 'twin') setHand(l, 0.45 + s, lerp(0.6, 1.22, up), 0.14, 0.14, 1, 0.05, 0.3, 0, 1);
        else setHand(l, 0.3 + s, 0.45, 0.24, 0, 1, 0);
        break;
      }
      case 'dead': {
        const p = smooth(hero.time / 0.75);
        setHand(r, -0.52 - s * p, lerp(0.45, 0.07, p), 0.2, -0.8, 0.02, 0.6, 0, 1, 0);
        setHand(l, 0.46 + s * p, lerp(0.43, 0.08, p), -0.05, 0.9, 0.02, 0.2, 0, 1, 0);
        w.lift = 0;
        w.eyes = 0;
        w.ember = lerp(1.3, 0.55, smooth((hero.time - 0.6) / 1.6));
        break;
      }
    }
    if (hero.hurt > 0 && hero.state !== 'dead') {
      const jolt = Math.min(1, hero.hurt * 6);
      w.headPitch -= 0.3 * jolt;
      w.pitch -= 0.2 * jolt;
      w.eyes = 0.3;
      if (!calm) { w.sy *= 1 - 0.14 * jolt; w.sx *= 1 + 0.12 * jolt; }
    }
  }

  private strike(hero: Hero, def: MeleeDef): void {
    const swing = def.swings[hero.swing % def.swings.length] as Swing;
    const w = this.want, r = this.right, l = this.left;
    const s = this.worn.spread ?? 0;
    const side = swing.side ?? 1;
    const phase = hero.phase ?? 'recover';
    const p = hero.phase ? hero.phaseT : 1;
    const two = def.grip === 'two', twin = def.grip === 'twin';
    // Late in recover the pose melts back into the carry.
    const home = phase === 'recover' ? smooth((p - 0.55) / 0.45) : 0;
    this.carry(def, this.idleRight, this.idleLeft, 0, 0);
    /** +1 = the left hand leads. Twins take the side the blow starts from. */
    const leftLeads = twin && (swing.shape === 'thrust' ? hero.swing % 2 === 1 : side === 1);
    const lead = leftLeads ? l : r;
    const other = leftLeads ? r : l;
    const hand = leftLeads ? 1 : -1;
    if (twin) setHand(other, -hand * (0.4 + s), 0.46, -0.1, -hand * 0.7, 0.4, -0.4, -hand, 0.3, 0);
    else if (!two) setHand(l, 0.46 + s, 0.5, -0.12, 0.3, 1, -0.3);

    switch (swing.shape) {
      case 'arc': {
        const half = Math.min(swing.arc, 3.7) / 2;
        const start = side * (half + 0.3), end = -side * half;
        const angle = phase === 'windup' ? lerp(side * 0.8, start, out(p))
          : phase === 'active' ? lerp(start, end, out(p))
          : lerp(end, -side * (half + 0.55), out(p * 2.5));
        const reach = (two ? 0.38 : 0.5) + s * 0.7;
        setHand(lead, Math.sin(angle) * reach, 0.55, Math.cos(angle) * reach + 0.04, Math.sin(angle), 0.1, Math.cos(angle), 0, 1, 0);
        w.twist = angle * 0.32;
        w.roll = -angle * 0.07;
        w.pitch = phase === 'windup' ? -0.05 : 0.2;
        break;
      }
      case 'thrust': {
        const z = phase === 'windup' ? lerp(0, -0.3, out(p)) : phase === 'active' ? lerp(-0.3, 0.72, out(p)) : lerp(0.72, 0.55, out(p * 2));
        setHand(lead, hand * (0.26 + s), 0.54, z, -hand * 0.06, 0.04, 1, 0, 1, 0);
        const drive = phase === 'windup' ? -out(p) : phase === 'active' ? lerp(-1, 1, out(p)) : 1;
        w.twist = -hand * drive * 0.4;
        w.pitch = drive * 0.26;
        break;
      }
      case 'slam': {
        // Angle of the blade in the vertical plane: up and behind, over, down in front.
        const a = phase === 'windup' ? lerp(1.1, 2.25, out(p)) : phase === 'active' ? lerp(2.25, -0.3, p * p) : -0.3 + Math.sin(clamp01(p * 3) * Math.PI) * 0.16;
        const x = two ? -0.1 : twin ? -0.28 - s : -0.3 - s;
        setHand(r, x, 0.66 + Math.sin(a) * 0.62, 0.1 + Math.cos(a) * 0.45, 0, Math.sin(a), Math.cos(a), 1, 0, 0);
        if (twin) setHand(l, -x, r.pos.y, r.pos.z, 0, r.blade.y, r.blade.z, 1, 0, 0);
        const down = clamp01((2.25 - a) / 2.55);
        w.pitch = phase === 'windup' ? -0.25 * out(p) : -0.25 + down * 0.7;
        w.headPitch = -w.pitch * 0.4;
        w.lift = phase === 'windup' ? 0.1 * out(p) : 0.1 - down * 0.13;
        if (phase === 'recover') { w.sy = 1 - 0.18 * (1 - clamp01(p * 3)); w.sx = 1 + 0.14 * (1 - clamp01(p * 3)); }
        break;
      }
      case 'spin': {
        this.spin = phase === 'windup' ? side * 0.7 * out(p)
          : phase === 'active' ? lerp(side * 0.7, -side * TAU, p)
          : -side * (TAU + Math.sin(clamp01(p * 2) * Math.PI) * 0.35);
        const a = side * 1.35;
        const reach = (two ? 0.42 : 0.56) + s * 0.7;
        setHand(r, Math.sin(a) * reach, 0.54, Math.cos(a) * reach, Math.sin(a), 0.06, Math.cos(a), 0, 1, 0);
        if (twin) setHand(l, -r.pos.x, 0.54, -r.pos.z, -r.blade.x, 0.06, -r.blade.z, 0, 1, 0);
        else if (!two) setHand(l, -r.pos.x, 0.6, -r.pos.z, 0, 1, 0);
        w.lift = 0.08;
        w.pitch = 0.1;
        break;
      }
    }
    if (two) {
      l.pos.copy(r.pos).addScaledVector(r.blade, -SECOND_HAND);
      l.blade.copy(r.blade);
      l.face.copy(r.face);
    }
    if (home > 0) {
      for (const [pose, idle] of [[r, this.idleRight], [l, this.idleLeft]] as const) {
        pose.pos.lerp(idle.pos, home);
        pose.blade.lerp(idle.blade, home).normalize();
        pose.face.lerp(idle.face, home);
      }
      w.twist *= 1 - home;
      w.pitch *= 1 - home;
      w.roll *= 1 - home;
    }
  }

  // ---------- Applying the pose ----------

  private weapons(shooting: boolean, state: Hero['state']): void {
    if (this.gun) this.gun.visible = shooting;
    const stow = shooting;
    for (const [weapon, hand, s] of [[this.main, 'handR', -1], [this.off, 'handL', 1]] as const) {
      if (!weapon) continue;
      const parent = stow ? this.bones.body : this.bones[hand];
      if (weapon.parent !== parent) parent.add(weapon);
      if (stow) {
        // Slung diagonally across the back, crossed if there are two.
        weapon.position.set(-s * 0.2, -0.06, -0.33);
        weapon.rotation.set(-0.25, 0, -s * 0.65);
        weapon.scale.setScalar(0.8);
      } else {
        weapon.position.set(0, 0, 0);
        weapon.rotation.set(0, 0, 0);
        weapon.scale.setScalar(state === 'dead' ? 0.9 : 1);
      }
    }
  }

  private apply(hero: Hero, time: number, calm: boolean, dt: number, ahead: number, aside: number, turning: number): void {
    const b = this.bones, n = this.now;
    for (const name of BONES) {
      if (name === 'handL' || name === 'handR') continue;
      b[name].position.copy(this.home[name]);
      b[name].rotation.set(0, 0, 0);
      b[name].scale.setScalar(1);
    }
    const dead = hero.state === 'dead' ? smooth(hero.time / 0.75) : 0;
    const speed = Math.hypot(ahead, aside);
    const accel = dt > 0 ? (speed - this.speedWas) / dt : 0;
    this.speedWas = speed;
    const lag = calm ? 0.35 : 1;
    if (hero.hurt > this.lastHurt) this.lid.velocity += 2.5;
    this.lastHurt = hero.hurt;
    const lid = this.lid.step(calm ? 0 : THREE.MathUtils.clamp(accel * 0.002, -0.05, 0.05), dt);
    const px = this.plumeX.step((-ahead * 0.11 - THREE.MathUtils.clamp(accel * 0.004, -0.2, 0.2)) * lag, dt);
    const pz = this.plumeZ.step((aside * 0.1 + turning * 0.035) * lag, dt);
    const tx = this.trailX.step(Math.min(1.1, Math.max(-0.7, ahead * 0.17)) * lag, dt);
    const tz = this.trailZ.step(Math.min(0.8, Math.max(-0.8, -aside * 0.15 - turning * 0.05)) * lag, dt);
    this.kick.step(0, dt);

    b.rig.position.y = n.lift;
    b.rig.rotation.y = this.spin;
    b.rig.scale.set(n.sx, n.sy, n.sz);
    b.body.rotation.set(n.pitch, n.twist, n.roll, 'YXZ');
    b.head.rotation.set(n.headPitch - n.pitch * 0.35, -n.twist * 0.35, n.headRoll - n.roll * 0.5, 'YXZ');

    // Blinks on an uneven beat, and a glance that leads each turn.
    const cycle = time % 3.7;
    const blink = !calm && (cycle < 0.11 || (cycle > 0.3 && cycle < 0.38 && time % 11 < 3.7)) ? 0.12 : 1;
    const glance = THREE.MathUtils.clamp(turning * 0.012, -0.03, 0.03) + (calm || hero.state !== 'idle' ? 0 : Math.sin(Math.floor(time * 0.6) * 2.4) * 0.014);
    for (const eye of [b.eyeL, b.eyeR]) {
      eye.position.x += glance;
      eye.scale.set(1, n.eyes * blink, 1);
      if (n.eyes * blink < 0.05) eye.scale.setScalar(1e-3);
    }

    const plume = this.worn.plume ?? [0, 0, 0];
    b.plume.position.x += plume[0];
    b.plume.position.y += plume[1];
    b.plume.position.z += plume[2];
    const sway = calm ? 0 : Math.sin(time * 3.1) * 0.07;
    b.plume.rotation.set(px * 0.6 + sway * 0.6, 0, pz * 0.6 + sway);
    b.plume2.rotation.set(px, 0, pz + (calm ? 0 : Math.sin(time * 3.1 - 1.3) * 0.12));
    b.plume.scale.setScalar(this.worn.plumeScale ?? 1);
    const flicker = calm ? 1 : 1 + 0.09 * Math.sin(time * 23) * Math.sin(time * 9.7) + 0.05 * Math.sin(time * 37);
    b.ember.scale.setScalar((0.55 + n.ember * 0.45) * flicker);
    b.ember.rotation.y = calm ? 0 : time * 2.2;
    this.tint(Math.min(1.25, 0.45 + n.ember * 0.5) * flicker);

    for (const [a, c, phase] of [['wispA', 'wispA2', 0], ['wispB', 'wispB2', 2.1], ['wispC', 'wispC2', 4.2]] as const) {
      const wave = calm ? 0 : Math.sin(time * (4 + speed) + phase);
      b[a].rotation.set(tx * 0.55 + wave * 0.1, 0, tz * 0.6 + wave * 0.12);
      b[c].rotation.set(tx * 0.75 - wave * 0.2, 0, tz * 0.7 - wave * 0.18);
      b[c].scale.set(1, 1 + Math.abs(tx) * 0.35, 1);
    }

    // Loose kit lags behind the body.
    b.hat.position.y += Math.max(0, lid);
    b.hat.rotation.z = this.armour === 'kettle' && !calm && speed > 0.5 ? Math.sin(time * 31) * 0.035 : pz * 0.1;
    b.hat.rotation.x = px * 0.12;
    b.back.rotation.set(tx * 0.3 + (calm ? 0 : Math.sin(time * 2.4 + 1) * 0.03), 0, tz * 0.25);
    b.shL.rotation.z = lid * 1.5 + (this.armour === 'moth' ? tx * 0.25 + (calm ? 0 : Math.sin(time * 2.4) * 0.06) : 0);
    b.shR.rotation.z = -b.shL.rotation.z;
    b.skirt.rotation.set(-n.pitch * 0.5 + tx * 0.1, 0, tz * 0.15);
    if (this.dodging > 0 && !calm) {
      const flip = Math.sin(clamp01(this.dodging / 0.2) * Math.PI);
      b.hat.position.y += flip * 0.16;
      b.hat.rotation.x -= flip * 0.55;
      b.back.rotation.x += flip * 0.6;
      b.shL.rotation.z += flip * 0.5;
      b.shR.rotation.z -= flip * 0.5;
    }

    this.puffs(time, calm, n.lift, ahead, dead);

    if (dead > 0) {
      const left = Math.max(0.02, 1 - dead);
      // The smoke disperses; the junk it wore comes down in a heap.
      b.core.scale.setScalar(left);
      b.skull.scale.setScalar(left);
      for (const name of ['wispA', 'wispB', 'wispC'] as const) b[name].scale.setScalar(left);
      b.body.position.y -= 0.24 * dead;
      b.head.position.y -= 0.28 * dead;
      b.skirt.position.y += 0.1 * dead;
      b.hat.position.y -= 0.06 * dead;
      b.hat.rotation.set(-0.25 * dead, 0.3 * dead, 0.55 * dead);
      b.back.rotation.x = -0.9 * dead;
      b.back.position.y -= 0.08 * dead;
      b.shL.rotation.z = -0.7 * dead;
      b.shR.rotation.z = 0.5 * dead;
      b.shL.position.x += 0.08 * dead;
      b.shR.position.x -= 0.12 * dead;
      b.plume.scale.setScalar(left * (this.worn.plumeScale ?? 1));
      b.ember.scale.divideScalar(left);
      // Keep the coal on the floor whatever the wick was doing.
      b.plume.position.y = lerp(b.plume.position.y, 0, dead);
      b.plume.position.z = lerp(b.plume.position.z, 0.62, dead);
    }
  }

  private puffs(time: number, calm: boolean, lift: number, ahead: number, dead: number): void {
    const smoking = this.armour === 'chimney' && dead === 0;
    (['puff0', 'puff1', 'puff2'] as const).forEach((name, i) => {
      const bone = this.bones[name];
      const t = calm ? (i + 0.5) / 3 : (time * 0.55 + i / 3) % 1;
      bone.position.set(Math.sin(t * 5 + i * 2) * 0.07, EMBER_AT[1] + 0.64 + lift + t * 0.55, -0.1 - t * (0.1 + Math.max(0, ahead) * 0.14));
      bone.scale.setScalar(smoking ? Math.max(0.001, Math.sin(t * Math.PI) * (0.45 + t * 0.7)) : 0.001);
    });
  }

  private tint(level: number): void {
    if (this.emberFrom < 0) return;
    const colour = this.lights.geometry.getAttribute('color') as THREE.BufferAttribute;
    const into = colour.array as Float32Array;
    for (let i = 0; i < this.emberColours.length; i++) into[this.emberFrom * 3 + i] = this.emberColours[i]! * level;
    colour.needsUpdate = true;
  }
}
