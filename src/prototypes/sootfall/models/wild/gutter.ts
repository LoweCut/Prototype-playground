/** The Gutterworks: rigs for the paperclip skater, the umbrella shrimp and Madam Hairclog. */
import * as THREE from 'three';
import { WHIP, whipFan } from '../../sim/wild/gutter';
import { PAL, rng } from '../kit';
import { blob, box, clamp01, cone, flat, limb, out, smooth, tube, type Look, type RigBuilder, type V3 } from '../shapes';

// ---------- Skimmer ----------

/** A flat wire ribbon along a path: paperclips for a couple of triangles a bend. */
function wire(points: V3[], w: number, colour: number): THREE.BufferGeometry {
  const tris: V3[] = [];
  for (let i = 0; i + 1 < points.length; i++) {
    const [ax, ay, az] = points[i]!, [bx, by, bz] = points[i + 1]!;
    const len = Math.hypot(bx - ax, bz - az) || 1;
    const nx = (-(bz - az) / len) * w, nz = ((bx - ax) / len) * w;
    const ex = ((bx - ax) / len) * w, ez = ((bz - az) / len) * w;
    const a: V3 = [ax - ex + nx, ay, az - ez + nz], b: V3 = [ax - ex - nx, ay, az - ez - nz];
    const c: V3 = [bx + ex + nx, by, bz + ez + nz], d: V3 = [bx + ex - nx, by, bz + ez - nz];
    tris.push(a, b, c, b, d, c);
  }
  return flat(tris, colour);
}

/** A paperclip ski, its front end bent up. */
function clip(x: number, z: number, side: number, colour: number): THREE.BufferGeometry {
  const at = (px: number, pz: number, y = 0.05): V3 => [x + px * side + pz * side * 0.12, y, z + pz];
  return wire([
    at(-0.02, -0.12), at(-0.02, 0.18), at(0.02, 0.22), at(0.06, 0.18), at(0.06, -0.22), at(0.01, -0.28), at(-0.05, -0.28), at(-0.11, -0.22),
    at(-0.11, 0.26), at(-0.05, 0.35), at(0.06, 0.35), at(0.12, 0.27), at(0.12, -0.05), at(0.12, -0.14, 0.14),
  ], 0.028, colour);
}

const skimmer: RigBuilder = (body, t) => {
  const torso = t.group(body, [0, 0.55, 0]);
  torso.add(t.lit('skimmer-body', () => [
    blob([0, 0, -0.2], [0.17, 0.13, 0.46], PAL.rust, 1),
    blob([0, 0.08, -0.26], [0.08, 0.07, 0.34], PAL.ember),
    blob([0, 0.04, 0.28], [0.21, 0.18, 0.2], PAL.copper),
    limb([0.06, 0.12, 0.38], [0.3, 0.4, 0.62], 0.025, 0.012, PAL.woodDark, 3),
    limb([-0.06, 0.12, 0.38], [-0.3, 0.4, 0.62], 0.025, 0.012, PAL.woodDark, 3),
    // Little grabbing arms.
    ...[1, -1].flatMap((s) => [
      limb([s * 0.1, -0.05, 0.32], [s * 0.26, -0.1, 0.5], 0.035, 0.03, PAL.woodDark, 3),
      limb([s * 0.26, -0.1, 0.5], [s * 0.12, -0.22, 0.62], 0.03, 0.015, PAL.woodDark, 3),
    ]),
  ]));
  torso.add(t.lamp('skimmer-eyes', () => [-1, 1].map((s) => blob([s * 0.14, 0.12, 0.38], [0.095, 0.095, 0.08], PAL.flame, 0, 0, 0))));
  const side = (s: 1 | -1) => () => [
    ...([[0.12, 0.62, 0.62, 0.52], [-0.12, -0.56, 0.76, -0.66]] as const).flatMap(([hz, kz, fx, fz]) => {
      const knee: V3 = [s * 0.55, 0.78, kz * 0.7];
      return [
        limb([s * 0.12, 0.55, hz], knee, 0.04, 0.035, PAL.woodDark, 3),
        limb(knee, [s * fx, 0.07, fz], 0.035, 0.022, PAL.woodDark, 3),
        clip(s * fx, fz, s, PAL.china),
      ];
    }),
  ];
  const l = t.lit('skimmer-legs-l', side(1), false);
  const r = t.lit('skimmer-legs-r', side(-1), false);
  body.add(l, r);
  return {
    height: 0.95, radius: 0.7,
    pose(p) {
      const busy = p.move === 'pass' || p.move === 'zigzag';
      const coil = busy && p.state === 'windup' ? smooth(p.k * 1.6) : 0;
      const dash = busy && p.state === 'attack' ? 1 : 0;
      const coast = busy && p.state === 'recover' ? 1 - smooth(p.k) : 0;
      // Skating strokes: one side pushes out while the other slides.
      const stroke = Math.sin(p.time * 4 + p.foe.uid) * p.gait;
      const wobble = p.calm ? 0 : Math.sin(p.time * 14) * coast * 0.12;
      torso.position.set(0, 0.55 - coil * 0.24 - dash * 0.12 - coast * 0.14 + Math.sin(p.time * 2.5) * 0.02, -coil * 0.22 + dash * 0.18);
      // The double pass winds up rocking side to side and leans hard into each leg.
      const lean = p.move === 'zigzag' ? (p.state === 'windup' ? Math.sin(p.k * Math.PI * 3) * 0.5 : dash * ((p.foe.mem.n ?? 0) ? -0.55 : 0.55)) : 0;
      torso.rotation.set(coil * 0.25 + dash * 0.18 - coast * 0.2, stroke * 0.12 + lean * 0.4, wobble + stroke * 0.06 + lean);
      for (const [leg, s] of [[l, 1], [r, -1]] as const) {
        const push = Math.max(0, stroke * s);
        leg.position.set(s * (push * 0.08 + coil * 0.06), 0, -push * 0.12 - coil * 0.1 - dash * 0.28 + coast * 0.12);
        leg.rotation.set(0, s * (-push * 0.12 - coil * 0.18 + coast * 0.3) + wobble, 0);
        leg.scale.set(1 + coil * 0.18 - dash * 0.15 + coast * 0.15, 1 - coil * 0.25 - coast * 0.15, 1 + dash * 0.12);
      }
    },
  };
};

