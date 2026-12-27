/**
 * Sui, the stone-born courier of the dead: an original design. Violet marble skin mended with gold, swept-back
 * ink hair with one saffron streak, a torn saffron scarf, a pleated violet tunic and a bronze left arm that opens
 * differently for each tool. Every form is cut as planes and merged per joint, so each joint is one draw.
 */
import * as THREE from 'three';
import type { ToolId } from '../../types';
import { hullLine, inkShader } from '../ink';
import { paint } from '../style';
import { createRig, type Proportions, type Rig } from './rig';
import { FACET, HARD, Shell, SMOOTH, SOFT } from './shade';

export const SUI: Proportions = { thigh: 0.4, shin: 0.4, ankle: 0.07, hipWidth: 0.17, hipsToSpine: 0.09, spineToChest: 0.14, chestToNeck: 0.22, neckToHead: 0.07, shoulderWidth: 0.32, shoulderUp: 0.17, upperArm: 0.26, foreArm: 0.25 };
export const HEAD_RADIUS = 0.118;

/** Albedos stay bright: the ink shader makes the darkness. */
export const SUI_COLOURS = {
  skin: '#9a6c9e', skinDeep: '#6e4a82', hair: '#3a2468', hairDeep: '#2a1a4e', streak: '#ffae1f',
  violet: '#54269a', violetDeep: '#3a1a70', bone: '#f2e3bd', gold: '#f0ae2a', bronze: '#c07a30', bronzeDeep: '#8c4e22',
  leather: '#7a3a26', scarf: '#f7970f', ink: '#1c1030', lacquer: '#33233f', seam: '#ffb02e', thread: '#e8f0ff',
};
const C = SUI_COLOURS;

// ---------------------------------------------------------------- building

type V = [number, number, number];
const _v = new THREE.Vector3(), _n = new THREE.Vector3();
const _colour = new THREE.Color();
/** The two triangles of a quad. */
const CORNERS = [0, 1, 2, 0, 2, 3];

/**
 * A cross-section: height, half width, half depth to the front, `bz` to the back if it differs, offsets,
 * and the colour of the band above it.
 */
interface Ring { y: number; rx: number; rz: number; bz?: number; x?: number; z?: number; c?: string }

function corner(ring: Ring, sides: number, j: number): THREE.Vector3 {
  const a = ((j + 0.5) / sides) * Math.PI * 2, cos = Math.cos(a);
  return new THREE.Vector3((ring.x ?? 0) + Math.sin(a) * ring.rx, ring.y, (ring.z ?? 0) + cos * (cos < 0 ? ring.bz ?? ring.rz : ring.rz));
}

/** Collects coloured triangles for one joint. */
class Bag {
  private readonly position: number[] = [];
  private readonly normal: number[] = [];
  private readonly colour: number[] = [];

  tri(points: THREE.Vector3Like[], normals: THREE.Vector3Like[], colour: string): void {
    _colour.set(colour);
    points.forEach((p, i) => {
      const n = normals[i]!;
      this.position.push(p.x, p.y, p.z);
      this.normal.push(n.x, n.y, n.z);
      this.colour.push(_colour.r, _colour.g, _colour.b);
    });
  }

  /** A closed shell through loops of equal length, capped on a point at each end. */
  skin(loops: THREE.Vector3[][], ends: [THREE.Vector3, THREE.Vector3], colours: string[], along: number, round: number): this {
    const sides = loops[0]!.length, last = loops.length - 1;
    const shell = new Shell(), used: string[] = [];
    const ids = loops.map((loop) => loop.map((p) => shell.point(p)));
    const bottom = shell.point(ends[0]), top = shell.point(ends[1]);
    for (let j = 0; j < sides; j++) {
      const k = (j + 1) % sides;
      shell.face([bottom, ids[0]![k]!, ids[0]![j]!], [SMOOTH, along, SMOOTH]);
      shell.face([top, ids[last]![j]!, ids[last]![k]!], [SMOOTH, along, SMOOTH]);
      used.push(colours[0]!, colours[last - 1] ?? colours[0]!);
      for (let i = 0; i < last; i++) {
        shell.face([ids[i]![j]!, ids[i]![k]!, ids[i + 1]![k]!, ids[i + 1]![j]!], [along, round, along, round]);
        used.push(colours[i]!);
      }
    }
    shell.orient();
    const p = (i: number): THREE.Vector3 => new THREE.Vector3().fromArray(shell.points, i * 3);
    shell.shade(along < SOFT).faces.forEach((face, n) => {
      for (let k = 1; k < face.length - 1; k++) {
        const three = [face[0]!, face[k]!, face[k + 1]!];
        this.tri(three.map((c) => p(c.v)), three.map((c) => c.normal), used[n]!);
      }
    });
    return this;
  }

  /** Rings from end to end. Few sides and a low `round` cut planes rather than tubes. */
  loft(colour: string, sides: number, rings: Ring[], at?: THREE.Matrix4, along = SOFT, round = 40): this {
    const put = (p: THREE.Vector3): THREE.Vector3 => (at ? p.applyMatrix4(at) : p);
    const loops = rings.map((ring) => Array.from({ length: sides }, (_, j) => put(corner(ring, sides, j))));
    const middle = (ring: Ring): THREE.Vector3 => put(new THREE.Vector3(ring.x ?? 0, ring.y, ring.z ?? 0));
    return this.skin(loops, [middle(rings[0]!), middle(rings[rings.length - 1]!)], rings.map((r) => r.c ?? colour), along, round);
  }

  /**
   * A flat tapering stroke along a path, diamond in section: hair locks, feathers, straps, fingers. `widths`
   * is per point, `thick` a share of it, and the flat of it faces away from `from`.
   */
  lock(colour: string, path: V[], widths: number[], thick: number, from: V): this {
    const points = path.map((p) => new THREE.Vector3(...p)), centre = new THREE.Vector3(...from);
    const loops = points.map((p, i) => {
      const along = points[Math.min(i + 1, points.length - 1)]!.clone().sub(points[Math.max(i - 1, 0)]!).normalize();
      const out = p.clone().sub(centre).addScaledVector(along, -p.clone().sub(centre).dot(along)).normalize();
      const across = along.clone().cross(out).normalize();
      const w = Math.max(0.0015, widths[i]!) / 2, t = w * thick;
      return [p.clone().addScaledVector(across, w), p.clone().addScaledVector(out, t), p.clone().addScaledVector(across, -w), p.clone().addScaledVector(out, -t)];
    });
    return this.skin(loops, [points[0]!.clone(), points[points.length - 1]!.clone()], path.map(() => colour), SOFT, FACET);
  }

  /** A gold seam lying on the faces of a loft: `path` is [degrees round from the front, height]. */
  vein(colour: string, sides: number, rings: Ring[], path: [number, number][], width: number): this {
    const on = (deg: number, y: number): THREE.Vector3 => {
      let i = 0;
      while (i < rings.length - 2 && rings[i + 1]!.y < y) i++;
      const a = rings[i]!, b = rings[i + 1]!, t = THREE.MathUtils.clamp((y - a.y) / (b.y - a.y || 1), 0, 1);
      const mix = (p: number, q: number): number => p + (q - p) * t;
      const ring: Ring = { y, rx: mix(a.rx, b.rx), rz: mix(a.rz, b.rz), bz: mix(a.bz ?? a.rz, b.bz ?? b.rz), x: mix(a.x ?? 0, b.x ?? 0), z: mix(a.z ?? 0, b.z ?? 0) };
      const f = ((((deg / 360) * sides - 0.5) % sides) + sides) % sides, j = Math.floor(f);
      const p = corner(ring, sides, j).lerp(corner(ring, sides, (j + 1) % sides), f - j);
      const out = new THREE.Vector3(p.x - ring.x!, 0, p.z - ring.z!).normalize();
      return p.addScaledVector(out, 0.0022);
    };
    // Cut into short steps so the seam follows the corners it crosses.
    const points: THREE.Vector3[] = [];
    for (let i = 0; i < path.length - 1; i++) for (let s = i ? 1 : 0; s <= 4; s++) {
      const a = path[i]!, b = path[i + 1]!;
      points.push(on(a[0] + (b[0] - a[0]) * (s / 4), a[1] + (b[1] - a[1]) * (s / 4)));
    }
    const sidesOf = points.map((p, i) => {
      const along = points[Math.min(i + 1, points.length - 1)]!.clone().sub(points[Math.max(i - 1, 0)]!);
      const out = new THREE.Vector3(p.x - (rings[0]!.x ?? 0), 0, p.z - (rings[0]!.z ?? 0)).normalize();
      const across = along.cross(out).normalize().multiplyScalar(width * (0.15 + 0.85 * Math.sin(Math.PI * (i / (points.length - 1)) * 0.94 + 0.09)) / 2);
      return { a: p.clone().add(across), b: p.clone().sub(across), out };
    });
    for (let i = 0; i < sidesOf.length - 1; i++) {
      const p = sidesOf[i]!, q = sidesOf[i + 1]!;
      // Wound to face out whichever way the path runs.
      const flip = _v.subVectors(q.a, p.a).cross(_n.subVectors(p.b, p.a)).dot(p.out) < 0;
      const tri = (u: THREE.Vector3, v: THREE.Vector3, w: THREE.Vector3): void => this.tri(flip ? [u, w, v] : [u, v, w], [p.out, p.out, p.out], colour);
      tri(p.a, q.a, p.b);
      tri(p.b, q.a, q.b);
    }
    return this;
  }

