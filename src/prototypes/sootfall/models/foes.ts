/**
 * Bugs that moved into the crockery. A rig per kind builds the shape and poses it from the foe's
 * state; the wrapper here does everything every foe shares (flash, tints, shield, spawn, death, elite).
 */
import * as THREE from 'three';
import type { EliteMod, Foe, FoeId } from '../types';
import { build, matte, glow, PAL, rng, type FlashMaterial } from './kit';
import { samovarRig } from './samovar';
import { FOES } from '../sim/foes';
import {
  blob, box, clamp01, cone, flat, legs, limb, out, scuttle, smooth, step, tube,
  type Look, type Parts, type RigBuilder, type Tools, type V3,
} from './shapes';
import { garden } from './wild/garden';
import { gutter } from './wild/gutter';
import { mould } from './wild/mould';
import { sugar } from './wild/sugar';
import { town } from './wild/town';
import { web } from './wild/web';

export interface FoeModel {
  root: THREE.Group;
  update(foe: Foe, dt: number, time: number, calm: boolean): void;
  dispose(): void;
}

// ---------- Geometry cache ----------

const cache = new Map<string, THREE.BufferGeometry>();

function cached(key: string, make: () => THREE.BufferGeometry): THREE.BufferGeometry {
  let g = cache.get(key);
  if (!g) cache.set(key, (g = make()));
  return g;
}

/** Free the shared foe geometry (leaving the prototype). */
export function disposeFoes(): void {
  for (const g of cache.values()) g.dispose();
  cache.clear();
}

/** Back faces pushed out along welded normals, so flat-shaded parts don't split open. */
function inflate(source: THREE.BufferGeometry, by: number): THREE.BufferGeometry {
  const pos = source.getAttribute('position');
  const nor = source.getAttribute('normal');
  const keys: string[] = [];
  const sum = new Map<string, THREE.Vector3>();
  const n = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    const key = `${pos.getX(i).toFixed(3)},${pos.getY(i).toFixed(3)},${pos.getZ(i).toFixed(3)}`;
    keys.push(key);
    let v = sum.get(key);
    if (!v) sum.set(key, (v = new THREE.Vector3()));
    v.add(n.fromBufferAttribute(nor, i));
  }
  const out = new Float32Array(pos.count * 3);
  for (let i = 0; i < pos.count; i++) {
    n.copy(sum.get(keys[i]!)!).normalize().multiplyScalar(by);
    out.set([pos.getX(i) + n.x, pos.getY(i) + n.y, pos.getZ(i) + n.z], i * 3);
  }
  return new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(out, 3));
}

// ---------- Rigs ----------

const ashlouse: RigBuilder = (body, t) => {
  const shell = t.group(body);
  shell.add(t.lit('louse-shell', () => {
    const rings: THREE.BufferGeometry[] = [];
    const widths = [0.29, 0.39, 0.43, 0.38, 0.27];
    widths.forEach((w, i) => {
      const z = -0.34 + i * 0.155;
      rings.push(blob([0, 0.17, z], [w, w * 0.8, 0.125], i % 2 ? PAL.ash : PAL.snow, 1, 0, 0.3));
    });
    rings.push(blob([0, 0.19, 0.38], [0.2, 0.16, 0.15], PAL.slate));
    for (const s of [1, -1]) rings.push(limb([s * 0.08, 0.3, 0.46], [s * 0.26, 0.42, 0.6], 0.035, 0.02, PAL.ash));
    return rings;
  }));
  const eyes = t.lamp('louse-eyes', () => [-1, 1].map((s) => blob([s * 0.12, 0.28, 0.5], [0.1, 0.095, 0.08], PAL.flame, 0, 0, 0)));
  shell.add(eyes);
  const l = t.lit('louse-legs-l', () => legs(1, [-0.27, -0.09, 0.09, 0.27], [0.28, 0.16, 0], [0.45, 0.16, 0], [0.5, 0, 0], 0.05, PAL.ash), false);
  const r = t.lit('louse-legs-r', () => legs(-1, [-0.27, -0.09, 0.09, 0.27], [0.28, 0.16, 0], [0.45, 0.16, 0], [0.5, 0, 0], 0.05, PAL.ash), false);
  body.add(l, r);
  const ball = t.group(body, [0, 0.33, 0]);
  ball.add(t.lit('louse-ball', () => {
    const g: THREE.BufferGeometry[] = [blob([0, 0, 0], [0.3, 0.33, 0.33], PAL.slate, 1)];
    // Armour bands round the roll axis.
    [-0.2, 0, 0.2].forEach((x, i) => g.push(tube([x, 0, 0], 0.36 - Math.abs(x) * 0.3, 0.36 - Math.abs(x) * 0.3, 0.13, i === 1 ? PAL.china : PAL.snow, [0, 0, Math.PI / 2], 9)));
    return g;
  }));
  body.scale.setScalar(1.1);
  return {
    height: 0.55, radius: 0.52,
    pose(p) {
      step(l, r, p, 0.08);
      const hop = p.state === 'attack' ? Math.sin(Math.PI * p.k) : 0;
      const curled = p.state === 'attack' && p.k > 0.08 && p.k < 0.85;
      ball.visible = curled;
      shell.visible = l.visible = r.visible = !curled;
      ball.position.y = 0.34 + hop * 0.55;
      ball.rotation.x = p.k * Math.PI * 4;
      shell.position.set(0, hop * 0.5 + Math.abs(Math.sin(p.walk)) * 0.03 * p.gait, -p.wind * 0.16);
      shell.rotation.set(-p.wind * 0.45 + (p.state === 'recover' ? p.hit * 0.25 : 0), 0, Math.sin(p.walk * 0.5) * 0.08 * p.gait);
      shell.scale.set(1 + p.wind * 0.12, 1 - p.wind * 0.1 + Math.sin(p.time * 3) * 0.02, 1 - p.wind * 0.12 + p.hit * 0.1);
      eyes.scale.setScalar(1);
    },
  };
};