// ---------- Brolly ----------

const PANELS = [PAL.coal, PAL.paper, PAL.teal, PAL.flame];
const CORAL = 0xe08660, SHELL = 0xc4604a; // ember and rose, mixed

const brolly: RigBuilder = (body, t) => {
  const shrimp = t.group(body, [0, 0, -0.12]);
  shrimp.add(t.lit('brolly-shrimp', () => {
    const g: THREE.BufferGeometry[] = [
      blob([0, 0.42, 0.02], [0.22, 0.22, 0.22], CORAL),
      blob([0, 0.4, -0.21], [0.19, 0.18, 0.16], SHELL),
      blob([0, 0.31, -0.39], [0.16, 0.15, 0.14], CORAL),
      blob([0, 0.19, -0.49], [0.12, 0.11, 0.11], SHELL),
    ];
    // Tail fan.
    for (const x of [-1, 0, 1]) g.push(flat([[0, 0.16, -0.52], [x * 0.2 - 0.09, 0.05, -0.76], [x * 0.2 + 0.09, 0.05, -0.76]], x ? CORAL : SHELL));
    for (const s of [1, -1]) {
      for (const z of [-0.28, -0.1, 0.08]) g.push(limb([s * 0.1, 0.3, z], [s * 0.28, 0.02, z + 0.04], 0.028, 0.015, SHELL, 3));
    }
    return g;
  }));
  const head = t.group(shrimp, [0, 0.56, 0.08]);
  head.add(t.lit('brolly-head', () => [
    blob([0, 0.04, 0.02], [0.18, 0.18, 0.17], CORAL, 1),
    cone([0, 0.14, 0.2], 0.05, 0.24, SHELL, [1.1, 0, 0]),
    ...[1, -1].flatMap((s) => [
      limb([s * 0.08, 0.14, 0.06], [s * 0.19, 0.5, 0.1], 0.04, 0.035, SHELL, 3),
      limb([s * 0.06, 0.1, 0.12], [s * 0.5, 0.56, -0.08], 0.018, 0.012, PAL.paper, 3),
      limb([s * 0.5, 0.56, -0.08], [s * 0.66, 0.34, -0.46], 0.012, 0.008, PAL.paper, 3),
    ]),
  ]));
  head.add(t.lamp('brolly-eyes', () => [-1, 1].map((s) => blob([s * 0.2, 0.54, 0.12], [0.105, 0.11, 0.09], PAL.flame, 0, 0, 0))));
  const mouth = t.group(head, [0, -0.02, 0.26]);
  mouth.add(t.lamp('brolly-puff', () => [blob([0, 0, 0], [0.14, 0.14, 0.14], 0xa9d4e8, 0, 0, 0.3)]));

  // The umbrella's axis is its own +z.
  const hold = t.group(body, [0, 0.6, 0.36]);
  hold.add(t.lit('brolly-stick', () => [
    limb([0, 0, 0.26], [0.04, -0.1, -0.3], 0.028, 0.028, PAL.straw, 4),
    limb([0.04, -0.1, -0.3], [0.14, 0.0, -0.3], 0.04, 0.03, SHELL, 4),
  ]));
  const canopy = t.group(hold);
  canopy.add(t.lit('brolly-canopy', () => {
    const g: THREE.BufferGeometry[] = [];
    const rim = (i: number, r = 0.65): V3 => [Math.sin((i / 8) * Math.PI * 2) * r, Math.cos((i / 8) * Math.PI * 2) * r, 0];
    for (let i = 0; i < 8; i++) {
      const a = rim(i), b = rim(i + 1), m = rim(i + 0.5, 0.68);
      g.push(flat([[0, 0, 0.2], a, m, [0, 0, 0.2], m, b], PANELS[i % 4]!));
      if (i % 2 === 0) g.push(limb([0, 0, 0.21], [a[0], a[1], 0.01], 0.014, 0.014, PAL.woodDark, 3));
    }
    g.push(cone([0, 0, 0.27], 0.045, 0.14, PAL.straw, [Math.PI / 2, 0, 0]));
    return g;
  }));
  return {
    height: 1.3, radius: 0.6,
    pose(p) {
      const k = p.k;
      const stream = p.move === 'stream';
      const snap = p.move === 'snap';
      const peek = stream ? (p.state === 'windup' ? smooth(k * 2) : p.state === 'attack' ? 1 : p.state === 'recover' ? 1 - smooth(k * 2) : 0) : 0;
      const shut = snap && p.state === 'windup' ? smooth(k * 1.8) : 0;
      const burst = snap ? (p.state === 'attack' ? out(k * 2.5) : p.state === 'recover' ? 1 - smooth(k * 1.6) : 0) : 0;
      const puffing = stream && p.state === 'attack' ? Math.abs(Math.sin(p.foe.time * (Math.PI / 0.15))) : 0;
      const bob = Math.sin(p.time * 2.6 + p.foe.uid) * 0.02 + Math.abs(Math.sin(p.walk)) * 0.05 * p.gait;

      shrimp.position.set(0, bob, -0.12 - shut * 0.14 + burst * 0.1);
      shrimp.rotation.set(0, Math.sin(p.walk) * 0.1 * p.gait, 0);
      head.position.set(0, 0.56 + peek * 0.2 - shut * 0.1, 0.08 + peek * 0.04);
      head.rotation.set(-peek * 0.15 + shut * 0.3 - puffing * 0.15, Math.sin(p.time * 1.4) * 0.15 * (1 - p.wind), 0);
      mouth.visible = peek > 0.1 && p.state !== 'recover';
      mouth.scale.setScalar(p.state === 'windup' ? 0.3 + k * 1.1 : 0.5 + puffing * 0.6);

      // Peek: the brolly dips and swings aside. Snap: furls, then bangs open.
      hold.position.set(peek * 0.3, 0.6 + bob - peek * 0.14 - burst * 0.1, 0.36 - shut * 0.14 + burst * 0.3);
      hold.rotation.set(-0.85 + peek * 0.3 + shut * 0.65 + burst * 0.75, peek * 0.55, Math.sin(p.walk) * 0.08 * p.gait);
      const wide = 1 - shut * 0.62 + burst * 0.55;
      canopy.scale.set(wide, wide, 1 + shut * 2.4 - burst * 0.4);
      canopy.rotation.z = burst * 0.4;

      const on = p.state === 'windup' ? smooth(k * 2) : p.state === 'attack' ? 1 : p.state === 'recover' ? 1 - smooth(k * 2) : 0;
      if (p.move === 'jet') {
        // Furls the brolly into a nozzle and levels it down the line.
        const kick = p.state === 'attack' && !p.calm ? Math.abs(Math.sin(p.foe.time * (Math.PI / 0.3))) : 0;
        hold.position.set(0, 0.6 + bob + on * 0.05, 0.36 + on * 0.25 - kick * 0.2);
        hold.rotation.set(-0.85 * (1 - on), 0, 0);
        canopy.scale.set(1 - on * 0.65, 1 - on * 0.65, 1 + on * 2.2);
        head.rotation.x = on * 0.25;
      } else if (p.move === 'shower') {
        // Holds it up overhead and pumps it.
        const pump = p.state === 'windup' && !p.calm ? Math.abs(Math.sin(k * Math.PI * 3)) * 0.22 : 0;
        hold.position.set(0, 0.6 + bob + on * 0.55 + pump, 0.36 - on * 0.3);
        hold.rotation.set(-0.85 - on * 0.72, 0, 0);
        canopy.scale.set(1 + on * 0.3, 1 + on * 0.3, 1 - on * 0.3);
        canopy.rotation.z = p.calm ? 0 : p.time * 5 * on;
      }
    },
  };
};

