/**
 * The sootling and its wardrobe of scavenged household junk. Everything is authored in the bind pose
 * (standing, facing +z) and tagged with the bone it rides, so hero plus armour merge into one
 * skinned mesh.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { ArmourId } from '../types';
import { PAL, glow, matte, paint, type FlashMaterial } from './kit';
import { fold, shaded } from './smooth';

export type P3 = [number, number, number];

/** name: [parent, bind position]. Parents come before children. */
export const RIG = {
  rig: [null, [0, 0, 0]],
  body: ['rig', [0, 0.4, 0]],
  core: ['body', [0, 0.4, 0]], // smoke only, so armour survives when it disperses
  head: ['body', [0, 0.62, 0]],
  skull: ['head', [0, 0.68, 0]],
  eyeL: ['head', [0.115, 0.735, 0.284]],
  eyeR: ['head', [-0.105, 0.72, 0.29]],
  plume: ['head', [0, 0.9, -0.02]],
  plume2: ['plume', [0, 1.11, -0.09]],
  ember: ['plume2', [0, 1.22, -0.27]],
  hat: ['head', [0, 0.88, 0]],
  back: ['body', [0, 0.62, -0.22]],
  skirt: ['body', [0, 0.4, 0]],
  shL: ['body', [0.33, 0.52, 0]],
  shR: ['body', [-0.33, 0.52, 0]],
  wispA: ['body', [0.11, 0.34, 0]],
  wispA2: ['wispA', [0.17, 0.2, -0.05]],
  wispB: ['body', [-0.11, 0.34, 0]],
  wispB2: ['wispB', [-0.15, 0.21, -0.08]],
  wispC: ['body', [0, 0.33, -0.08]],
  wispC2: ['wispC', [0, 0.18, -0.2]],
  handL: ['rig', [0.42, 0.45, 0.1]],
  handR: ['rig', [-0.42, 0.45, 0.1]],
  puff0: ['rig', [0, 0, 0]],
  puff1: ['rig', [0, 0, 0]],
  puff2: ['rig', [0, 0, 0]],
} satisfies Record<string, [string | null, P3]>;
export type BoneName = keyof typeof RIG;
export const BONES = Object.keys(RIG) as BoneName[];

export interface Part {
  g: THREE.BufferGeometry;
  bone: BoneName;
  /** Strength of the plum rim light: high on smoke so it reads against dark ground. */
  rim?: number;
  /** Second bone and its weight by vertex, for bendy tubes. */
  blend?: { bone: BoneName; w: (p: THREE.Vector3) => number };
  /** Unlit. */
  lit?: false;
}

export interface Wardrobe {
  parts: Part[];
  /** Where the wick sprouts, relative to the bare head, so tall hats still show the ember. */
  plume?: P3;
  plumeScale?: number;
  /** Extra sideways room for the hands around bulky torsos. */
  spread?: number;
}

// ---------- Geometry helpers ----------

const v = (p: P3) => new THREE.Vector3(...p);

export function mesh(geometry: THREE.BufferGeometry, colour: number, at: P3 = [0, 0, 0], turn: P3 = [0, 0, 0], scale: P3 = [1, 1, 1], shade = 0.2): THREE.BufferGeometry {
  const g = shaded(geometry);
  g.applyMatrix4(new THREE.Matrix4().compose(v(at), new THREE.Quaternion().setFromEuler(new THREE.Euler(...turn)), v(scale)));
  return paint(g, colour, shade);
}

function fromTriangles(points: number[]): THREE.BufferGeometry {
  return new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
}

/** A round tube through `path` with a radius at each point; pointed wherever the radius is 0. */
export function tube(path: P3[], radii: number[], colour: number | number[], sides = 5): THREE.BufferGeometry {
  const points = path.map(v);
  const side = new THREE.Vector3(1, 0, 0);
  const rings = points.map((p, i) => {
    const tangent = points[Math.min(i + 1, points.length - 1)]!.clone().sub(points[Math.max(i - 1, 0)]!).normalize();
    side.addScaledVector(tangent, -side.dot(tangent));
    if (side.lengthSq() < 1e-4) side.set(0, 0, 1).addScaledVector(tangent, -tangent.z);
    side.normalize();
    const up = tangent.clone().cross(side);
    return Array.from({ length: sides }, (_, k) => {
      const a = (k / sides) * Math.PI * 2;
      return p.clone().addScaledVector(side, Math.cos(a) * radii[i]!).addScaledVector(up, Math.sin(a) * radii[i]!);
    });
  });
  const out: number[] = [], tints: number[] = [];
  const push = (...qs: THREE.Vector3[]) => qs.forEach((q) => out.push(q.x, q.y, q.z));
  for (let i = 0; i < rings.length - 1; i++) {
    const a = rings[i]!, b = rings[i + 1]!;
    for (let k = 0; k < sides; k++) {
      const n = (k + 1) % sides;
      push(a[k]!, a[n]!, b[k]!, a[n]!, b[n]!, b[k]!);
      if (i === 0) push(points[0]!, a[n]!, a[k]!);
      if (i === rings.length - 2) push(points[i + 1]!, b[k]!, b[n]!);
    }
    const tint = new THREE.Color(Array.isArray(colour) ? colour[i % colour.length]! : colour);
    while (tints.length < out.length) tints.push(tint.r, tint.g, tint.b);
  }
  // Settled as one piece, so there's no crease where one stretch meets the next.
  const g = shaded(fold(fromTriangles(out), sides > 4 ? 80 : 40));
  return g.setAttribute('color', new THREE.Float32BufferAttribute(tints, 3));
}

