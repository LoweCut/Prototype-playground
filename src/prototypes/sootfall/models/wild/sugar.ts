/** The Sugarworks' creatures: a tong-bearing soldier ant, a crystal-backed mite and the queen in her sugar bowl. */
import * as THREE from 'three';
import { SPIKE } from '../../sim/wild/sugar';
import { PAL, part, rng } from '../kit';
import { blob, box, clamp01, cone, legs, limb, smooth, step, tube, type Look, type RigBuilder, type V3 } from '../shapes';
import { fold } from '../smooth';

const SILVER = 0xc3ccd2;
const SILVER_DARK = 0x727d8a;
const ANT = 0x8a2f24;
const ANT_DARK = 0x4a1a20;
const CRYSTAL = 0xffe4f0;
const CRYSTAL_PINK = 0xf09ac4;
const TREACLE = 0xd98a1c;
const TREACLE_LIGHT = 0xffc24a;
const AMBER = 0xffb52e;
const SYRUP = 0x8c4a12;

/** A round body at a third of a subdivided blob's triangles. */
const ball = (at: V3, size: V3, colour: number, shade = 0.3) => part(new THREE.SphereGeometry(1, 6, 4), colour, { at, scale: size }, shade);
/** A drop or a glint: eight triangles. */
const bead = (at: V3, size: V3, colour: number) => part(new THREE.OctahedronGeometry(1), colour, { at, scale: size }, 0.2);
/** A three-sided limb for the thin bits. */
const stick = (a: V3, b: V3, r0: number, r1: number, colour: number) => limb(a, b, r0, r1, colour, 3);

// ---------- Tongsman ----------

