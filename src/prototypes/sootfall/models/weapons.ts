/**
 * Household junk as weapons. Every model has its grip at the origin, its long axis (and, for ranged
 * things, its aim) along +y, its flat face towards +z and its edge towards +x. Shapes are kept flat
 * and fat in the xy plane so the silhouette alone says what it is at 270p.
 */
import * as THREE from 'three';
import type { KeepsakeId, MeleeId, RangedId } from '../types';
import { build, glow, paint, PAL, part, type Placement } from './kit';

type Geo = THREE.BufferGeometry;
type Point = [number, number];

// ---------- Shape helpers ----------

const box = (w: number, h: number, d: number, colour: number, at: [number, number, number], rz = 0): Geo =>
  part(new THREE.BoxGeometry(w, h, d), colour, { at, turn: [0, 0, rz] });

/** A flat bar from a to b in the xy plane. */
function bar(a: Point, b: Point, width: number, depth: number, colour: number, z = 0): Geo {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  return box(width, Math.hypot(dx, dy), depth, colour, [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, z], Math.atan2(-dx, dy));
}

/** An outline in the xy plane given thickness. */
function slab(points: Point[], depth: number, colour: number, z = 0, hole?: Point[]): Geo {
  const shape = new THREE.Shape(points.map(([x, y]) => new THREE.Vector2(x, y)));
  if (hole) shape.holes.push(new THREE.Path(hole.map(([x, y]) => new THREE.Vector2(x, y))));
  const g = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false });
  return part(g, colour, { at: [0, 0, z - depth / 2] }, 0.15);
}

/** Points round an ellipse. */
const oval = (x: number, y: number, rx: number, ry: number, n = 10): Point[] =>
  Array.from({ length: n }, (_, i) => {
    const a = (i / n) * Math.PI * 2;
    return [x + Math.cos(a) * rx, y + Math.sin(a) * ry];
  });

const rod = (top: number, bottom: number, height: number, colour: number, placement: Placement, sides = 6): Geo =>
  part(new THREE.CylinderGeometry(top, bottom, height, sides), colour, placement);

const ball = (radius: number, colour: number, placement: Placement, detail = 0): Geo =>
  part(new THREE.IcosahedronGeometry(radius, detail), colour, placement);

const ring = (radius: number, tube: number, colour: number, placement: Placement, arc = Math.PI * 2, segments = 10): Geo =>
  part(new THREE.TorusGeometry(radius, tube, 5, segments, arc), colour, placement);

/** A fat wire through points. */
function wire(points: [number, number, number][], radius: number, colour: number, segments = 20): Geo {
  const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)));
  return paint(new THREE.TubeGeometry(curve, segments, radius, 5, false), colour, 0.1);
}

/** A turned shape around the y axis: [radius, y] pairs from bottom to top. */
const lathe = (profile: Point[], colour: number, placement: Placement = {}, sides = 8): Geo =>
  part(new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(r, y)), sides), colour, placement);

function flame(x: number, y: number, size: number): THREE.Mesh {
  return build([
    part(new THREE.OctahedronGeometry(size), PAL.ember, { at: [x, y + size * 0.9, 0], scale: [0.8, 1.6, 0.8] }, 0),
    part(new THREE.OctahedronGeometry(size * 0.6), PAL.flame, { at: [x + size * 0.35, y + size * 1.7, 0.02], scale: [0.6, 1.5, 0.6] }, 0),
    part(new THREE.OctahedronGeometry(size * 0.55), PAL.flame, { at: [x, y + size * 0.6, size * 0.55] }, 0),
  ], glow());
}

function group(...children: THREE.Object3D[]): THREE.Group {
  const g = new THREE.Group();
  g.add(...children);
  return g;
}

/** Twin grips: the hero model takes `main` and `off` by name. */
function twin(main: Geo[], off: Geo[], material: THREE.Material): THREE.Group {
  const a = build(main, material);
  const b = build(off, material);
  a.name = 'main';
  b.name = 'off';
  return group(a, b);
}

/** Cloth wrapped round a handle. */
const wrap = (colour: number, y: number, radius = 0.085): Geo[] =>
  [-1, 0, 1].map((i) => rod(radius, radius, 0.07, colour, { at: [0, y + i * 0.1, 0] }));

// ---------- Melee ----------

