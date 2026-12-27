/**
 * The three optional arenas off the main path, each with the way that leads to it and the shrines on the way.
 * Everything here keeps to two rules: flat on the floor inside the rim, and nothing tall within a few metres
 * outside it, so the camera behind her always has room.
 */
import * as THREE from 'three';
import { layout, nodes, outside, sides, type SideId } from '../../../sim/level';
import { addLamp } from '../../ink';
import type { Level } from '../../../types';
import type { Builder } from '../kit';
import { TAU, type Chunks } from '../common';
import { BONE, brazier as bowl, BRONZE, BRONZE_DARK, cage, chain, EMBER, flame, GREEN, INK, meander, taper, tris, type Fire, type V } from './lower-pieces';
import { chain as links, column, cut, garland, GOLD, INKY, island, limb, MARBLE, MARBLE_SHADE, stand, tree, tuft } from './upper-pieces';

const STONE = 0x6ba596, STONE_DEEP = 0x4d8279, STONE_DARK = 0x2f5c5c, JADE = 0x2fc98a;
const BASALT = 0x6a3446, BASALT_DEEP = 0x4c2638, BASALT_LIT = 0x8a4a50, OBSIDIAN = 0x472258, IRON = 0x34222e, LEATHER = 0x8a2a24, WOOD = 0x6a3a22;
const GLADE = 0x2e6a76, GRASS = 0x3f9c72, ROSE = 0xd04486;
const CRIMSON = 0x8a1434, WATER = -1.3;

/** An arena seen from its door: angle 0 is straight across from it, ±π is the door itself. */
interface Court { x: number; z: number; y: number; r: number; back: number }
function court(id: SideId): Court {
  const s = sides[id], f = nodes[s.from];
  return { x: s.x, z: s.z, y: s.h, r: s.r, back: Math.atan2(s.x - f.x, s.z - f.z) };
}
/** A point `r` metres from the middle at angle `a`, with the yaw that looks back at the middle. */
function polar(c: Court, a: number, r: number): { x: number; z: number; in: number } {
  const t = c.back + a;
  return { x: c.x + Math.sin(t) * r, z: c.z + Math.cos(t) * r, in: t + Math.PI };
}
const on = (c: Court, a: number, r: number, y: number): V => { const p = polar(c, a, r); return [p.x, y, p.z]; };

/** Flat triangles on a floor, each wound to face up: one wound downwards is lit as an underside. */
function flat(b: Builder, color: number, pts: V[], surface: 'plain' | 'glow' | 'lava' = 'plain'): void {
  for (let i = 0; i < pts.length; i += 3) {
    const p = pts[i]!, q = pts[i + 1]!, r = pts[i + 2]!;
    if ((q[2] - p[2]) * (r[0] - p[0]) - (q[0] - p[0]) * (r[2] - p[2]) < 0) { pts[i + 1] = r; pts[i + 2] = q; }
  }
  tris(b, surface, color, pts);
}
/** A flat sector of a ring, facing up; the floor designs are made of these. */
function band(b: Builder, color: number, c: Court, r0: number, r1: number, a0: number, a1: number, lift: number, surface: 'plain' | 'glow' | 'lava' = 'plain'): void {
  const n = Math.max(1, Math.ceil((a1 - a0) * r1 / 0.9)), pts: V[] = [], y = c.y + lift;
  for (let i = 0; i < n; i++) {
    const u = a0 + ((a1 - a0) * i) / n, v = a0 + ((a1 - a0) * (i + 1)) / n;
    pts.push(on(c, u, r0, y), on(c, v, r1, y), on(c, u, r1, y), on(c, u, r0, y), on(c, v, r0, y), on(c, v, r1, y));
  }
  flat(b, color, pts, surface);
}
const hoop = (b: Builder, color: number, c: Court, r0: number, r1: number, lift: number): void => band(b, color, c, r0, r1, 0, TAU, lift);
/** A tapering flat stroke from (angle, radius) to (angle, radius). */
function stroke(b: Builder, color: number, c: Court, a: number, r: number, a2: number, r2: number, w: number, w2: number, lift: number): void {
  const p = polar(c, a, r), q = polar(c, a2, r2), len = Math.hypot(q.x - p.x, q.z - p.z) || 1, nx = -(q.z - p.z) / len / 2, nz = (q.x - p.x) / len / 2, y = c.y + lift;
  const s: V = [p.x - nx * w, y, p.z - nz * w], t: V = [p.x + nx * w, y, p.z + nz * w], u: V = [q.x + nx * w2, y, q.z + nz * w2], v: V = [q.x - nx * w2, y, q.z - nz * w2];
  flat(b, color, [s, t, u, s, u, v]);
}

/** A six-sided stack carried down out of sight from just under `top`. */
function stack(b: Builder, x: number, top: number, z: number, r: number, depth: number, color: number, trim: number): void {
  b.cyl('concrete', color, r, r * 0.8, depth, 6, { x, y: top - depth / 2, z, ground: top - depth, fade: depth * 0.8 });
  b.cyl('plain', trim, r * 1.06, r * 1.06, 0.12, 6, { x, y: top - 0.06, z });
}

/** A pointed-arch opening, drawn flat: from the sill `h0` up to the springing, then to a point. */
const arched = (w: number, h: number, depth: number): THREE.BufferGeometry =>
  cut([[-w / 2, 0], [w / 2, 0], [w / 2, h * 0.62], [w * 0.3, h * 0.86], [0, h], [-w * 0.3, h * 0.86], [-w / 2, h * 0.62]], depth);

// ---------------------------------------------------------------- the flooded cell block

/** One barred cell front standing out of the black water, facing into the court. */
function cell(b: Builder, x: number, y: number, z: number, yaw: number, h: number, lit: boolean): void {
  const put = stand(b, x, y, z, yaw, 1, { ground: WATER, fade: 6 });
  const foot = WATER - 1.4 - y;
  put('concrete', new THREE.BoxGeometry(3.3, h - foot, 1.5), STONE_DEEP, 0, (h + foot) / 2, -0.4);
  for (const s of [-1.55, 1.55]) {
    put('concrete', new THREE.BoxGeometry(0.46, h - foot, 0.5), STONE, s, (h + foot) / 2, 0.45);
    put('plain', new THREE.ConeGeometry(0.24, 1.2, 4), INK, s, h + 0.85, 0.3);
  }
  put('concrete', new THREE.BoxGeometry(3.7, 0.4, 2), STONE, 0, h + 0.1, -0.25);
  put('plain', new THREE.BoxGeometry(3.76, 0.14, 2.06), BRONZE, 0, h - 0.18, -0.25);
  for (let floor = 0.2; floor + 3 < h; floor += 3.1) {
    put('plain', arched(2.2, 2.7, 0.06), INK, 0, floor, 0.38);
    if (lit) put('glow', new THREE.OctahedronGeometry(0.11).scale(1, 0.6, 0.4), JADE, -0.2, floor + 1.5, 0.45), put('glow', new THREE.OctahedronGeometry(0.11).scale(1, 0.6, 0.4), JADE, 0.2, floor + 1.5, 0.45);
    for (let k = -2; k <= 2; k++) put('plain', new THREE.BoxGeometry(0.09, 2.5 - Math.abs(k) * 0.24, 0.09), BRONZE, k * 0.42, floor + (2.5 - Math.abs(k) * 0.24) / 2, 0.52);
    put('plain', new THREE.BoxGeometry(2.2, 0.1, 0.12), BRONZE_DARK, 0, floor + 1.05, 0.55);
    put('concrete', new THREE.BoxGeometry(2.6, 0.2, 0.34), STONE, 0, floor - 0.08, 0.5);
  }
}