const thimbler: RigBuilder = (body, t) => {
  const torso = t.group(body);
  torso.add(t.lit('thimbler-body', () => [
    blob([0, 0.45, -0.28], [0.34, 0.36, 0.42], PAL.moss, 1),
    box([0, 0.79, -0.3], [0.05, 0.06, 0.55], PAL.woodDark),
    blob([0.02, 0.56, 0.08], [0.22, 0.22, 0.22], PAL.leaf),
  ]));
  // Head leans out past the thimble so the snout and eyes always show.
  const head = t.group(torso, [0.2, 0.86, 0.1]);
  head.add(t.lit('thimbler-head', () => [
    blob([0.04, 0.06, 0.02], [0.2, 0.2, 0.2], PAL.leaf, 1),
    limb([0.08, 0.06, 0.16], [0.26, 0.04, 0.45], 0.09, 0.065, PAL.leaf, 5),
    limb([0.26, 0.04, 0.45], [0.34, -0.14, 0.68], 0.065, 0.055, PAL.straw, 5),
    limb([0.17, 0.06, 0.32], [0.45, 0.28, 0.34], 0.03, 0.025, PAL.straw),
    blob([0.45, 0.29, 0.34], [0.06, 0.06, 0.06], PAL.straw),
    limb([-0.04, 0.2, 0.1], [-0.16, 0.42, 0.18], 0.03, 0.025, PAL.straw),
    blob([-0.16, 0.43, 0.18], [0.06, 0.06, 0.06], PAL.straw),
  ]));
  head.add(t.lamp('thimbler-eyes', () => [
    blob([0.17, 0.17, 0.15], [0.085, 0.085, 0.07], PAL.flame, 0, 0, 0),
    blob([-0.04, 0.16, 0.19], [0.085, 0.085, 0.07], PAL.flame, 0, 0, 0),
  ]));
  const shield = t.group(body, [-0.1, 0.44, 0.42]);
  shield.add(t.lit('thimbler-thimble', () => {
    const g = [
      tube([0, 0, 0], 0.27, 0.37, 0.7, PAL.snow, [0, 0, 0], 9),
      tube([0, -0.36, 0], 0.42, 0.42, 0.1, PAL.china, [0, 0, 0], 9),
      tube([0, 0.4, 0], 0.17, 0.27, 0.1, PAL.snow, [0, 0, 0], 9),
    ];
    for (let row = 0; row < 3; row++) for (let i = -2; i <= 2; i++) {
      const a = i * 0.45 + (row % 2) * 0.22;
      const rad = 0.335 - (row - 1) * 0.02;
      g.push(box([Math.sin(a) * rad, row * 0.16 - 0.1, Math.cos(a) * rad], [0.07, 0.07, 0.05], PAL.iron, [0, a, 0]));
    }
    for (const s of [1, -1]) g.push(limb([s * 0.28, -0.05, -0.22], [s * 0.36, 0.02, 0.1], 0.06, 0.07, PAL.straw));
    return g;
  }));
  const feet = t.lit('thimbler-legs', () => [1, -1].flatMap((s) => legs(s as 1 | -1, [-0.42, -0.08], [0.22, 0.34, 0], [0.45, 0.34, 0], [0.48, 0, 0], 0.055, PAL.straw)), false);
  body.add(feet);
  return {
    height: 1.1, radius: 0.55,
    pose(p) {
      scuttle(feet, p);
      const bob = Math.abs(Math.sin(p.walk)) * 0.04 * p.gait;
      torso.position.set(0, bob, -p.wind * 0.12 + p.hit * 0.18);
      torso.rotation.set(p.hit * 0.2 - p.wind * 0.12, 0, Math.sin(p.walk) * 0.06 * p.gait);
      shield.position.set(-0.1, 0.44 + bob + p.wind * 0.1, 0.42 - p.wind * 0.3 + p.hit * 0.55);
      shield.rotation.set(-p.wind * 0.4 + p.hit * 0.3, p.wind * 0.35, p.state === 'stagger' ? 0.5 : 0);
      head.rotation.set(-p.wind * 0.3 + Math.sin(p.time * 2) * 0.05, Math.sin(p.time * 1.3) * 0.2 * (1 - p.wind), 0);
    },
  };
};

const dustmoth: RigBuilder = (body, t) => {
  const fly = t.group(body, [0, 1.3, 0]);
  fly.add(t.lit('moth-body', () => {
    const g = [
      blob([0, -0.08, -0.2], [0.24, 0.23, 0.34], PAL.paper, 1, 0.14),
      blob([0, -0.04, -0.34], [0.2, 0.18, 0.1], PAL.plum, 1),
      blob([0, 0.04, 0.08], [0.3, 0.28, 0.24], PAL.snow, 1, 0.2),
      blob([0, 0.12, 0.29], [0.19, 0.18, 0.17], PAL.paper, 1, 0.1),
    ];
    for (const s of [1, -1]) {
      // Feathered antennae: a stalk with a broad comb.
      g.push(limb([s * 0.08, 0.25, 0.34], [s * 0.3, 0.58, 0.46], 0.03, 0.02, PAL.straw));
      for (let i = 0; i < 4; i++) {
        const u = 0.35 + i * 0.21;
        g.push(box([s * (0.08 + 0.22 * u), 0.25 + 0.33 * u, 0.34 + 0.12 * u], [0.22 - i * 0.03, 0.04, 0.06], PAL.straw, [0, 0, -s * 0.6]));
      }
      g.push(limb([s * 0.12, -0.16, 0.08], [s * 0.2, -0.42, 0.14], 0.035, 0.02, PAL.slate));
      g.push(limb([s * 0.1, -0.2, -0.14], [s * 0.18, -0.44, -0.12], 0.035, 0.02, PAL.slate));
    }
    return g;
  }));
  const eyes = t.lamp('moth-eyes', () => [-1, 1].map((s) => blob([s * 0.11, 0.18, 0.43], [0.08, 0.085, 0.065], PAL.flame, 0, 0, 0)));
  fly.add(eyes);
  const cheeks = t.group(fly, [0, 0.04, 0.38]);
  cheeks.add(t.lit('moth-cheeks', () => [-1, 1].map((s) => blob([s * 0.13, 0, 0], [0.11, 0.1, 0.1], PAL.rose, 1)), false));
  const wing = (s: 1 | -1) => {
    const hinge = t.group(fly, [s * 0.16, 0.1, 0]);
    hinge.add(t.lit(`moth-wing-${s}`, () => {
      // Ragged outline fanned from the hinge, then a smaller bright patch and eye spot.
      const rim: [number, number][] = [[0.1, 0.34], [0.62, 0.56], [0.98, 0.42], [0.82, 0.2], [0.92, 0.02], [0.62, -0.06], [0.72, -0.36], [0.46, -0.34], [0.36, -0.54], [0.08, -0.26]];
      const fan = (scale: number, ox: number, oz: number, y: number, colour: number, list: [number, number][]) => {
        const pts: V3[] = [];
        for (let i = 0; i + 1 < list.length; i++) {
          const a = list[i]!, b = list[i + 1]!;
          pts.push([s * ox, y, oz], [s * (ox + a[0] * scale), y, oz + a[1] * scale], [s * (ox + b[0] * scale), y, oz + b[1] * scale]);
        }
        return flat(pts, colour);
      };
      return [
        fan(1, 0, 0, 0, PAL.ash, rim),
        fan(0.55, 0.06, 0.03, 0.012, PAL.plum, rim),
        fan(0.14, 0.62, 0.24, 0.024, PAL.wax, [[1, 0], [0, 1], [-1, 0], [0, -1], [1, 0]]),
      ];
    }, false));
    return hinge;
  };
  const wl = wing(1), wr = wing(-1);
  return {
    height: 1.9, radius: 0.6,
    pose(p) {
      const flap = Math.sin(p.time * (p.state === 'windup' ? 7 : 13) + p.foe.uid);
      const a = 0.25 + flap * (p.calm ? 0.3 : 0.55);
      wl.rotation.set(0, 0, a + p.wind * 0.45 - p.hit * 0.5);
      wr.rotation.set(0, 0, -wl.rotation.z);
      const down = p.state === 'stagger' || p.foe.stunned > 0 ? 0.45 : 0;
      fly.position.set(0, 1.3 - down + Math.sin(p.time * 2.4 + p.foe.uid) * 0.12 - flap * 0.04, -p.wind * 0.25 + p.hit * 0.2);
      fly.rotation.set(-p.wind * 0.4 + p.hit * 0.45 + p.gait * 0.15, 0, 0);
      const puff = p.move === 'spit' || p.state === 'windup' ? p.wind : 0;
      cheeks.visible = puff > 0.05;
      cheeks.scale.setScalar(0.4 + puff * 1.1);
    },
  };
};