/** An open-end clock hand; `tip` draws the shape that tells hour from minute. */
const clockHand = (length: number, tip: Geo[]): Geo[] => [
  slab([[-0.075, -0.05], [0.075, -0.05], [0.06, length], [-0.06, length]], 0.1, PAL.brass),
  slab(oval(0, -0.19, 0.17, 0.17), 0.1, PAL.brass, 0, oval(0, -0.19, 0.07, 0.07, 6)),
  ball(0.075, PAL.iron, { at: [0, 0.2, 0.03] }),
  ...tip,
];

/** A butterfly-key can opener: splayed handles, a hooked beak and a turning key. */
const opener = (handle: number): Geo[] => [
  bar([-0.03, 0.4], [-0.13, -0.25], 0.09, 0.09, handle),
  bar([0.03, 0.4], [0.13, -0.25], 0.09, 0.09, handle),
  slab([[-0.14, 0.34], [0.14, 0.34], [0.16, 0.7], [0.48, 0.74], [0.3, 0.86], [0.5, 1.08], [0.08, 1.02], [-0.14, 0.82]], 0.1, PAL.tin),
  ring(0.11, 0.05, PAL.brass, { at: [-0.28, 0.56, 0] }, Math.PI * 2, 8),
  bar([-0.18, 0.56], [0, 0.56], 0.06, 0.06, PAL.brass),
];