/** A flat, two-sided polygon (fan from the first point): wings, leaves, cloth. */
export function sheet(points: P3[], colour: number): THREE.BufferGeometry {
  const out: number[] = [];
  for (let i = 1; i < points.length - 1; i++) {
    out.push(...points[0]!, ...points[i]!, ...points[i + 1]!, ...points[0]!, ...points[i + 1]!, ...points[i]!);
  }
  return paint(fromTriangles(out), colour, 0);
}

const box = (w: number, h: number, d: number) => new THREE.BoxGeometry(w, h, d);
const ico = (r: number, detail = 0) => new THREE.IcosahedronGeometry(r, detail);
const cyl = (top: number, bottom: number, h: number, sides: number, open = false, from = 0, length = Math.PI * 2) =>
  new THREE.CylinderGeometry(top, bottom, h, sides, 1, open, from, length);
const dome = (r: number, sides = 8, rows = 3, sweep = Math.PI / 2) => new THREE.SphereGeometry(r, sides, rows, 0, Math.PI * 2, 0, sweep);
const ring = (r: number, thick: number, sides = 10) => new THREE.TorusGeometry(r, thick, 4, sides);
const flat: P3 = [Math.PI / 2, 0, 0];

// ---------- The sootling itself ----------

/** Plum at the top, near-black at the belly: a painted light from above. */
const SMOKE_TOP = 0x35283f;
const HAND = 0x664872;
export const EMBER_AT: P3 = RIG.ember[1];

export function sootling(): Part[] {
  const belly = new THREE.LatheGeometry(
    [[0.001, 0.22], [0.11, 0.27], [0.2, 0.35], [0.245, 0.44], [0.22, 0.54], [0.15, 0.6]].map(([x, y]) => new THREE.Vector2(x, y)), 9);
  const parts: Part[] = [
    { bone: 'core', rim: 1, g: mesh(belly, 0x2a2232, [0, 0, 0], [0, 0, 0], [1, 1, 1], 0.55) },
    { bone: 'skull', rim: 1, g: mesh(ico(0.3, 1), SMOKE_TOP, [0, 0.685, 0], [0, 0, 0], [1.04, 0.95, 0.98], 0.45) },
    // A lick of smoke off one cheek keeps the head from being a plain ball.
    { bone: 'skull', rim: 1, g: tube([[-0.2, 0.74, -0.06], [-0.33, 0.8, -0.14], [-0.36, 0.91, -0.2]], [0.1, 0.055, 0], PAL.smoke) },
  ];
  // Wisps where legs would be, each bending at its second bone.
  const wisps = [['wispA', 'wispA2', 1], ['wispB', 'wispB2', -1], ['wispC', 'wispC2', 0]] as const;
  for (const [a, b, s] of wisps) {
    const path: P3[] = s
      ? [[s * 0.09, 0.38, 0], [s * 0.17, 0.22, -0.02], [s * (s > 0 ? 0.2 : 0.16), 0.11, -0.11], [s * (s > 0 ? 0.13 : 0.19), 0.09, -0.21]]
      : [[0, 0.38, -0.06], [0, 0.2, -0.16], [0.02, 0.09, -0.29], [-0.02, 0.11, -0.41]];
    const blend = { bone: b, w: (p: THREE.Vector3) => (0.29 - p.y) / 0.11 };
    parts.push({ bone: a, rim: 1, blend, g: tube(path, [0.12, 0.085, 0.045, 0], [0x2a2232, PAL.soot, PAL.soot]) });
  }
  // The wick: leans back, curls over, ends under the ember.
  const wick = { bone: 'plume2' as const, w: (p: THREE.Vector3) => (p.y - 1.02) / 0.14 };
  parts.push({ bone: 'plume', rim: 1, blend: wick, g: tube([[0, 0.9, -0.01], [0, 1.05, -0.03], [0, 1.16, -0.1], [0, 1.21, -0.19], [0, 1.22, -0.27]], [0.12, 0.085, 0.06, 0.042, 0.03], [0x2e2338, SMOKE_TOP]) });
  parts.push({ bone: 'plume', rim: 1, blend: wick, g: tube([[0.02, 0.99, -0.03], [0.1, 1.09, -0.07], [0.09, 1.17, -0.13]], [0.05, 0.028, 0], PAL.smoke, 4) });
  for (const [bone, s] of [['handL', 1], ['handR', -1]] as const) {
    const [x, y, z] = RIG[bone][1];
    parts.push({ bone, rim: 0.8, g: mesh(ico(0.12), HAND, [x, y, z], [0.3, 0.5 * s, 0], [0.95, 0.9, 1.1]) });
    parts.push({ bone, rim: 0.8, g: mesh(ico(0.058), HAND, [x - s * 0.105, y + 0.03, z + 0.03]) });
  }

  // Eyes: two uneven amber slits, never a matched pair.
  const eye = (bone: 'eyeL' | 'eyeR', w: number, h: number, roll: number): Part => ({
    bone, lit: false,
    g: mesh(ico(1), PAL.flame, RIG[bone][1], [-0.4, bone === 'eyeL' ? 0.38 : -0.34, roll], [w, h, 0.04], 0.3),
  });
  parts.push(eye('eyeL', 0.05, 0.1, -0.2), eye('eyeR', 0.042, 0.072, 0.3));
  parts.push({ bone: 'ember', lit: false, g: mesh(new THREE.OctahedronGeometry(0.1), PAL.ember, EMBER_AT, [0, 0.4, 0], [1, 1.2, 1], 0.4) });
  parts.push({ bone: 'ember', lit: false, g: mesh(new THREE.ConeGeometry(0.062, 0.16, 4), PAL.flame, [0, EMBER_AT[1] + 0.09, EMBER_AT[2]], [0, 0, 0.15], [1, 1, 1], 0) });
  return parts;
}

