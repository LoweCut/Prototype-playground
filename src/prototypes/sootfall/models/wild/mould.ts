/** The Bread Bin's creatures: toadstool gnat, dough hopper and the grub in the mouldy loaf. */
import * as THREE from 'three';
import { PAL, part, rng } from '../kit';
import { blob, box, cone, limb, step, tube, clamp01, smooth, type Look, type RigBuilder, type V3 } from '../shapes';

const DOUGH = 0xf1e6c4;
const BAKED = 0xc07a34;
const CRUST = 0x7d3a1f;
const CRUST_DARK = 0x5c2a1a;
const CRUMB = 0xead9ac;
const FUR = 0x6fa878;
const FUR_LIGHT = 0xa6cf9a;
const GRUB = 0xd8ccc0;

/** An eight-sided speck: spots, spores and glowing mould cost next to nothing. */
const speck = (at: V3, r: V3, colour: number) => part(new THREE.OctahedronGeometry(1), colour, { at, scale: r }, 0.2);

const puffcap: RigBuilder = (body, t) => {
  const bug = t.group(body);
  bug.add(t.lit('puffcap-body', () => [
    blob([0, 0.36, -0.14], [0.21, 0.2, 0.32], PAL.plum),
    blob([0, 0.42, 0.1], [0.22, 0.21, 0.21], PAL.slate),
    // Stalk that carries the cap.
    limb([0, 0.5, -0.06], [0, 0.94, -0.26], 0.1, 0.08, PAL.wax, 5),
    // Drooping wings.
    ...[-1, 1].map((s) => speck([s * 0.3, 0.36, -0.3], [0.1, 0.035, 0.3], PAL.china)),
  ]));
  const head = t.group(bug, [0, 0.46, 0.44]);
  head.add(t.lit('puffcap-head', () => [
    blob([0, 0, 0.04], [0.29, 0.26, 0.25], PAL.ash),
    limb([0, -0.06, 0.22], [0, -0.34, 0.46], 0.055, 0.02, PAL.ash, 3),
    ...[-1, 1].map((s) => limb([s * 0.08, 0.16, 0.12], [s * 0.3, 0.3, 0.38], 0.026, 0.035, PAL.wax, 3)),
  ]));
  head.add(t.lamp('puffcap-eyes', () => [-1, 1].map((s) => blob([s * 0.16, 0.08, 0.22], [0.13, 0.14, 0.1], PAL.flame, 0, 0, 0))));
  const cap = t.group(bug, [0, 0.95, -0.26]);
  cap.add(t.lit('puffcap-cap', () => {
    const dome = new THREE.SphereGeometry(0.62, 9, 3, 0, Math.PI * 2, 0, Math.PI / 2);
    const g = [
      part(dome, PAL.rose, { scale: [1, 0.72, 1] }, 0.25),
      tube([0, -0.03, 0], 0.64, 0.56, 0.09, PAL.plum, [0, 0, 0], 9),
      cone([0, -0.12, 0], 0.54, 0.12, PAL.paper, [Math.PI, 0, 0], 9),
    ];
    for (const [a, up, r] of [[0.3, 0.5, 0.15], [2.1, 0.75, 0.12], [3.7, 0.45, 0.16], [5.2, 0.7, 0.13], [0, 1.45, 0.14]] as const) {
      const flatR = Math.cos(up) * 0.61;
      g.push(speck([Math.sin(a) * flatR, Math.sin(up) * 0.45, Math.cos(a) * flatR], [r, r * 0.6, r], PAL.paper));
    }
    return g;
  }));
  const spores = t.lamp('puffcap-spores', () => Array.from({ length: 7 }, (_, i) => {
    const a = (i / 7) * Math.PI * 2;
    return speck([Math.sin(a) * 0.7, -0.14 + (i % 3) * 0.06, Math.cos(a) * 0.7], [0.09, 0.09, 0.09], i % 2 ? FUR : FUR_LIGHT);
  }));
  cap.add(spores);
  const side = (s: 1 | -1) => [-0.22, 0.14].flatMap((z, i) => {
    const knee: V3 = [s * 0.44, 0.48, z * 1.3];
    return [limb([s * 0.13, 0.34, z], knee, 0.05, 0.045, PAL.ash, 3), limb(knee, [s * 0.56, 0, z * 1.8 + i * 0.04], 0.045, 0.03, PAL.ash, 3)];
  });
  const l = t.lit('puffcap-legs-l', () => side(1), false);
  const r = t.lit('puffcap-legs-r', () => side(-1), false);
  body.add(l, r);
  return {
    height: 1.35, radius: 0.6,
    pose(p) {
      step(l, r, p, 0.08);
      const dying = p.state === 'dying';
      const w = !dying && p.state === 'windup' ? smooth(p.k * 1.4) : 0;
      const pop = !dying && p.state === 'attack' ? 1 : !dying && p.state === 'recover' ? clamp01(1 - p.k * 2.5) : 0;
      const puff = p.move === 'puff';
      const hop = puff && p.state === 'attack' ? Math.sin(Math.PI * p.k) : 0;
      const shiver = p.calm ? 0 : Math.sin(p.time * 36) * w * 0.03;
      bug.position.set(shiver, hop * 0.45 + Math.sin(p.time * 2.4) * 0.02 - (puff ? w * 0.12 : 0), 0);
      bug.rotation.set(puff ? w * 0.1 : -w * 0.18 + pop * 0.15, 0, 0);
      head.rotation.x = 0.1 * Math.sin(p.time * 1.7) + (puff ? w * 0.4 : -w * 0.25) + pop * 0.2;
      // Fan: the cap is wrung tall and narrow, then snaps wide. Puff: it swells and sags.
      const wide = 1 + (puff ? w * 0.28 : -w * 0.34) + pop * 0.22;
      const tall = 1 + (puff ? -w * 0.2 : w * 0.55) - pop * 0.3;
      cap.scale.set(wide * 0.86, tall * 0.9, wide * 0.86);
      cap.position.y = 0.95 - (puff ? w * 0.07 : 0);
      cap.rotation.set(-0.42 + Math.sin(p.walk) * 0.07 * p.gait, 0, Math.sin(p.walk * 0.5) * 0.12 * p.gait + Math.sin(p.time * 1.3) * 0.04);
      spores.visible = w > 0.3 || pop > 0;
      spores.scale.setScalar(0.85 + w * 0.2 + pop * 0.35);
      spores.rotation.y = p.calm ? 0 : p.time * 1.5;
      if (p.move === 'pods') {
        // Rears back and pecks twice, a pod each time.
        const peck = p.state === 'attack' ? Math.abs(Math.sin(p.k * Math.PI * 2)) : 0;
        bug.rotation.x = -w * 0.45 + peck * 0.6;
        cap.scale.set(0.86 - w * 0.2, 0.9 + w * 0.5 - peck * 0.3, 0.86 - w * 0.2);
        cap.rotation.x = -0.42 - w * 0.4 + peck * 0.8;
      } else if (p.move === 'halo') {
        // Whirls up flat and wide, shaking the ring off.
        const open = Math.max(w, pop);
        bug.position.y += open * 0.3;
        cap.scale.set(0.86 + open * 0.55, 0.9 - open * 0.45, 0.86 + open * 0.55);
        cap.rotation.set(-0.42 * (1 - open), p.calm ? 0 : w * w * 12 + pop * 4, 0);
      } else cap.rotation.y = 0;
    },
  };
};

