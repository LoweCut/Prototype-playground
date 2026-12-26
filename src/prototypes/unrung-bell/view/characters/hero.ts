/**
 * Sui, the stone-born courier: an original design. Big tufted head with a painted face, an oat-linen wrap
 * tunic with indigo trim, a letter tube across the back, a vermilion scarf and a lacquered left arm that
 * opens up differently for each tool. Geometry is lofted per joint and merged, so each joint is one draw.
 */
import * as THREE from 'three';
import type { ToolId } from '../../types';
import { hullLine, inkShader } from '../ink';
import { paint } from '../style';
import { createRig, type Proportions, type Rig } from './rig';
import { FACET, HARD, ROUND, Shell, SMOOTH, SOFT } from './shade';

export const SUI: Proportions = { thigh: 0.215, shin: 0.2, ankle: 0.055, hipWidth: 0.14, hipsToSpine: 0.06, spineToChest: 0.11, chestToNeck: 0.17, neckToHead: 0.045, shoulderWidth: 0.27, shoulderUp: 0.11, upperArm: 0.2, foreArm: 0.195 };
export const HEAD_RADIUS = 0.19;

const C = {
  fur: '#7d6658', furDark: '#5a473f', skin: '#f2dcc0', inner: '#d99d8c',
  linen: '#e6dcc4', linenShade: '#cbbd9f', indigo: '#2f3057', trousers: '#34304a',
  bandage: '#d9d2bd', scarf: '#e2462c', lacquer: '#1c1720', red: '#a32b2c', brass: '#9a7c4a',
  wood: '#4b332a', iron: '#565b66', gourd: '#c08a3e', strap: '#6a4632', tube: '#3f6158', sole: '#2a2228',
};

// ---------------------------------------------------------------- building

const _v = new THREE.Vector3(), _n = new THREE.Vector3();
const _colour = new THREE.Color();
/** The two triangles of a quad. */
const CORNERS = [0, 1, 2, 0, 2, 3];

/** A ring of a lofted shape: height, half width, half depth, then offsets and the colour of the band above it. */
interface Ring { y: number; rx: number; rz: number; x?: number; z?: number; c?: string }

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

  /** Rings from bottom to top, capped. `along` is the sharpest turn from ring to ring that still shades smooth. */
  loft(colour: string, sides: number, rings: Ring[], at?: THREE.Matrix4, along = SOFT, round = sides < 5 ? FACET : ROUND): this {
    const loops = rings.map((ring) => Array.from({ length: sides }, (_, j) => {
      const a = ((j + 0.5) / sides) * Math.PI * 2;
      const p = new THREE.Vector3((ring.x ?? 0) + Math.sin(a) * ring.rx, ring.y, (ring.z ?? 0) + Math.cos(a) * ring.rz);
      return at ? p.applyMatrix4(at) : p;
    }));
    const middle = (i: number): THREE.Vector3 => {
      const ring = rings[i]!;
      const p = new THREE.Vector3(ring.x ?? 0, ring.y, ring.z ?? 0);
      return at ? p.applyMatrix4(at) : p;
    };
    const last = rings.length - 1;
    const shell = new Shell(), colours: string[] = [];
    const ids = loops.map((loop) => loop.map((p) => shell.point(p)));
    const bottom = shell.point(middle(0)), top = shell.point(middle(last));
    for (let j = 0; j < sides; j++) {
      const k = (j + 1) % sides;
      shell.face([bottom, ids[0]![k]!, ids[0]![j]!], [SMOOTH, along, SMOOTH]);
      shell.face([top, ids[last]![j]!, ids[last]![k]!], [SMOOTH, along, SMOOTH]);
      colours.push(rings[0]!.c ?? colour, rings[last - 1]!.c ?? colour);
      for (let i = 0; i < last; i++) {
        shell.face([ids[i]![j]!, ids[i]![k]!, ids[i + 1]![k]!, ids[i + 1]![j]!], [along, round, along, round]);
        colours.push(rings[i]!.c ?? colour);
      }
    }
    const p = (i: number): THREE.Vector3 => new THREE.Vector3().fromArray(shell.points, i * 3);
    shell.shade(along < SOFT).faces.forEach((face, n) => {
      for (let k = 1; k < face.length - 1; k++) {
        const three = [face[0]!, face[k]!, face[k + 1]!];
        this.tri(three.map((c) => p(c.v)), three.map((c) => c.normal), colours[n]!);
      }
    });
    return this;
  }

  /** A tapered limb hanging from its joint, rounded at both ends so bends never open a gap. */
  limb(colour: string, length: number, top: number, bottom: number, sides = 8, belly = 1.08): this {
    return this.loft(colour, sides, [
      { y: -length - bottom * 0.75, rx: bottom * 0.45, rz: bottom * 0.45 },
      { y: -length - bottom * 0.3, rx: bottom * 0.92, rz: bottom * 0.92 },
      { y: -length + bottom * 0.3, rx: bottom, rz: bottom },
      { y: -length * 0.42, rx: ((top + bottom) / 2) * belly, rz: ((top + bottom) / 2) * belly },
      { y: -top * 0.2, rx: top, rz: top },
      { y: top * 0.45, rx: top * 0.85, rz: top * 0.85 },
      { y: top * 0.85, rx: top * 0.4, rz: top * 0.4 },
    ], undefined, SMOOTH, SMOOTH);
  }

  ball(colour: string, x: number, y: number, z: number, rx: number, ry = rx, rz = rx, sides = 8): this {
    const at = new THREE.Matrix4().makeTranslation(x, y, z);
    return this.loft(colour, sides, [-0.97, -0.7, 0, 0.7, 0.97].map((t) => {
      const r = Math.sqrt(1 - t * t * 0.96);
      return { y: t * ry, rx: rx * r, rz: rz * r };
    }), at, SMOOTH, SMOOTH);
  }

  /** A spike from `from` to `to`, `width` across at the root and `flat` of that deep. */
  spike(colour: string, from: V, to: V, width: number, flat = 0.5): this {
    const a = new THREE.Vector3(...from), b = new THREE.Vector3(...to);
    const axis = b.clone().sub(a);
    const length = axis.length();
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), axis.normalize());
    const at = new THREE.Matrix4().compose(a, q, new THREE.Vector3(1, 1, 1));
    return this.loft(colour, 5, [
      { y: 0, rx: width / 2, rz: (width / 2) * flat },
      { y: length * 0.45, rx: width * 0.36, rz: width * 0.36 * flat },
      { y: length, rx: 0.002, rz: 0.002 },
    ], at);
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
    g.setAttribute('hull', new THREE.Float32BufferAttribute(keys.flatMap((k) => { const n = sums.get(k)!.normalize(); return [n.x, n.y, n.z]; }), 3));
    return g;
  }
}
type V = [number, number, number];

