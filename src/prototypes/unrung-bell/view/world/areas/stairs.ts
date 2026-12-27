/** The Cinder Stair: basalt causeways climbing out of a sea of magma, through the bones of things that tried. */
import * as THREE from 'three';
import { nodes, outside } from '../../../sim/level';
import { addLamp } from '../../ink';
import { beside, between, rand, scatter, TAU, type Region } from '../common';
import type { Builder } from '../kit';
import { BONE, brazier, BRONZE, BRONZE_DARK, chain, EMBER, flame, INK, quad, ring, skull, skullPile, taper, type V } from './lower-pieces';

const MAGMA = 2, FOOT = -2;
/** Older and darker than the heaps: the bones of giants. */
const GIANT = 0xb89468;
const BASALT = [0x6a3446, 0x54293e, 0x7a3c44], OBSIDIAN = 0x472258, HORN = 0x8a3a30;

/** One six-sided pillar standing in the magma, its foot glowing. */
function hex(b: Builder, x: number, top: number, z: number, r: number): void {
  const color = BASALT[Math.floor(rand() * 3)]!, turn = rand();
  b.cyl('concrete', color, r, r, top - FOOT, 6, { x, y: (top + FOOT) / 2, z, ry: turn, ground: MAGMA - 1, fade: 5 });
  b.cyl('plain', 0x9a5a5c, r * 0.82, r * 0.96, 0.14, 6, { x, y: top + 0.07, z, ry: turn });
  b.cyl('glow', 0xff6a10, r * 1.04, r * 1.2, 0.5, 6, { x, y: MAGMA + 0.2, z, ry: turn });
}

/** A knot of pillars; any that would reach into the path are left out. */
function cluster(b: Builder, x: number, top: number, z: number, r: number, count: number, spread: number): void {
  hex(b, x, top, z, r);
  for (let i = 1; i < count; i++) {
    const a = (i / 6) * TAU + 0.5, ring = i > 6 ? 2 : 1;
    const px = x + Math.cos(a) * r * 1.75 * ring, pz = z + Math.sin(a) * r * 1.75 * ring;
    if (outside(px, pz) > r + 0.35) hex(b, px, top - between(0.3, spread), pz, r);
  }
}

/** A shard of obsidian rising out of the magma to `top`. */
function spike(b: Builder, x: number, top: number, z: number, r: number): void {
  const h = top - FOOT, lean = between(-0.09, 0.09), yaw = between(0, TAU);
  b.cyl('plain', OBSIDIAN, 0, r, h, 5, { x, y: FOOT + h / 2, z, rz: lean, ry: yaw, ground: MAGMA - 1, fade: 8 });
  b.cyl('plain', 0x6a3272, 0, r * 0.55, h * 0.6, 4, { x: x + r * 0.6, y: FOOT + h * 0.3, z: z + r * 0.4, rz: -lean * 2, ry: yaw });
}