  ball(colour: string, x: number, y: number, z: number, rx: number, ry = rx, rz = rx, sides = 8): this {
    const at = new THREE.Matrix4().makeTranslation(x, y, z);
    return this.loft(colour, sides, [-0.97, -0.7, 0, 0.7, 0.97].map((t) => {
      const r = Math.sqrt(1 - t * t * 0.96);
      return { y: t * ry, rx: rx * r, rz: rz * r };
    }), at, SMOOTH, 50);
  }

  geometry(): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.position, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.normal, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.colour, 3));
    // One normal per place, corners or not, so the outline stays closed.
    const sums = new Map<string, THREE.Vector3>(), keys: string[] = [];
    for (let i = 0; i < this.position.length; i += 3) {
      const key = [0, 1, 2].map((k) => Math.round(this.position[i + k]! * 1e4)).join();
      keys.push(key);
      const sum = sums.get(key) ?? new THREE.Vector3();
      sums.set(key, sum.add(_v.fromArray(this.normal, i)));
    }
    for (const n of sums.values()) n.normalize();
    g.setAttribute('hull', new THREE.Float32BufferAttribute(keys.flatMap((k) => { const n = sums.get(k)!; return [n.x, n.y, n.z]; }), 3));
    return g;
  }
}

// ---------------------------------------------------------------- the head

/** Half outlines from the chin up: front, then [x, z] by the eye, on the cheekbone, temple and behind, then back. */
const SKULL: [number, number, [number, number], [number, number], [number, number], [number, number], number][] = [
  [-0.012, 0.082, [0.016, 0.075], [0.028, 0.052], [0.032, 0.022], [0.028, -0.008], -0.018],
  [0.018, 0.096, [0.032, 0.086], [0.06, 0.05], [0.064, 0.0], [0.048, -0.042], -0.048],
  [0.048, 0.095, [0.042, 0.087], [0.074, 0.054], [0.08, -0.002], [0.064, -0.068], -0.08],
  [0.084, 0.098, [0.047, 0.089], [0.096, 0.056], [0.093, -0.006], [0.074, -0.08], -0.096],
  [0.112, 0.092, [0.046, 0.08], [0.088, 0.058], [0.097, -0.006], [0.078, -0.084], -0.106],
  [0.142, 0.108, [0.048, 0.101], [0.09, 0.062], [0.099, -0.006], [0.08, -0.086], -0.108],
  [0.182, 0.098, [0.046, 0.09], [0.082, 0.054], [0.095, -0.008], [0.076, -0.082], -0.103],
  [0.216, 0.068, [0.036, 0.06], [0.064, 0.036], [0.072, -0.012], [0.056, -0.064], -0.078],
];
/** A full ring of the skull, front first and round to the character's left. */
function skullRing(row: typeof SKULL[number], grow = 1, frontMost = 1): THREE.Vector3[] {
  const [y, front, p1, p2, p3, p4, back] = row;
  const half: [number, number][] = [p1, p2, p3, p4];
  const at = (x: number, z: number): THREE.Vector3 => new THREE.Vector3(x * grow, y, Math.min(frontMost, z * grow));
  return [at(0, front), ...half.map(([x, z]) => at(x, z)), at(0, back), ...half.map(([x, z]) => at(-x, z)).reverse()];
}

/** The face is painted flat from the front: this window of the head, in metres. */
const FACE_W = 0.2, FACE_LOW = -0.02, FACE_HIGH = 0.21;

/** The skull, split into the planes the paint goes on and the rest in plain skin. */
function headGeometry(): { plain: Bag; face: THREE.BufferGeometry } {
  const loops = SKULL.map((row) => skullRing(row));
  const ends: [THREE.Vector3, THREE.Vector3] = [new THREE.Vector3(0, -0.02, 0.05), new THREE.Vector3(0, 0.232, -0.01)];
  const whole = new Bag().skin(loops, ends, loops.map(() => C.skin), SMOOTH, 34).geometry();
  const plain = new Bag();
  const position: number[] = [], normal: number[] = [], uv: number[] = [];
  const at = whole.attributes.position!, facing = whole.attributes.normal!;
  for (let i = 0; i < at.count; i += 3) {
    const points = [0, 1, 2].map((k) => new THREE.Vector3().fromBufferAttribute(at, i + k));
    const normals = [0, 1, 2].map((k) => new THREE.Vector3().fromBufferAttribute(facing, i + k));
    if (points.every((p) => p.z > 0.018)) for (let k = 0; k < 3; k++) {
      const p = points[k]!, n = normals[k]!;
      position.push(p.x, p.y, p.z);
      normal.push(n.x, n.y, n.z);
      uv.push(0.5 + p.x / FACE_W, (p.y - FACE_LOW) / (FACE_HIGH - FACE_LOW));
    } else plain.tri(points, normals, C.skin);
  }
  whole.dispose();
  // A blade of a nose, and pointed ears.
  plain.skin([
    [new THREE.Vector3(0.015, 0.07, 0.094), new THREE.Vector3(0, 0.072, 0.116), new THREE.Vector3(-0.015, 0.07, 0.094)],
    [new THREE.Vector3(0.006, 0.12, 0.09), new THREE.Vector3(0, 0.12, 0.099), new THREE.Vector3(-0.006, 0.12, 0.09)],
  ], [new THREE.Vector3(0, 0.064, 0.094), new THREE.Vector3(0, 0.128, 0.09)], [C.skin, C.skin], SOFT, FACET);
  for (const s of [1, -1]) plain.lock(C.skin, [[s * 0.092, 0.07, 0.004], [s * 0.104, 0.11, -0.006], [s * 0.128, 0.145, -0.03]], [0.028, 0.036, 0], 0.3, [0, 0.1, 0]);
  const face = new THREE.BufferGeometry();
  face.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  face.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3));
  face.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  return { plain, face };
}

function hairBag(): Bag {
  const bag = new Bag();
  // The cap: the skull grown a little, held back behind the hairline.
  const rows = SKULL.slice(2);
  const hairline = [-0.012, -0.004, 0.012, 0.03, 0.104, 1];
  const loops = rows.map((row, i) => skullRing(row, 1.09, hairline[i]!));
  bag.skin(loops, [new THREE.Vector3(0, 0.04, -0.02), new THREE.Vector3(0, 0.246, -0.01)], loops.map(() => C.hair), SOFT, 30);
  const from: V = [0, 0.09, 0];
  /** A swept spike: root, two points on the way, tip. */
  const spike = (colour: string, width: number, ...path: V[]): void => { bag.lock(colour, path, [width * 0.7, width, width * 0.6, 0], 0.42, from); };
  spike(C.hair, 0.1, [-0.02, 0.212, 0.07], [-0.035, 0.29, 0.015], [-0.055, 0.31, -0.11], [-0.075, 0.29, -0.24]);
  spike(C.streak, 0.092, [0.022, 0.206, 0.098], [0.044, 0.296, 0.042], [0.072, 0.312, -0.1], [0.11, 0.21, -0.29]);
  spike(C.hairDeep, 0.085, [0.0, 0.225, -0.03], [-0.005, 0.28, -0.11], [0.0, 0.26, -0.2], [0.012, 0.21, -0.28]);
  // The streak carries on down the back of the head: it is what's seen from behind.
  spike(C.streak, 0.062, [0.02, 0.246, -0.01], [0.042, 0.225, -0.12], [0.062, 0.15, -0.182], [0.085, 0.045, -0.235]);
  for (const s of [1, -1]) {
    spike(C.hair, 0.088, [s * 0.062, 0.196, 0.062], [s * 0.128, 0.25, -0.012], [s * 0.172, 0.235, -0.125], [s * 0.215, 0.215, -0.23]);
    spike(C.hairDeep, 0.082, [s * 0.088, 0.168, 0.02], [s * 0.145, 0.182, -0.055], [s * 0.176, 0.135, -0.15], [s * 0.21, 0.09, -0.235]);
    spike(C.hair, 0.07, [s * 0.07, 0.13, -0.05], [s * 0.11, 0.095, -0.13], [s * 0.114, 0.035, -0.175], [s * 0.15, -0.02, -0.215]);
    spike(C.hairDeep, 0.034, [s * 0.09, 0.168, 0.052], [s * 0.104, 0.11, 0.05], [s * 0.098, 0.06, 0.056], [s * 0.076, 0.012, 0.082]);
  }
  spike(C.hair, 0.085, [0, 0.14, -0.08], [-0.012, 0.11, -0.15], [-0.008, 0.06, -0.19], [-0.03, 0.01, -0.21]);
  // One heavy lock across the brow.
  spike(C.hair, 0.052, [0.03, 0.214, 0.085], [-0.025, 0.198, 0.118], [-0.075, 0.166, 0.112], [-0.108, 0.108, 0.09]);
  return bag;
}