// ---------- Madam Hairclog ----------

// Wet black hair, lifted a little off the dark floor: mixes of soot, plum and wood.
const HAIR = 0x2b1f2a, SHEEN = 0x604558, BROWN = 0x6d4c42;

/** Loose wet strands: short bent limbs scattered over an ellipsoid. */
function strands(seed: number, count: number, at: V3, size: V3, len: number, r: number, colours: number[]): THREE.BufferGeometry[] {
  const rand = rng(seed);
  const g: THREE.BufferGeometry[] = [];
  for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI * 2 + rand() * 0.5;
    const h = rand() * 1.5 - 0.45;
    const c = Math.cos(Math.min(1.3, h));
    const p: V3 = [at[0] + Math.sin(a) * size[0] * c, at[1] + Math.sin(h) * size[1], at[2] + Math.cos(a) * size[2] * c];
    const q: V3 = [p[0] + Math.sin(a + 0.7) * len * 0.6, p[1] - len * (0.2 + rand() * 0.5), p[2] + Math.cos(a + 0.7) * len * 0.6];
    const e: V3 = [q[0] + Math.sin(a) * len * 0.25, Math.max(0.03, q[1] - len * 0.7), q[2] + Math.cos(a) * len * 0.25];
    const colour = colours[i % colours.length]!;
    g.push(limb(p, q, r, r * 0.8, colour, 3), limb(q, e, r * 0.8, r * 0.2, colour, 3));
  }
  return g;
}