/** A sheet of falling water: the same sliding tongues as the lava, in jade. */
function fall(b: Builder, x: number, y: number, z: number, yaw: number, top: number, w: number): void {
  const put = stand(b, x, y, z, yaw), low = WATER - y;
  const sheet = (hw: number, color: number, fwd: number): void => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute([-hw, low, fwd + 0.35, hw, low, fwd + 0.35, hw, top, fwd, -hw, low, fwd + 0.35, hw, top, fwd, -hw, top, fwd], 3));
    put('lava', g, color);
  };
  sheet(w / 2, 0x0e5a48, 0);
  sheet(w / 5, 0x2aa878, 0.04);
  put('glow', new THREE.TorusGeometry(w * 0.55, 0.07, 3, 16), 0x6ac8a0, 0, low + 0.06, 0.35, Math.PI / 2);
}

/** The great sluice wheel between two pylons, pouring. It is what she sees first. */
function sluice(b: Builder, c: Court): void {
  const p = polar(c, 0, c.r + 6.2), y = c.y, R = 4.4, hub = 4.3;
  const put = stand(b, p.x, y, p.z, p.in, 1, { ground: WATER, fade: 9 });
  // The dam it turns in front of.
  put('concrete', new THREE.BoxGeometry(11, 12, 1.6), STONE_DARK, 0, 1.5, -1.7);
  put('concrete', new THREE.BoxGeometry(12, 0.6, 2.2), STONE, 0, 7.7, -1.6);
  put('plain', new THREE.BoxGeometry(12.1, 0.18, 2.3), BRONZE, 0, 7.3, -1.6);
  for (let i = -6; i <= 6; i++) put('plain', new THREE.ConeGeometry(0.18, i % 2 ? 0.8 : 1.3, 4), INK, i * 0.9, 8.4 + (i % 2 ? 0 : 0.25), -1.6);
  // Pylons and lintel.
  for (const s of [-1, 1]) {
    put('concrete', new THREE.BoxGeometry(1.6, 14, 2), STONE, s * 6, 3, -0.6);
    for (const h of [1.2, 6, 9.7]) put('plain', new THREE.BoxGeometry(1.74, 0.2, 2.14), BRONZE, s * 6, h, -0.6);
    put('concrete', new THREE.ConeGeometry(1.3, 2.6, 4), STONE_DEEP, s * 6, 11.3, -0.6, 0, Math.PI / 4);
    put('glow', new THREE.OctahedronGeometry(0.34).scale(0.8, 1.7, 0.8), GREEN.outer, s * 6, 13, -0.6);
    put('plain', arched(0.8, 2.2, 0.08), INK, s * 6, 2.6, 0.42);
  }
  // Rims, spokes, paddles, hub.
  for (const z of [-0.35, 0.35]) {
    put('plain', new THREE.TorusGeometry(R, 0.2, 5, 40), BRONZE, 0, hub, z);
    put('plain', new THREE.TorusGeometry(R * 0.62, 0.11, 4, 32), BRONZE_DARK, 0, hub, z);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * TAU;
      put('plain', new THREE.BoxGeometry(0.24, R - 0.5, 0.14), BRONZE_DARK, -Math.sin(a) * (R / 2), hub + Math.cos(a) * (R / 2), z, 0, 0, a);
    }
  }
  for (let i = 0; i < 20; i++) {
    const a = (i / 20) * TAU;
    put('planks', new THREE.BoxGeometry(0.2, 0.95, 1.05), WOOD, -Math.sin(a) * (R + 0.35), hub + Math.cos(a) * (R + 0.35), 0, 0, 0, a + 0.3);
    put('plain', new THREE.OctahedronGeometry(0.13), GOLD, -Math.sin(a) * R, hub + Math.cos(a) * R, 0.58);
  }
  put('plain', new THREE.CylinderGeometry(1, 1.1, 1.1, 16), BRONZE, 0, hub, 0.1, Math.PI / 2);
  put('plain', new THREE.TorusGeometry(0.95, 0.09, 4, 24), GOLD, 0, hub, 0.68);
  // The jailer's mark on the hub: a great key.
  put('plain', new THREE.TorusGeometry(0.28, 0.08, 4, 14), GOLD, 0, hub + 0.34, 0.74);
  put('plain', new THREE.BoxGeometry(0.14, 0.85, 0.1), GOLD, 0, hub - 0.3, 0.74);
  for (const d of [-0.62, -0.38]) put('plain', new THREE.BoxGeometry(0.3, 0.12, 0.1), GOLD, 0.18, hub + d, 0.74);

  const at = (side: number, fwd: number): { x: number; z: number } => ({ x: p.x + Math.cos(p.in) * side + Math.sin(p.in) * fwd, z: p.z - Math.sin(p.in) * side + Math.cos(p.in) * fwd });
  for (const [side, w, top] of [[0, 3.2, 7], [-4.5, 1.1, 6], [4.5, 1.1, 6]] as const) {
    const q = at(side, -0.85);
    fall(b, q.x, y, q.z, p.in, top, w);
  }
  // Water chains: links run out of the lintel into the river.
  for (const side of [-5.1, 5.1]) {
    const q = at(side, 0.7), r = at(side * 1.25, 1.6);
    links(b, [q.x, y + 9.6, q.z], [r.x, WATER, r.z], -0.2, 0.3, BRONZE);
  }
  const lamp = at(0, 3);
  addLamp(lamp.x, y + 3, lamp.z, GREEN.lamp, 11, 0.9);
}

/** A bronze claw rising out of the water and hanging a cage from its crook. */
function gibbet(b: Builder, c: Court, a: number, r: number, drop: number): void {
  const p = polar(c, a, r), q = polar(c, a, r - 1.7), y = c.y;
  stack(b, p.x, y - 0.3, p.z, 0.6, y - 0.3 - WATER + 1.4, STONE_DEEP, BRONZE);
  taper(b, 'plain', BRONZE_DARK, [[p.x, y - 0.4, p.z], [p.x, y + 5, p.z], [(p.x + q.x) / 2, y + 7.4, (p.z + q.z) / 2], [q.x, y + 6.9, q.z]], 0.28, 0.07, 10, 5);
  chain(b, [q.x, y + 6.9, q.z], [q.x, y + drop, q.z], 0, BRONZE, 0.26);
  cage(b, q.x, y + drop, q.z, 0.95);
}