const yeastling: RigBuilder = (body, t) => {
  // Feet stay on the floor's side of the squash; the dough squashes from its base.
  const hop = t.group(body);
  const dough = t.group(hop, [0, 0.28, 0]);
  dough.add(t.lit('yeastling-dough', () => [
    blob([0, 0.42, 0], [0.6, 0.48, 0.56], DOUGH, 1, 0.04, 0.3),
    blob([0, 0.86, -0.06], [0.4, 0.27, 0.39], BAKED, 1, 0.03, 0.25),
    blob([0, 1.07, -0.08], [0.18, 0.15, 0.18], BAKED),
    box([0, 1.02, 0.14], [0.36, 0.05, 0.07], DOUGH, [0.55, 0, 0]),
    box([0, 0.98, -0.29], [0.36, 0.05, 0.07], DOUGH, [-0.6, 0, 0]),
    blob([0, 0.34, 0.54], [0.17, 0.08, 0.05], PAL.woodDark),
    ...[-1, 1].map((s) => blob([s * 0.19, 0.58, 0.5], [0.15, 0.17, 0.06], PAL.woodDark)),
  ]));
  dough.add(t.lamp('yeastling-eyes', () => [-1, 1].map((s) => blob([s * 0.18, 0.58, 0.55], [0.085, 0.11, 0.06], PAL.flame, 0, 0, 0))));
  const arm = (s: 1 | -1) => {
    const g = t.group(dough, [s * 0.52, 0.42, 0.06]);
    g.add(t.lit(`yeastling-arm${s > 0 ? 'l' : 'r'}`, () => [
      limb([0, 0, 0], [s * 0.22, -0.1, 0.08], 0.09, 0.08, DOUGH, 5),
      blob([s * 0.24, -0.12, 0.09], [0.13, 0.12, 0.13], DOUGH),
    ], false));
    return g;
  };
  const armL = arm(1), armR = arm(-1);
  const foot = (s: 1 | -1) => [
    limb([s * 0.27, 0.36, 0], [s * 0.45, 0.08, 0.08], 0.14, 0.11, BAKED, 6),
    blob([s * 0.48, 0.1, 0.2], [0.2, 0.1, 0.28], BAKED),
  ];
  const l = t.lit('yeastling-foot-l', () => foot(1));
  const r = t.lit('yeastling-foot-r', () => foot(-1));
  hop.add(l, r);
  return {
    height: 1.35, radius: 0.65,
    pose(p) {
      step(l, r, p, 0.12);
      const s = p.state;
      let y = 0, sy = 1 + Math.sin(p.time * 2.6) * 0.035, tilt = 0, arms = Math.sin(p.time * 2.6) * 0.1;
      // Waddling bounce.
      y += Math.abs(Math.sin(p.walk)) * 0.14 * p.gait;
      sy += Math.cos(p.walk * 2) * 0.06 * p.gait;
      if (p.move === 'rise' && s !== 'stagger' && s !== 'dying') {
        // Proves up to twice its size, then goes flat all at once.
        const c = s === 'windup' ? smooth(p.k * 1.2) : 0;
        const flat = s === 'attack' ? 1 : s === 'recover' ? 1 - smooth((p.k - 0.5) * 2) : 0;
        sy += c * 0.45 - flat * 0.5;
        arms = c * 1.2 + flat * 0.4;
        tilt = -c * 0.1;
      } else if (p.move === 'rebound' && s === 'attack') {
        // The twist lifts it; here it only squashes at each touch-down.
        const hop = Math.abs(Math.sin((p.foe.time / 0.45) * Math.PI));
        sy = 0.7 + hop * 0.55;
        tilt = 0.15;
        arms = hop * 1.1;
      } else if (s === 'windup') {
        const c = smooth(p.k * 1.5);
        sy -= c * 0.34;
        tilt = c * 0.12;
        arms = -c * 0.8;
      } else if (s === 'attack') {
        y = Math.sin(Math.PI * p.k) * 1.9;
        sy = 1.28 - p.k * 0.2;
        tilt = -0.2 + p.k * 0.45;
        arms = 1.1;
      } else if (s === 'recover') {
        const flat = 1 - smooth((p.k - 0.65) / 0.35);
        sy = 1 - flat * 0.52 + (p.calm ? 0 : Math.sin(p.k * 26) * 0.08 * clamp01(1 - p.k * 2.5));
        arms = flat * 0.35;
      }
      // Swelling goes out as well as up; everything else keeps its volume.
      const wide = p.move === 'rise' && sy > 1 ? 1 + (sy - 1) * 0.8 : 1 / Math.sqrt(sy);
      hop.position.set(!p.calm && s === 'windup' ? Math.sin(p.time * 34) * 0.025 * p.k : 0, y, 0);
      dough.scale.set(wide, sy, wide);
      dough.position.y = 0.28 - clamp01(1 - sy) * 0.3;
      dough.rotation.set(tilt, 0, Math.sin(p.walk) * 0.1 * p.gait);
      armL.rotation.z = arms;
      armR.rotation.z = -arms;
    },
  };
};