// ---------------------------------------------------------------- the head

/** The skull as a function of yaw and pitch, shared by the fur and the face so the face sits flush. */
function skull(yaw: number, pitch: number, grow: number, out: THREE.Vector3): THREE.Vector3 {
  const cy = Math.cos(pitch);
  out.set(Math.sin(yaw) * cy, Math.sin(pitch), Math.cos(yaw) * cy);
  const front = Math.max(0, out.z);
  // Full cheeks low down, a soft muzzle under the eyes, a flattish face.
  const cheek = Math.exp(-((pitch + 0.45) ** 2) / 0.12);
  const muzzle = Math.exp(-(yaw * yaw) / 0.11 - ((pitch + 0.42) ** 2) / 0.05);
  const x = out.x * (1 + cheek * 0.1);
  const y = out.y * (out.y > 0 ? 0.93 : 0.86);
  const z = out.z * (0.92 - front * front * 0.04) + muzzle * 0.13;
  return out.set(x, y, z).multiplyScalar(HEAD_RADIUS * grow);
}

/** Which way the skull faces there, from its formula: fur and face shade as one surface, whatever their grids. */
function skullNormal(yaw: number, pitch: number): THREE.Vector3 {
  const e = 0.02, p = THREE.MathUtils.clamp(pitch, -Math.PI / 2 + e * 2, Math.PI / 2 - e * 2);
  const east = skull(yaw + e, p, 1, new THREE.Vector3()).sub(skull(yaw - e, p, 1, _v));
  const north = skull(yaw, p + e, 1, new THREE.Vector3()).sub(skull(yaw, p - e, 1, _v));
  return east.cross(north).normalize();
}

const HEAD_Y = 0.155;