const matchmite: RigBuilder = (body, t) => {
  const tick = t.group(body);
  tick.add(t.lit('mite-body', () => [
    blob([0, 0.34, -0.1], [0.22, 0.17, 0.25], PAL.plum, 1),
    blob([0, 0.33, 0.18], [0.14, 0.12, 0.13], PAL.rose),
    limb([0.06, 0.29, 0.26], [0.04, 0.2, 0.4], 0.035, 0.015, PAL.rose),
    limb([-0.06, 0.29, 0.26], [-0.04, 0.2, 0.4], 0.035, 0.015, PAL.rose),
  ]));
  tick.add(t.lamp('mite-eyes', () => [-1, 1].map((s) => blob([s * 0.09, 0.42, 0.28], [0.06, 0.06, 0.05], PAL.flame, 0, 0, 0))));
  const match = t.group(tick, [0, 0.42, -0.14]);
  match.add(t.lit('mite-stick', () => [
    box([0, 0.3, 0], [0.11, 0.8, 0.11], PAL.wax),
    box([0, 0.14, 0], [0.2, 0.07, 0.17], PAL.rose),
  ]));
  const tip = t.group(match, [0, 0.76, 0]);
  const headMesh = t.lamp('mite-head', () => [blob([0, 0, 0], [0.15, 0.2, 0.15], PAL.coal, 1, 0.08, 0.3)]);
  tip.add(headMesh);
  const flame = t.lamp('mite-flame', () => [
    cone([0, 0.27, 0], 0.13, 0.36, PAL.ember, [0, 0, 0], 5),
    cone([0.09, 0.18, 0.03], 0.07, 0.22, PAL.flame, [0, 0, -0.45]),
    cone([-0.08, 0.17, -0.02], 0.07, 0.2, PAL.ember, [0, 0, 0.5]),
    cone([0, 0.2, 0.1], 0.07, 0.24, PAL.flame, [0.2, 0, 0]),
  ]);
  tip.add(flame);
  const spread = [-0.22, -0.06, 0.1, 0.24];
  const feet = t.lit('mite-legs', () => [1, -1].flatMap((s) => legs(s as 1 | -1, spread, [0.12, 0.32, 0], [0.42, 0.56, 0], [0.55, 0, 0], 0.036, PAL.rose)), false);
  body.add(feet);
  return {
    height: 1.35, radius: 0.55,
    pose(p) {
      scuttle(feet, p);
      const fusing = p.move === 'fuse' && (p.state === 'windup' || p.state === 'attack');
      const f = fusing ? (p.state === 'attack' ? 1 : p.k) : p.state === 'windup' ? p.k * 0.4 : 0;
      const shake = p.calm ? 0 : Math.sin(p.time * 38) * f * 0.05;
      tick.position.set(shake, Math.abs(Math.sin(p.walk)) * 0.05 * p.gait - f * 0.08, 0);
      tick.rotation.set(-p.wind * 0.15, 0, 0);
      // The stick is balanced, not glued: it lags and sways.
      match.rotation.set(-0.25 + Math.sin(p.walk * 0.5) * 0.12 * p.gait + p.hit * 0.8, 0, Math.sin(p.walk * 0.5 + 1) * 0.18 * p.gait + Math.sin(p.time * 2) * 0.05);
      tip.scale.setScalar(1 + f * 0.75 + (p.calm ? 0 : Math.sin(p.time * 22) * f * 0.08));
      headMesh.material.color.setRGB(1 + f * 1.2, 1 + f * 2.2, 1 + f);
      flame.visible = f > 0.05;
      flame.scale.set(0.5 + f * 0.6, f * (p.calm ? 1 : 1 + Math.sin(p.time * 31) * 0.2), 0.5 + f * 0.6);
    },
  };
};

