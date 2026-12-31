/** Blot himself: the ink teardrop, its eyes, and the satchel. */
import * as THREE from 'three';
import { own } from '../lofi';
import { add, ball, box, cyl, group, PROFILE, shade, torus, bodyR, tube, type V3 } from './kit';
import { brass, flat, leather } from './gear/common';

const SEG = 14;
/** Where the floppy tip starts bending. */
const BEND = 0.8, TOP = PROFILE[PROFILE.length - 1]![0];

export function makeInk() {
  const ink = own(0xffffff, 'plain', { vertexColors: true });
  ink.emissive.setHex(0x0c0f22);
  const eye = own(0xffa524);
  eye.color.setHex(0);
  eye.emissive.setHex(0xffa524);
  eye.emissiveIntensity = 1;
  const sheen = own(0x6f86c4);
  sheen.emissive.setHex(0x1c2648);

  // More rings than the profile, so the tip curls smoothly.
  const ys = [0.15, 0.16, 0.23, 0.35, 0.49, 0.62, 0.74, 0.8, 0.86, 0.92, 0.98, 1.04, 1.09, TOP];
  const pos = new Float32Array(ys.length * SEG * 3), col: number[] = [], index: number[] = [];
  const low = new THREE.Color(0x14172e), high = new THREE.Color(0x2b3562), c = new THREE.Color();
  ys.forEach((y, j) => {
    for (let i = 0; i < SEG; i++) {
      c.copy(low).lerp(high, Math.max(0, (y - 0.2) / 0.85));
      col.push(c.r, c.g, c.b);
      if (j === ys.length - 1) continue;
      const a = j * SEG + i, b = j * SEG + ((i + 1) % SEG);
      index.push(a, a + SEG, b, b, a + SEG, b + SEG);
    }
  });
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(ys.length * SEG * 2), 2));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  const body = new THREE.Mesh(geometry, ink);
  body.frustumCulled = false;

  /** `tuck` folds the tip back to clear a hat; `sx/sz/sy` is the tip's spring. */
  const shape = (time: number, tuck: number, sx: number, sy: number, sz: number) => {
    let k = 0;
    for (let j = 0; j < ys.length; j++) {
      const y = ys[j]!, s = Math.max(0, (y - BEND) / (TOP - BEND));
      const bend = s * s;
      const fx = -0.17 * bend + tuck * (-0.25 * s ** 1.3 + 0.17 * bend) + sx * bend;
      const fz = 0.17 * bend - tuck * 0.04 * bend + sz * bend;
      const fy = -0.11 * bend - tuck * 0.1 * s + sy * bend;
      const narrow = 1 - tuck * 0.42 * Math.min(1, s * 3);
      for (let i = 0; i < SEG; i++) {
        const az = (i / SEG) * Math.PI * 2;
        const wob = 1 + Math.sin(time * 2.4 + az * 3 + y * 9) * 0.022 + Math.sin(time * 1.7 - az * 2 + y * 5) * 0.015;
        const r = bodyR(y) * wob * narrow;
        pos[k++] = Math.cos(az) * r + fx;
        pos[k++] = y + fy;
        pos[k++] = Math.sin(az) * r + fz;
      }
    }
    geometry.attributes.position!.needsUpdate = true;
  };
  shape(0, 0, 0, 0, 0);

  const face = group();
  const eyeAt = (az: number, y: number, r: number) => {
    const g = group(face, [Math.cos(az) * (bodyR(y) + 0.002), y, Math.sin(az) * (bodyR(y) + 0.002)], [0, -az, 0]);
    g.rotation.order = 'YZX';
    g.rotation.z = 0.42;
    add(g, ball(r, 1), eye, [0, 0, 0], [0, 0, 0], [0.45, 1.15, 1]);
    return g;
  };
  // Blot's left eye (−z side) is the bigger one.
  const eyes = [eyeAt(0.02, 0.645, 0.092), eyeAt(0.78, 0.625, 0.064)];
  for (const [az, y, r] of [[1.35, 0.72, 0.038], [1.55, 0.63, 0.02]] as const) {
    const p = group(face, [Math.cos(az) * bodyR(y), y, Math.sin(az) * bodyR(y)], [0, -az, 0]);
    add(p, ball(r, 0), sheen, [0, 0, 0], [0, 0, 0], [0.3, 1.5, 0.8]);
  }
  return {
    body, face, eyes, ink, shape,
    dispose() {
      geometry.dispose();
      ink.dispose();
      eye.dispose();
      sheen.dispose();
    },
  };
}

