/**
 * Shade smooth by angle, for low-poly parts. Every corner gets the average of the faces it shares a
 * smooth edge with, so round things shade round and anything folding harder than `degrees` stays crisp.
 * Bigger faces and wider corners count for more, which keeps large flat faces flat right up to a bend.
 * Only normals change: no triangles are added and no point moves.
 */
import * as THREE from 'three';

const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), n = new THREE.Vector3();

type Known = { parameters?: Record<string, number> };

/** Untouched primitives need no working out. False when this one does. */
function quick(g: THREE.BufferGeometry, source: THREE.BufferGeometry): boolean {
  switch (source.type) {
    // These come with the right normals: round sides, crisp rims and corners.
    case 'BoxGeometry': case 'PlaneGeometry': case 'CircleGeometry': case 'RingGeometry':
    case 'SphereGeometry': case 'TorusGeometry': case 'TubeGeometry': return true;
    case 'CylinderGeometry': case 'ConeGeometry':
      // Three or four sides are meant as prisms.
      if (((source as Known).parameters?.radialSegments ?? 32) < 5) g.computeVertexNormals();
      return true;
    case 'OctahedronGeometry': case 'TetrahedronGeometry': g.computeVertexNormals(); return true; // cut gems, flames, shards
    case 'IcosahedronGeometry': {
      const p = g.getAttribute('position');
      const normals = new Float32Array(p.count * 3);
      for (let i = 0; i < p.count; i++) n.fromBufferAttribute(p, i).normalize().toArray(normals, i * 3);
      g.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
      return true;
    }
    default: return false;
  }
}

/** How far faces may turn before the fold is meant to be seen, for everything `quick` doesn't know. */
const foldOf = (g: THREE.BufferGeometry): number =>
  g.type === 'LatheGeometry' ? Math.max(40, 360 / ((g as Known).parameters?.segments ?? 12) + 1) : 40;

/** Sets the fold for one geometry: 0 facets it, 180 makes it seamless. Needed if you've moved a primitive's points. */
export function fold<T extends THREE.BufferGeometry>(geometry: T, degrees: number): T {
  geometry.userData.fold = degrees;
  return geometry;
}

/**
 * The geometry unindexed, with its normals settled. Do this before stretching it into place: angles
 * are true to the primitive then, and the normals are carried through the stretch correctly.
 */
export function shaded(source: THREE.BufferGeometry): THREE.BufferGeometry {
  if (source.userData.shaded) return source;
  const g = source.index ? source.toNonIndexed() : source;
  if (source.userData.fold === undefined && quick(g, source)) {
    g.userData.shaded = true;
    return g;
  }
  const degrees: number = source.userData.fold ?? foldOf(source);
  const pos = g.getAttribute('position');
  const count = pos.count;
  const normals = new Float32Array(count * 3);
  const flat = new Float32Array(count); // xyz of each face's normal
  const weight = new Float32Array(count); // per corner
  const at = [a, b, c];
  const weld = new Map<string, number[]>();
  const point = new Int32Array(count);
  let points = 0;
  const ids = new Map<string, number>();
  for (let i = 0; i < count; i += 3) {
    for (let k = 0; k < 3; k++) {
      const v = at[k]!.fromBufferAttribute(pos, i + k);
      const key = `${Math.round(v.x * 1e4)},${Math.round(v.y * 1e4)},${Math.round(v.z * 1e4)}`;
      let id = ids.get(key);
      if (id === undefined) ids.set(key, (id = points++));
      point[i + k] = id;
    }
    n.subVectors(c, b).cross(a.clone().sub(b));
    const area = n.length();
    if (area < 1e-9) continue; // a sliver at a pole: no say in anything
    n.divideScalar(area).toArray(flat, i);
    for (let k = 0; k < 3; k++) {
      const p = at[k]!, q = at[(k + 1) % 3]!, r = at[(k + 2) % 3]!;
      weight[i + k] = area * q.clone().sub(p).angleTo(r.clone().sub(p));
      // Corners meeting along the same edge at the same end.
      for (const other of [point[i + ((k + 1) % 3)]!, point[i + ((k + 2) % 3)]!]) {
        const edge = `${point[i + k]},${other}`;
        const list = weld.get(edge);
        if (list) list.push(i + k);
        else weld.set(edge, [i + k]);
      }
    }
  }
  // Join corners across every edge that isn't a fold; each joined fan shares one normal.
  const root = Int32Array.from({ length: count }, (_, i) => i);
  const find = (i: number): number => { while (root[i] !== i) i = root[i] = root[root[i]!]!; return i; };
  const limit = Math.cos(THREE.MathUtils.degToRad(degrees)) - 1e-6;
  if (degrees > 0) for (const list of weld.values()) for (let x = 0; x < list.length; x++) for (let y = x + 1; y < list.length; y++) {
    const f = list[x]! - (list[x]! % 3), h = list[y]! - (list[y]! % 3);
    // A sheet folded back on itself is two sides, however smooth the rest is.
    const dot = flat[f]! * flat[h]! + flat[f + 1]! * flat[h + 1]! + flat[f + 2]! * flat[h + 2]!;
    if (dot >= limit && dot > -0.99) root[find(list[x]!)] = find(list[y]!);
  }
  const sum = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    const r = find(i) * 3, f = i - (i % 3);
    for (let k = 0; k < 3; k++) sum[r + k]! += flat[f + k]! * weight[i]!;
  }
  for (let i = 0; i < count; i++) {
    n.fromArray(sum, find(i) * 3);
    if (n.lengthSq() < 1e-16) n.fromArray(flat, i - (i % 3));
    if (n.lengthSq() < 1e-16) n.set(0, 1, 0);
    n.normalize().toArray(normals, i * 3);
  }
  g.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  g.userData.shaded = true;
  return g;
}