function cellBlock(b: Builder): void {
  const k = court('gaoler'), y = k.y, door = Math.PI;
  // The floor: a barred water gutter round the ring, a great drain in the middle, chains of bronze between.
  // He is verdigris and black iron, so the floor under him is warm bronze and gold, lit by fire.
  hoop(b, 0x7a4a2c, k, 2.5, 8.35, 0.006);
  for (let i = 0; i < 16; i += 2) band(b, 0x8e5c2e, k, 2.5, 8.35, (i / 16) * TAU, ((i + 1) / 16) * TAU, 0.009);
  for (const a of [-2.35, -0.8, 0.8, 2.35]) { const p = polar(k, a, 6.5); addLamp(p.x, y + 3, p.z, 0xffa040, 9, 0.45); }
  band(b, 0x0c4a3a, k, 8.5, 9.7, 0, TAU, 0.012, 'glow');
  for (const r of [8.35, 9.7]) hoop(b, BRONZE, k, r, r + 0.16, 0.022);
  for (let i = 0; i < 96; i++) stroke(b, BRONZE_DARK, k, (i / 96) * TAU, 8.45, (i / 96) * TAU, 9.75, 0.13, 0.13, 0.026);
  hoop(b, STONE_DARK, k, 10.05, 10.9, 0.012);
  meander(b, BRONZE, 0, TAU * 10, 0.6, (u, v) => on(k, u / 10, 10.15 + v, y + 0.02));
  band(b, 0x08302a, k, 0, 2.5, 0, TAU, 0.012, 'glow');
  for (const [r, w] of [[2.5, 0.28], [1.75, 0.08], [0.9, 0.08]] as const) hoop(b, GOLD, k, r, r + w, 0.03);
  for (let i = -5; i <= 5; i++) {
    const s = i * 0.45, half = Math.sqrt(2.5 * 2.5 - s * s);
    stroke(b, BRONZE_DARK, k, Math.atan2(s, half), 2.5, Math.PI - Math.atan2(s, half), 2.5, 0.13, 0.13, 0.026);
  }
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU + TAU / 16;
    for (let j = 0; j < 7; j++) {
      const r = 3.1 + j * 0.74, w = j % 2 ? 0.07 : 0.2;
      for (const s of [-1, 1]) stroke(b, BRONZE_DARK, k, a + (s * w) / r, r, a + (s * w) / (r + 0.8), r + 0.8, 0.09, 0.09, 0.024);
    }
    // Wave scrolls between the chains.
    for (let j = 0; j < 9; j++) {
      const u = a + 0.13 + j * 0.062;
      stroke(b, STONE_DARK, k, u, 6.1, u + 0.05, 6.55, 0.16, 0.12, 0.014);
      stroke(b, STONE_DARK, k, u + 0.05, 6.55, u + 0.075, 6.25, 0.12, 0.02, 0.014);
    }
  }
  hoop(b, GOLD, k, 5.6, 5.72, 0.02);
  hoop(b, GOLD, k, 7, 7.12, 0.02);

  // Low mooring posts and slack chain just off the edge.
  let last: V | null = null;
  for (let i = -13; i <= 13; i++) {
    const a = i * 0.205, p = polar(k, a, k.r + 0.75);
    if (Math.abs(a) > door - 0.45 || outside(p.x, p.z) < 0.5) { last = null; continue; }
    const at = b;
    at.cyl('concrete', STONE, 0.17, 0.22, 2.2, 6, { x: p.x, y: y - 0.25, z: p.z, ground: WATER, fade: 2 });
    at.ball('plain', BRONZE, 0.19, 0, { x: p.x, y: y + 0.92, z: p.z });
    if (last) taper(b, 'plain', BRONZE_DARK, [last, [(last[0] + p.x) / 2, y + 0.4, (last[2] + p.z) / 2], [p.x, y + 0.75, p.z]], 0.06, 0.06, 4, 4);
    last = [p.x, y + 0.75, p.z];
  }
  // Cells in a crescent, taller towards the back, leaving the sluice its place.
  for (let i = 0; i < 6; i++) for (const s of [-1, 1]) {
    const a = s * (0.72 + i * 0.29), p = polar(k, a, k.r + 5.6);
    if (outside(p.x, p.z) < 3.5) continue;
    cell(b, p.x, y, p.z, p.in, i < 2 ? 7.2 - i * 0.6 : i < 4 ? 4.2 : 2.6, (i + (s > 0 ? 1 : 0)) % 3 === 0);
  }
  sluice(b, k);
  for (const [a, drop] of [[-1.05, 5.2], [1.05, 4.4], [-1.75, 4], [1.75, 4.8]] as const) gibbet(b, k, a, k.r + 5.2, drop);
  for (const a of [-0.55, 0.55, -2.25, 2.25]) {
    const p = polar(k, a, k.r + 2.2);
    stack(b, p.x, y - 0.1, p.z, 0.65, y - 0.1 - WATER + 1.4, STONE_DEEP, BRONZE);
    bowl(b, p.x, y - 0.1, p.z, 1, EMBER);
  }
}

// ---------------------------------------------------------------- the forge

/** The cold furnace: a stepped basalt kiln with a toothed black mouth and an eye over it. */
function furnace(b: Builder, c: Court): void {
  const p = polar(c, 0, c.r + 6.5), y = c.y;
  const put = stand(b, p.x, y, p.z, p.in, 1, { ground: y - 1, fade: 6 });
  put('concrete', new THREE.BoxGeometry(10, 18, 4), BASALT_DEEP, 0, -9, -0.4);
  put('concrete', cut([[-5, 0], [5, 0], [4.2, 5.6], [3, 7.6], [1.6, 8.6], [1.3, 13], [-1.3, 13], [-1.6, 8.6], [-3, 7.6], [-4.2, 5.6]], 3.6), BASALT, 0, 0, -0.4);
  for (const [w, h] of [[9.3, 3], [8.1, 6], [2.9, 10.4], [2.8, 12.7]] as const) put('plain', new THREE.BoxGeometry(w, 0.24, 3.8), BRONZE, 0, h, -0.4);
  put('concrete', new THREE.CylinderGeometry(1.9, 1.5, 0.8, 8), OBSIDIAN, 0, 13.3, -0.4);
  for (const s of [-1, 1]) put('plain', limb([[s * 1.5, 13.4, -0.4], [s * 2.8, 14.2, -0.4], [s * 3.1, 15.6, -0.3], [s * 2.4, 17, 0]], [0.45, 0.32, 0.18, 0]), BONE);
  // The mouth: a gold lip, black inside, teeth top and bottom, and the last of the embers.
  put('plain', arched(5.6, 5.4, 0.3), BRONZE, 0, 0, 1.42);
  put('plain', arched(4.8, 4.8, 0.36), INK, 0, 0, 1.46);
  for (let i = -3; i <= 3; i++) {
    put('plain', new THREE.ConeGeometry(0.22, 0.9 - Math.abs(i) * 0.08, 4), GOLD, i * 0.62, 4.45 - Math.abs(i) * 0.42, 1.68, Math.PI);
    put('plain', new THREE.ConeGeometry(0.22, 0.7, 4), BRONZE, i * 0.62, 0.45, 1.68);
  }
  for (let i = 0; i < 9; i++) put('glow', new THREE.OctahedronGeometry(0.12 + (i % 3) * 0.05).scale(1.3, 0.6, 0.6), i % 2 ? 0x8a2408 : 0xc8500c, -1.7 + i * 0.42, 0.18 + (i % 3) * 0.1, 1.68);
  // One open eye, lashed with rays.
  put('plain', cut([[-1.1, 0], [-0.55, 0.5], [0, 0.66], [0.55, 0.5], [1.1, 0], [0.55, -0.5], [0, -0.66], [-0.55, -0.5]], 0.2), GOLD, 0, 6.7, 1.5);
  put('plain', new THREE.CylinderGeometry(0.42, 0.42, 0.1, 16), INK, 0, 6.7, 1.64, Math.PI / 2);
  put('glow', new THREE.OctahedronGeometry(0.2).scale(0.8, 1.3, 0.5), 0xff8a1a, 0, 6.7, 1.7);
  for (let i = -3; i <= 3; i++) put('plain', new THREE.ConeGeometry(0.12, 0.75, 4), BRONZE, -Math.sin(i * 0.36) * 1.35, 6.7 + Math.cos(i * 0.36) * 1.15, 1.45, 0, 0, i * 0.36);
  // Buttresses with their own chimneys.
  for (const s of [-1, 1]) {
    put('concrete', new THREE.CylinderGeometry(0.75, 1.05, 27, 6), BASALT_LIT, s * 5.3, -4.5, 0);
    put('plain', new THREE.CylinderGeometry(0.92, 0.92, 0.3, 6), GOLD, s * 5.3, 9, 0);
    put('plain', new THREE.ConeGeometry(0.8, 2, 6), OBSIDIAN, s * 5.3, 10.1, 0);
  }
}