const crockback: RigBuilder = (body, t) => {
  const crock = t.group(body, [0, 0.62, -0.26]);
  crock.add(t.lit('crock-pot', () => {
    // Built upright (mouth down), then tipped so the mouth faces forward over the crab.
    const g = [
      tube([0, 0.08, 0], 0.33, 0.54, 0.82, PAL.copper, [0, 0, 0], 9),
      tube([0, 0.5, 0], 0.35, 0.35, 0.06, PAL.rust, [0, 0, 0], 9),
      tube([0, -0.34, 0], 0.55, 0.55, 0.05, PAL.woodDark, [0, 0, 0], 9),
    ];
    for (let i = 0; i < 11; i++) {
      if (i === 2 || i === 3) continue; // the chip
      const a = (i / 11) * Math.PI * 2;
      g.push(box([Math.sin(a) * 0.55, -0.34, Math.cos(a) * 0.55], [0.34, 0.2, 0.11], PAL.copper, [0, a, 0]));
    }
    g.push(limb([0, 0.45, 0], [0.08, 0.86, -0.06], 0.045, 0.035, PAL.straw));
    g.push(limb([0.05, 0.68, -0.04], [-0.24, 0.93, 0.02], 0.033, 0.022, PAL.straw));
    g.push(limb([0.08, 0.86, -0.06], [0.28, 1.02, -0.16], 0.03, 0.02, PAL.straw));
    g.push(flat([[-0.24, 0.93, 0.02], [-0.46, 0.92, 0.1], [-0.36, 1.07, 0.02]], PAL.leaf));
    return g.map((x) => x.scale(0.92, 0.92, 0.92).rotateX(-0.75));
  }));
  const crab = t.group(body, [0, 0, 0.2]);
  crab.add(t.lit('crock-crab', () => {
    const g = [
      blob([0, 0.3, 0.06], [0.34, 0.2, 0.3], PAL.rose, 1),
      limb([0.12, 0.4, 0.26], [0.17, 0.66, 0.4], 0.05, 0.04, PAL.rose),
      limb([-0.12, 0.4, 0.26], [-0.17, 0.66, 0.4], 0.05, 0.04, PAL.rose),
    ];
    for (const s of [1, -1]) {
      const big = s > 0 ? 1.25 : 0.95;
      g.push(limb([s * 0.26, 0.28, 0.12], [s * 0.5, 0.26, 0.36], 0.08, 0.09, PAL.rose));
      g.push(blob([s * 0.52, 0.28, 0.5], [0.16 * big, 0.14 * big, 0.2 * big], PAL.coal, 1));
      g.push(cone([s * 0.47, 0.35, 0.5 + 0.23 * big], 0.08 * big, 0.26 * big, PAL.paper, [Math.PI / 2, 0, 0]));
      g.push(cone([s * 0.59, 0.21, 0.5 + 0.2 * big], 0.06 * big, 0.2 * big, PAL.paper, [Math.PI / 2, 0, 0]));
    }
    return g;
  }));
  crab.add(t.lamp('crock-eyes', () => [-1, 1].map((s) => blob([s * 0.17, 0.7, 0.42], [0.095, 0.095, 0.085], PAL.flame, 0, 0, 0))));
  const l = t.lit('crock-legs-l', () => legs(1, [-0.3, -0.04], [0.25, 0.3, 0], [0.62, 0.38, 0], [0.74, 0, 0], 0.06, PAL.rose), false);
  const r = t.lit('crock-legs-r', () => legs(-1, [-0.3, -0.04], [0.25, 0.3, 0], [0.62, 0.38, 0], [0.74, 0, 0], 0.06, PAL.rose), false);
  body.add(l, r);
  return {
    height: 1.4, radius: 0.75,
    pose(p) {
      step(l, r, p, 0.09);
      const charge = p.move === 'charge';
      const tuck = charge ? (p.state === 'windup' ? out(p.k * 2) : p.state === 'attack' ? 1 : p.state === 'recover' ? 1 - smooth(p.k * 2 - 0.6) : 0) : 0;
      const slide = charge && p.state === 'attack';
      crab.position.set(0, -tuck * 0.06, 0.24 - tuck * 0.1 + (charge ? 0 : p.hit * 0.35 - p.wind * 0.2));
      crab.scale.setScalar(1 - tuck * 0.15);
      crab.rotation.x = charge ? 0 : -p.wind * 0.3;
      l.visible = r.visible = !slide;
      const rattle = p.calm ? 0 : charge && p.state === 'windup' ? Math.sin(p.time * 30) * 0.12 * p.k : 0;
      crock.position.set(0, 0.62 + tuck * 0.06 + Math.abs(Math.sin(p.walk)) * 0.04 * p.gait, -0.26);
      crock.rotation.set(slide ? 0.16 : -tuck * 0.3 + p.wind * 0.1, 0, rattle + Math.sin(p.walk) * 0.09 * p.gait);
    },
  };
};