const tongsman: RigBuilder = (body, t) => {
  const torso = t.group(body);
  torso.add(t.lit('tongsman-body', () => [
    ball([0, 0.5, -0.5], [0.3, 0.29, 0.41], ANT),
    blob([0, 0.52, -0.62], [0.32, 0.26, 0.1], ANT_DARK),
    blob([0, 0.45, -0.13], [0.1, 0.1, 0.12], ANT_DARK),
    blob([0, 0.58, 0.07], [0.22, 0.26, 0.24], ANT),
  ]));
  const head = t.group(torso, [0, 0.92, 0.14]);
  head.add(t.lit('tongsman-head', () => [
    ball([0, 0, 0], [0.32, 0.27, 0.28], ANT),
    // A dented soldier's cap.
    blob([0, 0.18, -0.05], [0.27, 0.15, 0.25], SILVER_DARK),
    box([0, 0.3, -0.06], [0.06, 0.1, 0.34], SILVER),
    ...[1, -1].flatMap((s) => [
      cone([s * 0.13, -0.15, 0.27], 0.07, 0.24, PAL.paper, [Math.PI / 2 + 0.3, -s * 0.45, 0]),
      stick([s * 0.13, 0.2, 0.14], [s * 0.34, 0.55, 0.24], 0.04, 0.03, ANT_DARK),
      stick([s * 0.34, 0.55, 0.24], [s * 0.45, 0.48, 0.5], 0.03, 0.025, ANT_DARK),
    ]),
  ]));
  head.add(t.lamp('tongsman-eyes', () => [-1, 1].map((s) => blob([s * 0.15, 0.04, 0.24], [0.095, 0.085, 0.06], PAL.flame, 0, 0, 0))));

  const legsSide = (s: 1 | -1) => legs(s, [-0.3, 0], [0.14, 0.48, 0], [0.46, 0.55, 0], [0.56, 0, 0], 0.05, ANT_DARK);
  const l = t.lit('tongsman-legs-l', () => legsSide(1), false);
  const r = t.lit('tongsman-legs-r', () => legsSide(-1), false);
  body.add(l, r);

  // Sugar tongs: two sprung arms from a bow at the chest, each ending in a toothed scoop.
  const grip = t.group(body, [0, 0.55, 0.2]);
  grip.add(t.lit('tongsman-bow', () => [
    blob([0, 0, 0], [0.13, 0.1, 0.11], SILVER),
    ...[1, -1].map((s) => limb([s * 0.2, 0, 0.04], [s * 0.28, 0, 0.28], 0.07, 0.08, ANT_DARK)),
  ]));
  const arm = (s: 1 | -1) => {
    const hinge = t.group(grip, [s * 0.05, 0, 0]);
    hinge.add(t.lit(`tongsman-arm-${s}`, () => [
      limb([0, 0, 0], [s * 0.25, 0.01, 0.42], 0.055, 0.06, SILVER),
      limb([s * 0.25, 0.01, 0.42], [s * 0.2, 0, 1.02], 0.06, 0.05, SILVER),
      blob([s * 0.19, 0, 1.13], [0.08, 0.14, 0.21], SILVER),
      ...[-0.07, 0.07].map((y) => cone([s * 0.09, y, 1.22], 0.04, 0.17, SILVER_DARK, [0, 0, s * Math.PI / 2])),
    ]));
    return hinge;
  };
  const tl = arm(1), tr = arm(-1);
  body.scale.setScalar(1.15);
  return {
    height: 1.65, radius: 0.7,
    pose(p) {
      step(l, r, p, 0.1);
      const bob = Math.abs(Math.sin(p.walk)) * 0.04 * p.gait;
      const stun = p.state === 'stagger' || p.foe.stunned > 0;
      const snapping = p.state === 'attack' || p.state === 'recover';
      // Jaws gape on the wind-up and clap shut in the first instant of the blow.
      const open = p.state === 'windup' ? smooth(p.k * 1.6) : 0;
      const shut = snapping ? p.hit : 0;
      const spread = 0.1 + open * 0.75 - shut * 0.24 + (stun ? 0.3 : 0) + (p.calm ? 0 : Math.sin(p.time * 2.2 + p.foe.uid) * 0.03);
      torso.position.set(0, bob - open * 0.07, -open * 0.2 + shut * 0.22);
      torso.rotation.set(-open * 0.2 + shut * 0.2, 0, Math.sin(p.walk) * 0.06 * p.gait);
      grip.position.set(0, 0.55 + bob + open * 0.4 - shut * 0.08, 0.2 - open * 0.25 + shut * 0.4);
      grip.rotation.set(-open * 0.25 + (stun ? 0.45 : 0), 0, 0);
      grip.scale.set(1, 1, 1 + shut * 0.3);
      let gape = spread;
      // Dipping: tongs low and trailing, then carried wide open behind the dash.
      if (p.move === 'dip' && (p.state === 'windup' || p.state === 'attack')) {
        const low = p.state === 'windup' ? smooth(p.k * 1.5) : 1;
        const run = p.state === 'attack' ? 1 : 0;
        torso.rotation.x = low * (run ? 0.4 : 0.25);
        torso.position.set(0, -low * 0.12, -low * 0.15 * (1 - run));
        grip.position.set(0, 0.55 - low * 0.3, 0.2 + run * 0.3);
        grip.rotation.set(low * 0.12, 0, 0);
        grip.scale.set(1, 1, 1 + run * 0.2);
        gape = 0.1 + low * 0.7;
      // Splintering: a lump held high in the jaws and squeezed until it goes.
      } else if (p.move === 'splinter' && p.state === 'windup') {
        const up = smooth(p.k * 1.6);
        grip.position.set(0, 0.55 + up * 0.85, 0.2 - up * 0.15);
        grip.rotation.set(-up * 0.8, 0, 0);
        torso.rotation.x = -up * 0.4;
        gape = 0.75 - smooth(p.k) * 0.55 + (p.calm ? 0 : Math.sin(p.time * 28) * 0.04 * p.k);
      }
      tl.rotation.set(0, gape, 0);
      tr.rotation.set(0, -gape, 0);
      head.rotation.set(-open * 0.2 + shut * 0.15, Math.sin(p.time * 1.4 + p.foe.uid) * 0.15 * (1 - p.wind), 0);
    },
  };
};

// ---------- Prism Mite ----------

/** A six-sided sugar crystal with a point, growing from `at` and leaning. */
function crystal(at: V3, lean: V3, len: number, r: number, colour: number): THREE.BufferGeometry[] {
  const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(lean[0], lean[1], lean[2]));
  const place = (g: THREE.BufferGeometry, y: number) => {
    g.translate(0, y, 0).applyQuaternion(q).translate(...at);
    return g;
  };
  return [
    place(part(fold(new THREE.CylinderGeometry(r, r * 0.8, len, 5, 1, true), 0), colour, {}, 0.45), len / 2),
    place(part(fold(new THREE.ConeGeometry(r, r * 1.7, 5, 1, true), 0), CRYSTAL, {}, 0.2), len + r * 0.85),
  ];
}