/** A skull as big as a house, horns swept up, looking along `yaw`. `s` is its width. */
function hornedSkull(b: Builder, x: number, y: number, z: number, s: number, yaw: number): void {
  const at = (side: number, up: number, fwd: number): V => [x + (Math.cos(yaw) * side + Math.sin(yaw) * fwd) * s, y + up * s, z + (-Math.sin(yaw) * side + Math.cos(yaw) * fwd) * s];
  skull(b, x, y, z, s, yaw, GIANT);
  // A long muzzle and a scowling brow.
  const turn = (side: number, up: number, fwd: number, more: { rx?: number; rz?: number } = {}): { x: number; y: number; z: number; ry: number; rx?: number; rz?: number } => { const p = at(side, up, fwd); return { x: p[0], y: p[1], z: p[2], ry: yaw, ...more }; };
  b.cyl('plain', GIANT, 0.3 * s, 0.17 * s, 0.34 * s, 4, turn(0, 0.14, 0.52, { rx: -0.35 }));
  for (const k of [-1, 1]) {
    b.box('plain', 0x8a6648, 0.44 * s, 0.11 * s, 0.2 * s, turn(k * 0.22, 0.57, 0.46, { rz: k * 0.42 }));
    b.add('plain', new THREE.OctahedronGeometry(0.06 * s).scale(0.7, 1.5, 0.5), INK, turn(k * 0.07, 0.1, 0.68));
  }
  for (const k of [-1, 1]) {
    taper(b, 'plain', HORN, [at(k * 0.36, 0.72, 0.05), at(k * 0.78, 0.82, 0), at(k * 0.95, 1.18, 0.12), at(k * 0.78, 1.55, 0.34)], 0.15 * s, 0.005 * s, 14, 7);
    for (const [t, up] of [[0.5, 0.75], [0.66, 0.8]] as const) b.add('plain', new THREE.TorusGeometry(0.135 * s * (1.2 - t * 0.4), 0.02 * s, 3, 8).rotateY(Math.PI / 2), BRONZE, { x: at(k * t, up, 0.02)[0], y: at(k * t, up, 0.02)[1], z: at(k * t, up, 0.02)[2], ry: yaw, rz: k * 0.15 });
    // Glow deep in the sockets, and tusks under the jaw.
    b.add('glow', new THREE.OctahedronGeometry(0.055 * s), 0xff8a1a, { x: at(k * 0.19, 0.42, 0.55)[0], y: at(k * 0.19, 0.42, 0.55)[1], z: at(k * 0.19, 0.42, 0.55)[2], ry: yaw });
    taper(b, 'plain', BONE, [at(k * 0.26, 0.12, 0.3), at(k * 0.34, -0.1, 0.46), at(k * 0.28, 0.06, 0.62)], 0.05 * s, 0.004 * s, 6, 5);
  }
  for (let i = -2; i <= 2; i++) b.cyl('plain', BONE, 0.035 * s, 0, 0.13 * s, 4, { x: at(i * 0.085, -0.02, 0.4)[0], y: at(i * 0.085, -0.02, 0.4)[1], z: at(i * 0.085, -0.02, 0.4)[2], ry: yaw });
}

/** Ribs curving up over the path from both sides, their points not quite meeting. */
function ribs(b: Builder, x: number, y: number, z: number, yaw: number, half: number): void {
  for (let i = -1; i <= 1; i++) for (const k of [-1, 1]) {
    const at = (side: number, up: number): V => [x + Math.cos(yaw) * side * k + Math.sin(yaw) * i * 2.4, y + up, z - Math.sin(yaw) * side * k + Math.cos(yaw) * i * 2.4];
    const tall = 9.5 - Math.abs(i);
    taper(b, 'plain', GIANT, [at(half + 0.6, -3), at(half + 1.8, 2), at(half + 0.9, tall * 0.72), at(half * 0.55, tall), at(0.6, tall - 0.9)], 0.34, 0.02, 16, 5);
    // Knuckles where each rib was broken and knit again.
    for (const [side, up] of [[half + 1.75, 2.4], [half + 1.05, tall * 0.68]] as const) b.add('plain', new THREE.OctahedronGeometry(0.42), 0x8a6648, { x: at(side, up)[0], y: at(side, up)[1], z: at(side, up)[2], ry: yaw, sy: 0.6 });
    const foot = at(half + 0.6, 0);
    hex(b, foot[0], y - 1.6, foot[2], 0.75);
  }
}