const tallowgrub: RigBuilder = (body, t) => {
  const front = t.group(body);
  const drip = (x: number, y: number, z: number, h: number) => [
    cone([x, y - h / 2, z], 0.055, h, PAL.wax, [Math.PI, 0, 0]), blob([x, y - h, z], [0.05, 0.05, 0.05], PAL.wax),
  ];
  front.add(t.lit('grub-front', () => [
    blob([0, 0.3, 0.02], [0.36, 0.31, 0.27], PAL.wax, 1, 0.06),
    blob([0, 0.33, 0.33], [0.3, 0.28, 0.23], PAL.paper, 1, 0.05),
    blob([0, 0.35, 0.57], [0.21, 0.2, 0.17], PAL.straw, 1),
    ...drip(0.3, 0.44, 0.08, 0.3), ...drip(-0.32, 0.4, -0.04, 0.24), ...drip(0.22, 0.46, 0.38, 0.2),
    limb([0.07, 0.26, 0.7], [0.04, 0.16, 0.8], 0.035, 0.02, PAL.wood),
    limb([-0.07, 0.26, 0.7], [-0.04, 0.16, 0.8], 0.035, 0.02, PAL.wood),
    ...[-1, 1].flatMap((s) => [0.02, 0.3].map((z) => blob([s * 0.28, 0.06, z], [0.09, 0.07, 0.09], PAL.straw))),
  ]));
  front.add(t.lamp('grub-eyes', () => [-1, 1].map((s) => blob([s * 0.11, 0.48, 0.68], [0.08, 0.08, 0.06], PAL.flame, 0, 0, 0))));
  const tail = t.group(body, [0, 0.28, -0.12]);
  tail.add(t.lit('grub-tail', () => [
    blob([0, 0.03, -0.18], [0.31, 0.28, 0.25], PAL.paper, 1, 0.06),
    blob([0, 0.14, -0.42], [0.23, 0.23, 0.2], PAL.wax, 1, 0.05),
    tube([0, 0.34, -0.52], 0.13, 0.17, 0.26, PAL.wax, [-0.3, 0, 0], 7),
    limb([0, 0.46, -0.56], [0.02, 0.62, -0.58], 0.035, 0.03, PAL.soot),
    ...drip(0.2, 0.2, -0.45, 0.24), ...drip(-0.15, 0.4, -0.55, 0.2), ...drip(0.29, 0.12, -0.16, 0.2),
  ]));
  const flame = t.group(tail, [0.02, 0.62, -0.58]);
  flame.add(t.lamp('grub-flame', () => [
    cone([0, 0.18, 0], 0.11, 0.3, PAL.ember, [0, 0, 0], 5),
    blob([0, 0.06, 0], [0.11, 0.11, 0.11], PAL.ember, 0, 0, 0),
    cone([0, 0.14, 0.05], 0.06, 0.2, PAL.flame, [0.15, 0, 0]),
  ]));
  return {
    height: 1.0, radius: 0.6,
    pose(p) {
      const inch = Math.sin(p.walk) * p.gait;
      const ward = p.move === 'ward' ? (p.state === 'windup' ? smooth(p.k) : p.state === 'attack' ? 1 : p.state === 'recover' ? 1 - smooth(p.k) : 0) : 0;
      front.scale.set(1, 1 - inch * 0.08 + Math.sin(p.time * 2.2) * 0.025, 1 + inch * 0.12);
      front.position.set(0, ward * 0.02, -p.wind * 0.1 + p.hit * (p.move === 'ward' ? 0 : 0.3));
      front.rotation.x = p.move === 'ward' ? ward * 0.15 : -p.wind * 0.35;
      tail.position.set(0, 0.28 + ward * 0.24, -0.12 - inch * 0.06);
      tail.rotation.set(0.1 + ward * 1.3 + Math.sin(p.walk + 1.5) * 0.12 * p.gait, 0, Math.sin(p.time * 1.7) * 0.06);
      // Stays upright whatever the tail does.
      flame.rotation.x = -tail.rotation.x;
      const f = 1 + ward * 1.3 + (p.calm ? 0 : Math.sin(p.time * 17 + p.foe.uid) * 0.1);
      flame.scale.set(f, f * (1 + Math.sin(p.time * 9) * 0.08), f);
    },
  };
};

const bobbin: RigBuilder = (body, t) => {
  const thorax = t.group(body);
  thorax.add(t.lit('bobbin-body', () => [
    blob([0, 0.6, 0.22], [0.24, 0.2, 0.27], PAL.slate, 1),
    limb([0.1, 0.58, 0.42], [0.09, 0.36, 0.56], 0.06, 0.02, PAL.wax),
    limb([-0.1, 0.58, 0.42], [-0.09, 0.36, 0.56], 0.06, 0.02, PAL.wax),
  ]));
  thorax.add(t.lamp('bobbin-eyes', () => [
    ...[-1, 1].map((s) => blob([s * 0.085, 0.71, 0.45], [0.075, 0.075, 0.055], PAL.flame, 0, 0, 0)),
    ...[-1, 1].map((s) => blob([s * 0.2, 0.69, 0.37], [0.045, 0.045, 0.04], PAL.ember, 0, 0, 0)),
  ]));
  // Reel axis points up and back, so the camera sees the top flange and the thread.
  const reel = t.group(body, [0, 0.66, -0.04]);
  reel.add(t.lit('bobbin-reel', () => {
    const g = [
      tube([0, 0.07, 0], 0.43, 0.43, 0.1, PAL.straw, [0, 0, 0], 10),
      tube([0, 0.36, 0], 0.3, 0.3, 0.5, PAL.rose, [0, 0, 0], 10),
      tube([0, 0.65, 0], 0.43, 0.43, 0.1, PAL.straw, [0, 0, 0], 10),
      tube([0, 0.71, 0], 0.11, 0.11, 0.03, PAL.woodDark, [0, 0, 0], 8),
    ];
    for (const y of [0.22, 0.36, 0.5]) g.push(tube([0, y, 0], 0.33, 0.33, 0.05, PAL.plum, [0.08, 0, 0.05], 10));
    g.push(limb([0.3, 0.4, 0], [0.55, 0.1, -0.1], 0.025, 0.025, PAL.rose, 3));
    return g.map((x) => x.rotateX(-0.85));
  }));
  const zs = [-0.12, 0.02, 0.16, 0.28];
  const side = (s: 1 | -1) => zs.flatMap((z, i) => {
    const fan = (i - 1.5) * 0.3;
    const knee: V3 = [s * 0.62, 1.0, z + fan * 0.6];
    return [
      limb([s * 0.14, 0.56, z], knee, 0.04, 0.045, PAL.ash),
      limb(knee, [s * 0.88, 0, z + fan * 1.5], 0.045, 0.02, PAL.ash),
      blob(knee, [0.06, 0.06, 0.06], PAL.rose),
    ];
  });
  const l = t.lit('bobbin-legs-l', () => side(1), false);
  const r = t.lit('bobbin-legs-r', () => side(-1), false);
  body.add(l, r);
  return {
    height: 1.3, radius: 0.85,
    pose(p) {
      step(l, r, p, 0.1);
      const call = p.move === 'call';
      const bounce = call && (p.state === 'windup' || p.state === 'attack') && !p.calm ? Math.abs(Math.sin(p.time * 16)) * 0.14 : 0;
      const bob = Math.sin(p.time * 2.6) * 0.025 + Math.abs(Math.sin(p.walk)) * 0.04 * p.gait - (call ? 0 : p.wind * 0.16);
      thorax.position.set(0, bob + bounce, call ? 0 : p.hit * 0.2);
      thorax.rotation.x = call ? -p.wind * 0.6 : p.wind * 0.2 - p.hit * 0.15;
      reel.position.set(0, 0.66 + bob + bounce, -0.04);
      // 'snare': the reel winds back then whips over the head.
      reel.rotation.set(call ? 0 : -p.wind * 0.5 + p.hit * 1.2, 0, Math.sin(p.walk) * 0.07 * p.gait + (call ? Math.sin(p.time * 12) * p.wind * 0.2 : 0));
      l.scale.y = r.scale.y = 1 - (call ? 0 : p.wind * 0.15) + bounce * 0.3;
    },
  };
};