export type Face = 'open' | 'blink' | 'effort' | 'hurt' | 'shut';
const FACES = ['open', 'blink', 'effort', 'hurt', 'shut'] as const;

/** The paint, and the same shapes of the eyes alone on black to glow by. */
function facePaint(face: Face): { paint: THREE.CanvasTexture; glow: THREE.CanvasTexture } {
  const SIZE = 512;
  /** Metres on the head to pixels. */
  const px = (x: number): number => (0.5 + x / FACE_W) * SIZE, py = (y: number): number => (1 - (y - FACE_LOW) / (FACE_HIGH - FACE_LOW)) * SIZE;
  type P = [number, number];
  /** A filled stroke: start, then curves given as [control, end]. */
  const shape = (c: CanvasRenderingContext2D, colour: string, start: P, ...curves: [P, P][]): void => {
    c.fillStyle = colour; c.beginPath(); c.moveTo(px(start[0]), py(start[1]));
    for (const [via, to] of curves) c.quadraticCurveTo(px(via[0]), py(via[1]), px(to[0]), py(to[1]));
    c.closePath(); c.fill();
  };
  const crack = (c: CanvasRenderingContext2D, ...points: P[]): void => {
    for (let i = 0; i < points.length - 1; i++) {
      c.strokeStyle = C.gold; c.lineCap = 'round'; c.lineWidth = 6.5 * (1 - i / points.length);
      c.beginPath(); c.moveTo(px(points[i]![0]), py(points[i]![1])); c.lineTo(px(points[i + 1]![0]), py(points[i + 1]![1])); c.stroke();
    }
  };
  const open = face === 'open' || face === 'effort';
  /** One eye's opening, mirrored by `s`. */
  const eye = (c: CanvasRenderingContext2D, s: number, colour: string): void => {
    const lid = face === 'effort' ? 0.116 : 0.123;
    shape(c, colour, [s * 0.018, 0.108], [[s * 0.036, lid + 0.004], [s * 0.069, lid + 0.002]], [[s * 0.052, 0.097], [s * 0.018, 0.108]]);
  };
  const colour = paint(SIZE, SIZE, (c) => {
    c.fillStyle = C.skin; c.fillRect(0, 0, SIZE, SIZE);
    for (const s of [1, -1]) {
      // The hard shadow under each cheekbone and in the eye sockets.
      shape(c, C.skinDeep, [s * 0.1, 0.085], [[s * 0.07, 0.068], [s * 0.028, 0.038]], [[s * 0.05, 0.03], [s * 0.1, 0.03]]);
      shape(c, '#7e5490', [s * 0.012, 0.126], [[s * 0.045, 0.142], [s * 0.09, 0.134]], [[s * 0.076, 0.104], [s * 0.014, 0.098]]);
      if (open) {
        eye(c, s, '#fff1c8');
        c.save(); eye(c, s, '#fff1c8'); c.clip();
        c.fillStyle = '#ffae14'; c.beginPath(); c.arc(px(s * 0.04), py(0.11), 24, 0, Math.PI * 2); c.fill();
        c.fillStyle = '#7a2a08'; c.beginPath(); c.ellipse(px(s * 0.04), py(0.11), 6, 17, 0, 0, Math.PI * 2); c.fill();
        c.fillStyle = '#ffffff'; c.beginPath(); c.arc(px(s * 0.046), py(0.115), 6, 0, Math.PI * 2); c.fill();
        c.restore();
        const lid = face === 'effort' ? 0.117 : 0.124;
        // Heavy upper lid flicked out past the corner.
        shape(c, C.ink, [s * 0.014, 0.108], [[s * 0.036, lid + 0.012], [s * 0.074, lid + 0.003]], [[s * 0.082, lid + 0.006], [s * 0.09, lid + 0.01]], [[s * 0.078, lid - 0.008], [s * 0.066, lid - 0.004]], [[s * 0.038, lid + 0.001], [s * 0.014, 0.108]]);
        shape(c, C.ink, [s * 0.03, 0.101], [[s * 0.05, 0.096], [s * 0.069, 0.116]], [[s * 0.052, 0.103], [s * 0.03, 0.101]]);
      } else if (face === 'hurt') {
        shape(c, C.ink, [s * 0.066, 0.128], [[s * 0.04, 0.114], [s * 0.016, 0.108]], [[s * 0.042, 0.106], [s * 0.066, 0.094]], [[s * 0.044, 0.11], [s * 0.066, 0.128]]);
      } else {
        const dip = face === 'blink' ? 0.102 : 0.098;
        shape(c, C.ink, [s * 0.016, 0.11], [[s * 0.04, dip + 0.004], [s * 0.08, 0.118]], [[s * 0.044, dip - 0.01], [s * 0.016, 0.11]]);
      }
      // Inked brows: thick at the nose, whipped to a point.
      const inner = face === 'effort' ? 0.128 : face === 'hurt' ? 0.15 : 0.137, outer = face === 'effort' ? 0.162 : face === 'hurt' ? 0.14 : 0.158;
      shape(c, C.ink, [s * 0.012, inner - 0.004], [[s * 0.02, inner + 0.01], [s * 0.038, inner + 0.014]], [[s * 0.066, outer - 0.004], [s * 0.098, outer]], [[s * 0.06, inner + 0.004], [s * 0.012, inner - 0.004]]);
    }
    // Nose: one side of it in shadow.
    shape(c, C.skinDeep, [-0.006, 0.122], [[-0.012, 0.095], [-0.02, 0.066]], [[-0.006, 0.058], [0.004, 0.066]], [[-0.008, 0.074], [-0.006, 0.122]]);
    if (face === 'effort' || face === 'hurt') {
      const drop = face === 'hurt' ? 0.024 : 0.03;
      shape(c, C.ink, [-0.03, 0.045], [[0, 0.054], [0.03, 0.045]], [[0.012, drop - 0.004], [-0.014, drop]], [[-0.026, 0.036], [-0.03, 0.045]]);
      shape(c, '#fff1d8', [-0.022, 0.045], [[0, 0.051], [0.022, 0.045]], [[0, 0.04], [-0.022, 0.045]]);
    } else {
      shape(c, '#6e2a58', [-0.029, 0.045], [[-0.01, 0.054], [0, 0.049]], [[0.01, 0.054], [0.031, 0.047]], [[0, 0.041], [-0.029, 0.045]]);
      shape(c, '#c4749a', [-0.022, 0.043], [[0, 0.04], [0.024, 0.044]], [[0, 0.022], [-0.022, 0.043]]);
    }
    shape(c, C.skinDeep, [-0.018, 0.022], [[0, 0.016], [0.018, 0.022]], [[0, 0.01], [-0.018, 0.022]]);
    crack(c, [0.098, 0.168], [0.072, 0.15], [0.08, 0.132], [0.07, 0.096], [0.052, 0.082], [0.054, 0.058], [0.038, 0.046]);
    crack(c, [0.08, 0.132], [0.096, 0.108]);
    crack(c, [-0.038, 0.2], [-0.016, 0.176], [-0.026, 0.158]);
  });
  const glow = paint(SIZE, SIZE, (c) => {
    c.fillStyle = '#000000'; c.fillRect(0, 0, SIZE, SIZE);
    if (!open) return;
    for (const s of [1, -1]) {
      c.save(); eye(c, s, '#000000'); c.clip();
      c.fillStyle = '#ffa418'; c.beginPath(); c.arc(px(s * 0.04), py(0.11), 24, 0, Math.PI * 2); c.fill();
      c.fillStyle = '#000000'; c.beginPath(); c.ellipse(px(s * 0.04), py(0.11), 6, 17, 0, 0, Math.PI * 2); c.fill();
      c.restore();
    }
  });
  return { paint: colour, glow };
}