/** A fall of molten rock from a basalt stack into the sea, facing `yaw`. */
function lavaFall(b: Builder, x: number, top: number, z: number, w: number, yaw: number): void {
  const at = (side: number, up: number, fwd: number): V => [x + Math.cos(yaw) * side + Math.sin(yaw) * fwd, up, z - Math.sin(yaw) * side + Math.cos(yaw) * fwd];
  for (const side of [-1, 0, 1]) { const p = at(side * w * 0.7, 0, -1.4); cluster(b, p[0], top + (side ? 2.4 : -0.3), p[2], 1.2, 4, 2); }
  const strips: [number, number, number, number][] = [[-0.5, -0.32, 0xc22a06, 0], [-0.32, -0.08, 0xff6a10, 0.1], [-0.08, 0.16, 0xffc24a, 0.22], [0.16, 0.34, 0xff7a14, 0.1], [0.34, 0.5, 0xb82406, 0]];
  for (const [a, e, color, out] of strips) {
    quad(b, 'lava', color, at(a * w, top, out), at(e * w, top, out), at(e * w * 1.45, MAGMA, 1.2 + out), at(a * w * 1.45, MAGMA, 1.2 + out));
    quad(b, 'lava', color, at(a * w, top, out - 1.3), at(e * w, top, out - 1.3), at(e * w, top, out), at(a * w, top, out));
  }
  const foot = at(0, MAGMA + 0.15, 1.6);
  ring(b, 0xffb040, foot[0], foot[1], foot[2], w * 0.35, w * 0.8, 16);
  b.cyl('glow', 0xff9a20, w * 0.3, w * 0.75, 0.7, 9, { x: foot[0], y: MAGMA + 0.3, z: foot[2] });
}