// ---------- The pieces ----------

const WARDROBE: Record<ArmourId, () => Wardrobe> = {
  soot: () => ({
    parts: [
      { bone: 'body', g: mesh(ring(0.235, 0.065, 9), PAL.rust, [0, 0.49, 0.01], [Math.PI / 2 + 0.12, 0, 0]) },
      { bone: 'back', g: sheet([[0.05, 0.53, -0.25], [0.2, 0.52, -0.22], [0.46, 0.4, -0.5], [0.27, 0.4, -0.45], [0.31, 0.25, -0.58], [0.06, 0.4, -0.4]], PAL.rust) },
      { bone: 'back', g: sheet([[-0.04, 0.52, -0.25], [0.08, 0.5, -0.27], [0.06, 0.24, -0.52], [-0.03, 0.33, -0.44], [-0.15, 0.28, -0.48]], PAL.coal) },
    ],
  }),

  kettle: () => {
    const parts: Part[] = [
      { bone: 'skirt', g: mesh(cyl(0.3, 0.4, 0.14, 9), PAL.copper, [0, 0.24, 0]) },
      { bone: 'skirt', g: mesh(cyl(0.4, 0.3, 0.2, 9, true), PAL.copper, [0, 0.41, 0]) },
      { bone: 'skirt', g: mesh(ring(0.4, 0.035, 9), PAL.brass, [0, 0.31, 0], flat) },
      // Spout out to the left, loop handle to the right: a teapot from any side.
      { bone: 'skirt', g: tube([[0.34, 0.32, 0.05], [0.58, 0.42, 0.07], [0.66, 0.68, 0.08], [0.83, 0.79, 0.08]], [0.12, 0.095, 0.072, 0.062], PAL.copper) },
      { bone: 'skirt', g: tube([[-0.34, 0.49, -0.05], [-0.6, 0.66, -0.07], [-0.79, 0.47, -0.08], [-0.67, 0.23, -0.07], [-0.37, 0.27, -0.05]], [0.06, 0.06, 0.06, 0.06, 0.06], PAL.woodDark) },
      // The lid is the hat.
      { bone: 'hat', g: mesh(cyl(0.34, 0.39, 0.07, 9), PAL.brass, [0, 0.91, 0], [-0.1, 0, 0]) },
      { bone: 'hat', g: mesh(dome(0.27, 9, 2), PAL.copper, [0, 0.93, -0.01], [-0.1, 0, 0], [1, 0.6, 1]) },
      { bone: 'hat', g: mesh(ico(0.09), PAL.woodDark, [0, 1.13, 0.0]) },
    ];
    return { parts, plume: [0, 0.05, -0.21], spread: 0.16 };
  },

  lampshade: () => {
    const parts: Part[] = [];
    const shade = (g: THREE.BufferGeometry) => g.translate(0, -1.02, 0).rotateX(-0.26).translate(0, 1.05, -0.07);
    parts.push({ bone: 'hat', g: shade(mesh(cyl(0.22, 0.52, 0.4, 10, true), PAL.paper, [0, 1.04, 0], [0, 0, 0], [1, 1, 1], 0.2)) });
    // Inner face, warm: the ember lights the shade from below.
    parts.push({ bone: 'hat', lit: false, g: shade(mesh(cyl(0.49, 0.2, 0.36, 10, true), PAL.brass, [0, 1.04, 0], [0, 0, 0], [1, -1, 1])) });
    parts.push({ bone: 'hat', g: shade(mesh(ring(0.23, 0.04), PAL.plum, [0, 1.24, 0], flat)) });
    parts.push({ bone: 'hat', g: shade(mesh(ring(0.51, 0.038), PAL.plum, [0, 0.85, 0], flat)) });
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2;
      const front = Math.cos(a) > 0.6; // short fringe in front so the eyes peer out
      parts.push({ bone: 'hat', g: shade(mesh(box(0.065, front ? 0.07 : i % 2 ? 0.13 : 0.19, 0.065), PAL.rose, [Math.sin(a) * 0.51, front ? 0.81 : i % 2 ? 0.78 : 0.75, Math.cos(a) * 0.51], [0, a, 0])) });
    }
    // Trailing flex and plug.
    parts.push({ bone: 'back', g: tube([[0, 0.55, -0.22], [0.02, 0.3, -0.45], [0.2, 0.12, -0.58], [0.4, 0.15, -0.72]], [0.032, 0.032, 0.032, 0.032], PAL.iron, 4) });
    parts.push({ bone: 'back', g: mesh(box(0.13, 0.1, 0.15), PAL.china, [0.45, 0.15, -0.76], [0, -0.7, 0]) });
    return { parts, plume: [0, 0.3, -0.05] };
  },

  thimble: () => {
    const gap = 1.9;
    const parts: Part[] = [
      { bone: 'hat', g: mesh(cyl(0.345, 0.4, 0.34, 12, true, gap / 2, Math.PI * 2 - gap), PAL.tin, [0, 0.69, -0.01]) },
      { bone: 'hat', g: mesh(cyl(0.3, 0.345, 0.27, 12), PAL.tin, [0, 0.995, -0.01]) },
      { bone: 'hat', g: mesh(dome(0.3, 12, 2), PAL.tin, [0, 1.13, -0.01], [0, 0, 0], [1, 0.4, 1]) },
      { bone: 'hat', g: mesh(ring(0.4, 0.05, 14), PAL.iron, [0, 0.53, -0.01], flat) },
      { bone: 'hat', g: mesh(ring(0.35, 0.04, 14), PAL.iron, [0, 0.86, -0.01], flat) },
    ];
    // Dimples.
    for (let row = 0; row < 2; row++) {
      for (let i = 0; i < 11; i++) {
        const a = ((i + row / 2) / 11) * Math.PI * 2;
        const r = row ? 0.305 : 0.33;
        parts.push({ bone: 'hat', g: mesh(ico(0.036), PAL.iron, [Math.sin(a) * r, row ? 1.07 : 0.96, Math.cos(a) * r - 0.01]) });
      }
    }
    for (const [bone, s] of [['shL', 1], ['shR', -1]] as const) {
      parts.push({ bone, g: mesh(cyl(0.14, 0.23, 0.26, 9), PAL.tin, [s * 0.45, 0.53, -0.02], [0, 0, -s * 0.55]) });
      parts.push({ bone, g: mesh(ring(0.23, 0.038, 9), PAL.iron, [s * 0.385, 0.43, -0.02], [Math.PI / 2, s * 0.55, 0]) });
    }
    return { parts, plume: [0, 0.27, -0.09], plumeScale: 0.95, spread: 0.12 };
  },

  acorn: () => {
    const parts: Part[] = [
      { bone: 'hat', g: mesh(dome(0.44, 10, 3), PAL.wood, [0, 0.85, -0.05], [-0.22, 0, 0], [1, 0.82, 1]) },
      { bone: 'hat', g: mesh(ring(0.43, 0.065, 12), PAL.woodDark, [0, 0.86, -0.05], [Math.PI / 2 - 0.22, 0, 0]) },
      { bone: 'hat', g: tube([[0, 1.17, -0.11], [0.04, 1.33, -0.11], [0.17, 1.41, -0.09]], [0.065, 0.045, 0.04], PAL.woodDark) },
    ];
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      const up = i % 2 ? 0.99 : 1.09;
      const r = i % 2 ? 0.39 : 0.3;
      parts.push({ bone: 'hat', g: mesh(ico(0.08), i % 2 ? PAL.straw : PAL.woodDark, [Math.sin(a) * r, up + Math.cos(a) * r * 0.18, Math.cos(a) * r * 0.95 - 0.07]) });
    }
    // Mantle of oak leaves, lobed, drooping from the neck.
    const colours = [PAL.moss, PAL.leaf, PAL.rust, PAL.moss, PAL.leaf, PAL.rust, PAL.leaf];
    colours.forEach((colour, i) => {
      const a = 0.85 + (i / (colours.length - 1)) * (Math.PI * 2 - 1.7);
      const len = i === 3 ? 0.78 : 0.65;
      const at = (along: number, across: number): P3 => {
        const r = 0.14 + along * len;
        return [Math.sin(a) * r + Math.cos(a) * across, 0.58 - along * 0.32, Math.cos(a) * r - Math.sin(a) * across];
      };
      const bone: BoneName = i >= 2 && i <= 4 ? 'back' : i < 2 ? 'shL' : 'shR';
      parts.push({ bone, g: sheet([at(0, 0), at(0.25, -0.19), at(0.45, -0.09), at(0.65, -0.21), at(0.78, -0.08), at(1, 0), at(0.78, 0.08), at(0.65, 0.21), at(0.45, 0.09), at(0.25, 0.19)], colour) });
      parts.push({ bone, g: tube([at(0, 0), at(0.85, 0)], [0.028, 0.015], PAL.straw, 3) });
    });
    return { parts, plume: [0, 0.17, -0.22], spread: 0.1 };
  },

  birdcage: () => {
    const parts: Part[] = [];
    const R = 0.52;
    for (let i = 0; i < 8; i++) {
      // Offset so no bar crosses the middle of the face.
      const a = ((i + 0.5) / 8) * Math.PI * 2;
      const at = (r: number, y: number): P3 => [Math.sin(a) * r, y, Math.cos(a) * r];
      parts.push({ bone: 'hat', g: tube([at(R, 0.42), at(R, 0.97), at(R * 0.82, 1.28), at(R * 0.45, 1.46), at(0, 1.52)], [0.03, 0.03, 0.03, 0.03, 0.03], PAL.brass, 4) });
    }
    parts.push({ bone: 'hat', g: mesh(ring(R, 0.07, 12), PAL.brass, [0, 0.42, 0], flat) });
    parts.push({ bone: 'hat', g: mesh(ring(R, 0.035, 12), PAL.brassDark, [0, 0.97, 0], flat) });
    parts.push({ bone: 'hat', g: mesh(ring(0.1, 0.04, 8), PAL.brass, [0, 1.62, 0]) });
    // Perch and its tenant.
    parts.push({ bone: 'back', g: tube([[-0.3, 1.14, -0.4], [-0.72, 1.14, -0.36]], [0.04, 0.04], PAL.wood, 4) });
    parts.push({ bone: 'back', g: mesh(ico(0.13), PAL.flame, [-0.6, 1.29, -0.37], [0, 0, 0], [1, 0.95, 1.2]) });
    parts.push({ bone: 'back', g: mesh(ico(0.085), PAL.flame, [-0.6, 1.42, -0.28]) });
    parts.push({ bone: 'back', g: mesh(cyl(0, 0.04, 0.11, 4), PAL.coal, [-0.6, 1.41, -0.17], flat) });
    parts.push({ bone: 'back', g: sheet([[-0.6, 1.31, -0.48], [-0.7, 1.36, -0.72], [-0.52, 1.36, -0.72]], PAL.ember) });
    return { parts, spread: 0.2 };
  },

  snailshell: () => {
    const path: P3[] = [], radii: number[] = [];
    const n = 22;
    for (let i = 0; i <= n; i++) {
      const t = i / n;
      const a = -2.2 + t * Math.PI * 3.6;
      const r = 0.45 * (1 - t * 0.86);
      // Spiral in the side plane, apex drifting out so it also reads from the front and above.
      // Turned a little off the side plane so the coil also shows from the front.
      const across = -0.05 + t * 0.4, along = Math.cos(a) * r;
      path.push([across + along * 0.55, 0.82 + Math.sin(a) * r, -0.58 + along * 0.84 - t * 0.05]);
      radii.push(0.27 * (1 - t * 0.8));
    }
    const parts: Part[] = [{ bone: 'back', g: tube(path, radii, [PAL.straw, PAL.straw, PAL.rust], 6) }];
    // Hood: a curl of soft shell over the back of the head.
    parts.push({ bone: 'hat', g: mesh(new THREE.SphereGeometry(0.35, 8, 4, Math.PI * 0.75, Math.PI * 1.5, 0, Math.PI * 0.58), PAL.wax, [0, 0.7, -0.03], [-0.25, 0, 0]) });
    parts.push({ bone: 'hat', g: tube([[0, 1.0, -0.12], [0, 1.16, 0.06], [0, 1.12, 0.27], [0, 1.0, 0.28], [0, 1.0, 0.16]], [0.15, 0.11, 0.08, 0.05, 0.01], PAL.wax) });
    return { parts, plume: [-0.19, -0.02, 0.03], spread: 0.06 };
  },

  moth: () => {
    const parts: Part[] = [];
    for (let i = 0; i < 11; i++) {
      const a = (i / 11) * Math.PI * 2;
      const front = Math.cos(a) > 0.5;
      parts.push({ bone: 'body', g: mesh(ico(front ? 0.1 : 0.15), i % 2 ? PAL.snow : PAL.wax, [Math.sin(a) * 0.29, front ? 0.43 : 0.53, Math.cos(a) * 0.25], [a, a * 2, 0]) });
    }
    for (const [bone, s] of [['shL', 1], ['shR', -1]] as const) {
      const at = (x: number, y: number, z: number): P3 => [s * x, y, z];
      // Folded like a cloak, but flared wide so the outline is all wing.
      parts.push({ bone, g: sheet([at(0.12, 0.62, -0.2), at(0.55, 1.02, -0.3), at(1.04, 0.98, -0.3), at(0.98, 0.62, -0.36), at(0.62, 0.46, -0.4)], PAL.ash) });
      parts.push({ bone, g: sheet([at(0.12, 0.6, -0.21), at(0.62, 0.46, -0.4), at(0.84, 0.2, -0.5), at(0.6, 0.02, -0.56), at(0.36, 0.15, -0.5), at(0.16, 0.05, -0.48), at(0.06, 0.3, -0.32)], PAL.wood) });
      parts.push({ bone, g: tube([at(0.12, 0.63, -0.2), at(0.55, 1.03, -0.3), at(1.04, 0.99, -0.3), at(0.98, 0.62, -0.36)], [0.05, 0.05, 0.04, 0.015], PAL.woodDark, 4) });
      parts.push({ bone, g: mesh(cyl(0.16, 0.16, 0.04, 8), PAL.plum, at(0.73, 0.77, -0.3), [Math.PI / 2, 0, 0]) });
      parts.push({ bone, g: mesh(cyl(0.08, 0.08, 0.04, 6), PAL.flame, at(0.73, 0.77, -0.26), [Math.PI / 2, 0, 0]) });
      parts.push({ bone, g: mesh(cyl(0.09, 0.09, 0.04, 6), PAL.straw, at(0.47, 0.25, -0.43), [Math.PI / 2, 0, 0]) });
      // Feather antennae.
      parts.push({ bone: 'hat', g: tube([at(0.12, 0.9, 0.14), at(0.28, 1.2, 0.2), at(0.5, 1.36, 0.16)], [0.03, 0.022, 0.012], PAL.straw, 4) });
      parts.push({ bone: 'hat', g: sheet([at(0.16, 0.99, 0.15), at(0.14, 1.22, 0.18), at(0.3, 1.37, 0.19), at(0.54, 1.38, 0.16), at(0.51, 1.21, 0.16), at(0.35, 1.09, 0.17)], PAL.straw) });
    }
    return { parts, spread: 0.06 };
  },

  colander: () => {
    const parts: Part[] = [
      { bone: 'hat', g: mesh(dome(0.41, 10, 3), PAL.chinaBlue, [0, 0.85, -0.04], [-0.18, 0, 0], [1, 0.88, 1]) },
      { bone: 'hat', g: mesh(ring(0.43, 0.055, 12), PAL.china, [0, 0.85, -0.04], [Math.PI / 2 - 0.18, 0, 0]) },
    ];
    for (let row = 0; row < 2; row++) {
      for (let i = 0; i < 9; i++) {
        const a = ((i + row / 2) / 9) * Math.PI * 2;
        const lat = row ? 0.95 : 0.45;
        const r = 0.41 * Math.cos(lat);
        parts.push({ bone: 'hat', g: mesh(ico(0.044), PAL.void, [Math.sin(a) * r, 0.86 + Math.sin(lat) * 0.355 + Math.cos(a) * r * 0.18, Math.cos(a) * r - 0.05]) });
      }
    }
    // Ladle for a crest: handle arcs front to back, bowl hangs off behind.
    parts.push({ bone: 'hat', g: tube([[0, 1.06, 0.31], [0, 1.41, 0.15], [0, 1.5, -0.18], [0, 1.3, -0.53], [0, 1.0, -0.66]], [0.05, 0.055, 0.055, 0.05, 0.05], PAL.tin, 4) });
    parts.push({ bone: 'hat', g: mesh(dome(0.19, 8, 2), PAL.tin, [0, 0.96, -0.7], [Math.PI - 0.5, 0, 0]) });
    for (const [bone, s] of [['shL', 1], ['shR', -1]] as const) {
      parts.push({ bone, g: mesh(cyl(0.24, 0.24, 0.05, 9), PAL.iron, [s * 0.46, 0.57, -0.02], [0, 0, -s * 0.5]) });
      parts.push({ bone, g: mesh(ring(0.24, 0.045, 9), PAL.tin, [s * 0.475, 0.595, -0.02], [Math.PI / 2, s * 0.5, 0]) });
      parts.push({ bone, g: tube([[s * 0.57, 0.53, -0.1], [s * 0.86, 0.45, -0.36]], [0.038, 0.038], PAL.tin, 4) });
      for (const dz of [-0.09, 0.07]) parts.push({ bone, g: mesh(ico(0.042), PAL.void, [s * 0.46, 0.615, dz]) });
    }
    return { parts, plume: [-0.21, -0.01, -0.08], spread: 0.12 };
  },

  pinecone: () => {
    const parts: Part[] = [];
    const scale = (bone: BoneName, a: number, y: number, r: number, size: number, colour: number) => {
      const at = (radius: number, height: number, across: number): P3 =>
        [Math.sin(a) * radius + Math.cos(a) * across, height, Math.cos(a) * radius - Math.sin(a) * across];
      // A wedge flaring outwards: inner ridge, two corners, raised tip.
      const top = at(r - 0.08, y + size * 0.8, 0);
      const tip = at(r + size * 0.6, y + size * 0.12, 0);
      const left = at(r, y - size * 0.1, -size * 0.58);
      const right = at(r, y - size * 0.1, size * 0.58);
      parts.push({ bone, g: sheet([top, left, tip], colour) });
      parts.push({ bone, g: sheet([top, tip, right], colour === PAL.wood ? PAL.woodDark : PAL.wood) });
      parts.push({ bone, g: sheet([left, right, tip], PAL.straw) });
    };
    const rows: [BoneName, number, number, number, number][] = [
      ['skirt', 0.25, 0.3, 0.21, 9], ['skirt', 0.42, 0.39, 0.23, 10], ['back', 0.61, 0.4, 0.24, 10],
      ['hat', 0.85, 0.33, 0.22, 9], ['hat', 1.03, 0.2, 0.2, 7],
    ];
    rows.forEach(([bone, y, r, size, count], row) => {
      for (let i = 0; i < count; i++) {
        const a = ((i + (row % 2) / 2) / count) * Math.PI * 2;
        // Leave a window for the face.
        if (Math.cos(a) > 0.55 && (row === 2 || row === 3)) continue;
        scale(bone, a, y, r, size, i % 2 ? PAL.wood : PAL.rust);
      }
    });
    parts.push({ bone: 'hat', g: mesh(dome(0.31, 7, 2), PAL.woodDark, [0, 0.89, -0.05], [-0.22, 0, 0], [1, 0.9, 1]) });
    return { parts, plume: [0, 0.23, -0.08], spread: 0.2 };
  },

  umbrella: () => {
    const parts: Part[] = [];
    const tilt = -0.42;
    const turn = (p: P3): P3 => {
      const [x, y, z] = p;
      return [x, 1.14 + y * Math.cos(tilt) - z * Math.sin(tilt), -0.16 + y * Math.sin(tilt) + z * Math.cos(tilt)];
    };
    const apex = turn([0, 0.34, 0]);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2, b = ((i + 1) / 8) * Math.PI * 2, m = (a + b) / 2;
      const rim = (angle: number, r: number, y: number) => turn([Math.sin(angle) * r, y, Math.cos(angle) * r]);
      // Scalloped edge between drooping rib tips.
      parts.push({ bone: 'hat', g: sheet([apex, rim(a, 0.43, 0.18), rim(a, 0.69, -0.08), rim(m, 0.53, 0.03), rim(b, 0.69, -0.08), rim(b, 0.43, 0.18)], i % 2 ? PAL.plum : PAL.rose) });
      parts.push({ bone: 'hat', g: tube([apex, rim(a, 0.44, 0.2), rim(a, 0.77, -0.12)], [0.024, 0.024, 0.024], PAL.brass, 3) });
    }
    parts.push({ bone: 'hat', g: tube([apex, turn([0, 0.58, 0])], [0.05, 0.012], PAL.brass, 4) });
    // Crook handle trailing like a tail.
    parts.push({ bone: 'back', g: tube([turn([0, 0.1, -0.2]), [0, 0.6, -0.48], [0, 0.25, -0.66], [0, 0.1, -0.87], [0, 0.22, -1.04], [0, 0.4, -0.98]], [0.042, 0.048, 0.065, 0.07, 0.07, 0.065], PAL.wood) });
    return { parts, plume: [0, 0.48, -0.1], plumeScale: 0.85 };
  },

  chimney: () => {
    const parts: Part[] = [];
    // Courses of brick alternate colour and twist a little, so the stack looks hand-laid.
    for (let i = 0; i < 6; i++) {
      parts.push({ bone: 'hat', g: mesh(box(0.42, 0.095, 0.38), i % 2 ? PAL.rust : PAL.copper, [0, 0.95 + i * 0.11, -0.06], [0, i % 2 ? 0.07 : -0.05, 0]) });
      if (i < 5) parts.push({ bone: 'hat', g: mesh(box(0.37, 0.025, 0.33), PAL.ash, [0, 1.005 + i * 0.11, -0.06]) });
    }
    parts.push({ bone: 'hat', g: mesh(box(0.55, 0.08, 0.5), PAL.iron, [0, 1.58, -0.06]) });
    parts.push({ bone: 'hat', g: mesh(cyl(0.11, 0.15, 0.2, 7, true), PAL.coal, [0, 1.71, -0.06]) });
    parts.push({ bone: 'hat', g: mesh(ring(0.12, 0.035, 8), PAL.coal, [0, 1.82, -0.06], flat) });
    for (const [bone, s] of [['shL', 1], ['shR', -1]] as const) {
      parts.push({ bone, g: mesh(box(0.26, 0.12, 0.29), PAL.copper, [s * 0.41, 0.52, -0.03], [0, 0, -s * 0.2]) });
      parts.push({ bone, g: mesh(box(0.2, 0.11, 0.23), PAL.rust, [s * 0.4, 0.64, -0.03], [0, s * 0.2, -s * 0.2]) });
    }
    for (const bone of ['puff0', 'puff1', 'puff2'] as const) parts.push({ bone, g: mesh(ico(0.13), PAL.ash, [0, 0, 0], [0.5, 0.5, 0], [1, 1, 1], 0.1) });
    return { parts, plume: [0, 0.89, -0.01], plumeScale: 0.8, spread: 0.08 };
  },

  matchbox: () => {
    const parts: Part[] = [
      { bone: 'skirt', g: mesh(box(0.62, 0.34, 0.44), PAL.paper, [0, 0.33, 0]) },
      { bone: 'skirt', g: mesh(box(0.66, 0.2, 0.47), PAL.teal, [0, 0.34, 0]) },
      { bone: 'skirt', g: mesh(box(0.69, 0.12, 0.3), PAL.woodDark, [0, 0.34, 0]) },
      { bone: 'skirt', g: mesh(cyl(0.085, 0.085, 0.03, 6), PAL.flame, [0, 0.34, 0.245], flat) },
      // The tray, pushed up, worn as a cap.
      { bone: 'hat', g: mesh(box(0.52, 0.11, 0.44), PAL.paper, [0.01, 0.97, -0.04], [-0.18, 0.1, 0.1]) },
      { bone: 'hat', g: mesh(box(0.54, 0.07, 0.22), PAL.teal, [0.01, 1.0, -0.04], [-0.18, 0.1, 0.1]) },
      { bone: 'back', g: mesh(box(0.36, 0.3, 0.18), PAL.woodDark, [0, 0.55, -0.32], [-0.2, 0, 0]) },
    ];
    for (let i = 0; i < 5; i++) {
      const a = (i - 2) * 0.42;
      const len = 1 - Math.abs(i - 2) * 0.05;
      const at = (d: number): P3 => [Math.sin(a) * d, 0.55 + Math.cos(a) * d, -0.34 - d * 0.16 - (i % 2) * 0.05];
      parts.push({ bone: 'back', g: tube([at(0.1), at(len)], [0.036, 0.036], PAL.straw, 4) });
      parts.push({ bone: 'back', g: tube([at(len - 0.03), at(len + 0.06), at(len + 0.16)], [0.052, 0.092, 0], PAL.coal, 5) });
    }
    return { parts, plume: [0, 0.11, -0.02], spread: 0.14 };
  },
};