/** The tunic's cloth, flat: waist at the top, once round from the front by way of her left. */
function skirtPaint(): THREE.CanvasTexture {
  return paint(1024, 256, (c) => {
    const W = 1024, H = 256;
    c.fillStyle = C.violet; c.fillRect(0, 0, W, H);
    // A bone panel wrapped across the front and one hip.
    c.fillStyle = C.bone;
    for (const off of [0, W]) {
      c.beginPath(); c.moveTo(off - 70, 0); c.lineTo(off + 80, 0); c.quadraticCurveTo(off + 120, 130, off + 190, H); c.lineTo(off - 30, H); c.quadraticCurveTo(off - 40, 120, off - 70, 0); c.fill();
    }
    // Pleats: a wedge of shade in every fold, thin at the waist.
    for (let i = 0; i < 14; i++) {
      const x = ((i * 2 + 1) / 28) * W;
      c.fillStyle = 'rgba(24,6,52,0.62)';
      c.beginPath(); c.moveTo(x - 3, 14); c.quadraticCurveTo(x + 6, H * 0.5, x + 26, H); c.lineTo(x - 12, H); c.quadraticCurveTo(x - 10, H * 0.5, x - 3, 14); c.fill();
    }
    // Hem: a gold band with a key pattern cut into it in ink.
    const top = H - 66;
    c.fillStyle = C.ink; c.fillRect(0, top - 9, W, 75);
    c.fillStyle = C.gold; c.fillRect(0, top, W, 52);
    c.strokeStyle = C.ink; c.lineWidth = 7; c.lineJoin = 'miter'; c.lineCap = 'butt';
    const step = W / 20;
    for (let i = 0; i < 20; i++) {
      const x = i * step;
      c.beginPath();
      c.moveTo(x, top + 43); c.lineTo(x + 7, top + 43); c.lineTo(x + 7, top + 9); c.lineTo(x + 40, top + 9); c.lineTo(x + 40, top + 32);
      c.lineTo(x + 24, top + 32); c.lineTo(x + 24, top + 21); c.moveTo(x + 40, top + 43); c.lineTo(x + step, top + 43); c.stroke();
    }
    c.fillStyle = C.ink; c.fillRect(0, 0, W, 8);
  }, true);
}

// ---------------------------------------------------------------- the whole courier

export interface Sui {
  rig: Rig;
  /** Every solid surface, so it can flash and fade as one. `userData.own` is light it keeps whatever falls on it. */
  materials: THREE.MeshLambertMaterial[];
  /** 0-1: how much she shows her own colours whatever the light. */
  self: { value: number };
  face(face: Face): void;
  /** Opens the arm for a tool: 0 closed, 1 fully out. `away`: the wheel has left its cradle. */
  arm(tool: ToolId | null, open: number, away?: boolean): void;
  /** Lights as many of the six beads on the forearm. */
  beads(qi: number): void;
  staffTip: THREE.Object3D; staffBase: THREE.Object3D; muzzle: THREE.Object3D;
  staff: THREE.Object3D;
  gourdHip: THREE.Object3D; gourdHand: THREE.Object3D;
  /** Rebuilt each frame to follow the thighs. */
  skirt(): void;
  dispose(): void;
}

