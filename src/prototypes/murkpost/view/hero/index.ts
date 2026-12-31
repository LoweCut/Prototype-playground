/** Blot as the fight sees him: stands on y = 0, faces +x, wears whatever the pack says. */
import * as THREE from 'three';
import { own } from '../lofi';
import { ITEMS, type ItemId } from '../../data/items';
import type { BodyForm, BootForm, CloakForm, GloveForm, HelmForm, HeroAnim, HeroModel, LampForm, Outfit, ShieldForm, TrinketForm, WeaponForm } from '../../types';
import { CLIPS, length, REST, sample, type Clip, type Pose } from './anim';
import { makeInk, makeSatchel, makeStrap, SATCHEL } from './blot';
import { ARMOUR_BUILDERS, ARMOUR_PAD } from './gear/armour';
import { buildCloak, type Cloak } from './gear/cloaks';
import { specOf } from './gear/common';
import { HELM_BUILDERS } from './gear/helms';
import { BOOT_BUILDERS, GLOVE_BUILDERS, SHIELD_BUILDERS } from './gear/limbs';
import { PACK_BUILDERS } from './gear/pack';
import { LAMP_BUILDERS, TRINKET_BUILDERS } from './gear/trinkets';
import { WEAPON_BUILDERS } from './gear/weapons';
import { add, ball, cone, cyl, group, retain, type V3 } from './kit';

const PIVOT = 0.15;
const SHOULDER: Record<'r' | 'l', V3> = { r: [0.02, 0.5, 0.33], l: [0.06, 0.5, -0.32] };
const HAND: Record<'r' | 'l', V3> = { r: [0.07, 0.39, 0.66], l: [0.3, 0.39, -0.5] };
const UP = new THREE.Vector3(0, 1, 0);
const form = (id: ItemId) => ITEMS[id].look.form;
const isAny = (id: ItemId | undefined, ...forms: string[]) => !!id && forms.includes(form(id));

/** A place gear goes, which pops when its contents change. */
function slot(parent: THREE.Object3D, at: V3 = [0, 0, 0]) {
  const holder = group(parent, at), content = group(holder);
  let key = '', age = 9;
  return {
    holder,
    set(next: string, make: () => THREE.Object3D[]) {
      if (next === key) return false;
      key = next;
      content.clear();
      if (next) { content.add(...make()); age = 0; }
      return true;
    },
    tick(dt: number) {
      age += dt;
      const u = Math.min(1, age / 0.3), c = 2.2;
      // Ease out past full size and settle, a touch flatter on the way.
      const s = 0.45 + 0.55 * (1 + (c + 1) * (u - 1) ** 3 + c * (u - 1) ** 2);
      const wob = u < 1 ? Math.sin(u * Math.PI * 2) * 0.12 * (1 - u) : 0;
      content.scale.set(s * (1 + wob), s * (1 - wob), s * (1 + wob));
    },
  };
}