export const wardrobe = (id: ArmourId): Wardrobe => WARDROBE[id]();

// ---------- Assembly ----------

/** Merge parts into one geometry with skin and rim attributes. Consumes the parts' geometry. */
export function mergeParts(parts: Part[]): THREE.BufferGeometry {
  const p = new THREE.Vector3();
  const flatParts = parts.map((part) => {
    const g = part.g.index ? part.g.toNonIndexed() : part.g.clone();
    g.deleteAttribute('uv');
    const position = g.getAttribute('position');
    const index = new Uint16Array(position.count * 4);
    const weight = new Float32Array(position.count * 4);
    for (let i = 0; i < position.count; i++) {
      p.fromBufferAttribute(position, i);
      const w = part.blend ? Math.min(1, Math.max(0, part.blend.w(p))) : 0;
      index[i * 4] = BONES.indexOf(part.bone);
      index[i * 4 + 1] = part.blend ? BONES.indexOf(part.blend.bone) : 0;
      weight[i * 4] = 1 - w;
      weight[i * 4 + 1] = w;
    }
    g.setAttribute('skinIndex', new THREE.BufferAttribute(index, 4));
    g.setAttribute('skinWeight', new THREE.BufferAttribute(weight, 4));
    g.setAttribute('rim', new THREE.BufferAttribute(new Float32Array(position.count).fill(part.rim ?? 0.22), 1));
    return g;
  });
  const merged = mergeGeometries(flatParts, false);
  if (!merged) throw new Error('Armour parts have different attributes');
  parts.forEach((part) => part.g.dispose());
  flatParts.forEach((g) => g.dispose());
  return merged;
}