function headGeometry(): THREE.BufferGeometry {
  const bag = new Bag();
  const around = 14, up = 10;
  const point = (i: number, j: number): THREE.Vector3 => {
    const p = skull((i / around) * Math.PI * 2, (j / up - 0.5) * Math.PI, 1, new THREE.Vector3());
    p.y += HEAD_Y;
    return p;
  };
  const out = (i: number, j: number): THREE.Vector3 => skullNormal((i / around) * Math.PI * 2, (j / up - 0.5) * Math.PI);
  for (let i = 0; i < around; i++) for (let j = 0; j < up; j++) {
    const a = point(i, j), b = point(i + 1, j), c = point(i + 1, j + 1), d = point(i, j + 1);
    const na = out(i, j), nb = out(i + 1, j), nc = out(i + 1, j + 1), nd = out(i, j + 1);
    if (j > 0) bag.tri([a, b, c], [na, nb, nc], C.fur);
    if (j < up - 1) bag.tri([a, c, d], [na, nc, nd], C.fur);
  }
  const R = HEAD_RADIUS;
  // Ears: round, cupped forward, set wide so the silhouette reads from behind.
  for (const s of [1, -1]) {
    const turn = new THREE.Matrix4().compose(new THREE.Vector3(s * R * 1.08, HEAD_Y - 0.005, -0.015), new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.PI / 2, 0, -s * 0.35)), new THREE.Vector3(1, 1, 1));
    bag.loft(C.furDark, 10, [{ y: -0.022, rx: 0.052, rz: 0.058 }, { y: 0, rx: 0.068, rz: 0.075 }, { y: 0.016, rx: 0.06, rz: 0.067, c: C.fur }], turn);
    bag.loft(C.inner, 10, [{ y: 0.012, rx: 0.042, rz: 0.048 }, { y: 0.02, rx: 0.032, rz: 0.036 }], turn);
  }
  // A swept forelock, a crown of soft tufts and two cheek flicks.
  const y = HEAD_Y;
  bag.spike(C.fur, [-0.015, y + R * 0.8, R * 0.45], [0.07, y + R * 1.02, R * 0.82], 0.12);
  bag.spike(C.fur, [-0.03, y + R * 0.82, R * 0.3], [-0.07, y + R * 1.14, R * 0.22], 0.09);
  bag.spike(C.fur, [0.025, y + R * 0.86, 0.02], [0.05, y + R * 1.3, -0.09], 0.11);
  bag.spike(C.furDark, [-0.04, y + R * 0.76, -0.07], [-0.1, y + R * 0.98, -0.2], 0.1);
  bag.spike(C.fur, [0.02, y + R * 0.5, -R * 0.74], [0.03, y + R * 0.52, -R * 1.34], 0.11);
  bag.spike(C.furDark, [-0.02, y - R * 0.1, -R * 0.84], [-0.05, y - R * 0.42, -R * 1.24], 0.1);
  for (const s of [1, -1]) {
    bag.spike(C.fur, [s * R * 0.82, y - R * 0.42, R * 0.3], [s * R * 1.26, y - R * 0.66, R * 0.22], 0.085);
    bag.spike(C.furDark, [s * R * 0.7, y - R * 0.55, R * 0.05], [s * R * 1.08, y - R * 0.92, -0.04], 0.07);
  }
  return bag.geometry();
}

export type Face = 'open' | 'blink' | 'effort' | 'hurt' | 'shut';
const FACE_YAW = 1.02, FACE_LOW = -0.8, FACE_HIGH = 0.55;