export function buildSui(): Sui {
  const rig = createRig(SUI);
  const j = rig.joints;
  const geometries: THREE.BufferGeometry[] = [];
  const textures: THREE.Texture[] = [];
  const material = new THREE.MeshLambertMaterial({ vertexColors: true });
  const tunic = skirtPaint();
  textures.push(tunic);
  const cloth = new THREE.MeshLambertMaterial({ map: tunic, side: THREE.DoubleSide });
  /** Gold seams and the staff's band: lit like the rest but never quite dark. */
  const gilt = new THREE.MeshLambertMaterial({ vertexColors: true });
  gilt.userData.own = new THREE.Color(0.55, 0.3, 0.04);
  const paints = {} as Record<Face, ReturnType<typeof facePaint>>;
  for (const name of FACES) { paints[name] = facePaint(name); textures.push(paints[name].paint, paints[name].glow); }
  const painted = new THREE.MeshLambertMaterial({ map: paints.open.paint, emissive: '#ffffff', emissiveMap: paints.open.glow, emissiveIntensity: 1.5 });
  const materials = [material, cloth, gilt, painted];
  // Light of her own in her own colours, so a plum dusk or a blue night doesn't swallow her.
  const self = { value: 0 };
  for (const m of materials) {
    m.onBeforeCompile = (shader) => {
      inkShader(shader, 1);
      shader.uniforms.uSelf = self;
      shader.fragmentShader = `uniform float uSelf;\n${shader.fragmentShader}`.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance += diffuseColor.rgb * uSelf;');
    };
    m.customProgramCacheKey = () => 'sui';
  }
  const width = { value: 0.0085 };
  const outline = hullLine(width, {}, 'hull');
  const clothLine = hullLine(width);
  const inkOn = (mesh: THREE.Mesh, use: THREE.Material): void => {
    // The ink line, as a child so it follows; the afterimage leaves it out.
    const edge = new THREE.Mesh(mesh.geometry, use);
    edge.userData.line = true;
    edge.frustumCulled = mesh.frustumCulled;
    mesh.add(edge);
  };
  const hang = (parent: THREE.Object3D, bag: Bag, use: THREE.Material = material): THREE.Mesh => {
    const g = bag.geometry();
    geometries.push(g);
    const mesh = new THREE.Mesh(g, use);
    mesh.castShadow = mesh.receiveShadow = true;
    if (use === material) inkOn(mesh, outline);
    parent.add(mesh);
    return mesh;
  };
  const place = (x: number, y: number, z: number, rx = 0, ry = 0, rz = 0): THREE.Matrix4 =>
    new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(1, 1, 1));

  // ---------------- torso

  const hips = new Bag().loft(C.violetDeep, 10, [
    { y: -0.095, rx: 0.06, rz: 0.05 }, { y: -0.045, rx: 0.132, rz: 0.085, bz: 0.108 }, { y: 0.02, rx: 0.128, rz: 0.084, bz: 0.096 }, { y: 0.11, rx: 0.092, rz: 0.068 },
  ]);
  // A wide belt, gold at both edges.
  hips.loft(C.leather, 10, [
    { y: 0.026, rx: 0.13, rz: 0.095, bz: 0.102, c: C.gold }, { y: 0.039, rx: 0.137, rz: 0.101, bz: 0.108 }, { y: 0.092, rx: 0.114, rz: 0.088, bz: 0.092, c: C.gold }, { y: 0.106, rx: 0.109, rz: 0.084, bz: 0.087 },
  ], undefined, HARD);
  // The courier's clasp: a sandal with three feathers to each side.
  hips.ball(C.gold, 0, 0.066, 0.102, 0.026, 0.034, 0.014, 8);
  for (const s of [1, -1]) for (let i = 0; i < 3; i++) hips.lock(i ? C.gold : C.bone, [[s * 0.018, 0.074 - i * 0.012, 0.11], [s * (0.052 - i * 0.004), 0.09 - i * 0.014, 0.106], [s * (0.096 - i * 0.016), 0.118 - i * 0.022, 0.084]], [0.02, 0.018, 0], 0.4, [0, 0.06, -0.1]);
  for (const x of [-0.06, 0, 0.06]) hips.ball(C.gold, x, 0.066, -0.104 + Math.abs(x) * 0.18, 0.014, 0.018, 0.01, 6);
  hang(j.hips, hips);

  hang(j.spine, new Bag().loft(C.violet, 10, [
    { y: -0.04, rx: 0.098, rz: 0.074, bz: 0.072 }, { y: 0.045, rx: 0.09, rz: 0.067, bz: 0.064 }, { y: 0.11, rx: 0.103, rz: 0.076 }, { y: 0.17, rx: 0.112, rz: 0.078 },
  ]));

  const body: Ring[] = [
    { y: -0.02, rx: 0.11, rz: 0.078 }, { y: 0.052, rx: 0.128, rz: 0.108, bz: 0.084 }, { y: 0.092, rx: 0.142, rz: 0.108, bz: 0.096 },
    { y: 0.152, rx: 0.142, rz: 0.078, bz: 0.09, c: C.skin }, { y: 0.198, rx: 0.1, rz: 0.055, bz: 0.072, c: C.skin }, { y: 0.24, rx: 0.038, rz: 0.035, bz: 0.04 },
  ];
  const chest = new Bag().loft(C.violet, 10, body);
  // The bone wrap over one side, edged in gold, front and back.
  const mid: V = [0, 0.08, 0];
  chest.lock(C.bone, [[-0.085, 0.19, 0.056], [-0.045, 0.11, 0.11], [0.035, 0.035, 0.101], [0.098, -0.015, 0.052]], [0.05, 0.085, 0.07, 0.04], 0.2, mid);
  chest.lock(C.gold, [[-0.05, 0.196, 0.064], [-0.004, 0.122, 0.118], [0.062, 0.05, 0.101], [0.118, 0.004, 0.05]], [0.01, 0.016, 0.014, 0.008], 0.5, mid);
  chest.lock(C.bone, [[-0.09, 0.19, -0.058], [-0.04, 0.11, -0.102], [0.04, 0.035, -0.088], [0.096, -0.015, -0.055]], [0.045, 0.07, 0.06, 0.035], 0.2, mid);
  // Strap and the letter tube slung across the back: her outline from behind.
  chest.lock(C.leather, [[0.1, 0.208, 0.0], [0.07, 0.165, 0.086], [0.01, 0.085, 0.122], [-0.1, -0.005, 0.07]], [0.028, 0.03, 0.03, 0.028], 0.3, mid);
  chest.lock(C.leather, [[0.1, 0.208, 0.0], [0.07, 0.16, -0.103], [0, 0.085, -0.11], [-0.1, -0.005, -0.075]], [0.028, 0.032, 0.032, 0.028], 0.3, mid);
  const slung = place(0.002, 0.066, -0.143, 0, 0, -0.82);
  chest.loft(C.leather, 8, [
    { y: -0.205, rx: 0.022, rz: 0.022, c: C.gold }, { y: -0.192, rx: 0.046, rz: 0.046, c: C.bronze }, { y: -0.155, rx: 0.042, rz: 0.042 }, { y: -0.026, rx: 0.04, rz: 0.04, c: C.bone },
    { y: 0.026, rx: 0.04, rz: 0.04 }, { y: 0.14, rx: 0.042, rz: 0.042, c: C.bronze }, { y: 0.18, rx: 0.046, rz: 0.046, c: C.gold }, { y: 0.196, rx: 0.022, rz: 0.022 },
  ], slung, HARD);
  hang(j.chest, chest);
  hang(j.chest, new Bag()
    .vein(C.gold, 10, body, [[62, 0.235], [42, 0.205], [52, 0.182], [34, 0.158]], 0.009)
    .vein(C.gold, 10, body, [[-150, 0.232], [-128, 0.2], [-140, 0.17], [-118, 0.15]], 0.008), gilt);

  // The scarf's wrap: two heavy turns round the throat.
  const neck = new Bag().loft(C.skin, 8, [{ y: -0.02, rx: 0.045, rz: 0.043 }, { y: 0.045, rx: 0.037, rz: 0.037 }, { y: 0.1, rx: 0.042, rz: 0.042 }]);
  neck.loft(C.scarf, 10, [
    { y: -0.042, rx: 0.07, rz: 0.06 }, { y: -0.016, rx: 0.103, rz: 0.086, z: 0.006 }, { y: 0.01, rx: 0.082, rz: 0.07 },
  ]);
  neck.loft(C.scarf, 10, [
    { y: 0.0, rx: 0.062, rz: 0.056 }, { y: 0.018, rx: 0.079, rz: 0.069, z: -0.004 }, { y: 0.052, rx: 0.05, rz: 0.05 },
  ], place(0, 0, 0, 0.14, 0, -0.07));
  neck.ball(C.scarf, 0.052, -0.008, -0.068, 0.034, 0.03, 0.028);
  hang(j.neck, neck);

  const head = headGeometry();
  geometries.push(head.face);
  hang(j.head, head.plain);
  const front = new THREE.Mesh(head.face, painted);
  front.castShadow = true;
  j.head.add(front);
  hang(j.head, hairBag());

  // ---------------- right arm: bare, a bronze pauldron and a laced wrist

  const upper: Ring[] = [
    { y: -SUI.upperArm - 0.02, rx: 0.022, rz: 0.022 }, { y: -0.23, rx: 0.031, rz: 0.031 }, { y: -0.14, rx: 0.04, rz: 0.043, bz: 0.04 },
    { y: -0.085, rx: 0.038, rz: 0.038 }, { y: -0.018, rx: 0.052, rz: 0.05 }, { y: 0.03, rx: 0.042, rz: 0.042 }, { y: 0.052, rx: 0.02, rz: 0.02 },
  ];
  const lower: Ring[] = [
    { y: -SUI.foreArm - 0.012, rx: 0.018, rz: 0.017 }, { y: -0.2, rx: 0.023, rz: 0.022 }, { y: -0.09, rx: 0.038, rz: 0.035 },
    { y: -0.032, rx: 0.038, rz: 0.035 }, { y: 0.008, rx: 0.031, rz: 0.03 }, { y: 0.03, rx: 0.015, rz: 0.015 },
  ];
  const armR = new Bag().loft(C.skin, 8, upper);
  armR.loft(C.gold, 8, [{ y: -0.17, rx: 0.043, rz: 0.045 }, { y: -0.152, rx: 0.044, rz: 0.046 }], undefined, HARD);
  // Three lames, each flaring over the next, with a swept spine.
  for (let i = 0; i < 3; i++) {
    const y = 0.022 - i * 0.043, r = 0.078 - i * 0.012;
    armR.loft(C.bronze, 8, [
      { y: y - 0.034, rx: r * 1.02, rz: r * 0.96, x: -0.016, c: C.gold }, { y: y - 0.022, rx: r, rz: r * 0.94, x: -0.014 },
      { y: y + 0.022, rx: r * 0.74, rz: r * 0.72, x: -0.006 }, { y: y + 0.042, rx: r * 0.3, rz: r * 0.3, x: 0 },
    ], undefined, HARD);
  }
  armR.lock(C.gold, [[-0.03, 0.055, 0], [-0.085, 0.072, -0.012], [-0.13, 0.118, -0.04]], [0.05, 0.035, 0], 0.4, [0, 0, 0]);
  hang(j.armR, armR);
  hang(j.armR, new Bag().vein(C.gold, 8, upper, [[-55, -0.09], [-80, -0.12], [-62, -0.15], [-95, -0.21]], 0.008), gilt);
  const foreR = new Bag().loft(C.skin, 8, lower);
  foreR.loft(C.bone, 8, [{ y: -0.222, rx: 0.028, rz: 0.027 }, { y: -0.12, rx: 0.04, rz: 0.038, c: C.gold }, { y: -0.108, rx: 0.042, rz: 0.04 }]);
  foreR.lock(C.leather, [[0, -0.215, 0.031], [-0.033, -0.19, 0.006], [0.004, -0.165, -0.035], [0.038, -0.14, 0.004], [0, -0.118, 0.041]], [0.012, 0.012, 0.012, 0.012, 0.012], 0.4, [0, -0.17, 0]);
  hang(j.foreR, foreR);
  hang(j.foreR, new Bag().vein(C.gold, 8, lower, [[-70, -0.005], [-88, -0.04], [-68, -0.062], [-80, -0.1]], 0.008), gilt);

  /** A palm, fingers curled round the shaft as one carved mass, and a thumb. `s` is which way they close. */
  const hand = (palm: string, finger: string, s: number): Bag => {
    const bag = new Bag().loft(palm, 6, [
      { y: -0.066, rx: 0.015, rz: 0.038, x: -s * 0.012 }, { y: -0.038, rx: 0.021, rz: 0.041, x: -s * 0.012 }, { y: -0.004, rx: 0.02, rz: 0.028 }, { y: 0.022, rx: 0.017, rz: 0.019 },
    ], undefined, HARD);
    for (let i = 0; i < 4; i++) {
      const z = 0.03 - i * 0.02, long = i === 3 ? 0.8 : 1;
      bag.lock(finger, [[-s * 0.018, -0.052, z], [-s * 0.01, -0.082 * long, z], [s * 0.016, -0.08 * long, z], [s * 0.026, -0.055, z]], [0.019, 0.02, 0.018, 0.008], 0.85, [0, -0.052, z]);
    }
    bag.lock(finger, [[s * 0.004, -0.006, 0.024], [s * 0.026, -0.034, 0.042], [s * 0.028, -0.062, 0.036]], [0.028, 0.022, 0.006], 0.8, [0, -0.03, 0]);
    return bag;
  };
  hang(j.handR, hand(C.skin, C.skin, 1));
  rig.grip.position.set(0, -0.052, 0);

  // ---------------- the bronze arm

  const seams = new Bag();
  const armL = new Bag().loft(C.bronze, 8, [
    { y: -SUI.upperArm, rx: 0.022, rz: 0.022 }, { y: -0.235, rx: 0.03, rz: 0.03, c: C.bronzeDeep }, { y: -0.215, rx: 0.027, rz: 0.027 },
    { y: -0.19, rx: 0.042, rz: 0.042 }, { y: -0.085, rx: 0.048, rz: 0.048, c: C.ink }, { y: -0.072, rx: 0.038, rz: 0.038 },
    { y: -0.05, rx: 0.052, rz: 0.052 }, { y: 0.018, rx: 0.062, rz: 0.058 }, { y: 0.052, rx: 0.036, rz: 0.036 },
  ], undefined, HARD);
  armL.ball(C.gold, 0.06, -0.004, 0, 0.014, 0.022, 0.022, 8);
  armL.lock(C.bronzeDeep, [[0.04, 0.035, 0], [0.08, 0.055, -0.02], [0.105, 0.11, -0.055]], [0.045, 0.03, 0], 0.4, [0, 0, 0]);
  hang(j.armL, armL);
  seams.loft(C.seam, 8, [{ y: -0.082, rx: 0.042, rz: 0.042 }, { y: -0.074, rx: 0.042, rz: 0.042 }]);
  seams.loft(C.seam, 8, [{ y: -0.218, rx: 0.031, rz: 0.031 }, { y: -0.21, rx: 0.031, rz: 0.031 }]);
  hang(j.armL, seams, gilt);

  const vambrace: Ring[] = [
    { y: -0.256, rx: 0.026, rz: 0.026, c: C.gold }, { y: -0.232, rx: 0.036, rz: 0.036 }, { y: -0.21, rx: 0.032, rz: 0.032 }, { y: -0.1, rx: 0.052, rz: 0.052 },
    { y: -0.046, rx: 0.052, rz: 0.052, c: C.gold }, { y: -0.03, rx: 0.056, rz: 0.056, c: C.bronzeDeep }, { y: -0.018, rx: 0.028, rz: 0.028 },
  ];
  const foreL = new Bag().loft(C.bronze, 8, vambrace, undefined, HARD);
  // The elbow: a wheel on its pin, and a fin behind it.
  foreL.loft(C.bronzeDeep, 10, [{ y: -0.046, rx: 0.036, rz: 0.036 }, { y: -0.03, rx: 0.04, rz: 0.04 }, { y: 0.03, rx: 0.04, rz: 0.04 }, { y: 0.046, rx: 0.036, rz: 0.036 }], place(0, 0, 0, 0, 0, Math.PI / 2), HARD);
  for (const s of [1, -1]) foreL.ball(C.gold, s * 0.048, 0, 0, 0.012, 0.017, 0.017, 8);
  foreL.lock(C.bronze, [[0, -0.075, -0.048], [0, -0.02, -0.085], [0, 0.055, -0.11]], [0.055, 0.042, 0], 0.3, [0, -0.02, 0]);
  hang(j.foreL, foreL);
  hang(j.foreL, new Bag()
    .vein(C.seam, 8, vambrace, [[0, -0.21], [0, -0.14], [30, -0.11], [30, -0.05]], 0.009)
    .vein(C.seam, 8, vambrace, [[-60, -0.2], [-60, -0.15], [-95, -0.12], [-95, -0.06]], 0.008)
    .vein(C.seam, 8, vambrace, [[180, -0.2], [180, -0.07]], 0.007), gilt);
  hang(j.handL, hand(C.bronze, C.bronzeDeep, -1));
  hang(j.handL, new Bag().loft(C.seam, 8, [{ y: 0.006, rx: 0.028, rz: 0.028 }, { y: 0.014, rx: 0.028, rz: 0.028 }]), gilt);

  // Beads for qi run down the outside of the forearm.
  const beadGeometry = new THREE.OctahedronGeometry(0.0135);
  geometries.push(beadGeometry);
  const beadOn = new THREE.MeshBasicMaterial({ color: '#7fe9ff' }), beadOff = new THREE.MeshBasicMaterial({ color: '#3a2a4a' });
  const beads = Array.from({ length: 6 }, (_, i) => {
    const bead = new THREE.Mesh(beadGeometry, beadOff);
    bead.position.set(0.054 - Math.max(0, i - 3) * 0.006, -0.062 - i * 0.028, -0.008);
    j.foreL.add(bead);
    return bead;
  });

  // Needles: two bronze lids swing open and a fan of them stands up.
  const needles = new THREE.Group();
  const lids = [1, -1].map((s) => {
    const pivot = new THREE.Group();
    pivot.position.set(s * 0.038, -0.13, 0.04);
    hang(pivot, new Bag().loft(C.gold, 4, [{ y: -0.075, rx: 0.012, rz: 0.01 }, { y: 0.02, rx: 0.024, rz: 0.015 }, { y: 0.072, rx: 0.014, rz: 0.012 }], undefined, HARD));
    needles.add(pivot);
    return pivot;
  });
  const fan = new THREE.Group();
  fan.position.set(0, -0.15, 0.052);
  const quills = new Bag();
  for (let i = -2; i <= 2; i++) quills.lock('#eee6ff', [[i * 0.01, 0.04, 0], [i * 0.028, -0.05, 0.022], [i * 0.052, -0.16, 0.044]], [0.012, 0.014, 0], 0.7, [i * 0.02, 0, -0.1]);
  hang(fan, quills);
  needles.add(fan);
  // Lance: a fat barrel slides out past the wrist.
  const lance = new THREE.Group();
  hang(lance, new Bag().loft(C.lacquer, 8, [
    { y: -0.19, rx: 0.058, rz: 0.058, c: C.gold }, { y: -0.168, rx: 0.066, rz: 0.066, c: C.bronze }, { y: -0.148, rx: 0.048, rz: 0.048 }, { y: -0.03, rx: 0.044, rz: 0.044, c: C.gold }, { y: 0.012, rx: 0.054, rz: 0.054 },
  ], undefined, HARD));
  hang(lance, new Bag().loft(C.ink, 8, [{ y: -0.196, rx: 0.038, rz: 0.038 }, { y: -0.186, rx: 0.038, rz: 0.038 }]));
  hang(lance, new Bag().loft(C.seam, 8, [{ y: -0.095, rx: 0.049, rz: 0.049 }, { y: -0.08, rx: 0.049, rz: 0.049 }]), gilt);
  // Thread: a spool turns out of the side of the arm.
  const thread = new THREE.Group();
  const spool = new THREE.Group();
  const reel = new Bag().loft(C.bronze, 10, [{ y: -0.046, rx: 0.06, rz: 0.06, c: C.gold }, { y: -0.028, rx: 0.064, rz: 0.064 }], undefined, HARD);
  reel.loft(C.thread, 10, [{ y: -0.028, rx: 0.04, rz: 0.04 }, { y: 0.028, rx: 0.04, rz: 0.04 }]);
  reel.loft(C.bronze, 10, [{ y: 0.028, rx: 0.064, rz: 0.064, c: C.gold }, { y: 0.046, rx: 0.06, rz: 0.06 }], undefined, HARD);
  hang(spool, reel);
  thread.add(spool);
  // Wheel: two jaws part on the outside of the arm and a small toothed wheel unfolds between them.
  const wheel = new THREE.Group();
  const jaws = [1, -1].map((s) => {
    const jaw = new THREE.Group();
    hang(jaw, new Bag().lock(C.bronze, [[0, 0, 0], [0.028, s * 0.055, 0], [0.066, s * 0.066, 0]], [0.03, 0.024, 0.006], 0.55, [0, 0, 0]));
    hang(jaw, new Bag().loft(C.seam, 6, [{ y: -0.008, rx: 0.012, rz: 0.03 }, { y: 0.008, rx: 0.012, rz: 0.03 }], place(0.024, s * 0.05, 0)), gilt);
    wheel.add(jaw);
    return jaw;
  });
  const disc = new THREE.Group();
  const flat = place(0, 0, 0, 0, 0, Math.PI / 2);
  const rim = new Bag().loft(C.bronzeDeep, 10, [{ y: -0.01, rx: 0.07, rz: 0.07 }, { y: 0.01, rx: 0.07, rz: 0.07 }], flat, HARD);
  rim.loft(C.gold, 8, [{ y: -0.02, rx: 0.03, rz: 0.03 }, { y: 0.02, rx: 0.026, rz: 0.026 }], flat, HARD);
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4, b = a + 0.5;
    rim.lock(C.gold, [[0, Math.cos(a) * 0.06, Math.sin(a) * 0.06], [0, Math.cos(a + 0.25) * 0.088, Math.sin(a + 0.25) * 0.088], [0, Math.cos(b) * 0.112, Math.sin(b) * 0.112]], [0.036, 0.026, 0], 0.35, [0, 0, 0]);
  }
  hang(disc, rim);
  wheel.add(disc);
  j.foreL.add(needles, lance, thread, wheel);

  const muzzle = new THREE.Object3D();
  j.foreL.add(muzzle);

  const tools = { needles, lance, thread, wheel };
  const setArm = (tool: ToolId | null, open: number, away = false): void => {
    for (const name of ['needles', 'lance', 'thread', 'wheel'] as const) tools[name].visible = name === tool && open > 0.02;
    wheel.position.set(0.03 + open * 0.035, -0.13, 0);
    jaws.forEach((jaw, i) => { jaw.position.y = (i ? -1 : 1) * open * 0.035; jaw.rotation.z = (i ? -1 : 1) * (away ? 0.45 : 0); });
    disc.visible = !away;
    disc.position.x = open * 0.04;
    disc.scale.setScalar(0.45 + open * 0.55);
    disc.rotation.x = open * 5;
    lids.forEach((lid, i) => { lid.rotation.z = (i ? 1 : -1) * open * 1.25; lid.position.x = (i ? -1 : 1) * (0.028 + open * 0.042); });
    fan.scale.setScalar(Math.max(0.01, open));
    lance.position.set(0, -0.08 - open * 0.11, 0.026 + open * 0.044);
    lance.scale.set(0.5 + open * 0.5, 0.4 + open * 0.6, 0.5 + open * 0.5);
    thread.position.set(0.028 + open * 0.066, -0.14, 0);
    thread.scale.setScalar(Math.max(0.01, open));
    spool.rotation.set(0, open * 9, Math.PI / 2);
    muzzle.position.y = -SUI.foreArm - 0.08 - (tool === 'lance' ? open * 0.13 : 0);
  };
  setArm(null, 0);

  // ---------------- legs: bare thighs, bronze greaves, laced sandals

  for (const side of ['L', 'R'] as const) {
    const s = side === 'L' ? 1 : -1;
    const thighRings: Ring[] = [
      { y: -SUI.thigh - 0.025, rx: 0.028, rz: 0.028 }, { y: -0.375, rx: 0.044, rz: 0.046 }, { y: -0.31, rx: 0.048, rz: 0.052, bz: 0.046 },
      { y: -0.19, rx: 0.066, rz: 0.07, bz: 0.068 }, { y: -0.07, rx: 0.08, rz: 0.077, bz: 0.09 }, { y: 0.015, rx: 0.07, rz: 0.066, bz: 0.08 }, { y: 0.055, rx: 0.04, rz: 0.04 },
    ];
    const thigh = new Bag().loft(C.skin, 8, thighRings);
    if (side === 'R') thigh.loft(C.leather, 8, [{ y: -0.275, rx: 0.058, rz: 0.063, bz: 0.058, c: C.gold }, { y: -0.262, rx: 0.059, rz: 0.064, bz: 0.06 }, { y: -0.238, rx: 0.062, rz: 0.067, bz: 0.063 }]);
    hang(j[`leg${side}`], thigh);
    hang(j[`leg${side}`], side === 'L'
      ? new Bag().vein(C.gold, 8, thighRings, [[20, -0.13], [48, -0.19], [34, -0.24], [62, -0.3], [50, -0.35]], 0.01).vein(C.gold, 8, thighRings, [[48, -0.19], [85, -0.215]], 0.007)
      : new Bag().vein(C.gold, 8, thighRings, [[-150, -0.14], [-168, -0.21], [-148, -0.23]], 0.008), gilt);
    const shin = new Bag().loft(C.skin, 8, [
      { y: -SUI.shin - 0.015, rx: 0.026, rz: 0.028 }, { y: -0.34, rx: 0.03, rz: 0.032 }, { y: -0.25, rx: 0.038, rz: 0.038, bz: 0.046 },
      { y: -0.13, rx: 0.053, rz: 0.046, bz: 0.074 }, { y: -0.052, rx: 0.044, rz: 0.044, bz: 0.05 }, { y: 0, rx: 0.046, rz: 0.048, bz: 0.042 }, { y: 0.038, rx: 0.026, rz: 0.026 },
    ]);
    // Bandaged from the ankle, the greave laid over it with a ridge down the front and a flared knee.
    shin.loft(C.bone, 8, [
      { y: -0.402, rx: 0.032, rz: 0.034 }, { y: -0.34, rx: 0.035, rz: 0.037, c: C.violet }, { y: -0.322, rx: 0.037, rz: 0.039 }, { y: -0.22, rx: 0.047, rz: 0.045, bz: 0.058 },
    ]);
    shin.loft(C.bronze, 8, [
      { y: -0.34, rx: 0.034, rz: 0.044, bz: 0.012, c: C.gold }, { y: -0.322, rx: 0.042, rz: 0.052, bz: 0.014 }, { y: -0.18, rx: 0.059, rz: 0.062, bz: 0.02 },
      { y: -0.056, rx: 0.053, rz: 0.056, bz: 0.018, c: C.gold }, { y: -0.035, rx: 0.056, rz: 0.064, bz: 0.018 },
    ], undefined, HARD);
    shin.lock(C.gold, [[0, -0.31, 0.052], [0, -0.18, 0.068], [0, -0.055, 0.06]], [0.008, 0.016, 0.012], 0.6, [0, -0.18, 0]);
    shin.lock(C.bronze, [[0, -0.062, 0.052], [0, -0.015, 0.074], [0, 0.048, 0.06]], [0.07, 0.052, 0], 0.35, [0, -0.02, 0]);
    for (const y of [-0.12, -0.24]) shin.lock(C.leather, [[0.052, y, 0.005], [0.04, y - 0.008, -0.05], [0, y - 0.012, -0.072], [-0.04, y - 0.008, -0.05], [-0.052, y, 0.005]], [0.016, 0.016, 0.016, 0.016, 0.016], 0.35, [0, y, 0]);
    hang(j[`shin${side}`], shin);
    const lay = new THREE.Matrix4().makeScale(0.95, 1, 0.9).multiply(place(s * 0.002, 0, 0, Math.PI / 2));
    const foot = new Bag().loft(C.skin, 8, [
      { y: -0.052, rx: 0.024, rz: 0.018, bz: 0.028, z: 0.04 }, { y: -0.02, rx: 0.033, rz: 0.02, bz: 0.062, z: 0.04 }, { y: 0.04, rx: 0.036, rz: 0.019, bz: 0.042, z: 0.042 },
      { y: 0.1, rx: 0.045, rz: 0.014, bz: 0.02, z: 0.048 }, { y: 0.15, rx: 0.026, rz: 0.008, bz: 0.009, z: 0.054 },
    ], lay);
    foot.loft(C.leather, 8, [
      { y: -0.064, rx: 0.026, rz: 0.008, z: 0.062, c: C.leather }, { y: -0.03, rx: 0.042, rz: 0.009, z: 0.062 }, { y: 0.11, rx: 0.052, rz: 0.009, z: 0.062 }, { y: 0.165, rx: 0.02, rz: 0.006, z: 0.062 },
    ], lay, HARD);
    foot.loft(C.gold, 8, [{ y: -0.008, rx: 0.034, rz: 0.036 }, { y: 0.014, rx: 0.033, rz: 0.035 }], undefined, HARD);
    for (const z of [0.045, 0.1]) foot.lock(C.leather, [[0.044, -0.06, z], [0.026, -0.028, z - 0.004], [0, -0.014 - z * 0.16, z - 0.008], [-0.026, -0.028, z - 0.004], [-0.044, -0.06, z]], [0.016, 0.018, 0.018, 0.018, 0.016], 0.4, [0, -0.06, z]);
    // A little wing at each heel.
    for (let i = 0; i < 2; i++) foot.lock(i ? C.gold : C.bone, [[s * 0.034, -0.006 - i * 0.016, -0.01], [s * 0.05, 0.012 - i * 0.02, -0.055], [s * 0.056, 0.052 - i * 0.03, -0.1]], [0.022, 0.02, 0], 0.3, [0, 0, -0.04]);
    hang(j[`foot${side}`], foot);
  }

  // ---------------- staff and gourd

  const staff = new THREE.Group();
  const along = new THREE.Matrix4().makeRotationX(Math.PI / 2);
  const pole = new Bag().loft(C.lacquer, 8, [
    { y: -0.57, rx: 0.027, rz: 0.027, c: C.gold }, { y: -0.545, rx: 0.019, rz: 0.019 }, { y: -0.09, rx: 0.02, rz: 0.02, c: C.leather }, { y: 0.09, rx: 0.02, rz: 0.02 },
    { y: 0.69, rx: 0.019, rz: 0.019, c: C.gold }, { y: 0.715, rx: 0.033, rz: 0.033, c: C.bronze }, { y: 0.775, rx: 0.026, rz: 0.026, c: C.ink }, { y: 0.875, rx: 0.026, rz: 0.026, c: C.gold }, { y: 0.9, rx: 0.036, rz: 0.036 },
  ], along, HARD);
  // Leaf-bladed caps: a long one at the head, a short one at the heel.
  pole.loft(C.bronze, 4, [{ y: 0.895, rx: 0.026, rz: 0.014 }, { y: 0.96, rx: 0.062, rz: 0.019 }, { y: 1.1, rx: 0.002, rz: 0.002 }], along, HARD, HARD);
  pole.loft(C.bronze, 4, [{ y: -0.7, rx: 0.002, rz: 0.002 }, { y: -0.615, rx: 0.042, rz: 0.015 }, { y: -0.565, rx: 0.022, rz: 0.012 }], along, HARD, HARD);
  for (const s of [1, -1]) pole.lock(C.gold, [[s * 0.03, 0, 0.885], [s * 0.07, 0, 0.905], [s * 0.082, 0, 0.97]], [0.026, 0.02, 0], 0.4, [0, 0, 0.9]);
  hang(staff, pole);
  const band = new Bag();
  for (const y of [0.79, 0.825, 0.86]) band.loft(C.seam, 8, [{ y: y - 0.008, rx: 0.029, rz: 0.029 }, { y: y + 0.008, rx: 0.029, rz: 0.029 }], along, HARD);
  hang(staff, band, gilt);
  const staffTip = new THREE.Object3D(), staffBase = new THREE.Object3D();
  staffTip.position.z = 1.08;
  staffBase.position.z = 0.56;
  staff.add(staffTip, staffBase);
  rig.grip.add(staff);

  const flask = new Bag().loft(C.bronze, 8, [
    { y: -0.085, rx: 0.028, rz: 0.022 }, { y: -0.062, rx: 0.056, rz: 0.042 }, { y: -0.02, rx: 0.062, rz: 0.046, c: C.gold }, { y: 0.0, rx: 0.058, rz: 0.043 },
    { y: 0.028, rx: 0.026, rz: 0.022 }, { y: 0.046, rx: 0.036, rz: 0.03 }, { y: 0.072, rx: 0.028, rz: 0.024 }, { y: 0.088, rx: 0.012, rz: 0.012, c: C.leather }, { y: 0.112, rx: 0.015, rz: 0.015 },
  ]);
  flask.loft(C.violet, 8, [{ y: 0.022, rx: 0.031, rz: 0.027 }, { y: 0.036, rx: 0.033, rz: 0.029 }]);
  const gourdHip = hang(j.hips, flask);
  gourdHip.position.set(-0.19, -0.035, -0.06);
  gourdHip.rotation.set(0, -0.6, -0.2);
  const gourdHand = new THREE.Mesh(gourdHip.geometry, material);
  inkOn(gourdHand, outline);
  gourdHand.position.set(0.01, -0.075, 0.02);
  gourdHand.rotation.x = -2.1;
  gourdHand.visible = false;
  j.handL.add(gourdHand);

  // ---------------- the tunic's skirt

  const sides = 28;
  /** Height, half width and half depth of each row from the waist down. */
  const rows: [number, number, number][] = [[0.045, 0.129, 0.099], [-0.02, 0.166, 0.128], [-0.095, 0.188, 0.144], [-0.175, 0.208, 0.158]];
  const rest: THREE.Vector3[] = [];
  rows.forEach(([y, rx, rz], row) => {
    for (let i = 0; i < sides; i++) {
      const a = (i / sides) * Math.PI * 2, t = row / (rows.length - 1);
      // Long on her left and behind, short over the right thigh: cut on a slant.
      const long = 1 + Math.max(0, Math.sin(a)) * 0.45 + Math.max(0, -Math.cos(a)) * 0.22 - Math.max(0, -Math.sin(a)) * 0.2;
      const fold = i % 2 ? 1 - 0.09 * t : 1;
      rest.push(new THREE.Vector3(Math.sin(a) * rx * fold, y > 0 ? y : y * long + (i % 2 && row === rows.length - 1 ? 0.018 : 0), Math.cos(a) * rz * fold));
    }
  });
  const corners = (rows.length - 1) * sides * 6;
  const skirtPosition = new Float32Array(corners * 3);
  const uv = new Float32Array(corners * 2);
  const quad: [number, number, number, number] = [0, 0, 0, 0];
  const quadAt = (r: number, i: number): void => {
    const k = (i + 1) % sides;
    quad[0] = r * sides + i; quad[1] = (r + 1) * sides + i; quad[2] = (r + 1) * sides + k; quad[3] = r * sides + k;
  };
  for (let r = 0, at = 0; r < rows.length - 1; r++) for (let i = 0; i < sides; i++) for (const c of CORNERS) {
    uv[at++] = (i + (c > 1 ? 1 : 0)) / sides;
    uv[at++] = 1 - (r + (c === 1 || c === 2 ? 1 : 0)) / (rows.length - 1);
  }
  const skirtGeometry = new THREE.BufferGeometry();
  skirtGeometry.setAttribute('position', new THREE.BufferAttribute(skirtPosition, 3).setUsage(THREE.DynamicDrawUsage));
  skirtGeometry.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  skirtGeometry.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(corners * 3), 3).setUsage(THREE.DynamicDrawUsage));
  geometries.push(skirtGeometry);
  const skirtMesh = new THREE.Mesh(skirtGeometry, cloth);
  skirtMesh.frustumCulled = false;
  skirtMesh.castShadow = true;
  inkOn(skirtMesh, clothLine);
  j.hips.add(skirtMesh);

  const moved = rest.map((p) => p.clone());
  const facing = rest.map(() => new THREE.Vector3());
  const skirt = (): void => {
    for (let n = 0; n < rest.length; n++) {
      const p = rest[n]!, row = Math.floor(n / sides), a = ((n % sides) / sides) * Math.PI * 2;
      const depth = row / (rows.length - 1);
      const left = THREE.MathUtils.clamp(0.5 + Math.sin(a) * 1.4, 0, 1);
      const out = moved[n]!.copy(p);
      for (let side = 0; side < 2; side++) {
        const leg = side ? j.legR : j.legL;
        const weight = (side ? 1 - left : left) * Math.sqrt(depth);
        if (weight <= 0) continue;
        _v.copy(p).sub(leg.position).applyQuaternion(leg.quaternion).add(leg.position).sub(p);
        // Cloth is pushed out by a leg and only partly dragged back in by it.
        const push = _v.z * Math.cos(a) + _v.x * Math.sin(a) > 0 ? 1.08 : 0.3;
        out.addScaledVector(_v, weight * push);
      }
    }
    // Smooth normals by hand, once per point: computeVertexNormals allocates, and would shade each triangle flat.
    for (const n of facing) n.set(0, 0, 0);
    for (let r = 0; r < rows.length - 1; r++) for (let i = 0; i < sides; i++) {
      quadAt(r, i);
      _v.subVectors(moved[quad[2]]!, moved[quad[0]]!);
      _n.subVectors(moved[quad[3]]!, moved[quad[1]]!);
      _v.cross(_n).normalize();
      for (const n of quad) facing[n]!.add(_v);
    }
    for (const n of facing) n.normalize();
    const normal = skirtGeometry.attributes.normal as THREE.BufferAttribute;
    const data = normal.array as Float32Array;
    let at = 0;
    for (let r = 0; r < rows.length - 1; r++) for (let i = 0; i < sides; i++) {
      quadAt(r, i);
      for (const c of CORNERS) {
        const p = moved[quad[c]!]!, n = facing[quad[c]!]!;
        data[at] = n.x; skirtPosition[at++] = p.x;
        data[at] = n.y; skirtPosition[at++] = p.y;
        data[at] = n.z; skirtPosition[at++] = p.z;
      }
    }
    skirtGeometry.attributes.position!.needsUpdate = true;
    normal.needsUpdate = true;
  };
  skirt();

  let shown: Face = 'open';
  return {
    rig, materials, self, staff, staffTip, staffBase, muzzle, gourdHip, gourdHand, skirt, arm: setArm,
    face(face: Face): void {
      if (face === shown) return;
      shown = face;
      painted.map = paints[face].paint;
      painted.emissiveMap = paints[face].glow;
    },
    beads(qi: number): void { beads.forEach((bead, i) => { bead.material = i < qi ? beadOn : beadOff; }); },
    dispose(): void {
      for (const g of geometries) g.dispose();
      for (const m of [...materials, beadOn, beadOff, outline, clothLine]) m.dispose();
      for (const t of textures) t.dispose();
    },
  };
}