export function createHero(): HeroModel {
  const release = retain();
  const root = new THREE.Group();
  const ink = makeInk();
  const mover = group(root);
  const pivot = group(mover, [0, PIVOT, 0]);
  const inner = group(pivot, [0, -PIVOT, 0]);
  inner.add(ink.body, ink.face);

  const helm = slot(inner, [-0.005, 0.8, 0.005]);
  helm.holder.rotation.z = 0.07;
  const armour = slot(inner), cloakSlot = slot(inner), strapSlot = slot(inner);
  const satchel = group(inner);
  const bag = slot(satchel), lamp = slot(satchel);
  const slung = [0, 1, 2].map(() => slot(satchel));
  const trinkets = [0, 1, 2, 3, 4].map(() => slot(satchel));

  const limb = (side: 'r' | 'l') => {
    const arm = add(inner, cyl(0.05, 0.078, 1, 6), ink.ink);
    const hand = group(inner, HAND[side]);
    const bare = group(hand);
    add(bare, ball(0.082, 1), ink.ink, [0, 0, 0], [0, 0, 0], [1.1, 0.95, 1]);
    add(bare, cone(0.038, 0.12, 5), ink.ink, [0.015, -0.1, 0], [Math.PI, 0, 0]);
    return { arm, hand, bare, glove: slot(hand) };
  };
  const right = limb('r'), left = limb('l');
  const weaponGrip = group(right.hand);
  const weapon = slot(weaponGrip);
  const shield = slot(left.hand, [0.09, 0.03, -0.03]);
  shield.holder.rotation.y = -0.4;
  const flask = group(left.hand, [0.07, 0.04, 0.02]);
  flask.visible = false;

  const feet = ([1, -1] as const).map((side) => {
    const g = group(mover, [0.13, 0, side * 0.235], [0, -side * 0.12, 0]);
    const bare = add(g, ball(0.125, 1), ink.ink, [0.02, 0.08, 0], [0, 0, 0], [1.35, 0.68, 1]);
    return { g, bare, side, boot: slot(g) };
  });

  const light = new THREE.PointLight(0xffb04a, 0, 2.4, 1.4);
  lamp.holder.add(light);
  const drop = add(root, ball(0.028, 0), ink.ink);
  drop.scale.y = 1.6;
  const puddle = add(root, cyl(0.62, 0.66, 0.018, 14), ink.ink, [0, 0.006, 0]);
  puddle.visible = false;
  // Cached shapes carry no vertex colours, so limbs use a plain twin of the body's ink.
  const limbInk = own(0x1c2142);
  limbInk.emissive.setHex(0x0c0f22);
  const wire = own(0x8a6a3a);
  for (const o of [right.arm, left.arm, puddle, drop, ...right.bare.children, ...left.bare.children, ...feet.map((f) => f.bare)]) (o as THREE.Mesh).material = limbInk;

  let worn: Outfit = { slung: [], trinkets: [], packSize: 9 };
  let cloak: Cloak | undefined;
  let lampOn = false;

  // ---------- Wearing ----------
  let bulge = 0;
  function wear(outfit: Outfit) {
    worn = outfit;
    let changed = false;
    const set = (s: ReturnType<typeof slot>, key: string, make: () => THREE.Object3D[]) => {
      if (s.set(key, make)) changed = true;
    };
    const piece = (id: ItemId | undefined, build: (id: ItemId) => THREE.Object3D, grow = 0.04) => () => {
      const o = build(id!);
      o.scale.multiplyScalar(1 + specOf(id!).tier * grow);
      return [o];
    };
    const { helm: h, armour: a, cloak: c, gloves, boots, shield: sh, weapon: w, lamp: l } = outfit;
    set(helm, h ?? '', piece(h, (id) => HELM_BUILDERS[form(id) as HelmForm](specOf(id))));
    set(armour, a ?? '', () => [ARMOUR_BUILDERS[form(a!) as BodyForm](specOf(a!))]);
    const pad = a ? ARMOUR_PAD[form(a) as BodyForm] : 0;
    set(cloakSlot, c ? `${c}|${pad}` : '', () => {
      cloak?.dispose();
      cloak = buildCloak(form(c!) as CloakForm, specOf(c!), pad);
      return [cloak.group];
    });
    if (!c) { cloak?.dispose(); cloak = undefined; }
    for (const [limbs, side] of [[right, 1], [left, -1]] as const) {
      set(limbs.glove, gloves ?? '', piece(gloves, (id) => {
        const o = GLOVE_BUILDERS[form(id) as GloveForm](specOf(id), side);
        o.rotation.y = -side * 1.0;
        return o;
      }));
      limbs.bare.visible = !gloves;
    }
    for (const f of feet) {
      set(f.boot, boots ?? '', piece(boots, (id) => BOOT_BUILDERS[form(id) as BootForm](specOf(id), f.side)));
      f.bare.visible = !boots;
    }
    set(shield, sh ?? '', piece(sh, (id) => SHIELD_BUILDERS[form(id) as ShieldForm](specOf(id)), 0.05));
    set(weapon, w ?? '', piece(w, (id) => WEAPON_BUILDERS[form(id) as WeaponForm](specOf(id)), 0.025));

    // Satchel: sits back and to the right, outside whatever is under it.
    const k = 1.08 + 0.52 * Math.max(0, Math.min(1, (outfit.packSize - 9) / 26));
    const out = pad + (c ? 0.1 : 0);
    satchel.position.set(-0.37 - out * 0.8 - (k - 1) * 0.08, Math.max(0.36, 0.12 + SATCHEL.h * k * 0.62), 0.4 + out * 0.6 + (SATCHEL.d * k - 0.17) / 2);
    // Turned part of the way to the viewer, so what hangs off it shows.
    satchel.rotation.y = -0.22;
    set(bag, `${k.toFixed(3)}|${Math.floor(outfit.packSize / 3)}`, () => {
      const o = makeSatchel(outfit.packSize);
      o.scale.setScalar(k);
      return [o];
    });
    strapSlot.set(`${pad}`, () => [makeStrap(pad)]);

    slung.forEach((s, i) => {
      const id = outfit.slung[i];
      const n = Math.min(3, outfit.slung.length), fan = i - (n - 1) / 2;
      s.holder.position.set(fan * 0.11 * k, (SATCHEL.h * k) / 2 - 0.02, -0.03);
      s.holder.rotation.set(-0.12, 0, -fan * 0.5 - 0.12);
      set(s, id ?? '', () => {
        const o = WEAPON_BUILDERS[form(id!) as WeaponForm](specOf(id!));
        o.scale.setScalar(0.72);
        o.position.y = 0.04;
        return [o];
      });
    });
    trinkets.forEach((s, i) => {
      const id = outfit.trinkets[i];
      // Three along the bottom, two higher up between them.
      const low = i < 3;
      const x = (low ? [-0.11, 0.02, 0.14][i] : [-0.05, 0.085][i - 3])!;
      s.holder.position.set(x * k, low ? -SATCHEL.h * k * 0.2 : SATCHEL.h * k * 0.2, (SATCHEL.d * k) / 2 + (low ? 0.075 : 0.045));
      set(s, id ?? '', () => {
        const o = TRINKET_BUILDERS[form(id!) as TrinketForm](specOf(id!));
        o.scale.setScalar(0.82);
        return [o];
      });
    });
    // The lamp hangs off a hook that reaches up and out from the bag.
    lamp.holder.position.set((-SATCHEL.w * k) / 2 - 0.12, 0.47, 0.15);
    set(lamp, l ? `${l}|${k.toFixed(3)}` : '', () => {
      const o = LAMP_BUILDERS[form(l!) as LampForm](specOf(l!));
      o.scale.setScalar(1.3 + specOf(l!).tier * 0.04);
      const hook = group();
      const { x, y, z } = lamp.holder.position;
      // A crooked wire from the bag's lid to the lamp's ring.
      const from = new THREE.Vector3((-SATCHEL.w * k) / 2 + 0.03 - x, (SATCHEL.h * k) / 2 - y, -z);
      const knee = new THREE.Vector3(from.x * 0.75, 0.07, -z * 0.5);
      for (const [p, q] of [[from, knee], [knee, new THREE.Vector3()]] as const) {
        const span = q.clone().sub(p);
        const bar = add(hook, cyl(0.014, 0.014, 1, 4), wire);
        bar.position.copy(p).addScaledVector(span, 0.5);
        bar.scale.y = span.length();
        bar.quaternion.setFromUnitVectors(UP, span.normalize());
      }
      return [hook, o];
    });
    lampOn = !!l;
    light.position.set(0, -0.2, 0.1);
    if (l) light.color.setHex(ITEMS[l].look.accent);
    if (changed) bulge = 1;
  }
  // ---------- Moving ----------
  const pose: Pose = { ...REST }, from: Pose = { ...REST };
  let clip: Clip | undefined, clock = 0, walking = false;
  let idleW = 1, walkW = 0, stride = 0;
  const tip = { x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0 };
  const swing = { a: 0, v: 0 };
  let lastX = 0, lastY = 0, vx = 0, vy = 0, tuck = 0;
  let blinkAt = 2, blink = 0, dripAt = 3, dripT = -1;

  function play(a: HeroAnim): number {
    // Start from wherever he is now, so cutting one move off with another never jumps.
    Object.assign(from, pose);
    clock = 0;
    walking = a === 'walk';
    if (a === 'idle' || a === 'walk') {
      clip = { contact: 0, keys: [[0.22, {}]] };
      return 0;
    }
    clip = CLIPS[a];
    if (flask.children.length === 0 && a === 'drink') {
      const f = PACK_BUILDERS.tea(specOf('flask-of-tea'));
      f.scale.setScalar(0.55);
      f.rotation.z = -0.5;
      flask.add(f);
    }
    return clip.contact;
  }

  const q = new THREE.Vector3(), span = new THREE.Vector3();
  function update(dt: number, time: number) {
    dt = Math.min(dt, 1 / 20);
    if (clip) {
      clock += dt;
      sample(clip, from, clock, pose);
      if (!clip.hold && clock >= length(clip)) clip = undefined;
    } else Object.assign(pose, REST);
    const ease = 1 - Math.exp(-dt / 0.1);
    idleW += ((clip || walking ? 0 : 1) - idleW) * ease;
    walkW += ((walking ? 1 : 0) - walkW) * ease;
    stride += dt * 11 * (walkW > 0.01 ? 1 : 0);
    const dead = pose.melt;

    // Standing about: breathe, and shift weight from foot to foot now and then.
    const breath = Math.sin(time * 2.3), shift = Math.sin(time * 0.75) + 0.35 * Math.sin(time * 1.9);
    const hop = Math.abs(Math.sin(stride));
    const sq = pose.sq + idleW * breath * 0.028 + walkW * (hop * 0.14 - 0.07) + bulge * Math.sin(bulge * 16) * 0.12;
    bulge = Math.max(0, bulge - dt * 3.2);
    const sy = THREE.MathUtils.lerp(1 + sq, 0.14, dead);
    const sx = THREE.MathUtils.lerp(1 / Math.sqrt(1 + sq), 1.5, dead);
    pivot.scale.set(sx, sy, sx);
    pivot.rotation.z = pose.lean + idleW * shift * 0.025 - walkW * 0.1;
    pivot.rotation.x = idleW * Math.sin(time * 0.75 + 1) * 0.02 + walkW * Math.sin(stride) * 0.07;
    mover.position.set(pose.x, pose.y + walkW * hop * 0.08, idleW * shift * 0.012);
    mover.rotation.y = pose.yaw;

    // Tip: a spring dragged behind the head.
    const hx = mover.position.x - pivot.rotation.z * 0.7, hy = mover.position.y + (sy - 1) * 0.9;
    if (dt > 0) {
      vx += ((hx - lastX) / dt - vx) * 0.5;
      vy += ((hy - lastY) / dt - vy) * 0.5;
    }
    lastX = hx;
    lastY = hy;
    const clamp = THREE.MathUtils.clamp;
    for (const [p, v, target] of [['x', 'vx', clamp(-vx * 0.13, -0.22, 0.22)], ['y', 'vy', clamp(-vy * 0.1, -0.14, 0.1)], ['z', 'vz', Math.sin(time * 1.3) * 0.018]] as const) {
      for (let i = 0; i < 2; i++) {
        tip[v] += ((target - tip[p]) * 150 - tip[v] * 9) * (dt / 2);
        tip[p] += tip[v] * (dt / 2);
      }
    }
    tuck += ((worn.helm ? 1 : 0) - tuck) * (1 - Math.exp(-dt / 0.07));
    ink.shape(time, tuck, tip.x, tip.y, tip.z);

    // Eyes: blink, narrow, close.
    blinkAt -= dt;
    if (blinkAt <= 0) { blink = 0.14; blinkAt = 1.8 + Math.random() * 3.5; }
    blink = Math.max(0, blink - dt);
    const open = (1 - pose.shut) * (blink > 0 ? Math.abs(blink - 0.07) / 0.07 : 1);
    ink.eyes.forEach((e) => e.scale.set(1, Math.max(0.12, open), 1));

    // Hands and arms.
    const counter: V3 = [THREE.MathUtils.lerp(1, 1 / sx, dead), THREE.MathUtils.lerp(1, 1 / sy, dead), THREE.MathUtils.lerp(1, 1 / sx, dead)];
    for (const [side, l] of [['r', right], ['l', left]] as const) {
      const rest = HAND[side], isR = side === 'r';
      const sway = idleW * Math.sin(time * 2.3 - (isR ? 0.6 : 1.5)) * 0.016;
      const step = walkW * Math.sin(stride + (isR ? 0 : Math.PI)) * 0.1;
      l.hand.position.set(
        rest[0] + (isR ? pose.rx : pose.lx) + step + dead * 0.1,
        rest[1] + (isR ? pose.ry : pose.ly) + sway,
        rest[2] + (isR ? pose.rz : pose.lz) + (worn.armour ? (isR ? 0.035 : -0.035) : 0),
      );
      l.hand.scale.set(...counter);
      q.set(...SHOULDER[side]);
      span.copy(l.hand.position).sub(q);
      const len = span.length();
      l.arm.position.copy(q).addScaledVector(span, 0.5);
      l.arm.scale.set(1, len, 1);
      l.arm.quaternion.setFromUnitVectors(UP, span.divideScalar(len || 1));
    }
    // How each kind of weapon sits in the hand.
    const w = worn.weapon;
    const base = isAny(w, 'crossbow') ? -Math.PI / 2 + 0.1 : isAny(w, 'blowpipe') ? -1.15 : isAny(w, 'bow') ? -0.1 : -0.08;
    const ranged = isAny(w, 'crossbow', 'blowpipe', 'bow');
    // Held out to the side at rest, so it never covers an eye; it comes upright into the blow.
    weaponGrip.rotation.set(ranged ? 0 : 0.42 * (1 - Math.min(1, Math.abs(pose.wz))), isAny(w, 'bow') ? 0.4 : 0, base + (ranged ? pose.wz * 0.3 : pose.wz) - pivot.rotation.z * 0.3 + idleW * Math.sin(time * 2.3 - 1.2) * 0.035);
    flask.visible = pose.drink > 0.4;
    shield.holder.visible = !flask.visible;

    helm.holder.scale.set(...counter);
    helm.holder.position.y = 0.8 - dead * 0.1;
    satchel.scale.set(...counter);
    feet.forEach((f, i) => {
      const phase = stride + i * Math.PI;
      f.g.position.x = 0.13 + walkW * Math.cos(phase) * 0.14;
      f.g.position.y = walkW * Math.max(0, Math.sin(phase)) * 0.09 - walkW * hop * 0.08;
      f.g.scale.setScalar(1 - dead * 0.85);
    });
    puddle.visible = dead > 0.02;
    puddle.scale.set(dead * (1 + Math.sin(time * 1.6) * 0.015), 1, dead);
    puddle.position.x = pose.x;

    // Loose things swing after the body.
    for (let i = 0; i < 2; i++) {
      swing.v += ((clamp(vx * 0.35, -0.8, 0.8) - swing.a) * 60 - swing.v * 3.2) * (dt / 2);
      swing.a += swing.v * (dt / 2);
    }
    trinkets.forEach((s, i) => (s.holder.rotation.z = (-swing.a + Math.sin(time * 2.1 + i * 1.9) * 0.06) * (1 - dead)));
    lamp.holder.rotation.z = (-swing.a * 0.6 + Math.sin(time * 1.7) * 0.05) * (1 - dead);
    cloak?.update(time, clamp(vx * 0.16, -0.06, 0.28) + walkW * 0.12 + Math.sin(time * 1.2) * 0.012, tip.z * 0.4 + swing.a * 0.05, 0.018 + walkW * 0.03 + Math.min(0.05, Math.abs(vx) * 0.03));
    light.intensity = lampOn ? 1.3 + Math.sin(time * 11) * 0.08 + Math.sin(time * 4.3) * 0.1 : 0;
    inner.getObjectByName('spin')?.rotateY(dt * 1.4);
    for (const s of [helm, armour, cloakSlot, bag, lamp, weapon, shield, right.glove, left.glove, ...feet.map((f) => f.boot), ...slung, ...trinkets]) s.tick(dt);

    // A drip from the free hand, every few seconds.
    dripAt -= dt;
    if (dripAt <= 0 && dead < 0.05) {
      dripT = 0;
      dripAt = 2.5 + Math.random() * 3;
      left.hand.getWorldPosition(q);
      root.worldToLocal(q);
      drop.position.set(q.x + 0.02, q.y - 0.14, q.z);
    }
    if (dripT >= 0) {
      dripT += dt;
      drop.position.y -= dripT * dripT * 9 * dt * 2;
      if (drop.position.y <= 0.02) dripT = -1;
    }
    drop.visible = dripT >= 0;
  }

  wear(worn);
  bulge = 0;
  update(0, 0);
  return {
    group: root,
    wear, play, update,
    dispose() {
      cloak?.dispose();
      ink.dispose();
      limbInk.dispose();
      wire.dispose();
      light.dispose();
      root.removeFromParent();
      release();
    },
  };
}