export const SATCHEL = { w: 0.3, h: 0.25, d: 0.17 };
/** The bag, centred, outward face toward +z. Extra bits appear as the pack grows. */
export function makeSatchel(packSize: number): THREE.Group {
  const g = group(), { w, h, d } = SATCHEL;
  const hide = flat(leather, 'speckle'), flap = flat(shade(leather, 1.45), 'speckle'), strap = flat(shade(leather, 0.6));
  add(g, box(w, h, d), hide);
  add(g, box(w * 0.86, h * 0.25, d * 0.92), hide, [0, -h * 0.5, 0]);
  add(g, box(w + 0.025, h * 0.5, d + 0.025), flap, [0, h * 0.29, 0]);
  for (const x of [-0.075, 0.075]) {
    add(g, box(0.036, h * 0.72, 0.014), strap, [x, h * 0.13, d / 2 + 0.016]);
    add(g, box(0.052, 0.042, 0.014), flat(brass), [x, -h * 0.14, d / 2 + 0.022]);
  }
  // Overstuffed: letters peeking out.
  add(g, box(0.12, 0.09, 0.016), flat(0xe8e0c6, 'paper'), [0.05, h / 2 + 0.025, 0.02], [0, 0, -0.25]);
  add(g, box(0.11, 0.08, 0.016), flat(0xc9bd9a, 'paper'), [-0.06, h / 2 + 0.02, -0.025], [0, 0, 0.2]);
  add(g, box(0.035, 0.03, 0.005), flat(0xa5312b), [0.075, h / 2 + 0.05, 0.03], [0, 0, -0.25]);
  if (packSize >= 15) add(g, box(w * 0.55, h * 0.4, 0.05), flap, [0, -h * 0.27, d / 2 + 0.02]);
  if (packSize >= 20) {
    add(g, cyl(0.065, 0.065, w * 1.15, 8), flat(0x6a7a68, 'weave'), [0, h / 2 + 0.05, -0.045], [0, 0, Math.PI / 2]);
    for (const x of [-0.11, 0.11]) add(g, torus(0.068, 0.012, 9, 3), strap, [x, h / 2 + 0.05, -0.045], [0, Math.PI / 2, 0]);
  }
  if (packSize >= 26) {
    add(g, box(0.1, h * 0.65, d * 0.8), flap, [w / 2 + 0.04, -h * 0.1, 0]);
    add(g, box(0.11, h * 0.2, d * 0.84), strap, [w / 2 + 0.042, h * 0.18, 0]);
  }
  if (packSize >= 32) {
    add(g, box(0.1, h * 0.75, d * 0.85), hide, [-w / 2 - 0.042, -h * 0.05, 0]);
    add(g, cyl(0.045, 0.04, 0.085, 7), flat(0x8fa0a0), [-w / 2 - 0.055, -h * 0.4, d / 2]);
  }
  return g;
}

/** The strap slung from Blot's left shoulder to his right hip. */
export function makeStrap(pad: number): THREE.Mesh {
  const pts: V3[] = [];
  for (let i = 0; i <= 16; i++) {
    const a = (i / 16) * Math.PI * 2, y = 0.385 - 0.13 * Math.sin(a), r = bodyR(y) + pad + 0.014;
    pts.push([Math.cos(a) * r, y, Math.sin(a) * r]);
  }
  return new THREE.Mesh(tube(pts, 0.024, 32, 4), flat(leather, 'weave'));
}