// ---------- Grandfather Loaf ----------

/** Bread-slice outline, right half, bottom to crown: [x, y]. */
const HALF: [number, number][] = [[1.15, 0.55], [1.25, 1.75], [1.55, 2.2], [1.25, 2.72], [0.6, 2.98], [0, 3.02]];
const OUTLINE: [number, number][] = [...HALF, ...HALF.slice(0, -1).reverse().map(([x, y]): [number, number] => [-x, y])];

/** A slab of the outline, shrunk about its middle by `k`. */
function slab(z: number, depth: number, k: number, colour: number): THREE.BufferGeometry {
  const shape = new THREE.Shape(OUTLINE.map(([x, y]) => new THREE.Vector2(x * k, 1.75 + (y - 1.75) * k)));
  return part(new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false }), colour, { at: [0, 0, z - depth / 2] }, 0.2);
}

function fur(at: V3, r: number, seed: number): THREE.BufferGeometry[] {
  const rand = rng(seed);
  return [
    blob(at, [r * 1.1, r * 0.55, r * 1.1], FUR, 0, 0.22),
    speck([at[0] + (rand() - 0.5) * r, at[1] + r * 0.4, at[2] + (rand() - 0.5) * r], [r * 0.6, r * 0.45, r * 0.6], FUR_LIGHT),
  ];
}