/** The giant anvil, horn outward, a hammer as tall as her resting on it. */
function anvil(b: Builder, x: number, y: number, z: number, yaw: number): void {
  stack(b, x, y + 0.2, z, 2.3, 16, BASALT, BRONZE);
  const put = stand(b, x, y + 0.2, z, yaw, 1.25, { ground: y - 0.2, fade: 2 });
  put('concrete', cut([[-1.5, 0], [1.5, 0], [1.3, 0.35], [0.75, 0.6], [0.65, 1.25], [1.5, 1.65], [1.6, 2.25], [-1.7, 2.25], [-1.7, 1.75], [-0.7, 1.35], [-0.75, 0.6], [-1.3, 0.35]], 1.4), OBSIDIAN, 0, 0, 0);
  put('plain', new THREE.BoxGeometry(3.4, 0.14, 1.5), GOLD, -0.05, 2.3, 0);
  put('plain', new THREE.BoxGeometry(1.7, 0.12, 1.46), BRONZE, 0, 0.36, 0);
  put('concrete', new THREE.ConeGeometry(0.6, 1.9, 10), OBSIDIAN, -2.55, 1.98, 0, 0, 0, Math.PI / 2);
  put('plain', new THREE.TorusGeometry(0.56, 0.09, 4, 14), GOLD, -1.68, 1.98, 0, 0, Math.PI / 2);
  put('plain', new THREE.OctahedronGeometry(0.34).scale(1, 1.3, 0.3), GOLD, 0, 0.98, 0.72);
  put('plain', limb([[2.9, 0, 0.7], [1.35, 3.2, 0.2]], [0.13, 0.13]), WOOD);
  put('concrete', new THREE.BoxGeometry(1.7, 0.95, 0.95), IRON, 1.22, 3.45, 0.18, 0, 0, 0.45);
  for (const s of [-1, 1]) put('plain', new THREE.BoxGeometry(0.16, 1.05, 1.05), BRONZE, 1.22 + s * 0.6, 3.45 + s * 0.29, 0.18, 0, 0, 0.45);
}

/** A great pair of bellows, nozzle turned to the fire. `s` is the side of the furnace it stands on. */
function bellows(b: Builder, x: number, y: number, z: number, yaw: number, s: number): void {
  stack(b, x, y - 0.1, z, 2, 16, BASALT_DEEP, BRONZE_DARK);
  const put = stand(b, x, y - 0.1, z, yaw, 1, { ground: y - 0.3, fade: 2 });
  const board = (): THREE.BufferGeometry => cut([[0, -0.2], [1, -0.85], [2.6, -1.35], [3.3, -0.9], [3.3, 0.9], [2.6, 1.35], [1, 0.85], [0, 0.2]], 0.22).rotateX(Math.PI / 2).translate(-1.6, 0, 0).scale(s, 1, 1);
  // Lower board flat, upper raised, the leather folded between.
  put('planks', board(), WOOD, 0, 0.55, 0);
  for (let i = 1; i <= 4; i++) put('earth', board().scale(i % 2 ? 0.9 : 1, 1, i % 2 ? 0.88 : 1), i % 2 ? 0x5a1a1c : LEATHER, 0, 0.55 + i * 0.3, 0, 0, 0, s * i * 0.045);
  put('planks', board(), WOOD, 0, 2.05, 0, 0, 0, s * 0.24);
  put('plain', new THREE.BoxGeometry(2.4, 0.12, 0.3), BRONZE, s * 0.35, 2.22, 0, 0, 0, s * 0.24);
  put('plain', new THREE.CylinderGeometry(0.16, 0.4, 1.8, 8), BRONZE, -s * 2.4, 0.95, 0, 0, 0, s * Math.PI / 2);
  put('plain', limb([[s * 1.6, 2.6, 0], [s * 2.5, 3.5, 0], [s * 2.6, 4.6, 0]], [0.1, 0.09, 0.07]), BRONZE_DARK);
  put('plain', new THREE.TorusGeometry(0.34, 0.08, 4, 12), GOLD, s * 2.6, 4.9, 0);
}