const MELEE: Record<MeleeId, (m: THREE.Material) => THREE.Object3D> = {
  butterknife: (m) => build([
    slab([[-0.075, -0.22], [0.075, -0.22], [0.06, 0.34], [-0.06, 0.34]], 0.11, PAL.woodDark),
    ball(0.1, PAL.brass, { at: [0, -0.24, 0] }),
    box(0.16, 0.09, 0.13, PAL.brass, [0, 0.34, 0]),
    slab([[-0.08, 0.36], [0.08, 0.36], [0.2, 0.62], [0.26, 0.98], [0.21, 1.17], [0.07, 1.24], [-0.08, 1.19], [-0.13, 1.02], [-0.11, 0.6]], 0.07, PAL.snow),
    bar([-0.05, 0.45], [-0.05, 1.1], 0.05, 0.085, PAL.tin),
  ], m),

  scissor: (m) => build([
    // Blade with a straight back and a needle point, then the shank bending out to one finger ring.
    slab([[-0.09, 0.42], [0.2, 0.42], [0.21, 0.8], [-0.02, 1.82], [-0.09, 1.82]], 0.09, PAL.tin),
    bar([-0.06, 0.5], [-0.06, 1.75], 0.04, 0.11, PAL.snow),
    bar([0.04, 0.48], [-0.12, 0.05], 0.13, 0.11, PAL.iron),
    ring(0.24, 0.085, PAL.rust, { at: [-0.22, -0.22, 0], turn: [0, 0, 0.3], scale: [0.85, 1.15, 1] }),
    ball(0.1, PAL.brass, { at: [0.06, 0.52, 0.04] }),
    // Stub where the other half used to pivot.
    bar([0.06, 0.45], [0.26, 0.24], 0.1, 0.07, PAL.iron),
  ], m),

  clockhands: (m) => twin(
    clockHand(1.02, [
      slab([[-0.04, 0.9], [-0.18, 0.95], [0, 1.34], [0.18, 0.95], [0.04, 0.9]], 0.09, PAL.brass),
    ]),
    clockHand(0.62, [
      slab(oval(0, 0.76, 0.21, 0.19), 0.09, PAL.brass, 0, oval(0, 0.76, 0.09, 0.08, 6)),
      slab([[-0.09, 0.91], [0.09, 0.91], [0, 1.1]], 0.09, PAL.brass),
    ]),
    m,
  ),

  doorkey: (m) => build([
    ring(0.27, 0.1, PAL.brassDark, { at: [0, -0.45, 0] }, Math.PI * 2, 8),
    rod(0.11, 0.11, 1.95, PAL.iron, { at: [0, 0.78, 0] }),
    ...wrap(PAL.plum, 0, 0.13),
    rod(0.17, 0.17, 0.1, PAL.brass, { at: [0, -0.18, 0] }),
    rod(0.16, 0.16, 0.1, PAL.brass, { at: [0, 1.04, 0] }),
    slab([
      [0, 1.2], [0.56, 1.2], [0.56, 1.36], [0.34, 1.36], [0.34, 1.46], [0.56, 1.46], [0.56, 1.58],
      [0.42, 1.58], [0.42, 1.66], [0.56, 1.66], [0.56, 1.82], [0, 1.82],
    ], 0.22, PAL.brass),
    ball(0.14, PAL.brassDark, { at: [0, 1.82, 0] }),
  ], m),

  corkscrew: (m) => {
    const turns: [number, number, number][] = [];
    for (let i = 0; i <= 42; i++) {
      const k = i / 42;
      const a = k * Math.PI * 2 * 3.5;
      const r = 0.23 * (1 - Math.max(0, k - 0.8) * 4.5);
      turns.push([Math.sin(a) * r, 0.98 + k * 1.05, Math.cos(a) * r]);
    }
    return build([
      rod(0.075, 0.075, 1.2, PAL.woodDark, { at: [0, 0.2, 0] }),
      ...wrap(PAL.rust, 0),
      // The wine-opener's own T handle makes a crossguard.
      rod(0.12, 0.12, 0.8, PAL.wood, { at: [0, 0.82, 0], turn: [0, 0, Math.PI / 2] }),
      ball(0.13, PAL.wood, { at: [-0.4, 0.82, 0] }),
      ball(0.13, PAL.wood, { at: [0.4, 0.82, 0] }),
      wire(turns, 0.065, PAL.tin, 42),
    ], m);
  },

  ladle: (m) => build([
    bar([0, -0.28], [0, 0.7], 0.1, 0.08, PAL.iron),
    bar([0, 0.68], [0.14, 1.02], 0.1, 0.08, PAL.iron),
    ring(0.09, 0.04, PAL.iron, { at: [-0.09, -0.28, 0], turn: [0, 0, -0.6] }, Math.PI * 1.5, 7),
    ...wrap(PAL.wood, 0.02, 0.09),
    // Bowl: a half sphere opening towards the face, with a dark inside.
    part(new THREE.SphereGeometry(0.36, 9, 4, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), PAL.copper,
      { at: [0.2, 1.3, 0.1], turn: [Math.PI / 2, 0, 0], scale: [1, 0.85, 1] }),
    ring(0.36, 0.05, PAL.brass, { at: [0.2, 1.3, 0.1] }, Math.PI * 2, 9),
    part(new THREE.CircleGeometry(0.34, 9), PAL.woodDark, { at: [0.2, 1.3, 0.09] }, 0),
  ], m),

  fountainpen: (m) => build([
    rod(0.11, 0.075, 0.95, PAL.plum, { at: [0, 0.2, 0] }, 8),
    rod(0.075, 0.03, 0.12, PAL.brass, { at: [0, -0.33, 0] }, 8),
    rod(0.13, 0.13, 0.08, PAL.brass, { at: [0, 0.68, 0] }, 8),
    rod(0.075, 0.11, 0.18, PAL.soot, { at: [0, 0.8, 0] }, 8),
    bar([-0.15, 0.62], [-0.15, 0.12], 0.05, 0.07, PAL.brass),
    ball(0.055, PAL.brass, { at: [-0.15, 0.12, 0] }),
    // The nib: shouldered, with a slit and breather hole cut as dark inlays.
    slab([[-0.08, 0.86], [0.08, 0.86], [0.3, 1.0], [0.22, 1.14], [0.03, 1.56], [-0.03, 1.56], [-0.22, 1.14], [-0.3, 1.0]], 0.07, PAL.flame),
    box(0.035, 0.3, 0.09, PAL.soot, [0, 1.36, 0]),
    slab(oval(0, 1.18, 0.05, 0.05, 6), 0.09, PAL.soot),
  ], m),

  comb: (m) => build([
    slab([[-0.19, 0.3], [0.02, 0.3], [0.02, 1.38], [-0.08, 1.46], [-0.19, 1.34]], 0.1, PAL.teal),
    ...Array.from({ length: 7 }, (_, i) => {
      const y = 0.34 + i * 0.16;
      return slab([[0, y], [0.36, y + 0.015], [0.4, y + 0.045], [0.36, y + 0.075], [0, y + 0.09]], 0.07, PAL.teal);
    }),
    slab([[-0.12, -0.24], [-0.02, -0.24], [0.02, 0.32], [-0.19, 0.32]], 0.1, PAL.teal),
    ...wrap(PAL.paper, 0, 0.11).map((g) => g.translate(-0.075, 0, 0)),
  ], m),

  candlestick: (m) => group(
    build([
      rod(0.09, 0.14, 0.14, PAL.brass, { at: [0, -0.24, 0] }, 8),
      rod(0.07, 0.07, 0.5, PAL.brass, { at: [0, 0.05, 0] }),
      ball(0.13, PAL.brass, { at: [0, 0.34, 0] }),
      rod(0.06, 0.08, 0.22, PAL.brassDark, { at: [0, 0.5, 0] }),
      // Wide drip saucer and finger loop: the outline that says candlestick.
      rod(0.36, 0.2, 0.12, PAL.brass, { at: [0, 0.66, 0] }, 9),
      ring(0.13, 0.04, PAL.brassDark, { at: [0.42, 0.66, 0] }, Math.PI * 2, 8),
      rod(0.15, 0.16, 0.56, PAL.wax, { at: [0, 0.98, 0] }, 8),
      box(0.07, 0.24, 0.07, PAL.wax, [-0.15, 1.14, 0.04]),
      box(0.06, 0.14, 0.06, PAL.wax, [0.14, 1.18, 0.07]),
      box(0.03, 0.09, 0.03, PAL.soot, [0, 1.29, 0]),
    ], m),
    flame(0, 1.29, 0.1),
  ),

  plateshard: (m) => build([
    slab([
      [-0.1, 0.22], [0.14, 0.24], [0.46, 0.5], [0.58, 0.82], [0.48, 1.12], [0.2, 1.36], [-0.18, 1.45],
      [-0.02, 1.16], [0.14, 0.98], [0.04, 0.84], [0.12, 0.66], [-0.08, 0.48],
    ], 0.09, PAL.china),
    // Blue rim of the old pattern.
    wire([[0.08, 0.3, 0], [0.4, 0.55, 0], [0.49, 0.83, 0], [0.4, 1.08, 0], [0.16, 1.28, 0], [-0.08, 1.37, 0]], 0.055, PAL.chinaBlue, 12),
    bar([0, -0.2], [0, 0.34], 0.13, 0.11, PAL.woodDark),
    ...wrap(PAL.rose, 0.04, 0.095),
  ], m),

  fishhook: (m) => build([
    ring(0.15, 0.06, PAL.tin, { at: [0, -0.52, 0] }, Math.PI * 2, 8),
    wire([
      [0, -0.4, 0], [0, 0.4, 0], [0, 1.2, 0], [0.12, 1.58, 0], [0.45, 1.74, 0], [0.8, 1.6, 0],
      [0.94, 1.25, 0], [0.88, 0.92, 0],
    ], 0.08, PAL.tin, 28),
    slab([[0.8, 0.95], [0.96, 0.9], [0.84, 0.58]], 0.1, PAL.tin),
    slab([[0.84, 0.92], [0.62, 1.2], [0.8, 1.15]], 0.09, PAL.tin),
    ...wrap(PAL.moss, 0, 0.12),
    ...wrap(PAL.moss, 0.55, 0.11),
  ], m),

  matchstick: (m) => group(
    build([
      box(0.15, 1.95, 0.15, PAL.straw, [0, 0.5, 0]),
      ...wrap(PAL.woodDark, 0, 0.115),
      box(0.165, 0.2, 0.165, PAL.soot, [0, 1.42, 0]),
      ball(0.24, PAL.coal, { at: [0, 1.68, 0], scale: [1, 1.35, 1] }, 1),
    ], m),
    flame(0.02, 1.86, 0.18),
  ),

  canopeners: (m) => twin(opener(PAL.rust), opener(PAL.teal), m),

  chain: (m) => {
    const links = Array.from({ length: 9 }, (_, i) => {
      const x = Math.sin((i / 8) * Math.PI * 1.6) * 0.34;
      const next = Math.sin(((i + 1) / 8) * Math.PI * 1.6) * 0.34;
      return ring(0.095, 0.042, PAL.tin, {
        at: [x, 0.42 + i * 0.13, 0], turn: [0, i % 2 ? 1.2 : 0, Math.atan2(x - next, 0.13)], scale: [0.8, 1.2, 1],
      }, Math.PI * 2, 6);
    });
    return build([
      rod(0.085, 0.085, 0.62, PAL.wood, { at: [0, 0.02, 0] }),
      rod(0.12, 0.12, 0.08, PAL.brass, { at: [0, -0.3, 0] }),
      rod(0.12, 0.12, 0.08, PAL.brass, { at: [0, 0.34, 0] }),
      ...links,
      // The plug: a fat tapered rubber stopper with a lip and a brass eye.
      ring(0.1, 0.04, PAL.brass, { at: [-0.33, 1.57, 0] }),
      lathe([[0, 0], [0.2, 0], [0.27, 0.22], [0.37, 0.25], [0.37, 0.36], [0.12, 0.42], [0, 0.42]], PAL.smoke, { at: [-0.33, 1.63, 0] }, 9),
    ], m);
  },
};