const staghorn: RigBuilder = (body, t) => {
  const hulk = t.group(body, [0, 0.8, -0.25]);
  hulk.add(t.lit('stag-body', () => [
    blob([-0.27, 0.14, -0.36], [0.42, 0.52, 0.7], PAL.rust, 1, 0, 0.45),
    blob([0.27, 0.14, -0.36], [0.42, 0.52, 0.7], PAL.rust, 1, 0, 0.45),
    box([0, 0.62, -0.38], [0.07, 0.06, 0.9], PAL.woodDark),
    blob([0, 0.12, 0.34], [0.6, 0.46, 0.38], PAL.wood, 1),
    blob([0, -0.16, -0.1], [0.5, 0.28, 0.6], PAL.woodDark),
    limb([-0.46, 0.1, 0.42], [-0.82, -0.2, 0.72], 0.12, 0.1, PAL.wood, 5),
    blob([-0.84, -0.22, 0.76], [0.16, 0.15, 0.17], PAL.copper),
  ]));
  const head = t.group(hulk, [0, 0, 0.68]);
  head.add(t.lit('stag-head', () => {
    const g = [blob([0, 0.02, 0.06], [0.36, 0.27, 0.27], PAL.copper, 1)];
    for (const s of [1, -1]) {
      const a: V3 = [s * 0.2, -0.1, 0.22], b: V3 = [s * 0.55, -0.18, 0.58], c: V3 = [s * 0.46, -0.16, 0.94], d: V3 = [s * 0.14, -0.12, 1.12];
      g.push(limb(a, b, 0.11, 0.1, PAL.paper, 5), limb(b, c, 0.1, 0.085, PAL.paper, 5), limb(c, d, 0.085, 0.025, PAL.paper, 5));
      g.push(limb(b, [s * 0.22, -0.14, 0.7], 0.075, 0.02, PAL.paper), limb(c, [s * 0.68, -0.14, 1.04], 0.07, 0.02, PAL.paper));
      g.push(limb([s * 0.2, 0.2, 0.14], [s * 0.5, 0.44, 0.2], 0.035, 0.03, PAL.wood), blob([s * 0.52, 0.45, 0.2], [0.09, 0.07, 0.07], PAL.wood));
    }
    return g;
  }));
  head.add(t.lamp('stag-eyes', () => [-1, 1].map((s) => blob([s * 0.17, 0.2, 0.27], [0.1, 0.085, 0.075], PAL.flame, 0, 0, 0))));
  const arm = t.group(hulk, [0.66, 0.34, 0.34]);
  arm.add(t.lit('stag-arm', () => {
    const g = [
      limb([0, 0, 0], [0.32, -0.02, 0.08], 0.14, 0.12, PAL.wood, 5),
      limb([0.32, -0.02, 0.08], [0.36, 0.1, 0.34], 0.12, 0.11, PAL.wood, 5),
      blob([0.36, 0.11, 0.36], [0.16, 0.15, 0.16], PAL.copper),
      // Bread knife: handle, guard, long blade standing up, saw teeth, round nose.
      box([0.36, 0.16, 0.38], [0.13, 0.42, 0.15], PAL.woodDark, [0.35, 0, 0]),
      box([0.36, 0.4, 0.47], [0.15, 0.07, 0.36], PAL.brass, [0.35, 0, 0]),
    ];
    const blade = [box([0, 0.55, 0], [0.06, 1.05, 0.27], PAL.china), tube([0, 1.07, 0], 0.135, 0.135, 0.06, PAL.china, [0, 0, Math.PI / 2], 8)];
    for (let i = 0; i < 7; i++) blade.push(cone([0, 0.14 + i * 0.14, 0.17], 0.065, 0.11, PAL.tin, [Math.PI / 2, 0, 0]));
    for (const b of blade) g.push(b.scale(1.2, 1.15, 1.35).rotateZ(-0.3).rotateX(0.35).translate(0.38, 0.42, 0.48));
    return g;
  }));
  const legSet = t.lit('stag-legs', () => [1, -1].flatMap((s) => legs(s as 1 | -1, [-0.82, -0.36, 0.12], [0.34, 0.6, 0], [0.92, 0.66, 0], [1.05, 0, 0], 0.095, PAL.wood)), false);
  body.add(legSet);
  return {
    height: 1.75, radius: 1.15, flip: Math.PI * 0.85,
    pose(p) {
      const pound = p.move === 'pound';
      const sway = Math.sin(p.walk) * p.gait;
      legSet.rotation.set(0, sway * 0.09, 0);
      const splay = p.move === 'pound' ? p.hit : 0;
      legSet.scale.set(1 + splay * 0.2, 1 - splay * 0.35, 1 + splay * 0.12);
      legSet.position.set(0, Math.abs(Math.cos(p.walk)) * 0.05 * p.gait, 0);
      // 'pound' rears the whole beetle up then drops it; other moves twist into the swing.
      const rear = pound ? p.wind : 0;
      hulk.position.set(0, 0.8 + rear * 0.45 - (pound ? p.hit * 0.48 : 0) + Math.abs(sway) * 0.06, -0.25 - rear * 0.15 + p.hit * 0.3);
      hulk.rotation.set(-rear * 0.7 + (pound ? p.hit * 0.25 : p.hit * 0.12 - p.wind * 0.12), pound ? 0 : p.wind * 0.35 - p.hit * 0.4, sway * 0.07);
      head.rotation.set((pound ? p.hit * 0.3 - rear * 0.2 : p.wind * 0.15) + Math.sin(p.time * 1.8) * 0.04, Math.sin(p.time * 1.1) * 0.08 * (1 - p.wind), 0);
      if (pound) arm.rotation.set(-0.3 - p.wind * 0.6 + p.hit * 1.6, 0.15, -0.3 - p.wind * 0.1 + p.hit * 0.3);
      // 'cleave': knife cocked high behind, then swept down and across the front.
      else arm.rotation.set(-0.3 - p.wind * 0.8 + p.hit * 1.75, 0.15 + p.wind * 0.35 - p.hit * 1.3, -0.3 - p.wind * 0.1 + p.hit * 0.3);
    },
  };
};