function forge(b: Builder): void {
  const k = court('smith'), y = k.y, gap = 0.46;
  // The floor: dark riveted plate, iron seams out from a great toothed wheel with a hammer on it.
  hoop(b, 0x3a2438, k, 0, 3.6, 0.01);
  for (const [r, w, color] of [[3.6, 0.3, BRONZE], [6.6, 0.14, IRON], [9.6, 0.14, IRON], [10.7, 0.34, BRONZE_DARK]] as const) hoop(b, color, k, r, r + w, 0.018);
  for (let i = 0; i < 20; i++) band(b, IRON, k, 3.85, 4.4, (i / 20) * TAU, (i / 20) * TAU + 0.17, 0.018);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU + TAU / 16;
    stroke(b, IRON, k, a, 4.5, a, 10.7, 0.34, 0.34, 0.016);
    for (let r = 5; r < 10.6; r += 0.9) stroke(b, BRONZE, k, a, r, a, r + 0.14, 0.14, 0.14, 0.022);
    for (const r of [6.6, 9.6]) stroke(b, IRON, k, a, r, a + TAU / 8, r, 0.12, 0.12, 0.014);
  }
  hoop(b, BRONZE, k, 2.55, 2.75, 0.02);
  // The hammer: head across the far side, haft towards the door.
  stroke(b, IRON, k, -0.9, 1.6, 0.9, 1.6, 1.1, 1.1, 0.026);
  stroke(b, IRON, k, 0, 1.1, Math.PI, 2.3, 0.5, 0.4, 0.028);
  for (const s of [-1, 1]) stroke(b, GOLD, k, s * 0.55, 2.05, s * 1.2, 1.3, 0.16, 0.16, 0.032);
  stroke(b, GOLD, k, Math.PI, 1.7, Math.PI, 2.3, 0.56, 0.5, 0.032);

  // Molten runners in a stone trough just off the rim, banked up so they show over the kerb from across the floor.
  const span = Math.PI - gap;
  const bank = (color: number, r0: number, y0: number, r1: number, y1: number, surface: 'plain' | 'lava'): void => {
    for (let i = 0; i < 44; i++) {
      const u = -span + (2 * span * i) / 44, v = -span + (2 * span * (i + 1)) / 44;
      const p = on(k, u, r0, y + y0), q = on(k, v, r0, y + y0), s = on(k, v, r1, y + y1), t = on(k, u, r1, y + y1);
      tris(b, surface, color, [p, q, s, p, s, t]);
    }
  };
  bank(IRON, k.r + 0.45, -0.3, k.r + 0.55, 0.3, 'plain');
  bank(0xe85008, k.r + 0.55, 0.3, k.r + 1.3, 0.72, 'lava');
  bank(0xffb030, k.r + 0.8, 0.45, k.r + 1.02, 0.574, 'lava');
  band(b, BASALT_LIT, k, k.r + 1.3, k.r + 1.75, -span, span, 0.74);
  band(b, BRONZE, k, k.r + 1.34, k.r + 1.46, -span, span, 0.752);
  const seg = 40;
  for (let i = 0; i < seg; i++) {
    const u = -span + (2 * span * i) / seg, v = -span + (2 * span * (i + 1)) / seg, r = k.r + 1.75;
    const p = on(k, u, r, y + 0.74), q = on(k, v, r, y + 0.74), s = on(k, v, r - 0.5, y - 7), t = on(k, u, r - 0.5, y - 7);
    tris(b, 'concrete', BASALT_DEEP, [p, q, s, p, s, t]);
  }
  for (const a of [-2.2, -0.9, 0.9, 2.2]) { const p = polar(k, a, k.r + 1); addLamp(p.x, y + 0.9, p.z, EMBER.lamp, 7, 0.8); }

  furnace(b, k);
  const an = polar(k, 0.74, k.r + 5);
  anvil(b, an.x, y, an.z, an.in);
  for (const s of [-1, 1]) {
    const p = polar(k, s * -0.36, k.r + 4.4);
    if (s > 0) bellows(b, p.x, y, p.z, p.in, -1);
    const q = polar(k, s * 1.22, k.r + 4.8);
    bellows(b, q.x, y, q.z, q.in, s);
  }
  // Finished chain: a heap under a crane, the last length still hanging from its hook.
  const h = polar(k, -0.76, k.r + 4.6), hook = polar(k, -0.76, k.r + 2.6);
  stack(b, h.x, y, h.z, 1.7, 16, BASALT, BRONZE);
  taper(b, 'plain', OBSIDIAN, [[h.x, y, h.z], [h.x, y + 5.5, h.z], [(h.x + hook.x) / 2, y + 7.6, (h.z + hook.z) / 2], [hook.x, y + 6.6, hook.z]], 0.55, 0.14, 10, 5);
  links(b, [hook.x, y + 6.5, hook.z], [h.x + 0.7, y + 0.3, h.z + 0.5], 0.1, 0.34, BRONZE);
  for (let i = 0; i < 3; i++) for (let j = 0; j < 10 - i * 3; j++) {
    const a = (j / (10 - i * 3)) * TAU + i, r = 1.25 - i * 0.4;
    b.add('plain', new THREE.TorusGeometry(0.34, 0.11, 4, 8).scale(1.4, 1, 1), j % 3 ? BRONZE : GOLD, { x: h.x + Math.cos(a) * r, y: y + 0.14 + i * 0.3, z: h.z + Math.sin(a) * r, ry: -a + (j % 2 ? 1.2 : 0.3), rx: Math.PI / 2 + (j % 2 ? 0.4 : -0.1) });
  }
  // Posts with fire round the sides, chain swung between them.
  for (const s of [-1, 1]) {
    let last: V | null = null;
    for (const a of [1.7, 2.15, 2.55]) {
      const p = polar(k, s * a, k.r + 4.2), t = b;
      if (outside(p.x, p.z) < 2.5) continue;
      stack(t, p.x, y, p.z, 0.7, 16, BASALT, BRONZE);
      t.cyl('plain', OBSIDIAN, 0.22, 0.5, 2.6, 4, { x: p.x, y: y + 1.3, z: p.z, ground: y });
      cresset(t, p.x, y + 2.6, p.z, EMBER);
      if (last) links(t, last, [p.x, y + 2.5, p.z], 1, 0.24, BRONZE);
      last = [p.x, y + 2.5, p.z];
    }
  }
}

// ---------------------------------------------------------------- the hunting glade

/** A marble stag on its plinth, seen three-quarter; a broken one has lost an antler and a foreleg. */
function stag(b: Builder, x: number, y: number, z: number, yaw: number, s: number, broken: boolean): void {
  island(b, x, y - 0.2, z, 1.9, 15, GRASS, GLADE);
  const put = stand(b, x, y - 0.2, z, yaw, s, { ground: y, fade: 2.5 });
  put('concrete', new THREE.BoxGeometry(1.5, 0.9, 2.4), MARBLE_SHADE, 0, 0.45);
  put('plain', new THREE.BoxGeometry(1.6, 0.1, 2.5), GOLD, 0, 0.92);
  const at = (pts: V[], radii: number[], color = MARBLE, sides = 7): void => put('concrete', limb(pts, radii, sides), color);
  at([[0, 2.25, -0.8], [0, 2.2, -0.3], [0, 2.35, 0.35], [0, 2.5, 0.65]], [0.18, 0.38, 0.46, 0.24]);
  for (const sx of [-0.24, 0.24]) {
    at([[sx, 2.2, -0.65], [sx, 1.6, -0.9], [sx, 0.95, -0.72]], [0.2, 0.09, 0.07]);
    if (broken && sx > 0) { at([[sx, 2.2, 0.45], [sx, 1.75, 0.75]], [0.17, 0.1]); put('concrete', limb([[0.5, 1.02, 0.9], [0.55, 1.08, 1.45]], [0.09, 0.07], 5), MARBLE); }
    else at([[sx, 2.2, 0.45], [sx, 1.65, sx > 0 ? 0.85 : 0.55], [sx, sx > 0 ? 1.45 : 0.95, sx > 0 ? 0.65 : 0.6]], [0.18, 0.08, 0.06]);
  }
  at([[0, 2.45, 0.5], [0, 3.05, 0.82], [0, 3.5, 0.85]], [0.3, 0.17, 0.14]);
  at([[0, 3.6, 0.7], [0, 3.55, 1.05], [0, 3.34, 1.45]], [0.19, 0.15, 0.06]);
  at([[0, 2.42, -0.78], [0, 2.75, -1.05]], [0.1, 0], MARBLE);
  for (const sx of [-1, 1]) {
    put('plain', new THREE.OctahedronGeometry(0.045), INKY, sx * 0.14, 3.64, 1);
    at([[sx * 0.14, 3.68, 0.72], [sx * 0.42, 3.82, 0.62]], [0.07, 0], MARBLE_SHADE, 4);
    const gold = (pts: V[], r: number): void => put('plain', limb(pts, pts.map((_, i) => r * (1 - i / (pts.length - 0.7))), 5), GOLD);
    if (broken && sx < 0) { gold([[sx * 0.1, 3.72, 0.72], [sx * 0.3, 4.05, 0.62]], 0.08); continue; }
    gold([[sx * 0.1, 3.72, 0.72], [sx * 0.45, 4.2, 0.5], [sx * 0.9, 4.55, 0.45], [sx * 0.95, 5.1, 0.7]], 0.1);
    gold([[sx * 0.45, 4.2, 0.5], [sx * 0.4, 4.6, 0.8], [sx * 0.5, 4.95, 0.9]], 0.06);
    gold([[sx * 0.85, 4.52, 0.45], [sx * 1.3, 4.75, 0.35], [sx * 1.4, 5.15, 0.35]], 0.06);
    gold([[sx * 0.2, 3.88, 0.68], [sx * 0.2, 4.05, 1.05], [sx * 0.25, 4.35, 1.2]], 0.05);
  }
  // Gold in the cracks.
  for (const sx of [-1, 1]) put('plain', cut([[-0.3, 0.2], [-0.05, 0.05], [0.02, -0.25], [0.06, 0.03], [0.34, 0.1], [0.06, 0.1], [-0.02, 0.13]], 0.02), GOLD, sx * 0.44, 2.3, 0.15, 0, Math.PI / 2);
}