/** Crust plates over the crumb: `[edge of the outline, strip along z]`, so they can fall off by phase. */
function plates(list: [number, number][], seed: number): THREE.BufferGeometry[] {
  const rand = rng(seed);
  return list.flatMap(([edge, strip]) => {
    const [ax, ay] = OUTLINE[edge]!;
    const [bx, by] = OUTLINE[edge + 1]!;
    const x = (ax + bx) / 2, y = (ay + by) / 2, z = -0.66 + strip * 0.66;
    const len = Math.hypot(bx - ax, by - ay);
    const g = [box([x, y, z], [len + 0.08, 0.16, 0.63], (edge + strip) % 2 ? CRUST : CRUST_DARK, [0, 0, Math.atan2(by - ay, bx - ax)])];
    if (rand() < 0.3 || (edge >= 3 && edge <= 6 && strip === (edge % 3))) g.push(...fur([x * 1.04, y + 0.08, z + (rand() - 0.5) * 0.2], 0.22 + rand() * 0.17, edge * 7 + strip));
    return g;
  });
}

const ALL: [number, number][] = Array.from({ length: OUTLINE.length - 1 }, (_, e) => [0, 1, 2].map((s): [number, number] => [e, s])).flat();
const LOSE_2: [number, number][] = [[4, 2], [5, 2], [3, 1], [1, 0], [8, 0], [6, 0], [7, 1], [2, 2]];
const LOSE_3: [number, number][] = [[5, 0], [4, 1], [6, 1], [8, 2], [1, 2], [3, 0], [2, 1], [7, 2], [5, 1]];
const has = (list: [number, number][], [e, s]: [number, number]) => list.some(([a, b]) => a === e && b === s);

function slice(z: number, y: number, lean: number, k: number): THREE.BufferGeometry[] {
  return [slab(0, 0.26, k, CRUST), slab(0, 0.3, k * 0.85, CRUMB)].map((g) => g.translate(0, -0.55, 0).rotateX(lean).translate(0, y, z));
}