const BIG = 1.15;
const prismite: RigBuilder = (body, t) => {
  const torso = t.group(body);
  torso.add(t.lit('prismite-body', () => [
    ball([0, 0.34, -0.08], [0.41, 0.26, 0.45], PAL.teal),
    blob([0, 0.3, 0.36], [0.24, 0.2, 0.19], 0x24484c),
    ...[1, -1].flatMap((s) => [
      stick([s * 0.08, 0.24, 0.48], [s * 0.05, 0.12, 0.64], 0.045, 0.015, PAL.rose),
      stick([s * 0.12, 0.42, 0.45], [s * 0.3, 0.55, 0.62], 0.03, 0.025, PAL.teal),
      bead([s * 0.3, 0.55, 0.62], [0.06, 0.06, 0.06], CRYSTAL_PINK),
    ]),
  ]));
  torso.add(t.lamp('prismite-eyes', () => [-1, 1].map((s) => blob([s * 0.11, 0.39, 0.5], [0.08, 0.08, 0.055], PAL.flame, 0, 0, 0))));
  const cluster = t.group(torso, [0, 0.48, -0.14]);
  cluster.add(t.lit('prismite-crystals', () => [
    ...crystal([0, 0, -0.02], [-0.18, 0, 0.05], 0.5, 0.14, CRYSTAL_PINK),
    ...crystal([0.18, -0.03, 0.08], [0.15, 0, -0.65], 0.32, 0.095, CRYSTAL),
    ...crystal([-0.19, -0.04, 0.02], [0.05, 0, 0.7], 0.36, 0.1, CRYSTAL_PINK),
    ...crystal([0.1, -0.05, -0.22], [-0.8, 0, -0.35], 0.3, 0.09, CRYSTAL_PINK),
    ...crystal([-0.11, -0.04, -0.2], [-0.75, 0, 0.45], 0.24, 0.08, CRYSTAL),
    ...crystal([-0.06, 0, 0.17], [0.55, 0, 0.25], 0.22, 0.07, CRYSTAL),
  ]));
  const glint = t.lamp('prismite-glint', () => [
    bead([0.02, 0.84, -0.14], [0.06, 0.08, 0.06], PAL.snow),
    bead([0.46, 0.27, 0.11], [0.05, 0.06, 0.05], PAL.snow),
    bead([-0.48, 0.31, 0.02], [0.05, 0.06, 0.05], PAL.snow),
  ]);
  cluster.add(glint);
  glint.position.y = -0.05;

  const legsSide = (s: 1 | -1) => legs(s, [-0.3, -0.04], [0.28, 0.3, 0], [0.52, 0.42, 0], [0.6, 0, 0], 0.05, 0x24484c);
  const l = t.lit('prismite-legs-l', () => legsSide(1), false);
  const r = t.lit('prismite-legs-r', () => legsSide(-1), false);
  body.add(l, r);
  // The stamping pair, hinged at the shoulders.
  const front = t.group(body, [0, 0.32, 0.22]);
  front.add(t.lit('prismite-stampers', () => [1, -1].flatMap((s) => [
    limb([s * 0.24, 0, 0], [s * 0.45, 0.12, 0.2], 0.065, 0.06, PAL.teal),
    limb([s * 0.45, 0.12, 0.2], [s * 0.42, -0.26, 0.36], 0.06, 0.05, PAL.teal),
    blob([s * 0.42, -0.26, 0.36], [0.1, 0.07, 0.11], CRYSTAL_PINK),
  ])));
  // The head of the erupting line: one clump that jumps from step to step.
  const spike = t.group(body);
  spike.add(t.lit('prismite-spike', () => [
    ...crystal([0, 0, 0], [0, 0, 0], 0.6, 0.15, CRYSTAL_PINK),
    ...crystal([0.22, 0, 0.1], [0.2, 0, -0.55], 0.34, 0.1, CRYSTAL),
    ...crystal([-0.22, 0, -0.06], [-0.15, 0, 0.5], 0.38, 0.1, CRYSTAL_PINK),
  ], false));
  body.scale.setScalar(BIG);
  return {
    height: 1.4, radius: 0.65,
    pose(p) {
      const i = Math.floor(p.foe.time / SPIKE.gap);
      spike.visible = p.move === 'stamp' && p.state === 'attack' && i < (p.foe.mem.spikes ?? 0);
      spike.position.z = (SPIKE.from + i * SPIKE.step) / BIG;
      spike.scale.setScalar((0.6 + 0.4 * clamp01((p.foe.time / SPIKE.gap - i) * 2)) / BIG);
      step(l, r, p, 0.08);
      const stamp = p.move === 'stamp';
      const up = p.state === 'windup' ? smooth(p.k * 1.3) : 0;
      const down = p.state === 'attack' || p.state === 'recover' ? p.hit : 0;
      const rear = stamp ? up : 0;
      const aimed = stamp ? 0 : up;
      torso.position.set(0, rear * 0.14 - (stamp ? down * 0.1 : 0) + Math.abs(Math.sin(p.walk)) * 0.03 * p.gait, -aimed * 0.14 + (stamp ? 0 : down * 0.12));
      torso.rotation.set(-rear * 0.45 + (stamp ? down * 0.18 : down * 0.25) + aimed * 0.3, 0, Math.sin(p.walk * 0.5) * 0.07 * p.gait);
      front.position.set(0, 0.32 + rear * 0.28, 0.22 - rear * 0.04);
      front.rotation.set(-rear * 0.95 + (stamp ? down * 0.12 : 0), 0, 0);
      const shake = p.calm || p.state !== 'windup' ? 0 : Math.sin(p.time * 30) * 0.06 * p.k;
      cluster.rotation.set(aimed * 0.6, 0, shake);
      cluster.scale.setScalar(1 + up * 0.2 - down * 0.08 + (p.calm ? 0 : Math.sin(p.time * 2.5 + p.foe.uid) * 0.02));
      glint.material.color.setScalar(p.state === 'dying' ? 0.4 : 0.8 + up * 0.8);
      const busy = p.state === 'windup' || p.state === 'attack';
      // Blooming: tipped up on its tail with both stampers held wide to the sky.
      if (p.move === 'bloom' && busy) {
        const high = p.state === 'windup' ? smooth(p.k * 1.3) : 1 - p.hit;
        torso.rotation.x = -high * 0.7;
        torso.position.set(0, high * 0.25, -high * 0.1);
        front.position.set(0, 0.32 + high * 0.5, 0.18);
        front.rotation.set(-high * 1.5, 0, 0);
        cluster.rotation.set(-high * 0.3, high * Math.PI * 0.5, 0);
      }
      // Shivering: flat to the floor, back swelling, then thrown open.
      if (p.move === 'shiver' && busy) {
        const low = p.state === 'windup' ? smooth(p.k * 1.4) : 0;
        const burst = p.state === 'attack' ? 1 - p.k : 0;
        torso.position.set(0, -low * 0.14 + burst * 0.2, 0);
        torso.rotation.set(low * 0.12, 0, p.calm ? 0 : Math.sin(p.time * 26) * 0.08 * low);
        front.rotation.set(0, 0, 0);
        front.position.set(0, 0.32 - low * 0.08, 0.22);
        cluster.rotation.set(0, 0, 0);
        cluster.scale.setScalar(1 + low * 0.55 - (p.state === 'attack' ? 0.25 : 0));
      }
    },
  };
};