/** A gold arrow of `len` with its head at `tip`, pointing along `dir`. */
function arrow(b: Builder, tip: V, dir: V, len: number, r: number): void {
  const d = new THREE.Vector3(...dir).normalize(), q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d);
  const put = (g: THREE.BufferGeometry, color: number, back: number): void => { g.applyQuaternion(q); b.add('plain', g, color, { x: tip[0] - d.x * back, y: tip[1] - d.y * back, z: tip[2] - d.z * back }); };
  put(new THREE.CylinderGeometry(r, r, len, 5), GOLD, len / 2);
  put(new THREE.ConeGeometry(r * 3, r * 9, 4), GOLD, 0);
  for (const turn of [0, Math.PI / 2]) put(cut([[0, 0], [r * 4, -r * 5], [r * 4, -r * 12], [0, -r * 7], [-r * 4, -r * 12], [-r * 4, -r * 5]], r * 0.6).rotateY(turn), ROSE, len - r * 11);
}

/** A straw butt on a tripod, ringed, with gold arrows in it. */
function target(b: Builder, x: number, y: number, z: number, yaw: number, n: number): void {
  island(b, x, y - 0.3, z, 0.8, 10, GRASS, GLADE);
  const put = stand(b, x, y - 0.3, z, yaw, 1, { ground: y - 0.3, fade: 1 });
  for (const [sx, sz] of [[-0.7, 0.35], [0.7, 0.35], [0, -0.7]] as const) put('plain', limb([[sx, 0, sz], [0, 2.3, -0.12]], [0.07, 0.05], 5), WOOD);
  const face: [number, number, number][] = [[1, 0x8a2a5c, 0], [0.78, MARBLE, 0.02], [0.55, ROSE, 0.04], [0.33, MARBLE, 0.06], [0.14, GOLD, 0.08]];
  for (const [r, color, f] of face) put('concrete', new THREE.CylinderGeometry(r, r, 0.18, 20), color, 0, 1.55, f, Math.PI / 2);
  const s = Math.sin(yaw), c = Math.cos(yaw);
  for (let i = 0; i < 3; i++) {
    const a = i * 2.3 + n, r = 0.16 + i * 0.2, lx = Math.cos(a) * r, fwd = 0.1;
    arrow(b, [x + c * lx + s * fwd, y + 1.25 + Math.sin(a) * r, z - s * lx + c * fwd], [-s + Math.cos(a) * 0.2, -0.12 - i * 0.08, -c], 0.9, 0.024);
  }
}

/** The landmark: a crescent of gold as tall as a house, strung, with one arrow laid on the door. */
function greatBow(b: Builder, c: Court): void {
  const p = polar(c, 0, c.r + 6.5), y = c.y;
  island(b, p.x, y - 0.3, p.z, 4.2, 18, GRASS, GLADE);
  const put = stand(b, p.x, y - 0.3, p.z, p.in, 1, { ground: y - 0.3, fade: 3 });
  put('concrete', new THREE.CylinderGeometry(2.8, 3.1, 0.8, 8), MARBLE_SHADE, 0, 0.4);
  put('concrete', new THREE.CylinderGeometry(2, 2.3, 0.8, 8), MARBLE, 0, 1.2);
  put('plain', new THREE.CylinderGeometry(2.33, 2.33, 0.12, 8), GOLD, 0, 0.85);
  put('concrete', cut([[-1.2, 0], [1.2, 0], [0.6, 1.5], [-0.6, 1.5]], 1.2), MARBLE, 0, 1.6);
  // The crescent: horns up, the bow's belly on the plinth.
  const outer: [number, number][] = [], inner: [number, number][] = [];
  for (let i = 0; i <= 24; i++) {
    const a = -2.35 + (4.7 * i) / 24, k = i / 24;
    outer.push([Math.sin(a) * 4.6, -Math.cos(a) * 4.6]);
    inner.push([Math.sin(a) * (4.6 - 1.25 * Math.sin(k * Math.PI)), -Math.cos(a) * (4.6 - 1.25 * Math.sin(k * Math.PI)) + 0.02]);
  }
  put('plain', cut([...outer, ...inner.slice(1, -1).reverse()], 0.5), GOLD, 0, 7.6, 0);
  put('concrete', cut([...outer.map(([x, v]): [number, number] => [x * 1.09, v * 1.09]), ...outer.slice(1, -1).reverse()], 0.3), MARBLE, 0, 7.6, 0);
  const tipX = Math.sin(2.35) * 4.6, tipY = 7.6 - Math.cos(2.35) * 4.6, nock: V = [0, 7.6 + 0.6, -0.9];
  for (const s of [-1, 1]) {
    put('glow', limb([[s * tipX, tipY, 0], nock], [0.035, 0.035], 4), 0xc88a30);
    put('plain', new THREE.OctahedronGeometry(0.34).scale(0.8, 1.6, 0.8), GOLD, s * tipX, tipY + 0.25, 0);
  }
  const s = Math.sin(p.in), co = Math.cos(p.in);
  arrow(b, [p.x + s * 3.6, y - 0.3 + 7.5, p.z + co * 3.6], [s, -0.16, co], 4.8, 0.11);
  addLamp(p.x + s * 3, y + 4, p.z + co * 3, 0xffb050, 11, 0.9);
}