function comb(at: V3, tilt: V3, colour: number): THREE.BufferGeometry[] {
  const g = [box([0, 0, 0], [0.95, 0.2, 0.09], colour)];
  for (let i = 0; i < 6; i++) g.push(box([-0.4 + i * 0.16, -0.27, 0], [0.055, 0.36, 0.06], colour));
  return g.map((x) => x.rotateZ(tilt[2]).rotateY(tilt[1]).rotateX(tilt[0]).translate(...at));
}

const pin = (a: V3, b: V3, knob: number): THREE.BufferGeometry[] => [limb(a, b, 0.035, 0.035, PAL.brass, 4), blob(b, [0.13, 0.13, 0.13], knob)];

const hairclog: RigBuilder = (body, t) => {
  const whole = t.group(body);
  const mass = t.group(whole);
  mass.add(t.lit('clog-mass', () => [
    blob([0, 0.85, -0.15], [1.35, 1.05, 1.3], HAIR, 1, 0.16, 0.2),
    blob([0, 0.35, -0.1], [1.6, 0.45, 1.55], HAIR, 0, 0.2),
    blob([0, 1.75, 0.02], [0.95, 0.75, 0.88], HAIR, 1, 0.12),
    ...strands(5, 12, [0, 0.95, -0.15], [1.34, 1.02, 1.3], 0.7, 0.1, [SHEEN, BROWN, SHEEN, PAL.plum]),
    // A lost bobble and a slide, so her back isn't a blank heap.
    ...[0, 1, 2, 3, 4].map((i) => blob([0.55 + Math.sin(i * 1.257) * 0.27, 1.55 + Math.cos(i * 1.257) * 0.27, -1.12], [0.13, 0.13, 0.13], PAL.rose)),
    box([-0.62, 1.3, -1.32], [0.75, 0.14, 0.1], PAL.flame, [0.3, 0.3, 0.5]),
  ]));

  const head = t.group(whole, [0, 1.75, 0.1]);
  head.add(t.lit('clog-do', () => [
    // The towering hairdo, coil on coil.
    blob([0, 0.66, -0.2], [0.78, 0.42, 0.72], SHEEN, 1, 0.16),
    blob([0.1, 1.14, -0.24], [0.6, 0.38, 0.55], HAIR, 0, 0.18),
    blob([-0.06, 1.52, -0.22], [0.4, 0.34, 0.38], SHEEN, 0, 0.16),
    ...[0.62, 1.08, 1.45].map((y, i) => tube([0, y, -0.22], 0.74 - i * 0.18, 0.78 - i * 0.18, 0.09, BROWN, [0.12 - i * 0.1, 0, i % 2 ? 0.14 : -0.12], 9)),
    ...comb([0.72, 1.06, 0.18], [0, 0.5, -0.65], 0x58a8a0),
    ...comb([-0.66, 1.52, -0.05], [0, -0.3, 0.75], 0xd87884),
    ...pin([-0.3, 0.8, -0.1], [-1.15, 1.02, 0.15], PAL.flame),
    ...pin([0.2, 1.4, -0.2], [0.75, 1.9, -0.2], PAL.china),
    ...pin([-0.1, 1.55, -0.2], [-0.35, 2.12, -0.05], PAL.coal),
    // Heavy wet fringe over the brow.
    ...[-2.6, -1.3, 0, 1.3, 2.6].map((i) => limb([i * 0.1, 0.55, 0.5], [i * 0.27, 0.3 + (Math.abs(i) === 1.3 ? 0.08 : 0) + Math.abs(i) * -0.03, 0.86 - Math.abs(i) * 0.08], 0.14, 0.03, i ? SHEEN : BROWN, 4)),
  ]));
  const eye = (s: 1 | -1) => {
    const g = t.group(head, [s * 0.36, 0.02, 0.8]);
    g.add(t.lit('clog-cap', () => {
      const parts = [tube([0, 0, 0], 0.27, 0.27, 0.12, PAL.tin, [Math.PI / 2, 0, 0], 12)];
      for (let i = 0; i < 7; i++) {
        const a = (i / 7) * Math.PI * 2;
        parts.push(box([Math.sin(a) * 0.28, Math.cos(a) * 0.28, -0.02], [0.08, 0.08, 0.11], PAL.china, [0, 0, -a]));
      }
      return parts;
    }));
    g.add(t.lamp('clog-eye', () => [blob([0, 0, 0.07], [0.19, 0.19, 0.05], PAL.flame, 0, 0, 0), blob([0, -0.01, 0.12], [0.05, 0.11, 0.02], PAL.coal, 0, 0, 0)]));
    return g;
  };
  const eyeL = eye(1), eyeR = eye(-1);

  const chain = t.group(whole, [0, 1.5, 0]);
  chain.add(t.lit('clog-chain', () => {
    const g: THREE.BufferGeometry[] = [];
    for (let i = -5; i <= 5; i++) {
      const a = i * 0.224;
      const y = -0.62 * Math.cos((i / 5) * 1.45);
      g.push(box([Math.sin(a) * 1.4, y + 0.07, Math.cos(a) * 1.36 - 0.05], i % 2 ? [0.23, 0.08, 0.08] : [0.12, 0.18, 0.08], PAL.china, [0, a, i * -0.07]));
    }
    // The plug.
    g.push(tube([0, -0.78, 1.42], 0.3, 0.3, 0.1, PAL.coal, [1.35, 0, 0], 10));
    g.push(tube([0, -0.79, 1.5], 0.19, 0.22, 0.1, PAL.copper, [1.35, 0, 0], 10));
    g.push(box([0, -0.62, 1.4], [0.08, 0.16, 0.06], PAL.china));
    return g;
  }));

  const arm = (s: 1 | -1) => {
    const g = t.group(whole, [s * 1.05, 1.45, 0.15]);
    g.add(t.lit(`clog-arm-${s}`, () => {
      const elbow: V3 = [s * 0.75, -0.55, 0.45], hand: V3 = [s * 0.9, -1.22, 1.1];
      const parts = [
        limb([0, 0, 0], elbow, 0.34, 0.22, HAIR, 4), blob(elbow, [0.26, 0.26, 0.26], SHEEN, 0, 0.2),
        limb(elbow, hand, 0.22, 0.28, HAIR, 4), blob(hand, [0.34, 0.23, 0.34], SHEEN, 0, 0.2),
      ];
      for (let i = -1; i <= 1; i++) {
        const mid: V3 = [hand[0] + i * 0.3, -1.36, hand[2] + 0.34 - Math.abs(i) * 0.05];
        parts.push(limb(hand, mid, 0.1, 0.07, BROWN, 3), limb(mid, [mid[0] + i * 0.28, -1.42, mid[2] + 0.38], 0.07, 0.015, SHEEN, 3));
      }
      parts.push(limb([s * 0.3, -0.2, 0.2], [s * 0.45, -1.1, 0.2], 0.08, 0.02, SHEEN, 3), limb(elbow, [s * 0.95, -1.35, 0.35], 0.09, 0.02, BROWN, 3));
      return parts;
    }));
    return g;
  };
  const armL = arm(1), armR = arm(-1);

  // Ends trailing round the floor; this is what flares out when she spins.
  const skirt = t.group(whole, [0, 0, -0.1]);
  skirt.add(t.lit('clog-skirt', () => {
    const rand = rng(21);
    const g: THREE.BufferGeometry[] = [];
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2;
      const p = (r: number, y: number, turn: number): V3 => [Math.sin(a + turn) * r, y, Math.cos(a + turn) * r];
      const far = 1.95 + rand() * 0.5;
      g.push(limb(p(1.2, 0.5, 0), p(1.68, 0.14, 0.2), 0.16, 0.1, i % 2 ? HAIR : SHEEN, 3), limb(p(1.68, 0.14, 0.2), p(far, 0.05, 0.55), 0.1, 0.02, i % 3 ? SHEEN : BROWN, 3));
    }
    return g;
  }));

  const mess2 = t.lit('clog-mess-2', () => [
    ...strands(31, 6, [0, 1.3, -0.2], [1.3, 0.9, 1.2], 0.85, 0.08, [PAL.ash, BROWN]),
    // A lost toothbrush.
    limb([-0.8, 1.6, 0.2], [-1.75, 2.35, 0.45], 0.08, 0.07, PAL.chinaBlue, 5),
    box([-1.82, 2.4, 0.46], [0.36, 0.14, 0.16], PAL.chinaBlue, [0, 0, -0.67]),
    box([-1.88, 2.33, 0.55], [0.3, 0.12, 0.14], PAL.snow, [0, 0, -0.67]),
  ]);
  const mess3 = t.lit('clog-mess-3', () => [
    ...strands(47, 7, [0, 2.4, -0.2], [0.9, 0.9, 0.85], 1.1, 0.09, [PAL.ash, PAL.plum, SHEEN]),
    ...comb([1.25, 1.35, -0.3], [0, 1.2, -1.2], PAL.straw),
    ...pin([0.8, 1.2, 0.4], [1.7, 1.75, 0.75], PAL.rose),
  ]);
  whole.add(mess2, mess3);

  // Whips: one unit long, stretched along whatever lines were warned.
  const whips = [0, 1, 2].map((n) => {
    const g = t.group(body, [0, 0.5, 0]);
    g.add(t.lit('clog-whip', () => {
      const parts: THREE.BufferGeometry[] = [];
      const at = (i: number): V3 => [Math.sin(i * 1.9) * 0.2 * (i > 0 && i < 5 ? 1 : 0), Math.sin(i * 1.5) * 0.12 - i * 0.063, i / 5];
      for (let i = 0; i < 5; i++) parts.push(limb(at(i), at(i + 1), 0.32 - i * 0.05, 0.27 - i * 0.05, i % 2 ? SHEEN : HAIR, 4));
      return parts;
    }));
    g.visible = n < 0;
    return g;
  });

  const drain = t.group(body);
  drain.add(t.lit('clog-drain', () => {
    const g: THREE.BufferGeometry[] = [tube([0, 0.03, 0], 1.0, 1.1, 0.06, PAL.void, [0, 0, 0], 12)];
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2;
      const p = (r: number, turn: number, y: number): V3 => [Math.sin(a + turn) * r, y, Math.cos(a + turn) * r];
      g.push(limb(p(0.25, 1.6, 0.1), p(0.9, 0.8, 0.14), 0.04, 0.09, SHEEN, 3), limb(p(0.9, 0.8, 0.14), p(1.55, 0, 0.05), 0.09, 0.02, HAIR, 3));
    }
    for (const s of [1, -1]) g.push(blob([s * 0.3, 0.16, 0.3], [0.16, 0.11, 0.16], PAL.flame, 0, 0, 0));
    return g;
  }));

  return {
    height: 4.2, radius: 1.9, flip: 0.5,
    pose(p) {
      const { move, state, k, wind, hit, time } = p;
      const phase = p.foe.phase;
      const up = state === 'windup' ? smooth(k) : state === 'attack' ? 1 : state === 'recover' ? 1 - smooth(k * 1.5) : 0;
      const breathe = Math.sin(time * 1.7);
      const sway = Math.sin(p.walk * 0.6) * p.gait;

      let y = 0, z = 0, pitch = 0, yaw = 0, roll = sway * 0.07;
      let squash = 1 + breathe * 0.02, flare = 1;
      // Arms: lift (up and back), spread, reach forward.
      let lift = breathe * 0.03, spread = 0, reach = 0, headTip = 0, twirl = 0;

      switch (move) {
        case 'whip':
        case 'lash':
          // Rears back with arms high, then throws herself forward.
          pitch = -wind * 0.22 + hit * 0.2;
          lift += -wind * 1.0 + hit * 0.25; spread = wind * 0.5 - hit * 0.2;
          squash += wind * 0.1 - hit * 0.08; headTip = -wind * 0.2 + hit * 0.3;
          break;
        case 'drag':
          spread = wind * 0.9 - hit * 0.55;
          lift += -wind * 0.55 + hit * 0.1;
          z = state === 'attack' ? 0.6 - smooth(k) * 0.9 : -wind * 0.3;
          reach = state === 'attack' ? 0.8 - smooth(k) * 1.1 : state === 'recover' ? -hit * 0.3 : wind * 0.3;
          pitch = hit * 0.22;
          break;
        case 'drop':
          squash += state === 'windup' ? -smooth(k) * 0.22 : hit * 0.25;
          lift += -up * 1.5; spread = up * 0.2; headTip = -up * 0.35;
          break;
        case 'flood': {
          // Gathers the water up behind her in both arms, then bowls it down the hall.
          const gather = state === 'windup' ? smooth(k * 1.3) : 0;
          const throwIt = state === 'attack' ? 1 : state === 'recover' ? hit : 0;
          pitch = -gather * 0.38 + throwIt * 0.35;
          z = -gather * 0.6 + throwIt * 0.8;
          lift += gather * 0.6 - throwIt * 0.9; spread = gather * 1.0 + throwIt * 0.5;
          squash += gather * 0.18 - throwIt * 0.25;
          headTip = -gather * 0.25 + throwIt * 0.3;
          break;
        }
        case 'crossjets': {
          // Arms flung straight out like a tap head, turning an eighth for the second set.
          const out_ = state === 'windup' ? smooth(k * 1.5) : state === 'attack' ? 1 : state === 'recover' ? hit : 0;
          spread = out_ * 1.45; lift += -out_ * 0.6; flare = 1 + out_ * 0.35;
          squash += state === 'windup' ? -smooth(k) * 0.12 : state === 'attack' ? 0.18 : 0;
          twirl = state === 'attack' ? smooth((p.foe.time - 0.45) / 0.3) * (Math.PI / 4) : 0;
          headTip = -out_ * 0.2;
          break;
        }
        case 'spin': {
          const wound = state === 'windup' ? smooth(k) : 0;
          twirl = state === 'attack' ? (p.calm ? k * 2 : out(k) * 4) * Math.PI * 2 : -wound * 1.2;
          const wide = state === 'attack' ? 1 : state === 'recover' ? hit : 0;
          flare = 1 - wound * 0.25 + wide * 0.9;
          spread = -wound * 0.4 + wide * 1.3; lift += -wide * 0.55;
          squash -= wound * 0.14;
          break;
        }
        case 'spiral':
          squash += up * 0.14 + (state === 'attack' && !p.calm ? Math.sin(p.foe.time * 18) * 0.04 : 0);
          lift += -up * 0.7; spread = up * 0.9; headTip = -up * 0.25;
          yaw = state === 'attack' ? Math.sin(p.foe.time * 2.6) * 0.45 : 0;
          break;
        case 'sink':
          if (state === 'windup') {
            squash -= smooth(k) * 0.55; flare = 1 + smooth(k) * 0.25;
            twirl = smooth(k) * smooth(k) * 5; y = -smooth(clamp01((k - 0.5) * 2)) * 0.8;
          } else if (state === 'recover') {
            // Bursts back up.
            const pop = 1 - smooth(k * 2.5);
            squash += pop * 0.28; lift += -pop * 1.2; spread = pop * 0.8;
          }
          break;
        case 'roar': {
          const r = Math.sin(Math.PI * clamp01(k));
          squash += r * 0.16; lift += -r * 1.3; spread = r * 0.6; headTip = -r * 0.3;
          if (!p.calm) roll += Math.sin(time * 26) * r * 0.05;
          break;
        }
      }
      if (state === 'stagger' || p.foe.stunned > 0) { squash -= 0.15; lift += 0.2; headTip = 0.35; }

      const dead = state === 'dying';
      const under = !!p.foe.mem.away && !dead;
      whole.visible = !under;
      drain.visible = under;
      if (under) {
        // The plughole grows where she is about to come up.
        const near = p.foe.mem.n ? clamp01((p.foe.time - 0.5) / 1.1) : 0;
        drain.scale.setScalar(1.2 + near * 0.8);
        drain.rotation.y = p.calm ? 0 : time * (3 + near * 6);
        drain.position.y = p.calm ? 0 : Math.sin(time * 30) * near * 0.04;
      }

      const wet = 1 / Math.sqrt(Math.max(0.3, squash));
      whole.position.set(0, y, z);
      whole.rotation.set(pitch, yaw + twirl, roll);
      whole.scale.set(wet, squash, wet);
      head.position.set(0, 1.75 + Math.abs(sway) * 0.06, 0.1);
      head.rotation.set(headTip, Math.sin(time * 0.9) * 0.1 * (1 - wind), (phase >= 3 ? 0.14 : 0) + breathe * 0.02 - sway * 0.08);
      chain.rotation.set(-pitch * 0.5 + hit * -0.12, 0, sway * 0.1 + breathe * 0.012);
      chain.scale.setScalar(flare > 1 ? 1 + (flare - 1) * 0.1 : 1);
      for (const [g, s] of [[armL, 1], [armR, -1]] as const) {
        const stride = sway * s;
        g.position.set(s * 1.05, 1.45, 0.15 + reach + stride * 0.2);
        g.rotation.set(lift + Math.max(0, stride) * -0.2, s * spread, s * Math.max(0, -lift) * 0.35);
      }
      skirt.scale.set(flare, 1, flare);
      skirt.rotation.y = twirl * 0.5 + Math.sin(time * 0.8) * 0.05 + sway * 0.1;
      mess2.visible = phase >= 2 || dead;
      mess3.visible = phase >= 3 || dead;
      eyeL.scale.setScalar(1 + wind * 0.15);
      eyeR.scale.setScalar(phase >= 3 ? 1.3 : 1 + wind * 0.15);
      eyeR.position.set(-0.36, 0.02 - (phase >= 3 ? 0.1 : 0), 0.8);
      eyeR.rotation.z = phase >= 3 ? 0.4 : 0;

      const lashing = state === 'attack' && (move === 'whip' || move === 'lash');
      const retract = state === 'recover' && (move === 'whip' || move === 'lash') ? 1 - smooth(k * 3) : 0;
      // The next combo wind-up changes the fan, so only the one just thrown is drawn.
      const fan = lashing || retract > 0 ? whipFan(p.foe) : null;
      whips.forEach((g, i) => {
        const off = fan?.[i];
        g.visible = off !== undefined;
        if (off === undefined) return;
        g.rotation.set(0, off, 0);
        g.scale.set(1.3, 1, WHIP.length * (lashing ? out(k * 5) : retract));
      });

      // Eyes warm to red as she gets angrier; dying, they go out.
      const dim = dead ? Math.max(0.1, 1 - k * 2) : 1 + wind * 0.5;
      for (const e of [eyeL, eyeR]) {
        const lamp = e.children[1] as THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
        lamp.material.color.setRGB(dim, dim * (phase >= 3 ? 0.55 : phase >= 2 ? 0.8 : 1), dim * (phase >= 2 ? 0.5 : 1));
      }
    },
  };
};

export const gutter = {
  skimmer: { rig: skimmer, shell: [PAL.rust, PAL.china] },
  brolly: { rig: brolly, shell: [0xc4604a, 0xe08660] },
  hairclog: { rig: hairclog, shell: [0x2b1f2a, 0x604558] },
} satisfies Record<string, Look>;