/** matte() plus a plum rim, scaled per vertex by the `rim` attribute. */
export function sootMatte(): FlashMaterial {
  const material = matte({ smooth: true });
  const withFlash = material.onBeforeCompile.bind(material);
  material.onBeforeCompile = (shader, renderer) => {
    withFlash(shader, renderer);
    shader.vertexShader = `attribute float rim;\nvarying float vRim;\n${shader.vertexShader}`.replace(
      '#include <begin_vertex>', '#include <begin_vertex>\nvRim = rim;');
    shader.fragmentShader = `varying float vRim;\n${shader.fragmentShader}`.replace(
      '#include <opaque_fragment>',
      'outgoingLight += vec3(0.27, 0.13, 0.27) * vRim * pow(1.0 - clamp(abs(normal.z), 0.0, 1.0), 1.5);\n#include <opaque_fragment>');
  };
  material.customProgramCacheKey = () => 'sootling';
  return material;
}

/** A still copy from parts, with each bone's extra offset baked in. */
function still(parts: Part[], offsets: (bone: BoneName) => P3 | undefined): THREE.Object3D {
  for (const part of parts) {
    const by = offsets(part.bone);
    if (by) part.g.translate(...by);
  }
  const group = new THREE.Group();
  const lit = parts.filter((p) => p.lit !== false);
  const unlit = parts.filter((p) => p.lit === false);
  if (lit.length) group.add(new THREE.Mesh(mergeParts(lit), sootMatte()));
  if (unlit.length) group.add(new THREE.Mesh(mergeParts(unlit), glow()));
  return group;
}

const worn = (w: Wardrobe) => w.parts.filter((p) => !p.bone.startsWith('puff'));

/** The armour on its own, standing where it would be worn: for thumbnails and drops. */
export function createArmour(id: ArmourId): THREE.Object3D {
  return still(worn(wardrobe(id)), () => undefined);
}

/** The sootling standing idle in the armour, empty-handed. */
export function createArmourPreview(id: ArmourId): THREE.Object3D {
  const w = wardrobe(id);
  const [px, py, pz] = w.plume ?? [0, 0, 0];
  const spread = w.spread ?? 0;
  return still([...sootling(), ...worn(w)], (bone) => {
    if (bone === 'plume' || bone === 'plume2' || bone === 'ember') return [px, py, pz];
    if (bone === 'handL') return [spread, 0, 0];
    if (bone === 'handR') return [-spread, 0, 0];
    return undefined;
  });
}