/** Every creature's rig and debris colours. */
export const LOOKS: Record<FoeId, Look> = {
  ashlouse: { rig: ashlouse, shell: [PAL.slate, PAL.ash] }, thimbler: { rig: thimbler, shell: [PAL.tin, PAL.woodDark] },
  dustmoth: { rig: dustmoth, shell: [PAL.ash, PAL.paper] }, matchmite: { rig: matchmite, shell: [PAL.rust, PAL.soot] },
  crockback: { rig: crockback, shell: [PAL.rust, PAL.china] }, tallowgrub: { rig: tallowgrub, shell: [PAL.wax, PAL.straw] },
  bobbin: { rig: bobbin, shell: [PAL.wood, PAL.plum] }, staghorn: { rig: staghorn, shell: [PAL.woodDark, PAL.iron] },
  samovar: { rig: samovarRig, shell: [PAL.brass, PAL.brassDark] },
  ...town, ...garden, ...mould, ...gutter, ...sugar, ...web,
};

// ---------- Shared wrapper ----------

const ELITE_COLOUR: Record<EliteMod, number> = { swift: 0x5fd0c4, thorned: 0xe0707e, ashen: 0xf2ecee, bulky: 0xe0a94a, sparking: 0xffd27a };

/** The mod's mark, sat on top of the foe. Sized for a radius of 1. */
function crest(mod: EliteMod): THREE.BufferGeometry[] {
  const c = ELITE_COLOUR[mod];
  switch (mod) {
    case 'swift': return [-1, 0, 1].map((i) => cone([i * 0.45, 0.1, -0.55], 0.16, 0.95, c, [-1.15, i * 0.35, 0]));
    case 'thorned': return [-2, -1, 0, 1, 2].map((i) => cone([i * 0.36, 0.2 - Math.abs(i) * 0.1, -0.1 - (i % 2) * 0.3], 0.15, 0.7, c, [(i % 2) * 0.6 - 0.3, 0, -i * 0.45]));
    case 'ashen': return [[0, 0.14, 0, 0.27], [0.4, 0, 0.1, 0.18], [-0.38, 0.02, -0.18, 0.2], [0.05, 0.02, -0.45, 0.16]].map(([x, y, z, r]) => blob([x!, y!, z!], [r!, r! * 0.6, r!], c, 0, 0.2));
    case 'bulky': return [box([0, 0.08, -0.1], [1.05, 0.2, 0.28], c), box([-0.55, 0.16, -0.1], [0.28, 0.4, 0.4], c), box([0.55, 0.16, -0.1], [0.28, 0.4, 0.4], c)];
    case 'sparking': return [-1, 0, 1].map((i) => cone([i * 0.36, i ? 0.22 : 0.42, -0.15], 0.19, i ? 0.6 : 0.95, c, [-0.2, 0, -i * 0.35]));
  }
}