// ---------- Ranged: the aim is +y ----------

const RANGED: Record<RangedId, (m: THREE.Material) => THREE.Object3D> = {
  catapult: (m) => build([
    bar([0, -0.26], [0, 0.34], 0.13, 0.12, PAL.wood),
    bar([0, 0.28], [-0.27, 0.76], 0.11, 0.1, PAL.wood),
    bar([0, 0.28], [0.3, 0.72], 0.11, 0.1, PAL.wood),
    ...wrap(PAL.rust, -0.02, 0.09),
    bar([-0.27, 0.74], [-0.05, 0.42], 0.05, 0.05, PAL.coal, 0.07),
    bar([0.3, 0.7], [0.07, 0.42], 0.05, 0.05, PAL.coal, 0.07),
    box(0.18, 0.11, 0.09, PAL.woodDark, [0.01, 0.4, 0.08]),
    ball(0.075, PAL.ash, { at: [0.01, 0.4, 0.15] }),
  ], m),

  hairpin: (m) => build([
    // A bent grip-pin: one straight leg, one crimped, bowed across the aim.
    wire([
      [-0.72, -0.1, 0], [-0.45, 0.24, 0], [0, 0.4, 0], [0.45, 0.24, 0], [0.72, -0.1, 0],
    ], 0.06, PAL.copper, 16),
    wire([
      [-0.72, -0.1, 0], [-0.54, 0.02, 0], [-0.4, 0.2, 0], [-0.27, 0.15, 0], [-0.13, 0.31, 0], [0, 0.25, 0],
      [0.13, 0.31, 0], [0.27, 0.15, 0], [0.4, 0.2, 0],
    ], 0.04, PAL.copper, 24),
    ball(0.095, PAL.rose, { at: [-0.72, -0.1, 0] }),
    ball(0.095, PAL.rose, { at: [0.72, -0.1, 0] }),
    bar([-0.7, -0.1], [0, -0.3], 0.035, 0.035, PAL.paper),
    bar([0.7, -0.1], [0, -0.3], 0.035, 0.035, PAL.paper),
    bar([0, -0.3], [0, 0.82], 0.05, 0.05, PAL.tin),
    slab([[-0.1, 0.78], [0.1, 0.78], [0, 1]], 0.06, PAL.tin),
    bar([0, -0.14], [0, 0.14], 0.14, 0.12, PAL.woodDark),
  ], m),

  peppermill: (m) => build([
    lathe([
      [0, -0.24], [0.19, -0.24], [0.21, -0.1], [0.12, 0.14], [0.11, 0.26], [0.2, 0.44], [0.16, 0.52], [0, 0.52],
    ], PAL.wood),
    rod(0.17, 0.17, 0.05, PAL.brass, { at: [0, 0.54, 0] }, 8),
    lathe([[0, 0], [0.16, 0], [0.2, 0.12], [0.13, 0.22], [0, 0.24]], PAL.woodDark, { at: [0, 0.56, 0] }),
    ball(0.07, PAL.brass, { at: [0, 0.84, 0] }),
    // Crank out to one side.
    bar([0, 0.84], [0.34, 0.84], 0.05, 0.05, PAL.tin),
    ball(0.085, PAL.brass, { at: [0.36, 0.84, 0] }),
  ], m),

  peg: (m) => build([
    // Two halves of a clothes peg with gaping jaws.
    slab([[-0.2, -0.3], [-0.06, -0.32], [-0.035, 0.35], [-0.035, 0.6], [-0.09, 0.66], [-0.05, 0.72], [-0.1, 1.04], [-0.2, 1.0]], 0.15, PAL.straw),
    slab([[0.2, -0.3], [0.06, -0.32], [0.035, 0.35], [0.035, 0.6], [0.09, 0.66], [0.05, 0.72], [0.1, 1.04], [0.2, 1.0]], 0.15, PAL.straw),
    ring(0.12, 0.045, PAL.iron, { at: [0, 0.32, 0.08] }),
    ring(0.12, 0.045, PAL.iron, { at: [0, 0.32, -0.08] }),
    // Crossbow limbs lashed across it.
    wire([[-0.62, 0.34, 0], [-0.34, 0.58, 0], [0, 0.66, 0], [0.34, 0.58, 0], [0.62, 0.34, 0]], 0.065, PAL.woodDark, 12),
    bar([-0.6, 0.36], [0, 0.08], 0.035, 0.035, PAL.paper, 0.1),
    bar([0.6, 0.36], [0, 0.08], 0.035, 0.035, PAL.paper, 0.1),
  ], m),

  spintop: (m) => build([
    rod(0.055, 0.055, 0.34, PAL.wood, { at: [0, 0.02, 0] }),
    ball(0.1, PAL.wood, { at: [0, -0.17, 0] }),
    lathe([[0, 0.18], [0.24, 0.22], [0.45, 0.44], [0.45, 0.5]], PAL.coal, {}, 10),
    lathe([[0.45, 0.5], [0.47, 0.56], [0.45, 0.62]], PAL.paper, {}, 10),
    lathe([[0.45, 0.62], [0.26, 0.82], [0.06, 0.98], [0, 1]], PAL.teal, {}, 10),
    rod(0, 0.055, 0.18, PAL.tin, { at: [0, 1.06, 0] }),
  ], m),

  teaspoon: (m) => build([
    slab([[-0.09, -0.28], [0.09, -0.28], [0.035, 0.1], [0.035, 0.62], [-0.035, 0.62], [-0.035, 0.1]], 0.07, PAL.tin),
    slab(oval(0, 0.88, 0.23, 0.31), 0.07, PAL.tin, -0.02),
    ring(0.23, 0.04, PAL.snow, { at: [0, 0.88, 0.02], scale: [1, 1.34, 1] }),
    // A heaped spoonful of something brown, ready to fly.
    ball(0.16, PAL.rust, { at: [0, 0.9, 0.09], scale: [1, 1.25, 0.8] }),
    ball(0.085, PAL.wax, { at: [0.06, 1.0, 0.18] }),
    ...wrap(PAL.plum, 0, 0.08),
  ], m),

  blowpipe: (m) => {
    const parts: Geo[] = [];
    for (let i = 0; i < 8; i++) {
      parts.push(rod(0.075, 0.075, 0.14, i % 2 ? PAL.paper : PAL.coal, { at: [0, -0.21 + i * 0.14, 0] }, 7));
    }
    // The bendy elbow: ridges, then the crooked end.
    for (let i = 0; i < 4; i++) {
      parts.push(rod(0.11, 0.075, 0.055, PAL.paper, { at: [i * i * 0.011, 0.88 + i * 0.058, 0], turn: [0, 0, -i * 0.2] }, 7));
    }
    parts.push(bar([0.11, 1.08], [0.38, 1.3], 0.14, 0.14, PAL.coal));
    parts.push(bar([0.36, 1.285], [0.42, 1.335], 0.17, 0.17, PAL.paper));
    return build(parts, m);
  },
};