const loaf: RigBuilder = (body, t) => {
  const hull = t.group(body);
  // Everything that tumbles when it rolls hangs from the loaf's middle.
  const tumble = t.group(hull, [0, 1.6, -0.2]);
  const house = t.group(tumble, [0, -1.6, -0.2]);
  house.add(t.lit('loaf-crumb', () => [
    slab(-0.2, 1.9, 0.94, CRUMB),
    // The front face: a crust rim round a dark doorway.
    slab(0.82, 0.18, 1, CRUST),
    slab(0.86, 0.18, 0.84, CRUMB),
    blob([0, 1.45, 0.94], [0.9, 0.86, 0.1], CRUST_DARK),
    ...[[-0.8, 2.45, 0.96], [0.7, 2.6, 0.97], [0.95, 1.9, 0.96]].flatMap((at, i) => [blob(at as V3, [0.12, 0.1, 0.05], BAKED, 0)].concat(i === 1 ? fur(at as V3, 0.24, 5) : [])),
  ]));
  const crustBase = t.lit('loaf-crust', () => plates(ALL.filter((c) => !has(LOSE_2, c) && !has(LOSE_3, c)), 3));
  const crustA = t.lit('loaf-crust-a', () => plates(LOSE_2, 9));
  const crustB = t.lit('loaf-crust-b', () => plates(LOSE_3, 17));
  const rot = t.lamp('loaf-rot', () => {
    const rand = rng(23);
    return Array.from({ length: 12 }, () => {
      const i = 2 + Math.floor(rand() * 7);
      const [x, y] = OUTLINE[i]!;
      return speck([x * 0.95, 1.75 + (y - 1.75) * 0.95, -0.9 + rand() * 1.6], [0.16, 0.16, 0.16], rand() > 0.4 ? FUR_LIGHT : 0xd5e86a);
    });
  });
  house.add(crustBase, crustA, crustB, rot);
  const sag = t.group(house, [0, 0.55, -1.1]);
  sag.add(t.lit('loaf-slices', () => [...slice(-0.08, 0, -0.2, 0.92), ...slice(-0.38, -0.08, -0.55, 0.8), ...fur([0.3, 1.9, -0.75], 0.34, 31)]));
  const last = t.lit('loaf-slice-end', () => [...slice(-0.62, -0.18, -0.98, 0.66), ...fur([-0.5, 1.1, -1.75], 0.28, 37)]);
  sag.add(last);

  const belly = t.group(hull);
  belly.add(t.lit('loaf-belly', () => [
    blob([0, 0.6, 0.75], [1, 0.58, 0.72], GRUB),
    blob([0, 0.52, -0.25], [1.1, 0.53, 0.68], PAL.snow),
    blob([0, 0.48, -1.05], [0.95, 0.48, 0.63], GRUB),
    blob([0, 0.38, -1.7], [0.64, 0.36, 0.53], PAL.snow),
  ]));
  const side = (s: 1 | -1) => [0.75, 0.05, -0.65, -1.3].flatMap((z) => [
    limb([s * 0.75, 0.6, z], [s * 1.28, 0.16, z + 0.08], 0.24, 0.17, GRUB),
    blob([s * 1.32, 0.11, z + 0.15], [0.21, 0.12, 0.25], CRUST_DARK, 0),
  ]);
  const feetL = t.lit('loaf-feet-l', () => side(1), false);
  const feetR = t.lit('loaf-feet-r', () => side(-1), false);
  hull.add(feetL, feetR);

  const neck = t.group(hull, [0, 1.05, 0.9]);
  neck.add(t.lit('loaf-neck', () => [
    blob([0, 0.02, 0.2], [0.72, 0.62, 0.55], PAL.snow, 1),
    // Creases between the segments, so it reads as a grub from the side.
    tube([0, 0.06, 0.48], 0.6, 0.6, 0.1, PAL.rose, [Math.PI / 2, 0, 0], 10),
    blob([0, 0.1, 0.7], [0.62, 0.55, 0.38], GRUB, 1),
    ...fur([0.1, 0.66, 0.2], 0.26, 41),
  ]));
  const head = t.group(neck, [0, 0.34, 1.12]);
  head.scale.setScalar(1.3);
  head.add(t.lit('loaf-head', () => [
    blob([0, 0, 0], [0.76, 0.7, 0.62], GRUB, 1),
    blob([0, -0.08, 0.6], [0.22, 0.2, 0.17], PAL.rose, 1),
    ...[-1, 1].map((s) => blob([s * 0.56, -0.14, 0.3], [0.22, 0.2, 0.2], PAL.rose, 0)),
    ...[-1, 1].map((s) => blob([s * 0.7, 0.14, 0.12], [0.1, 0.13, 0.13], CRUST_DARK, 0)),
  ]));
  const eyes = t.lamp('loaf-eyes', () => [-1, 1].map((s) => blob([s * 0.31, 0.13, 0.57], [0.22, 0.21, 0.11], PAL.flame, 0, 0, 0)));
  head.add(eyes);
  const brows = [-1, 1].map((s) => {
    const g = t.group(head, [s * 0.34, 0.38, 0.54]);
    g.add(t.lit(`loaf-brow${s > 0 ? 'l' : 'r'}`, () => [
      blob([0, 0, 0], [0.36, 0.15, 0.18], FUR, 0, 0.25),
      blob([s * 0.3, -0.08, -0.04], [0.24, 0.12, 0.14], FUR_LIGHT, 0, 0.25),
      cone([s * 0.55, -0.24, -0.08], 0.12, 0.44, FUR_LIGHT, [0, 0, Math.PI - s * 0.7], 5),
    ]));
    return g;
  });
  const beard = t.group(head, [0, -0.28, 0.42]);
  beard.add(t.lit('loaf-beard', () => [
    ...[-1, 1].flatMap((s) => [
      blob([s * 0.3, -0.02, 0.17], [0.39, 0.16, 0.2], FUR_LIGHT, 0, 0.25),
      cone([s * 0.56, -0.3, 0.08], 0.16, 0.6, FUR, [Math.PI, 0, s * 0.3], 5),
      cone([s * 0.28, -0.42, 0.14], 0.2, 0.75, FUR_LIGHT, [Math.PI, 0, s * 0.1], 5),
    ]),
    cone([0, -0.5, 0.1], 0.27, 0.9, FUR, [Math.PI, 0, 0], 6),
    blob([0, -0.15, 0], [0.56, 0.3, 0.3], FUR, 0, 0.22),
  ]));

  return {
    height: 3.4, radius: 1.9, flip: 0.4,
    pose(p) {
      const { move, state, k, time } = p;
      const s = p.foe.stunned > 0 ? 'stagger' : state;
      const up = s === 'windup' ? smooth(k * 1.3) : 0;
      const sway = Math.sin(p.walk * 0.8) * p.gait;
      const breathe = Math.sin(time * 1.6);
      const shake = (a: number) => (p.calm ? 0 : Math.sin(time * 33) * a);

      let y = 0, x = 0, pitch = 0, roll = sway * 0.07, squash = 1 + breathe * 0.015, spin = 0;
      let nz = 0, ny = breathe * 0.04, nod = 0, brow = 0, wag = Math.sin(time * 2) * 0.06, tuck = 0, flap = sway * 0.1;

      if (move === 'butt') {
        if (s === 'windup') { nz = -up * 0.55; ny += up * 0.45; nod = -up * 0.55; pitch = -up * 0.08; brow = up; }
        else if (s === 'attack') { nz = 1.05; ny = -0.3; nod = 0.45; pitch = 0.14; brow = 1; }
        else if (s === 'recover') { const q = 1 - smooth(k * 1.6); nz = q * 0.8; ny -= q * 0.35; nod = q * 0.35; }
      } else if (move === 'flop') {
        if (s === 'windup') { pitch = -up * 0.55; y = up * 0.55; x = shake(0.03 * k); brow = up; flap = -up * 0.4; }
        else if (s === 'attack') { const q = 1 - smooth(k * 6); pitch = -q * 0.55; y = q * 0.55; squash = 1 - (1 - q) * 0.22 * (1 - smooth((k - 0.3) * 2)); flap = 0.45 * (1 - k); }
      } else if (move === 'leap') {
        if (s === 'windup') { squash = 1 - up * 0.26; ny -= up * 0.25; nod = up * 0.25; x = shake(0.04 * k); brow = up; }
        else if (s === 'attack') { y = Math.sin(Math.PI * k) * 3.2; squash = 1.14 - k * 0.1; pitch = -0.25 + k * 0.5; flap = -0.5; wag = -0.6; }
        else if (s === 'recover') { squash = 1 - 0.3 * (1 - smooth((k - 0.45) * 2)); ny -= 0.35 * (1 - smooth((k - 0.45) * 2)); flap = 0.3 * (1 - k); }
      } else if (move === 'roll') {
        if (s === 'windup') { tuck = up; spin = -up * 0.4; x = shake(0.06 * k); squash = 1 - up * 0.08; }
        else if (s === 'attack') { tuck = 1; spin = p.foe.time * (p.calm ? 4 : 11); y = 0.15; }
        else if (s === 'recover') { const q = 1 - smooth(k * 2.5); tuck = q; y = q * 0.15; roll += p.calm ? 0 : Math.sin(k * 20) * 0.14 * (1 - k); }
      } else if (move === 'ring') {
        const swell = s === 'windup' ? up : s === 'attack' ? 1 - smooth(k * 3) : 0;
        squash = 1 + swell * 0.16;
        x = s === 'windup' ? shake(0.09 * k) : 0;
        nod = -swell * 0.35; brow = swell;
      } else if (move === 'prove') {
        // Swells and swells, then drops his whole weight; the second rise pushes back up.
        const c = s === 'windup' ? up : 0;
        const drop = s === 'attack' ? 1 - smooth(k * 3) : 0;
        squash = 1 + c * 0.3 - drop * 0.3;
        y = c * 0.35; x = s === 'windup' ? shake(0.05 * k) : 0;
        nod = -c * 0.4 + drop * 0.4; brow = c; flap = -c * 0.35 + drop * 0.5;
        if (s === 'attack' && p.foe.phase >= 3 && k > 0.6) squash += Math.sin(Math.PI * clamp01((k - 0.6) / 0.4)) * 0.3;
      } else if (move === 'sourdough') {
        // Stamps on the spot, each foot in turn, while the floor answers.
        const c = s === 'windup' ? up : s === 'attack' ? 1 : s === 'recover' ? 1 - smooth(k * 2) : 0;
        const beat = s === 'attack' ? Math.abs(Math.sin((p.foe.time / 0.5) * Math.PI)) : 0;
        roll += s === 'attack' && !p.calm ? Math.sin((p.foe.time / 0.5) * Math.PI) * 0.14 : 0;
        squash = 1 - c * 0.14 + beat * 0.16;
        nod = c * 0.35; brow = c; wag = beat * 0.4;
      } else if (move === 'call') {
        const c = s === 'windup' ? up : s === 'attack' ? 1 : s === 'recover' ? 1 - smooth(k * 2) : 0;
        nod = -c * 0.6; ny += c * 0.5;
        wag += p.calm ? 0 : Math.sin(time * 15) * 0.35 * c;
        x = shake(0.03 * c);
      } else if (move === 'roar' && s === 'recover') {
        const c = Math.sin(Math.PI * clamp01(k));
        ny += c * 0.45; nod = -c * 0.55; x = shake(0.08 * c); brow = c; squash = 1 + c * 0.08;
      }
      if (s === 'stagger') { nod = 0.4; ny -= 0.3; brow = -0.6; }
      const dying = state === 'dying';
      if (dying) { x = y = pitch = roll = spin = tuck = nz = ny = nod = brow = wag = flap = 0; squash = 1; }

      const wide = 1 / Math.sqrt(squash);
      hull.position.set(x, y, 0);
      hull.rotation.set(pitch, 0, roll);
      hull.scale.set(wide, squash, wide);
      tumble.rotation.x = spin;
      sag.rotation.x = flap * 0.5 + breathe * 0.025;
      neck.visible = tuck < 0.9;
      neck.scale.setScalar(1 - tuck * 0.45);
      neck.position.set(0, 1.05 - tuck * 0.25, 0.9 + nz - tuck * 0.9);
      head.position.set(0, 0.34 + ny, 1.12);
      head.rotation.set(nod, sway * 0.12 + (dying ? 0 : Math.sin(time * 0.7) * 0.06), 0);
      brows.forEach((b, i) => { b.rotation.z = (i ? -1 : 1) * (brow * 0.4 - 0.05); b.position.y = 0.38 - brow * 0.05; });
      beard.rotation.set(wag - Math.max(0, nod) * 0.6, 0, sway * 0.12);
      belly.visible = feetL.visible = feetR.visible = !(move === 'roll' && s === 'attack');
      belly.scale.set(1, 1 + breathe * 0.04, 1);
      feetL.position.set(0, Math.max(0, Math.cos(p.walk * 0.8)) * 0.18 * p.gait, sway * 0.16);
      feetR.position.set(0, Math.max(0, -Math.cos(p.walk * 0.8)) * 0.18 * p.gait, -sway * 0.16);

      crustA.visible = p.foe.phase < 2;
      crustB.visible = p.foe.phase < 3;
      last.visible = p.foe.phase < 3;
      rot.visible = p.foe.phase >= 2;
      rot.material.color.setScalar((dying ? 1 - smooth(k) : 1) * (0.85 + (p.calm ? 0 : Math.sin(time * 5) * 0.15)));
      const angry = clamp01((p.foe.phase - 1) / 2);
      eyes.material.color.setRGB(1, 1 - angry * 0.35, 1 - angry * 0.65).multiplyScalar(dying ? 1 - smooth(k) * 0.7 : 1 + p.wind * 0.4);
    },
  };
};

export const mould = {
  puffcap: { rig: puffcap, shell: [PAL.rose, PAL.paper] },
  yeastling: { rig: yeastling, shell: [DOUGH, BAKED] },
  loaf: { rig: loaf, shell: [CRUST, FUR] },
} satisfies Record<string, Look>;