function faceGeometry(): THREE.BufferGeometry {
  const across = 18, up = 14;
  const position: number[] = [], normal: number[] = [], uv: number[] = [], index: number[] = [];
  const p = new THREE.Vector3();
  for (let j = 0; j <= up; j++) for (let i = 0; i <= across; i++) {
    const u = i / across, v = j / up;
    const yaw = (u - 0.5) * 2 * FACE_YAW, pitch = FACE_LOW + (FACE_HIGH - FACE_LOW) * v;
    skull(yaw, pitch, 1.022, p);
    normal.push(...skullNormal(yaw, pitch));
    position.push(p.x, p.y + HEAD_Y, p.z);
    uv.push(u, v);
  }
  for (let j = 0; j < up; j++) for (let i = 0; i < across; i++) {
    const a = j * (across + 1) + i, b = a + across + 1;
    index.push(a, a + 1, b + 1, a, b + 1, b);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(index);
  return g;
}

/** 128 px: a heart-shaped pale face, tall dark eyes with one highlight each, small nose and mouth. */
function facePaint(face: Face): THREE.CanvasTexture {
  const texture = paint(128, 128, (c) => {
    const oval = (x: number, y: number, rx: number, ry: number, colour: string, turn = 0): void => {
      c.fillStyle = colour; c.beginPath(); c.ellipse(x, y, rx, ry, turn, 0, Math.PI * 2); c.fill();
    };
    const line = (colour: string, width: number, ...points: number[]): void => {
      c.strokeStyle = colour; c.lineWidth = width; c.lineCap = 'round'; c.lineJoin = 'round';
      c.beginPath(); c.moveTo(points[0]!, points[1]!);
      if (points.length === 6) c.quadraticCurveTo(points[2]!, points[3]!, points[4]!, points[5]!);
      else c.lineTo(points[2]!, points[3]!);
      c.stroke();
    };
    oval(43, 56, 30, 33, C.skin);
    oval(85, 56, 30, 33, C.skin);
    oval(64, 86, 44, 33, C.skin);
    const ink = '#221a26';
    for (const x of [40, 88]) {
      const s = x < 64 ? 1 : -1;
      oval(x - s * 9, 82, 9, 5.5, '#eeae98');
      if (face === 'open' || face === 'effort') {
        oval(x, 62, 10.5, face === 'open' ? 15 : 12, ink);
        oval(x, 68, 7, 6, '#5b3b44');
        oval(x, 66, 6, 5.5, ink);
        oval(x + 3.5, 55.5, 3.8, 4.4, '#fffaf0');
        if (face === 'effort') {
          line(C.skin, 11, x - s * 13, 43, x + s * 13, 52);
          line(C.furDark, 4.5, x - s * 12, 44, x + s * 12, 51);
        }
      } else if (face === 'hurt') {
        line(ink, 5.5, x - s * 9, 54, x + s * 8, 63);
        line(ink, 5.5, x + s * 8, 63, x - s * 9, 71);
      } else line(ink, 5, x - 10, 64, x, face === 'blink' ? 68 : 74, x + 10, 64);
      if (face !== 'effort') line(C.furDark, 3.5, x - 8, face === 'hurt' ? 41 + s * 2 : 39, x, 35, x + 8, face === 'hurt' ? 41 - s * 2 : 39);
    }
    oval(60.5, 83, 2.2, 1.8, '#7a5048');
    oval(67.5, 83, 2.2, 1.8, '#7a5048');
    if (face === 'hurt') oval(64, 97, 6, 5, '#6b3440');
    else if (face === 'effort') { oval(64, 96, 9, 5, '#6b3440'); line('#fffaf0', 2.5, 58, 94, 70, 94); }
    else line('#7a4a48', 3, 56, 93, 64, face === 'shut' ? 97 : 99, 72, 93);
  });
  texture.generateMipmaps = false;
  texture.minFilter = THREE.LinearFilter;
  return texture;
}

// ---------------------------------------------------------------- the whole courier

export interface Sui {
  rig: Rig;
  /** Every solid surface, so it can flash and fade as one. */
  materials: THREE.MeshLambertMaterial[];
  /** 0-1: how much she shows her own colours whatever the light. */
  self: { value: number };
  face(face: Face): void;
  /** Opens the arm for a tool: 0 closed, 1 fully out. */
  arm(tool: ToolId | null, open: number): void;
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
  const material = new THREE.MeshLambertMaterial({ vertexColors: true });
  const cloth = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
  const materials = [material, cloth];
  // Light of her own in her own colours, so a plum dusk or a blue night doesn't swallow her.
  const self = { value: 0 };
  for (const m of materials) m.onBeforeCompile = (shader) => {
    inkShader(shader, 1);
    shader.uniforms.uSelf = self;
    shader.fragmentShader = `uniform float uSelf;\n${shader.fragmentShader}`.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance += diffuseColor.rgb * uSelf;');
  };
  const outline = hullLine({ value: 0.011 }, {}, 'hull');
  const hang = (parent: THREE.Object3D, bag: Bag, use: THREE.Material = material): THREE.Mesh => {
    const g = bag.geometry();
    geometries.push(g);
    const mesh = new THREE.Mesh(g, use);
    mesh.castShadow = mesh.receiveShadow = true;
    // The ink line, as a child so it follows; the afterimage leaves it out.
    const edge = new THREE.Mesh(g, outline);
    edge.userData.line = true;
    mesh.add(edge);
    parent.add(mesh);
    return mesh;
  };

  // ---------------- torso

  const hips = new Bag().loft(C.trousers, 10, [
    { y: -0.085, rx: 0.055, rz: 0.05 }, { y: -0.045, rx: 0.112, rz: 0.088 }, { y: 0.03, rx: 0.105, rz: 0.086 }, { y: 0.09, rx: 0.085, rz: 0.072 },
  ]);
  // Sash with a knotted cord and two short ends at the front.
  hips.loft(C.indigo, 10, [{ y: 0.012, rx: 0.117, rz: 0.1 }, { y: 0.062, rx: 0.108, rz: 0.092 }]);
  hips.ball(C.brass, -0.04, 0.035, 0.1, 0.02, 0.018, 0.014, 6);
  hips.spike(C.indigo, [-0.045, 0.03, 0.103], [-0.075, -0.07, 0.125], 0.034, 0.35);
  hips.spike(C.indigo, [-0.032, 0.03, 0.103], [-0.02, -0.095, 0.128], 0.03, 0.35);
  hang(j.hips, hips);

  hang(j.spine, new Bag().loft(C.linen, 10, [
    { y: -0.05, rx: 0.094, rz: 0.078 }, { y: 0.04, rx: 0.09, rz: 0.074 }, { y: 0.14, rx: 0.102, rz: 0.084 },
  ]));

  const chest = new Bag().loft(C.linen, 10, [
    { y: -0.03, rx: 0.1, rz: 0.084 }, { y: 0.06, rx: 0.13, rz: 0.092 }, { y: 0.12, rx: 0.138, rz: 0.084 },
    { y: 0.155, rx: 0.1, rz: 0.066 }, { y: 0.185, rx: 0.045, rz: 0.04 },
  ]);
  // Crossed collar.
  chest.spike(C.indigo, [0.07, 0.165, 0.062], [-0.055, -0.01, 0.094], 0.042, 0.3);
  chest.spike(C.indigo, [-0.07, 0.165, 0.062], [-0.01, 0.07, 0.098], 0.038, 0.3);
  // Strap and the courier's letter tube slung across the back: her outline from behind.
  const slung = new THREE.Matrix4().compose(new THREE.Vector3(-0.005, 0.02, -0.13), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0, -0.95)), new THREE.Vector3(1, 1, 1));
  chest.loft(C.tube, 8, [
    { y: -0.175, rx: 0.034, rz: 0.034, c: C.brass }, { y: -0.14, rx: 0.042, rz: 0.042 }, { y: -0.02, rx: 0.042, rz: 0.042, c: C.linenShade },
    { y: 0.02, rx: 0.043, rz: 0.043 }, { y: 0.14, rx: 0.042, rz: 0.042, c: C.brass }, { y: 0.178, rx: 0.046, rz: 0.046 }, { y: 0.19, rx: 0.024, rz: 0.024 },
  ], slung, HARD);
  chest.spike(C.strap, [0.105, 0.15, 0.04], [-0.11, -0.03, 0.082], 0.03, 0.3);
  chest.spike(C.strap, [-0.11, -0.03, 0.082], [0.105, 0.15, 0.04], 0.03, 0.3);
  hang(j.chest, chest);

  // The scarf's wrap: a thick soft ring that also hides the neck joint.
  const neck = new Bag().loft(C.fur, 8, [{ y: -0.04, rx: 0.045, rz: 0.045 }, { y: 0.09, rx: 0.052, rz: 0.052 }]);
  neck.loft(C.scarf, 11, [
    { y: -0.04, rx: 0.075, rz: 0.068 }, { y: -0.012, rx: 0.112, rz: 0.1 }, { y: 0.03, rx: 0.106, rz: 0.096, z: 0.004 }, { y: 0.056, rx: 0.07, rz: 0.066 },
  ]);
  neck.ball(C.scarf, 0.045, -0.005, -0.088, 0.035, 0.03, 0.03);
  hang(j.neck, neck);

  const head = headGeometry();
  geometries.push(head);
  j.head.add(new THREE.Mesh(head, material));
  const textures = {} as Record<Face, THREE.CanvasTexture>;
  for (const name of ['open', 'blink', 'effort', 'hurt', 'shut'] as const) textures[name] = facePaint(name);
  const skin = new THREE.MeshLambertMaterial({ map: textures.open, alphaTest: 0.5, emissive: '#ffffff', emissiveMap: textures.open, emissiveIntensity: 0.16 });
  materials.push(skin);
  const facePatch = faceGeometry();
  geometries.push(facePatch);
  j.head.add(new THREE.Mesh(facePatch, skin));

  // ---------------- right arm, fur and sleeve

  const sleeve = (bag: Bag): Bag => bag.loft(C.linen, 9, [
    { y: -0.125, rx: 0.056, rz: 0.056, c: C.indigo }, { y: -0.1, rx: 0.054, rz: 0.054 }, { y: -0.01, rx: 0.05, rz: 0.05 }, { y: 0.04, rx: 0.03, rz: 0.03 },
  ]);
  hang(j.armR, sleeve(new Bag().limb(C.fur, SUI.upperArm, 0.038, 0.029)));
  const foreR = new Bag().limb(C.fur, SUI.foreArm, 0.032, 0.026, 8, 1.2);
  foreR.loft(C.bandage, 8, [{ y: -0.175, rx: 0.031, rz: 0.031 }, { y: -0.09, rx: 0.038, rz: 0.038 }]);
  foreR.spike(C.furDark, [-0.01, -0.02, -0.01], [-0.03, 0.02, -0.07], 0.04);
  hang(j.foreR, foreR);

  /** A palm, curled fingers round the shaft and a thumb. `s` is which way the thumb points. */
  const hand = (palm: string, finger: string, s: number): Bag => {
    const bag = new Bag().loft(palm, 8, [
      { y: -0.058, rx: 0.02, rz: 0.028 }, { y: -0.038, rx: 0.028, rz: 0.042 }, { y: -0.008, rx: 0.025, rz: 0.035 }, { y: 0.014, rx: 0.022, rz: 0.024 },
    ]);
    for (let i = 0; i < 3; i++) bag.ball(finger, s * 0.013, -0.058 + (i === 1 ? -0.004 : 0), -0.022 + i * 0.022, 0.017, 0.015, 0.012, 6);
    bag.spike(finger, [s * 0.01, -0.012, 0.022], [s * 0.035, -0.045, 0.045], 0.028, 0.8);
    return bag;
  };
  hang(j.handR, hand(C.fur, C.skin, 1));
  rig.grip.position.set(0, -0.04, 0);

  // ---------------- the lacquer arm

  const armL = sleeve(new Bag().limb(C.lacquer, SUI.upperArm, 0.033, 0.027, 8, 1.12));
  armL.loft(C.red, 9, [{ y: -0.17, rx: 0.038, rz: 0.038 }, { y: -0.148, rx: 0.038, rz: 0.038 }]);
  hang(j.armL, armL);
  const foreL = new Bag().ball(C.red, 0, 0, 0, 0.035);
  foreL.loft(C.lacquer, 8, [
    { y: -0.2, rx: 0.028, rz: 0.028, c: C.brass }, { y: -0.185, rx: 0.034, rz: 0.034 }, { y: -0.09, rx: 0.046, rz: 0.046, c: C.red },
    { y: -0.062, rx: 0.044, rz: 0.044 }, { y: -0.028, rx: 0.027, rz: 0.027 },
  ], undefined, HARD);
  foreL.ball(C.brass, 0.036, 0, 0, 0.012);
  foreL.ball(C.brass, -0.036, 0, 0, 0.012);
  hang(j.foreL, foreL);
  hang(j.handL, hand(C.lacquer, C.red, -1));

  // Beads for qi run down the outside of the forearm.
  const beadGeometry = new THREE.OctahedronGeometry(0.0105);
  geometries.push(beadGeometry);
  const beadOn = new THREE.MeshBasicMaterial({ color: '#7fe9ff' }), beadOff = new THREE.MeshBasicMaterial({ color: '#46404c' });
  const beads = Array.from({ length: 6 }, (_, i) => {
    const bead = new THREE.Mesh(beadGeometry, beadOff);
    bead.position.set(0.043 - Math.abs(i - 3) * 0.002, -0.055 - i * 0.023, -0.012);
    j.foreL.add(bead);
    return bead;
  });

  // Needles: two lids swing open and a fan of hairs stands up.
  const needles = new THREE.Group();
  const lids = [1, -1].map((s) => {
    const pivot = new THREE.Group();
    pivot.position.set(s * 0.03, -0.11, 0.03);
    const lid = new Bag().loft(C.red, 4, [{ y: -0.06, rx: 0.014, rz: 0.012 }, { y: 0.055, rx: 0.018, rz: 0.012 }]);
    hang(pivot, lid);
    needles.add(pivot);
    return pivot;
  });
  const fan = new THREE.Group();
  fan.position.set(0, -0.13, 0.038);
  const quills = new Bag();
  for (let i = -2; i <= 2; i++) quills.spike('#e8e4ef', [i * 0.008, 0.04, 0], [i * 0.04, -0.12, 0.035], 0.012, 1);
  hang(fan, quills);
  needles.add(fan);
  // Lance: a fat barrel slides out past the wrist.
  const lance = new THREE.Group();
  hang(lance, new Bag().loft(C.lacquer, 8, [
    { y: -0.15, rx: 0.052, rz: 0.052, c: C.red }, { y: -0.12, rx: 0.044, rz: 0.044 }, { y: -0.02, rx: 0.04, rz: 0.04, c: C.brass }, { y: 0.01, rx: 0.048, rz: 0.048 },
  ], undefined, HARD));
  hang(lance, new Bag().loft('#08060a', 8, [{ y: -0.156, rx: 0.03, rz: 0.03 }, { y: -0.148, rx: 0.03, rz: 0.03 }]));
  lance.position.set(0, -0.09, 0.052);
  // Thread: a spool turns out of the side of the arm.
  const thread = new THREE.Group();
  const spool = new THREE.Group();
  const reel = new Bag().loft(C.brass, 10, [{ y: -0.036, rx: 0.05, rz: 0.05 }, { y: -0.022, rx: 0.05, rz: 0.05 }]);
  reel.loft('#dfe7ea', 10, [{ y: -0.022, rx: 0.033, rz: 0.033 }, { y: 0.022, rx: 0.033, rz: 0.033 }]);
  reel.loft(C.brass, 10, [{ y: 0.022, rx: 0.05, rz: 0.05 }, { y: 0.036, rx: 0.05, rz: 0.05 }]);
  hang(spool, reel);
  thread.add(spool);
  thread.position.set(0, -0.11, 0);
  j.foreL.add(needles, lance, thread);

  const muzzle = new THREE.Object3D();
  muzzle.position.set(0, -SUI.foreArm - 0.06, 0);
  j.foreL.add(muzzle);

  const tools = { needles, lance, thread };
  const setArm = (tool: ToolId | null, open: number): void => {
    for (const name of ['needles', 'lance', 'thread'] as const) tools[name].visible = name === tool && open > 0.02;
    lids.forEach((lid, i) => { lid.rotation.z = (i ? 1 : -1) * open * 1.25; lid.position.x = (i ? -1 : 1) * (0.022 + open * 0.035); });
    fan.scale.setScalar(Math.max(0.01, open));
    lance.position.set(0, -0.06 - open * 0.085, 0.02 + open * 0.035);
    lance.scale.set(0.5 + open * 0.5, 0.4 + open * 0.6, 0.5 + open * 0.5);
    thread.position.x = 0.02 + open * 0.052;
    thread.scale.setScalar(Math.max(0.01, open));
    spool.rotation.set(0, open * 9, Math.PI / 2);
    muzzle.position.y = -SUI.foreArm - 0.06 - (tool === 'lance' ? open * 0.1 : 0);
  };
  setArm(null, 0);

  // ---------------- legs

  for (const side of ['L', 'R'] as const) {
    const s = side === 'L' ? 1 : -1;
    const thigh = new Bag().limb(C.fur, SUI.thigh, 0.052, 0.033);
    thigh.loft(C.trousers, 9, [{ y: -0.16, rx: 0.052, rz: 0.052 }, { y: -0.13, rx: 0.062, rz: 0.062 }, { y: -0.03, rx: 0.062, rz: 0.062 }, { y: 0.035, rx: 0.04, rz: 0.04 }]);
    hang(j[`leg${side}`], thigh);
    const shin = new Bag().limb(C.fur, SUI.shin, 0.036, 0.027);
    shin.loft(C.bandage, 8, [
      { y: -0.195, rx: 0.033, rz: 0.033 }, { y: -0.14, rx: 0.038, rz: 0.038, c: C.linenShade }, { y: -0.125, rx: 0.042, rz: 0.042 }, { y: -0.04, rx: 0.042, rz: 0.042 },
    ]);
    hang(j[`shin${side}`], shin);
    // A cloth shoe with bare toes: long monkey feet.
    const foot = new Bag().loft(C.strap, 8, [
      { y: -0.055, rx: 0.042, rz: 0.075, z: 0.03, c: C.sole }, { y: -0.038, rx: 0.046, rz: 0.08, z: 0.03 }, { y: -0.01, rx: 0.036, rz: 0.052, z: 0.012 }, { y: 0.018, rx: 0.028, rz: 0.03 },
    ]);
    for (let i = -1; i <= 1; i++) foot.ball(C.skin, i * 0.024, -0.04, 0.11 - Math.abs(i) * 0.008, 0.015, 0.014, 0.02, 6);
    foot.ball(C.skin, -s * 0.048, -0.042, 0.05, 0.016, 0.014, 0.022, 6);
    hang(j[`foot${side}`], foot);
  }

  // ---------------- staff and gourd

  const staff = new THREE.Group();
  const along = new THREE.Matrix4().makeRotationX(Math.PI / 2);
  const pole = new Bag().loft(C.wood, 8, [
    { y: -0.56, rx: 0.012, rz: 0.012, c: C.iron }, { y: -0.54, rx: 0.028, rz: 0.028, c: C.iron }, { y: -0.45, rx: 0.026, rz: 0.026, c: C.brass },
    { y: -0.43, rx: 0.019, rz: 0.019 }, { y: -0.07, rx: 0.021, rz: 0.021, c: C.red }, { y: 0.07, rx: 0.021, rz: 0.021 },
    { y: 0.66, rx: 0.02, rz: 0.02, c: C.brass }, { y: 0.685, rx: 0.031, rz: 0.031, c: C.iron }, { y: 0.71, rx: 0.028, rz: 0.028, c: C.iron },
    { y: 0.86, rx: 0.034, rz: 0.034, c: C.iron }, { y: 0.875, rx: 0.022, rz: 0.022, c: C.iron }, { y: 0.91, rx: 0.005, rz: 0.005 },
  ], along, HARD);
  hang(staff, pole);
  const staffTip = new THREE.Object3D(), staffBase = new THREE.Object3D();
  staffTip.position.z = 0.9;
  staffBase.position.z = 0.56;
  staff.add(staffTip, staffBase);
  rig.grip.add(staff);

  const gourd = new Bag();
  gourd.ball(C.gourd, 0, -0.03, 0, 0.05, 0.048, 0.05, 9);
  gourd.ball(C.gourd, 0, 0.038, 0, 0.031, 0.032, 0.031, 9);
  gourd.loft(C.wood, 6, [{ y: 0.062, rx: 0.012, rz: 0.012 }, { y: 0.088, rx: 0.01, rz: 0.01 }]);
  gourd.loft(C.red, 8, [{ y: 0.01, rx: 0.026, rz: 0.026 }, { y: 0.02, rx: 0.026, rz: 0.026 }]);
  const gourdHip = hang(j.hips, gourd);
  gourdHip.position.set(-0.135, -0.04, -0.045);
  gourdHip.rotation.z = -0.15;
  const gourdHand = new THREE.Mesh(gourdHip.geometry, material);
  gourdHand.position.set(0, -0.06, 0.02);
  gourdHand.rotation.x = -1.9;
  gourdHand.visible = false;
  j.handL.add(gourdHand);

  // ---------------- skirt

  const sides = 16;
  const rows: [number, number, number, string][] = [[0.04, 0.109, 0.093, C.linen], [-0.035, 0.132, 0.112, C.linen], [-0.118, 0.154, 0.132, C.linen], [-0.14, 0.16, 0.137, C.indigo]];
  const rest: THREE.Vector3[] = [];
  for (const [y, rx, rz] of rows) for (let i = 0; i < sides; i++) {
    const a = (i / sides) * Math.PI * 2;
    // Shorter at the sides, with a tail at the back.
    const dip = y < -0.05 ? Math.abs(Math.sin(a)) * 0.022 - Math.max(0, -Math.cos(a)) * 0.025 : 0;
    rest.push(new THREE.Vector3(Math.sin(a) * rx, y + dip, Math.cos(a) * rz));
  }
  const skirtPosition = new Float32Array((rows.length - 1) * sides * 18);
  const skirtColour = new Float32Array(skirtPosition.length);
  for (let r = 0, at = 0; r < rows.length - 1; r++) {
    _colour.set(rows[r + 1]![3]);
    for (let i = 0; i < sides * 6; i++, at += 3) { skirtColour[at] = _colour.r; skirtColour[at + 1] = _colour.g; skirtColour[at + 2] = _colour.b; }
  }
  const skirtGeometry = new THREE.BufferGeometry();
  skirtGeometry.setAttribute('position', new THREE.BufferAttribute(skirtPosition, 3).setUsage(THREE.DynamicDrawUsage));
  skirtGeometry.setAttribute('color', new THREE.BufferAttribute(skirtColour, 3));
  skirtGeometry.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(skirtPosition.length), 3));
  geometries.push(skirtGeometry);
  const skirtMesh = new THREE.Mesh(skirtGeometry, cloth);
  skirtMesh.frustumCulled = false;
  j.hips.add(skirtMesh);

  const moved = rest.map((p) => p.clone());
  const facing = rest.map(() => new THREE.Vector3());
  const quad: [number, number, number, number] = [0, 0, 0, 0];
  const skirt = (): void => {
    for (let n = 0; n < rest.length; n++) {
      const p = rest[n]!, row = Math.floor(n / sides), a = ((n % sides) / sides) * Math.PI * 2;
      const depth = row / (rows.length - 1);
      const left = THREE.MathUtils.clamp(0.5 + Math.sin(a) * 1.4, 0, 1);
      const out = moved[n]!.copy(p);
      for (let side = 0; side < 2; side++) {
        const leg = side ? j.legR : j.legL;
        const weight = (side ? 1 - left : left) * depth;
        if (weight <= 0) continue;
        _v.copy(p).sub(leg.position).applyQuaternion(leg.quaternion).add(leg.position).sub(p);
        // Cloth is pushed out by a leg and only partly dragged back in by it.
        const push = _v.z * Math.cos(a) + _v.x * Math.sin(a) > 0 ? 1 : 0.3;
        out.addScaledVector(_v, weight * push);
      }
    }
    // Smooth normals by hand, once per point: computeVertexNormals allocates, and would shade each triangle flat.
    for (const n of facing) n.set(0, 0, 0);
    for (let r = 0; r < rows.length - 1; r++) for (let i = 0; i < sides; i++) {
      const k = (i + 1) % sides;
      quad[0] = r * sides + i; quad[1] = (r + 1) * sides + i; quad[2] = (r + 1) * sides + k; quad[3] = r * sides + k;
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
      const k = (i + 1) % sides;
      quad[0] = r * sides + i; quad[1] = (r + 1) * sides + i; quad[2] = (r + 1) * sides + k; quad[3] = r * sides + k;
      for (const corner of CORNERS) {
        const p = moved[quad[corner]!]!, n = facing[quad[corner]!]!;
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
      skin.map = skin.emissiveMap = textures[face];
    },
    beads(qi: number): void { beads.forEach((bead, i) => { bead.material = i < qi ? beadOn : beadOff; }); },
    dispose(): void {
      for (const g of geometries) g.dispose();
      for (const m of [...materials, beadOn, beadOff]) m.dispose();
      for (const t of Object.values(textures)) t.dispose();
    },
  };
}