// ---------- Keepsakes: about half a unit, held from below ----------

/** A see-through shell drawn over the solid parts. */
function glass(geometry: Geo, colour: number, placement: Placement, opacity: number): THREE.Mesh {
  const material = glow({ transparent: true, opacity });
  material.depthWrite = false;
  return build([part(geometry, colour, placement, 0.2)], material);
}

const KEEPSAKES: Record<KeepsakeId, (m: THREE.Material) => THREE.Object3D> = {
  cork: (m) => build([
    rod(0.15, 0.13, 0.28, PAL.straw, { at: [0, 0.14, 0] }, 8),
    lathe([[0, 0.27], [0.19, 0.27], [0.26, 0.34], [0.23, 0.46], [0.12, 0.53], [0, 0.54]], PAL.straw),
    rod(0.158, 0.155, 0.05, PAL.wood, { at: [0, 0.19, 0] }, 8),
  ], m),

  musicbox: (m) => build([
    box(0.56, 0.26, 0.38, PAL.wood, [0, 0.13, 0]),
    box(0.6, 0.06, 0.42, PAL.brass, [0, 0.27, 0]),
    part(new THREE.BoxGeometry(0.56, 0.38, 0.06), PAL.plum, { at: [0, 0.45, -0.24], turn: [-0.25, 0, 0] }),
    // Dancer and side crank.
    rod(0.02, 0.11, 0.1, PAL.rose, { at: [0, 0.37, 0] }),
    ball(0.055, PAL.paper, { at: [0, 0.47, 0] }),
    bar([0.28, 0.14], [0.42, 0.14], 0.05, 0.05, PAL.brass),
    bar([0.42, 0.14], [0.42, 0.29], 0.05, 0.05, PAL.brass),
    ball(0.06, PAL.brass, { at: [0.42, 0.31, 0] }),
  ], m),

  bottlecap: (m) => {
    const crimped = Array.from({ length: 28 }, (_, i): Point => {
      const a = (i / 28) * Math.PI * 2;
      const r = i % 2 ? 0.26 : 0.32;
      return [Math.cos(a) * r, 0.32 + Math.sin(a) * r];
    });
    return build([
      slab(crimped, 0.11, PAL.tin),
      slab(oval(0, 0.32, 0.21, 0.21, 12), 0.15, PAL.coal),
      slab([[0, 0.47], [0.05, 0.35], [0.15, 0.32], [0.05, 0.27], [0, 0.17], [-0.05, 0.27], [-0.15, 0.32], [-0.05, 0.35]], 0.18, PAL.paper),
    ], m);
  },

  snowglobe: (m) => group(
    build([
      lathe([[0, 0], [0.27, 0], [0.19, 0.16], [0, 0.16]], PAL.woodDark),
      part(new THREE.ConeGeometry(0.13, 0.28, 6), PAL.moss, { at: [-0.03, 0.34, 0] }),
      ball(0.075, PAL.snow, { at: [0.12, 0.23, 0.03] }),
      ball(0.05, PAL.snow, { at: [0.12, 0.32, 0.03] }),
      ball(0.13, PAL.snow, { at: [0, 0.18, 0], scale: [1.5, 0.4, 1.5] }),
    ], m),
    glass(new THREE.IcosahedronGeometry(0.29, 1), PAL.chinaBlue, { at: [0, 0.39, 0] }, 0.4),
  ),

  firecracker: (m) => group(
    build([
      rod(0.14, 0.14, 0.48, PAL.coal, { at: [0, 0.24, 0] }, 8),
      rod(0.15, 0.15, 0.06, PAL.paper, { at: [0, 0.08, 0] }, 8),
      rod(0.15, 0.15, 0.06, PAL.paper, { at: [0, 0.42, 0] }, 8),
      wire([[0, 0.48, 0], [0.02, 0.6, 0], [0.13, 0.66, 0], [0.22, 0.62, 0]], 0.028, PAL.straw, 8),
    ], m),
    flame(0.23, 0.6, 0.065),
  ),

  beetlejar: (m) => group(
    build([
      rod(0.29, 0.29, 0.09, PAL.copper, { at: [0, 0.57, 0] }, 9),
      ring(0.17, 0.025, PAL.straw, { at: [0, 0.62, 0] }, Math.PI, 8),
      rod(0.22, 0.22, 0.04, PAL.woodDark, { at: [0, 0.02, 0] }, 9),
      ball(0.13, PAL.moss, { at: [0, 0.2, 0], scale: [1, 1.25, 0.8] }),
      ball(0.07, PAL.soot, { at: [0, 0.38, 0] }),
      bar([-0.04, 0.4], [-0.12, 0.49], 0.03, 0.03, PAL.soot),
      bar([0.04, 0.4], [0.12, 0.49], 0.03, 0.03, PAL.soot),
      ...[0.13, 0.22, 0.31].flatMap((y) => [bar([0, y], [-0.19, y - 0.05], 0.035, 0.035, PAL.soot), bar([0, y], [0.19, y - 0.05], 0.035, 0.035, PAL.soot)]),
    ], m),
    glass(new THREE.CylinderGeometry(0.23, 0.23, 0.52, 9), PAL.teal, { at: [0, 0.27, 0] }, 0.3),
  ),

  feather: (m) => build([
    slab([
      [0, 0.14], [0.14, 0.28], [0.18, 0.48], [0.09, 0.5], [0.19, 0.6], [0.15, 0.78], [-0.02, 0.92],
      [-0.14, 0.72], [-0.17, 0.5], [-0.07, 0.46], [-0.15, 0.36], [-0.09, 0.22],
    ], 0.05, PAL.ash),
    wire([[0.03, -0.08, 0], [0, 0.2, 0], [-0.01, 0.55, 0], [0, 0.86, 0]], 0.028, PAL.snow, 8),
  ], m),

  magnet: (m) => build([
    ring(0.22, 0.095, PAL.coal, { at: [0, 0.34, 0], turn: [0, 0, Math.PI] }, Math.PI, 8),
    box(0.19, 0.16, 0.19, PAL.coal, [-0.22, 0.41, 0]),
    box(0.19, 0.16, 0.19, PAL.coal, [0.22, 0.41, 0]),
    box(0.2, 0.13, 0.2, PAL.tin, [-0.22, 0.55, 0]),
    box(0.2, 0.13, 0.2, PAL.tin, [0.22, 0.55, 0]),
  ], m),

  teabag: (m) => build([
    slab([[-0.19, 0], [0.19, 0], [0.17, 0.34], [0.07, 0.43], [-0.07, 0.43], [-0.17, 0.34]], 0.13, PAL.paper),
    slab(oval(0, 0.13, 0.13, 0.1, 8), 0.15, PAL.rust),
    wire([[0, 0.42, 0], [0.05, 0.58, 0], [0.2, 0.66, 0], [0.33, 0.56, 0], [0.34, 0.4, 0]], 0.02, PAL.snow, 14),
    box(0.17, 0.19, 0.04, PAL.coal, [0.34, 0.3, 0]),
  ], m),

  mirror: (m) => group(
    build([
      bar([0, -0.14], [0, 0.22], 0.1, 0.09, PAL.brass),
      ball(0.08, PAL.brass, { at: [0, -0.15, 0] }),
      ring(0.24, 0.06, PAL.brass, { at: [0, 0.52, 0], scale: [1, 1.25, 1] }, Math.PI * 2, 12),
      ball(0.075, PAL.brass, { at: [0, 0.89, 0] }),
      slab(oval(0, 0.52, 0.22, 0.28, 12), 0.04, PAL.chinaBlue, -0.02),
    ], m),
    build([slab([[-0.14, 0.46], [-0.02, 0.73], [0.06, 0.72], [-0.12, 0.34]], 0.02, PAL.snow, 0.02)], glow()),
  ),
};