export const stairs: Region = {
  id: 'stairs',
  mood: { top: 0x170610, horizon: 0x7c2416, near: 18, far: 120, sun: 0xffca90, power: 1.1, from: [0.7, 0.9, -0.4], shade: 0x4e1c3a, rim: 0xff9a3a, disc: 0xffb050, size: 0.07, at: [-0.55, 0.5, 1], shape: 0x2a0a14, river: { deep: 0xa82604, bright: 0xffac20, burn: 1.9, y: MAGMA, follow: 12 } },
  ground: { top: 0x946468, alt: 0x855860, side: 0x4c2638, deep: 0x7a2410, kerb: 0xa8746a, surface: 'concrete', depth: 40 },
  landmark() {
    const parts: THREE.BufferGeometry[] = [];
    const cone = (t: number, b: number, h: number, n: number, x: number, y: number, z: number, rz = 0): void => void parts.push(new THREE.CylinderGeometry(t, b, h, n).rotateZ(rz).translate(x, y, z));
    const horn = (points: V[], r: number): void => {
      for (let i = 0; i + 1 < points.length; i++) {
        const a = new THREE.Vector3(...points[i]!), d = new THREE.Vector3(...points[i + 1]!).sub(a), n = points.length - 1;
        const g = new THREE.CylinderGeometry(r * (1 - (i + 1) / n), r * (1 - i / n), d.length() * 1.04, 6);
        g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize()));
        parts.push(g.translate(a.x + d.x / 2, a.y + d.y / 2, a.z + d.z / 2));
      }
    };
    // The mountain that is burning, its lip broken.
    cone(20, 96, 100, 9, 52, 20, 300);
    for (let i = 0; i < 9; i++) { const a = (i / 9) * TAU; cone(0, 5.5, 14 + (i % 3) * 9, 4, 52 + Math.cos(a) * 17, 74 + (i % 3) * 3, 300 + Math.sin(a) * 17); }
    for (const [dx, dy, r] of [[2, 92, 9], [-6, 106, 13], [-20, 118, 16], [-40, 126, 14]] as const) parts.push(new THREE.IcosahedronGeometry(r, 0).scale(1.3, 0.8, 0.6).translate(52 + dx, dy, 300));
    // A horned gate.
    for (const k of [-1, 1]) {
      const x = -68 + k * 22;
      cone(5, 9, 90, 4, x, 15, 280);
      horn([[x, 58, 280], [x + k * 16, 66, 280], [x + k * 23, 86, 280], [x + k * 14, 112, 280]], 6.5);
      horn([[x, 50, 280], [x - k * 8, 62, 280], [x - k * 10, 76, 280]], 3);
    }
    cone(3.5, 3.5, 56, 4, -68, 52, 280, Math.PI / 2);
    cone(9, 0, 15, 5, -68, 44, 280);
    // Teeth along the sea.
    for (let i = 0; i < 22; i++) { const x = -190 + i * 18, h = 28 + ((i * 37) % 41); cone(0, 5 + (i % 4) * 2, h, 4, x, h / 2 - 26, 260 + ((i * 53) % 70), ((i % 5) - 2) * 0.08); }
    return parts;
  },
  dress: {
    skull(b, o, y) {
      const { x, z } = o;
      // Something horned, sunk to the jaw in the landing.
      for (let i = 0; i < 7; i++) {
        const a = (i / 7) * TAU, h = 0.5 + (i % 3) * 0.3;
        b.cyl('concrete', BASALT[i % 3]!, 0.3, 0.38, h, 6, { x: x + Math.cos(a) * 0.95, y: y + h / 2 - 0.1, z: z + Math.sin(a) * 0.95, ground: y });
      }
      b.cyl('concrete', BASALT[1]!, 0.95, 1.1, 0.8, 6, { x, y: y + 0.4, z, ground: y });
      hornedSkull(b, x, y + 0.6, z, 1.6, 2.4);
    },
    obelisk(b, o, y) {
      const { x, z } = o;
      b.cyl('concrete', BASALT[1]!, o.r * 0.95, o.r, 0.5, 6, { x, y: y + 0.25, z, ground: y });
      b.cyl('plain', OBSIDIAN, 0.34, o.r * 0.78, 2.7, 4, { x, y: y + 1.8, z, ry: 0.5, ground: y });
      b.cyl('plain', 0x6a3272, 0, 0.34, 0.6, 4, { x, y: y + 3.45, z, ry: 0.5 });
      b.cyl('plain', BRONZE, 0.66, 0.66, 0.14, 4, { x, y: y + 0.9, z, ry: 0.5 });
      // A column of burning signs on each face: lozenges and chevrons.
      for (let face = 0; face < 4; face++) for (let i = 0; i < 4; i++) {
        const a = 0.5 + Math.PI / 4 + (face * Math.PI) / 2, up = 1.35 + i * 0.42, d = (o.r * 0.78 - ((up - 0.45) / 2.7) * (o.r * 0.78 - 0.34)) * 0.73;
        const put = (side: number, dy: number, rz: number): { x: number; y: number; z: number; ry: number; rz: number } => ({ x: x + Math.sin(a) * d + Math.cos(a) * side, y: y + up + dy, z: z + Math.cos(a) * d - Math.sin(a) * side, ry: a, rz });
        if (i % 2) b.add('glow', new THREE.OctahedronGeometry(0.11).scale(0.7, 1.2, 0.15), 0xff8a1a, put(0, 0, 0));
        else for (const k of [-1, 1]) for (const dy of [-0.07, 0.07]) b.box('glow', 0xff8a1a, 0.17, 0.04, 0.03, put(k * 0.065, dy, k * -0.55));
      }
      addLamp(x, y + 2, z, EMBER.lamp, 4, 0.5);
    },
    altar(b, o, y) {
      const { x, z } = o;
      // An offering altar under a bronze gable, its urns still burning.
      const put = (dx: number, dy: number, dz: number): { x: number; y: number; z: number; ry: number } => ({ x: x + Math.cos(o.yaw) * dx + Math.sin(o.yaw) * dz, y: y + dy, z: z - Math.sin(o.yaw) * dx + Math.cos(o.yaw) * dz, ry: o.yaw });
      b.box('concrete', 0x8a4a50, 1.4, 0.85, 0.9, { ...put(0, 0.43, 0), ground: y });
      b.box('plain', BRONZE, 1.46, 0.1, 0.96, put(0, 0.88, 0));
      b.box('plain', INK, 1.1, 0.5, 0.06, put(0, 0.42, 0.45));
      skull(b, put(0, 0.2, 0.46).x, y + 0.18, put(0, 0.2, 0.46).z, 0.42, o.yaw);
      b.box('concrete', 0x54293e, 1.3, 1.3, 0.2, put(0, 1.55, -0.35));
      b.box('plain', BRONZE_DARK, 1.2, 0.07, 0.4, put(0, 1.55, -0.16));
      for (const sx of [-0.66, 0.66]) {
        const p = put(sx, 1.6, 0.36);
        b.cyl('plain', BRONZE, 0.055, 0.07, 1.45, 6, p);
        b.cyl('plain', BRONZE, 0, 0.1, 0.4, 4, put(sx, 2.75, 0.36));
      }
      for (const k of [-1, 1]) b.box('plain', 0x7a2a28, 0.86, 0.1, 1.05, { ...put(k * 0.37, 2.42, 0), rz: -k * 0.42 });
      b.box('plain', BRONZE, 0.14, 0.14, 1.12, put(0, 2.6, 0));
      const urn = (dx: number, dy: number, dz: number, s: number, glow: number): void => {
        const g = new THREE.LatheGeometry([[0.07, 0], [0.16, 0.1], [0.17, 0.2], [0.08, 0.32], [0.11, 0.38]].map(([r, h]) => new THREE.Vector2(r! * s, h! * s)), 9);
        b.add('plain', g, 0xb0502c, put(dx, dy, dz));
        b.cyl('glow', glow, 0.1 * s, 0.1 * s, 0.03, 9, put(dx, dy + 0.37 * s, dz));
        flame(b, put(dx, dy, dz).x, y + dy + 0.36 * s, put(dx, dy, dz).z, 0.34 * s, glow, 0xfff0c0);
      };
      urn(-0.38, 0.93, 0.14, 1.2, 0xffa030);
      urn(0.36, 0.93, 0.18, 0.95, 0xffc850);
      urn(0.04, 0.93, -0.02, 0.8, 0xff8a20);
      for (const dx of [-0.36, 0, 0.36]) urn(dx, 1.6, -0.15, 0.7, 0xffb040);
      const lamp = put(0, 1.6, 0.9);
      addLamp(lamp.x, lamp.y, lamp.z, 0xffa840, 5, 1);
    },
  },
  build(level, c) {
    const at = (z: number): Builder => c.at(z);
    const near = (x: number, z: number): number => level.height(x, Math.min(z, 276));

    // Basalt: low shoulders close to the causeway, stacks standing taller further out.
    scatter(44, 168, 280, 2, 5, (x, z) => cluster(at(z), x, near(x, z) - between(2.5, 8), z, between(0.5, 0.85), 4, 2.5), 40);
    // Further out they thin to islands, so the sea shows between them.
    scatter(46, 164, 286, 11, 28, (x, z, out) => cluster(at(z), x, near(x, z) + between(-11, out * 0.36), z, between(0.9, 1.7), 5, 4), 50);
    scatter(60, 168, 282, 1.6, 6, (x, z) => spike(at(z), x, near(x, z) + between(-3, 1.2), z, between(0.6, 1.3)), 40);
    scatter(36, 164, 290, 11, 30, (x, z) => spike(at(z), x, near(x, z) + between(2, 13), z, between(1.4, 2.8)), 52);

    for (const [x, z, s, rest] of [[13, 188, 6, -3], [-37, 214, 7.5, 1], [17, 247, 6.5, -2], [-37, 272, 8, -1], [16, 280, 5, 0]] as const) {
      const y = near(x, z) + rest, look = Math.atan2(-9 - x, z - 16 - z);
      cluster(at(z), x, y, z, s * 0.34, 7, 3);
      hornedSkull(at(z), x, y, z, s, look);
    }

    for (const [a, e, t] of [['s1', 's2', 0.52], ['s3', 's4', 0.46], ['s4', 's5', 0.5]] as const) {
      const p = beside(a, e, t, 0);
      ribs(at(p.z), p.x, level.height(p.x, p.z), p.z, p.yaw, 4.4);
    }

    for (const [x, z, top, w] of [[-27, 180, 20, 4], [16, 206, 30, 5], [-40, 232, 40, 5.5], [15, 266, 48, 4.5], [-30, 288, 50, 6]] as const) {
      lavaFall(at(z), x, top, z, w, Math.atan2(-9 - x, -14));
    }

    // Platforms hung on chains from obsidian claws.
    for (const [x, z, dy] of [[7, 176, 0], [-31, 184, 2], [12, 232, -1], [-29, 260, 1], [8, 262, 0]] as const) {
      if (outside(x, z) < 5) continue;
      const y = near(x, z) + dy, b = at(z), away = Math.sign(x + 9);
      const tip: V = [x, y + 7, z];
      b.cyl('concrete', BASALT[0]!, 1.8, 1.2, 0.7, 6, { x, y: y - 0.35, z });
      b.cyl('plain', BRONZE, 1.86, 1.86, 0.16, 6, { x, y, z });
      for (let i = 0; i < 3; i++) { const a = (i / 3) * TAU; chain(b, tip, [x + Math.cos(a) * 1.6, y + 0.1, z + Math.sin(a) * 1.6], 0, BRONZE, 0.26); }
      taper(b, 'plain', OBSIDIAN, [[x + away * 7, FOOT, z], [x + away * 6.4, y + 6, z], [x + away * 4, y + 10, z], tip], 1.5, 0.12, 16, 5);
      if (rand() > 0.4) skullPile(b, x, y + 0.08, z, 8);
      else brazier(b, x, y + 0.08, z, 1, EMBER);
    }

    // Ember braziers on their own pillars beside the path.
    for (const [a, e, t, side] of [['g6', 's1', 0.5, 4.4], ['s1', 's2', 0.25, -4.4], ['s1', 's2', 0.78, 4.4], ['s2', 's3', 0.3, 4.4], ['s2', 's3', 0.75, -4.4], ['s3', 's4', 0.25, -4.4], ['s3', 's4', 0.72, 4.4], ['s4', 's5', 0.28, 4.4], ['s4', 's5', 0.72, -4.4]] as const) {
      const p = beside(a, e, t, side), y = level.height(p.x, p.z);
      if (outside(p.x, p.z) < 0.6) continue;
      hex(at(p.z), p.x, y - 0.5, p.z, 0.55);
      brazier(at(p.z), p.x, y - 0.36, p.z, 1, EMBER);
    }

    // At each landing, a waymark of bone on a stack off the edge.
    for (const [n, dx, dz] of [['s2', -8.6, 4], ['s3', -10.5, -2], ['s4', 3, 10.8], ['s5', 10.4, -1]] as const) {
      const p = nodes[n], x = p.x + dx, z = p.z + dz;
      if (outside(x, z) < 2) continue;
      cluster(at(z), x, p.h - 0.8, z, 0.9, 5, 1.5);
      const b = at(z);
      taper(b, 'plain', BRONZE_DARK, [[x, p.h - 1, z], [x, p.h + 2, z], [x, p.h + 4.4, z]], 0.16, 0.08, 6, 5);
      hornedSkull(b, x, p.h + 3.6, z, 1.1, Math.atan2(p.x - x, p.z - z));
      skullPile(b, x, p.h - 0.65, z, 7);
      quad(b, 'plain', 0x6e1426, [x - 0.5, p.h + 3.4, z], [x + 0.5, p.h + 3.4, z], [x + 0.42, p.h + 1.5, z + 0.25], [x - 0.3, p.h + 2, z + 0.15]);
    }
  },
};