function glade(b: Builder): void {
  const k = court('huntress'), y = k.y, door = Math.PI;
  // The floor: a marble crescent and star inside a laurel ring, gold shafts pointing home.
  hoop(b, 0x2c6650, k, 0, k.r - 0.3, 0.006);
  hoop(b, 0x1c4a52, k, 0, 4.4, 0.008);
  for (const [r, w, color] of [[4.4, 0.22, GOLD], [3.5, 0.14, ROSE], [9.1, 0.14, GOLD], [10.6, 0.3, GOLD]] as const) hoop(b, color, k, r, r + w, 0.02);
  hoop(b, 0x1e4a56, k, 9.24, 10.6, 0.012);
  for (let i = 0; i < 40; i++) {
    const a = (i / 40) * TAU, t = i & 1 ? 0.03 : -0.03;
    stroke(b, 0x4a9a6a, k, a - t, 9.5, a, 9.9, 0, 0.36, 0.022);
    stroke(b, 0x4a9a6a, k, a, 9.9, a + t, 10.35, 0.36, 0, 0.022);
  }
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU, r = i % 2 ? 2.3 : 3.45;
    stroke(b, 0x8a2a5c, k, a, 0, a, r, 0.8, 0, 0.022 + (i % 2) * 0.002);
    stroke(b, GOLD, k, a, 0, a, r * 0.7, 0.3, 0, 0.028);
    // Shafts in the grass, heads towards the middle.
    const u = a + TAU / 16;
    stroke(b, GOLD, k, u, 5.4, u, 8.6, 0.1, 0.1, 0.02);
    stroke(b, GOLD, k, u, 4.8, u, 5.5, 0, 0.6, 0.022);
    for (const s of [-1, 1]) for (const d of [0, 0.35]) stroke(b, ROSE, k, u, 8 + d, u + s * 0.05, 8.45 + d, 0.14, 0.04, 0.022);
  }
  // The crescent: an outer circle less one set off towards the far side.
  const n = 40, pts: V[] = [];
  const horn = (i: number, inner: boolean): V => {
    const t = -2.4 + (4.8 * i) / n, r = inner ? 6.7 - 1.5 * Math.cos((t / 2.4) * (Math.PI / 2)) : 6.7;
    return on(k, t, r, y + 0.018);
  };
  for (let i = 0; i < n; i++) pts.push(horn(i, true), horn(i + 1, false), horn(i, false), horn(i, true), horn(i + 1, true), horn(i + 1, false));
  flat(b, 0x4a2a62, pts);

  // Arrows that missed, and grass, just off the edge.
  for (let i = 0; i < 70; i++) {
    const a = i * 0.0897 - 3.1, p = polar(k, a, k.r + 0.5 + (i % 4) * 0.22);
    if (Math.abs(a) > door - 0.5 || outside(p.x, p.z) < 0.3) continue;
    if (i % 7 === 3) arrow(b, [p.x, y - 0.1, p.z], [Math.sin(i), -1.6, Math.cos(i)], 1.3, 0.028);
    else tuft(b, p.x, y + 0.1, p.z, Math.sin(k.back + a), Math.cos(k.back + a), 0.4 + (i % 3) * 0.12);
  }
  // A ring of slender columns on their own spurs, laurel between the whole ones.
  let last: V | null = null;
  for (let i = -7; i <= 7; i++) {
    const a = i * 0.33, p = polar(k, a, k.r + 4.2);
    if (Math.abs(a) > door - 0.8 || outside(p.x, p.z) < 2.5 || i === 0 || Math.abs(i) === 2) { last = null; continue; }
    const broken = i % 4 === 3 || i === -5, h = broken ? 2.6 : 6.2;
    island(b, p.x, y - 0.1, p.z, 0.8, 14, GRASS, GLADE);
    column(b, p.x, y - 0.1, p.z, h, 0.27, { broken, yaw: p.in });
    const top: V = [p.x, y + h - 0.6, p.z];
    if (!broken && last) garland(b, last, top, 0.8);
    last = broken ? null : top;
  }
  greatBow(b, k);
  for (const s of [-1, 1]) {
    const p = polar(k, s * 0.66, k.r + 4.6);
    stag(b, p.x, y, p.z, p.in - s * 0.5, 1.2, s > 0);
    const q = polar(k, s * 0.38, k.r + 2);
    island(b, q.x, y - 0.3, q.z, 0.6, 9, GRASS, GLADE);
    bowl(b, q.x, y - 0.3, q.z, 0.9, { outer: 0xff5a9c, inner: 0xffd0a0, lamp: 0xff6aa8 });
  }
  for (const [i, a] of [-2.2, -1.25, 1.25, 1.95].entries()) {
    const p = polar(k, a, k.r + 2.6);
    if (outside(p.x, p.z) > 1.5) target(b, p.x, y, p.z, p.in, i);
  }
  for (const [a, r, s] of [[-1.75, 6.5, 1.5], [-1.15, 7.5, 1.35], [1.25, 7, 1.4], [2.1, 6.2, 1.2]] as const) {
    const p = polar(k, a, k.r + r);
    if (outside(p.x, p.z) < 4) continue;
    island(b, p.x, y - 0.6, p.z, 1.6 * s, 15, GRASS, GLADE);
    tree(b, p.x, y - 0.6, p.z, s, p.in + Math.PI / 2);
  }
}

// ---------------------------------------------------------------- the ways in, and the shrines on them

interface Way { id: SideId; fire: Fire; cloth: number; post: number; trim: number; sign: 'key' | 'hammer' | 'bow' }
const WAYS: readonly Way[] = [
  { id: 'gaoler', fire: GREEN, cloth: CRIMSON, post: STONE, trim: BRONZE, sign: 'key' },
  { id: 'smith', fire: EMBER, cloth: 0x5a1a80, post: OBSIDIAN, trim: GOLD, sign: 'hammer' },
  { id: 'huntress', fire: { outer: 0xff5a9c, inner: 0xffd0a0, lamp: 0xff6aa8 }, cloth: 0x8a1c5c, post: MARBLE, trim: GOLD, sign: 'bow' },
];

/** The owner's mark, in gold, on a banner or a hanging shield. */
function sign(put: ReturnType<typeof stand>, kind: Way['sign'], x: number, y: number, z: number, s: number): void {
  if (kind === 'key') {
    put('plain', new THREE.TorusGeometry(0.2 * s, 0.065 * s, 4, 12), GOLD, x, y + 0.34 * s, z);
    put('plain', new THREE.BoxGeometry(0.11 * s, 0.7 * s, 0.06), GOLD, x, y - 0.18 * s, z);
    for (const d of [-0.48, -0.28]) put('plain', new THREE.BoxGeometry(0.24 * s, 0.1 * s, 0.06), GOLD, x + 0.14 * s, y + d * s, z);
  } else if (kind === 'hammer') {
    put('plain', new THREE.BoxGeometry(0.72 * s, 0.34 * s, 0.07), GOLD, x, y + 0.24 * s, z);
    put('plain', new THREE.BoxGeometry(0.13 * s, 0.8 * s, 0.06), GOLD, x, y - 0.3 * s, z);
  } else {
    put('plain', cut([[-0.5, 0.45], [-0.36, -0.1], [0, -0.3], [0.36, -0.1], [0.5, 0.45], [0.26, 0.06], [0, -0.05], [-0.26, 0.06]].map(([px, py]): [number, number] => [px! * s, py! * s]), 0.06), GOLD, x, y, z);
    put('plain', new THREE.BoxGeometry(0.06 * s, 1 * s, 0.06), GOLD, x, y, z);
    put('plain', new THREE.ConeGeometry(0.12 * s, 0.24 * s, 4), GOLD, x, y + 0.6 * s, z);
  }
}