export function createFoe(id: FoeId, elite: EliteMod | null): FoeModel {
  const root = new THREE.Group();
  const pivot = new THREE.Group();
  const body = new THREE.Group();
  root.add(pivot);
  pivot.add(body);

  const material = matte({ smooth: true, side: THREE.DoubleSide });
  const materials: THREE.Material[] = [material];
  const lamps: THREE.MeshBasicMaterial[] = [];
  let outline: THREE.MeshBasicMaterial | null = null;
  if (elite) {
    outline = new THREE.MeshBasicMaterial({ color: ELITE_COLOUR[elite], side: THREE.BackSide });
    materials.push(outline);
  }

  const tools: Tools = {
    lit(key, parts, trace = true) {
      const geometry = cached(key, () => build(parts(), material).geometry);
      const mesh = new THREE.Mesh(geometry, material);
      if (outline && trace) mesh.add(new THREE.Mesh(cached(`${key}:hull`, () => inflate(geometry, 0.05)), outline));
      return mesh;
    },
    lamp(key, parts) {
      const m = glow();
      m.side = THREE.DoubleSide;
      materials.push(m);
      lamps.push(m);
      return new THREE.Mesh(cached(key, () => build(parts(), m).geometry), m);
    },
    group(parent, at = [0, 0, 0]) {
      const g = new THREE.Group();
      g.position.set(...at);
      parent.add(g);
      return g;
    },
  };

  const boss = !!FOES[id].boss;
  const rig = LOOKS[id].rig(body, tools);
  const scale = elite ? 1.45 : 1;
  root.scale.setScalar(scale);

  let mark: THREE.Mesh | null = null;
  if (elite) {
    const m = glow();
    materials.push(m);
    mark = new THREE.Mesh(cached(`crest-${elite}`, () => build(crest(elite), m).geometry), m);
    mark.position.y = rig.height - 0.05;
    mark.scale.setScalar(Math.min(rig.radius * 0.8, 0.8));
    body.add(mark);
  }

  // Extras that are only drawn while they apply.
  const extra = (key: string, parts: Parts, options: Parameters<typeof glow>[0] = {}) => {
    const m = glow(options);
    materials.push(m);
    const mesh = new THREE.Mesh(cached(key, () => build(parts(), m).geometry), m);
    mesh.visible = false;
    root.add(mesh);
    return mesh;
  };
  const ward = extra('shield', () => [blob([0, 0, 0], [1, 1, 1], PAL.wax, 1, 0.05, 0.6)], { transparent: true, opacity: 0.3 });
  ward.material.depthWrite = false;
  const stars = extra('stars', () => [0, 1, 2].map((i) => blob([Math.sin(i * 2.09) * 0.32, 0, Math.cos(i * 2.09) * 0.32], [0.09, 0.09, 0.09], PAL.flame, 0, 0, 0)));
  // What a common bug hangs by when it goes up out of reach; those that always do it bring their own.
  const thread = extra('thread', () => [box([0, 5, 0], [0.05, 10, 0.05], PAL.ash)]);
  const mound = extra('mound', () => {
    const rand = rng(7);
    const g: THREE.BufferGeometry[] = [];
    for (let i = 0; i < 11; i++) {
      const a = (i / 11) * Math.PI * 2;
      const d = 0.75 + rand() * 0.45;
      const s = 0.14 + rand() * 0.16;
      g.push(blob([Math.sin(a) * d, s * 0.35, Math.cos(a) * d], [s, s * 0.7, s], rand() > 0.5 ? PAL.ash : PAL.slate));
    }
    return g;
  });

  let walk = id.length * 1.7;
  let gait = 0;

  return {
    root,
    update(foe, dt, time, calm) {
      const state = foe.state;
      const k = clamp01(foe.time / (foe.span > 0 ? foe.span : 0.4));
      const speed = Math.hypot(foe.vel.x, foe.vel.z);
      const walking = state === 'chase' || state === 'idle';
      const want = walking && foe.stunned <= 0 ? clamp01(speed / 1.2) : 0;
      gait += (want - gait) * (1 - Math.exp(-dt / 0.08));
      walk += dt * (4 + Math.min(speed, 6) * 3.5) * (gait > 0.02 ? 1 : 0);

      let wind = 0, hit = 0;
      if (state === 'windup') wind = out(k * 1.25);
      else if (state === 'attack') { hit = out(k * 4); wind = 1 - hit; }
      else if (state === 'recover') hit = 1 - smooth(k);

      root.position.set(foe.at.x, 0, foe.at.z);
      root.rotation.y = foe.facing;
      rig.pose({ foe, state, move: foe.move, k, wind, hit, time, walk, gait, calm });

      const half = rig.height / 2;
      pivot.position.set(0, half, 0);
      pivot.rotation.set(0, 0, 0);
      pivot.quaternion.identity();
      pivot.scale.setScalar(1);
      body.position.set(0, -half, 0);

      // Leaps and spins that a move draws for itself.
      if (state === 'windup' || state === 'attack') {
        pivot.position.y += foe.mem.y ?? 0;
        if (!calm) pivot.rotation.y = foe.mem.yaw ?? 0;
      }

      thread.visible = !!foe.mem.away && (foe.mem.y ?? 0) > 0.2 && state === 'attack';
      thread.position.y = (foe.mem.y ?? 0) + rig.height * 0.8;

      let dark = 1;
      mound.visible = state === 'spawn';
      if (state === 'spawn') {
        // Scrabble up out of the ash, overshoot, settle.
        const rise = k < 0.75 ? smooth(k / 0.75) * 1.12 : 1.12 - smooth((k - 0.75) / 0.25) * 0.12;
        pivot.position.y = half - (1 - rise) * (rig.height + 0.15);
        if (!calm) pivot.rotation.z = Math.sin(foe.time * 28) * 0.22 * (1 - k);
        mound.scale.setScalar(rig.radius * (0.7 + out(k * 2) * 0.45) * (1 - smooth((k - 0.7) / 0.3) * 0.95));
      } else if (state === 'dying') {
        const away = speed > 0.1 ? Math.atan2(foe.vel.x, foe.vel.z) - foe.facing : Math.PI;
        const tip = out(k * 2.2) * (rig.flip ?? Math.PI * 0.93);
        // Roll about the axis square to the knock, so it lands on its back going that way.
        pivot.rotateOnAxis(new THREE.Vector3(Math.cos(away), 0, -Math.sin(away)), tip);
        const late = smooth((k - 0.55) / 0.45);
        pivot.position.y = half + Math.sin(Math.PI * clamp01(k * 2.2)) * 0.45 - late * rig.height * 0.45;
        pivot.scale.setScalar(1 - late * 0.45);
        dark = 1 - smooth(k * 1.5) * 0.7;
      } else if (state === 'stagger') {
        pivot.rotation.x = -0.35 * (1 - k * k);
      }
      if (foe.stunned > 0 && state !== 'dying' && !calm) {
        pivot.rotation.z += Math.sin(time * 9) * 0.16;
        pivot.rotation.x += Math.cos(time * 9) * 0.1;
      }

      const flash = state === 'dying' && k > 0.3 ? 0 : clamp01(foe.hurt / 0.08);
      material.userData.flash.value = flash * (boss ? 0.22 : calm ? 0.45 : 0.9); // a boss-sized flash would strobe
      tint(material, foe, time, calm, dark);
      for (const m of lamps) {
        // Eyes flare during a wind-up as a tell; they go out on death.
        if (state === 'dying') m.color.setScalar(Math.max(0.08, 1 - k * 2.5));
        else if (id !== 'matchmite' && !boss) m.color.setScalar(1 + wind * 0.6);
      }

      stars.visible = foe.stunned > 0 && state !== 'dying';
      stars.position.y = rig.height + 0.25;
      stars.rotation.y = calm ? 0 : time * 4;

      ward.visible = foe.shield > 0 && state !== 'dying';
      ward.position.y = half;
      const pulse = calm ? 1 : 1 + Math.sin(time * 3 + foe.uid) * 0.03;
      ward.scale.set(rig.radius * 1.18 * pulse, half * 1.2 * pulse, rig.radius * 1.18 * pulse);

      if (mark && outline && elite) {
        mark.visible = state !== 'dying';
        const beat = calm ? 1 : 1 + Math.sin(time * (elite === 'sparking' ? 17 : 4) + foe.uid) * (elite === 'sparking' ? 0.3 : 0.12);
        mark.scale.y = mark.scale.x * beat;
        outline.color.setHex(ELITE_COLOUR[elite]).multiplyScalar(dark * (0.9 + (beat - 1)));
      }
    },
    dispose() {
      for (const m of materials) m.dispose();
      root.removeFromParent();
    },
  };
}

/** Vertex colours get multiplied: blue when chilled, flickering orange when alight. */
function tint(material: FlashMaterial, foe: Foe, time: number, calm: boolean, dark: number): void {
  material.color.setScalar(dark);
  material.emissive.setScalar(0);
  if (foe.chilled > 0) {
    material.color.setRGB(0.62 * dark, 0.95 * dark, 1.5 * dark);
    material.emissive.setRGB(0.02, 0.07, 0.14);
  }
  if (foe.burning > 0 && foe.state !== 'dying') {
    const f = calm ? 0.8 : 0.75 + Math.sin(time * 19 + foe.uid) * 0.25;
    material.color.setRGB(1.35 * dark, 0.8 * dark, 0.6 * dark);
    material.emissive.setRGB(0.3 * f, 0.09 * f, 0);
  }
}