// ---------- Queen Treacle ----------

/** Bowl outline, foot to rim: [radius, height]. */
const BOWL: [number, number][] = [[0.75, 0.42], [0.66, 0.62], [1.15, 0.72], [1.55, 1.05], [1.66, 1.45], [1.55, 1.85], [1.46, 2.0], [1.62, 2.1]];

function radiusAt(y: number): number {
  for (let i = 1; i < BOWL.length; i++) {
    const [r0, y0] = BOWL[i - 1]!;
    const [r1, y1] = BOWL[i]!;
    if (y <= y1) return r0 + ((r1 - r0) * (y - y0)) / (y1 - y0);
  }
  return 1.6;
}
const on = (a: number, y: number, out = 0): V3 => [Math.sin(a) * (radiusAt(y) + out), y, Math.cos(a) * (radiusAt(y) + out)];

function bowl(): THREE.BufferGeometry[] {
  const g = new THREE.LatheGeometry(BOWL.map(([r, y]) => new THREE.Vector2(r, y)), 12);
  const parts = [part(g, SILVER, {}, 0.55)];
  const band = (y: number, h: number, colour: number) => parts.push(part(new THREE.CylinderGeometry(radiusAt(y + h / 2) + 0.05, radiusAt(y - h / 2) + 0.05, h, 12, 1, true), colour, { at: [0, y, 0] }, 0.2));
  band(1.14, 0.1, SILVER_DARK);
  band(1.76, 0.1, SILVER_DARK);
  parts.push(tube([0, 0.45, 0], 0.82, 0.95, 0.14, SILVER_DARK, [0, 0, 0], 9));
  for (let i = 0; i < 12; i++) parts.push(bead(on((i / 12) * Math.PI * 2, 1.45, 0.04), [0.1, 0.15, 0.1], PAL.snow));
  // A thick rolled lip, so the silver still reads from above.
  parts.push(part(new THREE.TorusGeometry(1.57, 0.14, 3, 14), PAL.snow, { at: [0, 2.12, 0], turn: [Math.PI / 2, 0, 0] }, 0.2));
  for (const s of [1, -1]) {
    const a: V3 = [s * 1.5, 1.9, 0], b: V3 = [s * 2.15, 1.98, 0], c: V3 = [s * 2.2, 1.3, 0], d: V3 = [s * 1.6, 1.15, 0];
    parts.push(limb(a, b, 0.11, 0.12, SILVER, 5), limb(b, c, 0.12, 0.12, SILVER, 5), limb(c, d, 0.12, 0.09, SILVER, 5));
  }
  return parts;
}