/** A small dish of fire on a post: what lights a way. */
function cresset(b: Builder, x: number, y: number, z: number, fire: Fire): void {
  b.cyl('plain', BRONZE, 0.4, 0.14, 0.32, 8, { x, y: y + 0.16, z });
  flame(b, x, y + 0.3, z, 0.8, fire.outer, fire.inner);
  addLamp(x, y + 1, z, fire.lamp, 4.5, 0.8);
}

/** The turn-off: two tall bannered posts with fire on them, the owner's shield slung between, and a lit way in. */
function mouth(level: Level, c: Chunks, w: Way): void {
  const s = sides[w.id], f = nodes[s.from];
  const len = Math.hypot(s.x - f.x, s.z - f.z), dx = (s.x - f.x) / len, dz = (s.z - f.z) / len;
  const land = layout.pieces.find((p) => p.ax === f.x && p.az === f.z && p.ax === p.bx && p.az === p.bz)!.r;
  const yaw = Math.atan2(-dx, -dz), y = s.h;
  const at = (along: number, side: number): { x: number; z: number } => ({ x: f.x + dx * along + dz * side, z: f.z + dz * along - dx * side });
  const d = land + 0.6;
  const tips: V[] = [];
  for (const k of [-1, 1]) {
    const p = at(d, k * 4.15), b = c.at(p.z), put = stand(b, p.x, y, p.z, yaw, 1, { ground: y - 2, fade: 4 });
    put('concrete', new THREE.BoxGeometry(1.1, 12, 1.1), w.post, 0, -5.2);
    put('concrete', new THREE.CylinderGeometry(0.3, 0.48, 5.4, 4), w.post, 0, 3.5, 0, 0, Math.PI / 4);
    for (const h of [0.9, 2.2, 6.1]) put('plain', new THREE.BoxGeometry(h > 5 ? 0.62 : 0.86, 0.16, h > 5 ? 0.62 : 0.86), w.trim, 0, h);
    bowl(b, p.x, y + 6.1, p.z, 1.05, w.fire);
    // The standard hangs outboard from a yard, facing the path.
    put('plain', new THREE.BoxGeometry(1.7, 0.1, 0.1), GOLD, -k * 0.85, 5.7, 0.3);
    put('earth', cut([[-0.66, 0], [0.66, 0], [0.62, -3.1], [0.3, -2.75], [0, -3.5], [-0.3, -2.75], [-0.62, -3.1]], 0.05), w.cloth, -k * 0.95, 5.66, 0.36);
    for (const e of [-0.55, 0.55]) put('plain', new THREE.BoxGeometry(0.08, 2.7, 0.08), GOLD, -k * 0.95 + e, 4.3, 0.4);
    sign(put, w.sign, -k * 0.95, 4.25, 0.42, 0.95);
    tips.push([p.x, y + 5.9, p.z]);
  }
  const mid = at(d, 0), b = c.at(mid.z);
  links(b, tips[0]!, tips[1]!, 0.25, 0.28, BRONZE);
  const put = stand(b, mid.x, y, mid.z, yaw);
  put('plain', new THREE.CylinderGeometry(0.72, 0.72, 0.14, 16), BRONZE_DARK, 0, 5.15, 0, Math.PI / 2);
  put('plain', new THREE.TorusGeometry(0.72, 0.09, 4, 20), GOLD, 0, 5.15, 0.06);
  sign(put, w.sign, 0, 5.1, 0.14, 1);
  // Gold chevrons pointing in, and low fires at intervals down the way.
  for (let u = d - 1.4; u < len - s.r - 0.6; u += 1.5) for (const k of [-1, 1]) {
    const tip = at(u + 0.55, 0), end = at(u, k * 0.8), back = at(u - 0.3, k * 0.8), neck = at(u + 0.2, 0);
    const v = (q: { x: number; z: number }): V => [q.x, level.height(q.x, q.z) + 0.02, q.z];
    flat(c.at(tip.z), w.trim, [v(tip), v(end), v(back), v(tip), v(back), v(neck)]);
  }
  for (let u = d + 4; u < len - s.r - 1; u += 4.5) for (const k of [-1, 1]) {
    const p = at(u, k * 4), t = c.at(p.z);
    if (outside(p.x, p.z) < 0.5) continue;
    t.cyl('concrete', w.post, 0.24, 0.34, 9, 6, { x: p.x, y: y - 3.9, z: p.z, ground: y - 3, fade: 4 });
    cresset(t, p.x, y + 0.6, p.z, w.fire);
  }
}

/** A niche behind a shrine, outside the way: a pointed stele between two little fires. */
function shrineBack(level: Level, c: Chunks, id: number, way: Way): void {
  const shrine = level.shrines.find((s) => s.id === id)!, s = sides[way.id], f = nodes[s.from];
  const len = Math.hypot(s.x - f.x, s.z - f.z), dx = (s.x - f.x) / len, dz = (s.z - f.z) / len;
  const along = (shrine.x - f.x) * dx + (shrine.z - f.z) * dz;
  const side = Math.sign((shrine.x - f.x) * dz - (shrine.z - f.z) * dx) || 1;
  const at = (u: number, v: number): { x: number; z: number } => ({ x: f.x + dx * u + dz * v * side, z: f.z + dz * u - dx * v * side });
  const y = s.h, yaw = Math.atan2(-dz * side, dx * side), mid = at(along, 4.3), b = c.at(mid.z);
  const put = stand(b, mid.x, y, mid.z, yaw, 1, { ground: y - 1.5, fade: 3 });
  put('concrete', new THREE.BoxGeometry(2.6, 10, 1.2), way.post, 0, -5.05);
  put('plain', new THREE.BoxGeometry(2.7, 0.14, 1.3), way.trim, 0, -0.02);
  put('concrete', arched(1.9, 3.4, 0.45), way.post, 0, 0, -0.1);
  put('plain', arched(1.3, 2.5, 0.1), INKY, 0, 0.25, 0.17);
  put('plain', new THREE.TorusGeometry(0.34, 0.07, 4, 16), GOLD, 0, 1.75, 0.26);
  put('plain', new THREE.ConeGeometry(0.14, 0.6, 4), GOLD, 0, 3.65, -0.1);
  for (const k of [-1, 1]) {
    const p = at(along + k * 1.9, 4.2), t = c.at(p.z);
    t.cyl('concrete', way.post, 0.24, 0.34, 9, 6, { x: p.x, y: y - 3.9, z: p.z, ground: y - 3, fade: 4 });
    cresset(t, p.x, y + 0.6, p.z, way.fire);
  }
  // A ring set in the floor marks the resting place.
  const t = c.at(shrine.z);
  t.add('plain', new THREE.RingGeometry(0.82, 0.98, 32).rotateX(-Math.PI / 2), way.trim, { x: shrine.x, y: y + 0.022, z: shrine.z });
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU;
    t.box('plain', way.trim, 0.1, 0.012, 0.34, { x: shrine.x + Math.sin(a) * 1.2, y: y + 0.016, z: shrine.z + Math.cos(a) * 1.2, ry: a });
  }
}

export function buildSides(level: Level, c: Chunks): void {
  cellBlock(c.side('gaoler'));
  forge(c.side('smith'));
  glade(c.side('huntress'));
  for (const w of WAYS) mouth(level, c, w);
  shrineBack(level, c, 4, WAYS[0]!);
  shrineBack(level, c, 5, WAYS[1]!);
}