/** Trims each shape to its class length (one-handers up to 1.5, two-handers up to 2.3). */
const FIT: Record<MeleeId, number> = {
  butterknife: 0.95, scissor: 0.92, clockhands: 0.88, doorkey: 0.83, corkscrew: 0.92, ladle: 0.73,
  fountainpen: 0.77, comb: 0.88, candlestick: 0.8, plateshard: 0.9, fishhook: 0.9, matchstick: 0.82,
  canopeners: 1, chain: 0.95,
};

export function createMelee(id: MeleeId, material: THREE.Material): THREE.Object3D {
  const weapon = MELEE[id](material);
  // Scale the geometry, not the node, so callers are free to scale the object themselves.
  weapon.traverse((node) => (node as THREE.Mesh).geometry?.scale(FIT[id], FIT[id], FIT[id]));
  return weapon;
}
export function createRanged(id: RangedId, material: THREE.Material): THREE.Object3D {
  const weapon = RANGED[id](material);
  // The catapult is the first thing anyone holds; it needs the extra size to read.
  if (id === 'catapult') (weapon as THREE.Mesh).geometry.scale(1.25, 1.25, 1.25);
  return weapon;
}
export const createKeepsake = (id: KeepsakeId, material: THREE.Material): THREE.Object3D => KEEPSAKES[id](material);