/** Treacle brimming inside the rim and running down the silver. */
function spill(seed: number, angles: number[], brim: boolean): THREE.BufferGeometry[] {
  const rand = rng(seed);
  const g: THREE.BufferGeometry[] = brim ? [part(new THREE.CircleGeometry(1.48, 12), SYRUP, { at: [0, 2.1, 0], turn: [-Math.PI / 2, 0, 0] }, 0)] : [];
  for (const a of angles) {
    const low = 1.75 - rand() * 0.75;
    g.push(bead(on(a, 2.14, 0), [0.34, 0.16, 0.34], TREACLE_LIGHT));
    g.push(stick(on(a, 2.12, 0.04), on(a, 1.8, 0.08), 0.17, 0.12, TREACLE));
    g.push(stick(on(a, 1.8, 0.08), on(a, low, 0.08), 0.12, 0.09, TREACLE));
    g.push(bead(on(a, low, 0.09), [0.17, 0.22, 0.17], TREACLE_LIGHT));
  }
  return g;
}

const queen: RigBuilder = (body, t) => {
  const hull = t.group(body);
  const vessel = t.group(hull);
  vessel.add(t.lit('treacle-bowl', bowl));
  vessel.add(t.lit('treacle-spill', () => spill(4, [0.62, -0.95, 1.9, -2.5], true), false));
  const spill2 = t.lit('treacle-spill-2', () => spill(9, [0.12, -0.3, 1.2, -1.6], false), false);
  const spill3 = t.lit('treacle-spill-3', () => [
    ...spill(17, [0.36, -0.62, 2.35, -2.95], false),
    // Sugar crystals breaking out of the silver.
    ...[0.95, -1.4, 2.2].flatMap((a) => crystal(on(a, 1.35, -0.1), [Math.cos(a) * 1.1, 0, -Math.sin(a) * 1.1], 0.5, 0.17, CRYSTAL_PINK)),
  ], false);
  vessel.add(spill2, spill3);

  // Her glowing gaster heaves up out of the back of the bowl.
  const gaster = t.group(vessel, [0, 2.2, -0.7]);
  const amber = t.lamp('treacle-gaster', () => [ball([0, 0.28, -0.15], [0.83, 0.69, 0.87], AMBER, 0.45)]);
  gaster.add(amber, t.lit('treacle-bands', () => [0, 1, 2].map((i) => {
    const z = -0.52 + i * 0.38;
    const k = Math.sqrt(1 - ((z + 0.15) / 0.86) ** 2);
    return part(new THREE.CylinderGeometry(1, 1, 0.13, 9, 1, true), ANT_DARK, { at: [0, 0.28, z], turn: [Math.PI / 2, 0, 0], scale: [0.86 * k, 1, 0.72 * k] }, 0.1);
  })));

  const chest = t.group(vessel, [0, 2.1, 0.35]);
  chest.add(t.lit('treacle-thorax', () => [
    ball([0, 0.18, -0.15], [0.49, 0.43, 0.51], ANT),
    blob([0, 0.55, 0.12], [0.32, 0.42, 0.3], ANT_DARK),
    // A ruff of sugar lace.
    ...Array.from({ length: 7 }, (_, i) => {
      const a = (i / 7) * Math.PI * 2;
      return bead([Math.sin(a) * 0.38, 0.62, 0.1 + Math.cos(a) * 0.34], [0.19, 0.13, 0.19], i % 2 ? CRYSTAL : CRYSTAL_PINK);
    }),
  ]));
  const head = t.group(chest, [0, 1.12, 0.55]);
  head.scale.setScalar(1.18);
  head.add(t.lit('treacle-head', () => [
    ball([0, 0, 0], [0.56, 0.47, 0.47], 0xb0452c),
    blob([0, -0.24, 0.3], [0.28, 0.2, 0.22], ANT_DARK),
    ...[1, -1].flatMap((s) => [
      cone([s * 0.17, -0.38, 0.46], 0.09, 0.34, PAL.paper, [Math.PI - 0.35, 0, -s * 0.35]),
      box([s * 0.27, 0.41, 0.4], [0.38, 0.09, 0.14], ANT_DARK, [0, s * 0.3, s * 0.22]),
      stick([s * 0.3, 0.3, 0.2], [s * 0.85, 0.72, 0.4], 0.065, 0.05, ANT_DARK),
      stick([s * 0.85, 0.72, 0.4], [s * 1.1, 0.45, 0.75], 0.05, 0.035, ANT_DARK),
      bead([s * 1.1, 0.45, 0.75], [0.12, 0.12, 0.12], TREACLE_LIGHT),
    ]),
  ]));
  const eyes = t.lamp('treacle-eyes', () => [-1, 1].map((s) => blob([s * 0.25, 0.2, 0.43], [0.18, 0.17, 0.11], PAL.flame, 0, 0, 0)));
  head.add(eyes);
  // The bowl's lid, worn askew as a crown.
  const crown = t.group(head, [0.27, 0.37, -0.22]);
  crown.scale.setScalar(0.52);
  crown.add(t.lit('treacle-lid', () => [
    tube([0, 0, 0], 0.66, 0.72, 0.1, SILVER_DARK, [0, 0, 0], 9),
    part(new THREE.SphereGeometry(0.62, 9, 3, 0, Math.PI * 2, 0, Math.PI / 2), SILVER, { at: [0, 0.04, 0], scale: [1, 0.62, 1] }, 0.35),
    tube([0, 0.47, 0], 0.09, 0.14, 0.14, SILVER_DARK),
    blob([0, 0.64, 0], [0.18, 0.18, 0.18], PAL.brass),
    ...Array.from({ length: 7 }, (_, i) => {
      const a = (i / 7) * Math.PI * 2;
      return cone([Math.sin(a) * 0.64, 0.17, Math.cos(a) * 0.64], 0.09, 0.28, PAL.brass);
    }),
  ]));

  // Thin, noble forelegs ending in ladles.
  const foreleg = (s: 1 | -1) => {
    const shoulder = t.group(chest, [s * 0.42, 0.35, 0.1]);
    shoulder.add(t.lit(`treacle-arm-${s}`, () => [
      limb([0, 0, 0], [s * 0.95, 0.4, 0.35], 0.1, 0.09, ANT_DARK, 5),
      bead([s * 0.95, 0.4, 0.35], [0.18, 0.18, 0.18], ANT),
      limb([s * 0.95, 0.4, 0.35], [s * 1.1, -0.35, 1.35], 0.09, 0.07, ANT_DARK, 5),
      limb([s * 1.1, -0.35, 1.35], [s * 1.0, -0.6, 1.65], 0.07, 0.07, SILVER, 5),
      part(new THREE.SphereGeometry(0.36, 7, 3, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), SILVER, { at: [s * 0.98, -0.6, 1.9] }, 0.5),
      part(new THREE.CircleGeometry(0.3, 7), TREACLE_LIGHT, { at: [s * 0.98, -0.59, 1.9], turn: [-Math.PI / 2, 0, 0] }, 0),
      part(new THREE.TorusGeometry(0.35, 0.05, 3, 7), PAL.snow, { at: [s * 0.98, -0.6, 1.9], turn: [Math.PI / 2, 0, 0] }, 0),
    ]));
    return shoulder;
  };
  const al = foreleg(1), ar = foreleg(-1);

  // Courtiers under the bowl carry it: two rows of little legs and heads.
  const bearer = (s: 1 | -1) => [-0.75, 0.55].flatMap((z) => [
    blob([s * 0.95, 0.34, z], [0.34, 0.26, 0.42], ANT_DARK),
    blob([s * 1.14, 0.42, z + 0.38], [0.26, 0.22, 0.23], ANT),
    ...[-0.18, 0.24].flatMap((o) => [
      stick([s * 1.0, 0.34, z + o], [s * 1.5, 0.4, z + o * 1.4], 0.06, 0.05, ANT_DARK),
      stick([s * 1.5, 0.4, z + o * 1.4], [s * 1.68, 0, z + o * 1.7], 0.05, 0.035, ANT_DARK),
    ]),
  ]);
  const bearL = t.lit('treacle-bearers-l', () => bearer(1), false);
  const bearR = t.lit('treacle-bearers-r', () => bearer(-1), false);
  body.add(bearL, bearR);
  const bearEyes = t.lamp('treacle-bearer-eyes', () => [1, -1].flatMap((s) => [-0.75, 0.55].flatMap((z) =>
    [-1, 1].map((e) => bead([s * 1.14 + e * 0.1, 0.46, z + 0.59], [0.08, 0.08, 0.06], PAL.flame)))));
  body.add(bearEyes);

  return {
    height: 4.4, radius: 2.1, flip: 0.45,
    pose(p) {
      const { move, state, k, wind, hit, time } = p;
      const phase = p.foe.phase;
      const windup = state === 'windup', attack = state === 'attack';
      const held = windup ? smooth(k) : attack ? 1 : state === 'recover' ? hit : 0;
      const sway = Math.sin(p.walk * 0.6) * p.gait;
      let y = Math.abs(sway) * 0.1, pitch = 0, roll = sway * 0.05, yaw = 0;
      let headX = Math.sin(time * 1.3) * 0.05, headY = Math.sin(time * 0.7) * 0.15;
      let gasterX = Math.sin(time * 1.7) * 0.05, swell = 1 + Math.sin(time * 1.7) * 0.025, heat = 0;
      // Per foreleg: raise (negative x turn) and spread.
      let lx = Math.sin(time * 1.5) * 0.06, rx = -lx, lo = 0, ro = 0;
      const jitter = p.calm ? 0 : Math.sin(time * 31);

      switch (move) {
        case 'ladle': {
          // Takes turns with each foreleg in a double.
          const left = p.foe.mem.combo !== 1;
          const lift = windup ? smooth(k * 1.2) : 0;
          const drop = attack || state === 'recover' ? hit : 0;
          const a = -lift * 1.35 + drop * 0.32;
          const inward = (lift + drop) * 0.42;
          if (left) { lx += a; lo = -inward; rx -= lift * 0.2; } else { rx += a; ro = -inward; lx -= lift * 0.2; }
          pitch = -lift * 0.16 + drop * 0.17;
          y += lift * 0.25 - drop * 0.18;
          headX += -lift * 0.25 + drop * 0.3;
          roll += (left ? -1 : 1) * lift * 0.1;
          break;
        }
        case 'spikes':
        case 'star': {
          const up = windup ? smooth(k) : 0;
          const slam = attack || state === 'recover' ? hit : 0;
          lx += -up * 1.1 + slam * 0.3; rx += -up * 1.1 + slam * 0.3;
          lo = ro = up * (move === 'star' ? 0.7 : 0.25) + slam * (move === 'star' ? 0.7 : 0);
          y += up * 0.4 - slam * 0.25;
          pitch = -up * 0.12 + slam * 0.14;
          heat = up + slam;
          swell += up * 0.14;
          roll += windup ? jitter * 0.02 * k : 0;
          break;
        }
        case 'pour': {
          const tip = windup ? smooth(k) : 0;
          const fling = attack || state === 'recover' ? hit : 0;
          pitch = -tip * 0.3 + fling * 0.3;
          gasterX += -tip * 0.5 + fling * 0.6;
          lx += -tip * 0.5 - fling * 0.9; rx += -tip * 0.5 - fling * 0.9;
          headX += -tip * 0.3;
          heat = tip * 0.6;
          break;
        }
        case 'court': {
          const drum = (windup || attack) && !p.calm ? Math.sin(time * 14) * 0.35 : 0;
          lx += -held * 0.7 + drum; rx += -held * 0.7 - drum;
          headX -= held * 0.4;
          y += held * 0.2;
          heat = held * 0.5;
          break;
        }
        case 'cubes': {
          const up = windup ? smooth(k) : 0;
          const toss = attack || state === 'recover' ? hit : 0;
          lo = ro = up * 0.8 + toss * 0.3;
          lx += -up * 0.4 - toss * 1.3; rx += -up * 0.4 - toss * 1.3;
          y -= up * 0.2;
          y += toss * 0.35;
          headX += up * 0.3 - toss * 0.4;
          break;
        }
        case 'spin': {
          const speed = p.calm ? 5 : 16;
          yaw = windup ? -smooth(k) * 1.2 : attack ? -1.2 + p.foe.time * speed : 0;
          const wide = windup ? smooth(k) : attack ? 1 : state === 'recover' ? hit * 0.3 : 0;
          lo = ro = wide * 0.9;
          lx -= wide * 0.3; rx -= wide * 0.3;
          y += windup ? -wide * 0.18 : 0;
          if (state === 'recover') { roll += Math.sin(time * 5) * 0.09 * hit; headY = Math.sin(time * 7) * 0.5 * hit; }
          break;
        }
        case 'brittle': {
          // Both ladles up, a slam for the first tiles and a second for the rest.
          const again = attack ? clamp01((p.foe.time - 0.6) / 0.25) : 1;
          const up = windup ? smooth(k * 1.3) : attack ? Math.sin(Math.PI * again) * 0.7 : 0;
          const slam = attack ? (again >= 1 ? 1 : 1 - Math.sin(Math.PI * again)) : state === 'recover' ? hit : 0;
          lx += -up * 1.5 + slam * 0.55; rx += -up * 1.5 + slam * 0.55;
          lo = ro = up * 0.15 + slam * 0.25;
          y += up * 0.5 - slam * 0.35;
          pitch = -up * 0.22 + slam * 0.2;
          headX += -up * 0.2 + slam * 0.3;
          heat = slam * 0.4;
          break;
        }
        case 'glass': {
          // Gathers to her chest, then flicks the shards out wave by wave.
          const gather = windup ? smooth(k) : 0;
          const flick = attack ? 1 - clamp01((p.foe.time % 0.6) * 3.5) : 0;
          const open = attack ? 1 : state === 'recover' ? hit : 0;
          lo = ro = -gather * 0.45 + open * 0.55 + flick * 0.35;
          lx += -gather * 0.8 - open * 0.4 - flick * 0.4; rx += -gather * 0.8 - open * 0.4 - flick * 0.4;
          pitch = gather * 0.2 - open * 0.15 + flick * 0.1;
          headX += gather * 0.4 - open * 0.2;
          swell += gather * 0.12;
          heat = gather + flick * 0.5;
          roll += windup ? jitter * 0.025 * k : 0;
          break;
        }
        case 'roar': {
          const up = state === 'recover' ? Math.sin(Math.PI * clamp01(k)) : 0;
          y += up * 0.4;
          lo = ro = up * 0.8;
          lx -= up * 0.9; rx -= up * 0.9;
          headX -= up * 0.4;
          roll += up * jitter * 0.05;
          heat = up;
          break;
        }
      }

      hull.position.set(0, y, 0);
      hull.rotation.set(pitch, yaw, roll);
      chest.rotation.set(state === 'dying' ? 0 : -pitch * 0.3, 0, 0);
      head.rotation.set(headX, headY, 0);
      // The lid slips further askew as she loses her temper.
      crown.rotation.set(-0.35 - (phase >= 3 ? 0.12 : 0), 0, -0.42 - Math.max(0, phase - 1) * 0.12 + (phase >= 3 && !p.calm ? Math.sin(time * 9) * 0.05 : 0));
      gaster.rotation.set(gasterX, 0, 0);
      gaster.scale.setScalar(swell + Math.max(0, phase - 1) * 0.07);
      al.rotation.set(lx, lo, 0);
      ar.rotation.set(rx, -ro, 0);
      bearL.position.set(0, Math.max(0, Math.cos(p.walk)) * 0.1 * p.gait, Math.sin(p.walk) * 0.14 * p.gait);
      bearR.position.set(0, Math.max(0, -Math.cos(p.walk)) * 0.1 * p.gait, -Math.sin(p.walk) * 0.14 * p.gait);
      bearL.rotation.y = bearR.rotation.y = bearEyes.rotation.y = attack && move === 'spin' ? yaw : 0;
      spill2.visible = phase >= 2 || state === 'dying';
      spill3.visible = phase >= 3 || state === 'dying';

      const dying = state === 'dying' ? 1 - smooth(k) * 0.85 : 1;
      const pulse = p.calm ? 0 : Math.sin(time * (2 + phase * 2)) * 0.07;
      const glowing = (0.85 + Math.max(0, phase - 1) * 0.18 + heat * 0.45 + pulse) * dying;
      amber.material.color.setRGB(glowing, glowing * (1 - Math.max(0, phase - 1) * 0.1), glowing);
      eyes.material.color.setRGB(1, 1 - Math.max(0, phase - 1) * 0.3, 1 - Math.max(0, phase - 1) * 0.5).multiplyScalar(state === 'dying' ? dying : 1 + wind * 0.5);
    },
  };
};

export const sugar = {
  tongsman: { rig: tongsman, shell: [ANT, SILVER] },
  prismite: { rig: prismite, shell: [CRYSTAL_PINK, PAL.teal] },
  treacle: { rig: queen, shell: [SILVER, TREACLE] },
} satisfies Record<string, Look>;
