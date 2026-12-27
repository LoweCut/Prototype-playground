/** The bodies of shots: a bright core inside an inverted dark hull, one pair of instanced meshes per shape. */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

export class Solid {
  readonly core: THREE.InstancedMesh;
  readonly rim: THREE.InstancedMesh;
  private count = 0;

  constructor(core: THREE.BufferGeometry, rim: THREE.BufferGeometry, private max: number) {
    const coreMaterial = new THREE.MeshBasicMaterial({ fog: false, vertexColors: core.hasAttribute('color') });
    const rimMaterial = new THREE.MeshBasicMaterial({ fog: false, side: THREE.BackSide });
    this.core = new THREE.InstancedMesh(core, coreMaterial, max);
    this.rim = new THREE.InstancedMesh(rim, rimMaterial, max);
    this.rim.instanceMatrix = this.core.instanceMatrix;
    for (const mesh of [this.core, this.rim]) {
      mesh.frustumCulled = false;
      mesh.setColorAt(0, new THREE.Color());
      mesh.count = 0;
    }
    this.core.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  }

  clear(): void {
    this.count = 0;
  }

  add(matrix: THREE.Matrix4, core: THREE.Color, rim: THREE.Color): void {
    if (this.count >= this.max) return;
    this.core.setMatrixAt(this.count, matrix);
    this.core.setColorAt(this.count, core);
    this.rim.setColorAt(this.count, rim);
    this.count++;
  }

  commit(): void {
    this.core.count = this.rim.count = this.count;
    this.core.visible = this.rim.visible = this.count > 0;
    if (!this.count) return;
    this.core.instanceMatrix.needsUpdate = true;
    this.core.instanceColor!.needsUpdate = true;
    this.rim.instanceColor!.needsUpdate = true;
  }

  dispose(): void {
    for (const mesh of [this.core, this.rim]) {
      mesh.geometry.dispose();
      (mesh.material as THREE.Material).dispose();
      mesh.dispose();
    }
  }
}

const merge = (parts: THREE.BufferGeometry[]): THREE.BufferGeometry => {
  const flat = parts.map((g) => (g.index ? g.toNonIndexed() : g));
  const merged = mergeGeometries(flat)!;
  for (const g of new Set([...parts, ...flat])) g.dispose();
  return merged;
};

/** A lance head with four swept barbs, facing +Z. */
export function lanceGeometry(wide: number, long: number): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [new THREE.OctahedronGeometry(1, 0).scale(wide, wide, long * 1.15)];
  for (let i = 0; i < 4; i++) parts.push(new THREE.OctahedronGeometry(1, 0).scale(wide * 0.3, wide * 0.9, long * 0.55).translate(0, wide * 0.9, -long * 0.6).rotateZ((i * Math.PI) / 2));
  return merge(parts);
}

/** A bronze blade of a feather: a long point forward, a short tail. */
export function bladeGeometry(size: number): THREE.BufferGeometry {
  const g = new THREE.OctahedronGeometry(1, 0);
  const p = g.getAttribute('position');
  for (let i = 0; i < p.count; i++) p.setZ(i, p.getZ(i) * (p.getZ(i) > 0 ? 2.5 : 1.3));
  g.scale(0.6 * size, 0.2 * size * size, size);
  g.computeVertexNormals();
  return g;
}

/** A spirit of the General mid-charge: crested helm, torn cloak and a long glaive, facing +Z. */
export function ghostGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const add = (geometry: THREE.BufferGeometry, shade: number, x: number, y: number, z: number, rx = 0, ry = 0, rz = 0): void => {
    const g = geometry.index ? geometry.toNonIndexed() : geometry;
    if (g !== geometry) geometry.dispose();
    g.deleteAttribute('uv');
    g.rotateX(rx).rotateY(ry).rotateZ(rz).translate(x, y, z);
    const colors = new Float32Array(g.attributes.position!.count * 3).fill(shade);
    g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    parts.push(g);
  };
  // Broad chest, narrow waist.
  add(new THREE.CylinderGeometry(0.38, 0.14, 0.75, 6), 0.8, 0, 1.18, 0, 0.5);
  add(new THREE.IcosahedronGeometry(0.19, 0), 1, 0, 1.7, 0.33);
  add(new THREE.ConeGeometry(0.2, 0.26, 6), 0.65, 0, 1.84, 0.33);
  // The tall crest, raked back.
  for (let i = 0; i < 4; i++) add(new THREE.ConeGeometry(0.06, 0.42 - i * 0.05, 4), 1.3, 0, 2.08 - i * 0.07, 0.36 - i * 0.14, -0.4 - i * 0.3);
  for (const s of [-1, 1]) {
    add(new THREE.ConeGeometry(0.14, 0.4, 4), 1, s * 0.38, 1.52, 0.18, -0.5, 0, -s * 1.1);
    add(new THREE.CylinderGeometry(0.11, 0.04, 0.95, 4), 0.55, s * 0.17, 0.46, s > 0 ? 0.2 : -0.35, s > 0 ? -0.55 : 0.8);
    add(new THREE.CylinderGeometry(0.09, 0.05, 0.7, 4), 0.7, s * 0.37, 1.15, 0.3, -1.1);
    add(new THREE.ConeGeometry(0.22, 1.3, 3, 1, true), 0.4, s * 0.2, 0.95, -0.7, -1.2 - s * 0.12);
  }
  add(new THREE.ConeGeometry(0.42, 1.5, 4, 1, true), 0.35, 0, 1.05, -0.55, -1.15);
  add(new THREE.CylinderGeometry(0.03, 0.03, 2.5, 4), 0.55, 0.32, 1.05, 0.55, 1.4);
  add(new THREE.OctahedronGeometry(1, 0).scale(0.05, 0.42, 0.14), 1.4, 0.32, 1.31, 2.05, 1.4);
  return merge(parts);
}

const LIGHT = new THREE.Vector3(0.35, 0.85, 0.4).normalize();

/**
 * These bodies are unlit, so the planes are painted in: each face takes one flat step of its colour from the way
 * it points, a hard shadow shape like everything else in the world.
 */
function cut(geometry: THREE.BufferGeometry, colour: string, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0): THREE.BufferGeometry {
  const g = geometry.index ? geometry.toNonIndexed() : geometry;
  if (g !== geometry) geometry.dispose();
  g.deleteAttribute('uv');
  g.rotateX(rx).rotateY(ry).rotateZ(rz).translate(x, y, z);
  g.computeVertexNormals();
  const p = g.attributes.position!, n = g.attributes.normal!;
  const colours = new Float32Array(p.count * 3), base = new THREE.Color(colour), c = new THREE.Color(), face = new THREE.Vector3();
  for (let i = 0; i < p.count; i += 3) {
    face.fromBufferAttribute(n, i);
    const lit = face.dot(LIGHT);
    c.copy(base).multiplyScalar(lit > 0.35 ? 1 : lit > -0.25 ? 0.62 : 0.34);
    for (let k = 0; k < 3; k++) c.toArray(colours, (i + k) * 3);
  }
  g.setAttribute('color', new THREE.BufferAttribute(colours, 3));
  return g;
}

/** A marble shaft with a gold leaf head and four swept vanes, facing +Z. `fat` swells it for the ink edge. */
export function arrowGeometry(fat = 0, spectral = false): THREE.BufferGeometry {
  const f = fat;
  const marble = spectral ? '#d8c4ff' : '#fff4dc', gold = spectral ? '#8a48ff' : '#ffb01e', lit = spectral ? '#a874ff' : '#ffc84a';
  const parts = [
    cut(new THREE.CylinderGeometry(0.035 + f, 0.035 + f, 1.15, 6), marble, 0, 0, -0.05, Math.PI / 2),
    cut(new THREE.OctahedronGeometry(1, 0).scale(0.13 + f, 0.05 + f, 0.26 + f), gold, 0, 0, 0.64),
    cut(new THREE.OctahedronGeometry(1, 0).scale(0.05 + f, 0.13 + f, 0.26 + f), lit, 0, 0, 0.64),
    cut(new THREE.CylinderGeometry(0.055 + f, 0.055 + f, 0.08, 6), gold, 0, 0, 0.42, Math.PI / 2),
  ];
  for (let i = 0; i < 4; i++) parts.push(cut(new THREE.OctahedronGeometry(1, 0).scale(0.012 + f, 0.1 + f, 0.25 + f).translate(0, 0.11, 0), i % 2 ? gold : marble, 0, 0, -0.55, 0, 0, (i * Math.PI) / 2 + Math.PI / 4));
  return merge(parts);
}

/** The gaoler's weight: a faceted iron bob ringed with spikes and a verdigris collar. */
export function hookGeometry(fat = 0): THREE.BufferGeometry {
  const f = fat;
  const parts = [
    cut(new THREE.IcosahedronGeometry(0.27 + f, 0), '#7c8f9c'),
    cut(new THREE.TorusGeometry(0.25, 0.05 + f, 4, 10), '#3fc89a'),
    cut(new THREE.ConeGeometry(0.11 + f, 0.45 + f * 2, 4), '#aabccb', 0, 0, 0.42, Math.PI / 2),
  ];
  for (let i = 0; i < 6; i++) {
    const a = (i * Math.PI) / 3;
    parts.push(cut(new THREE.ConeGeometry(0.075 + f, 0.34 + f * 2, 4).translate(0, 0.36, 0), '#9aaebc', 0, 0, 0, -0.35, 0, a));
  }
  parts.push(cut(new THREE.TorusGeometry(0.1, 0.035 + f, 4, 8), '#7c8f9c', 0, 0, -0.34, 0, Math.PI / 2));
  return merge(parts);
}

/** Molten iron: a lumpy ball, dark crust plates over orange. */
export function slagGeometry(fat = 0): THREE.BufferGeometry {
  const g = new THREE.IcosahedronGeometry(0.3 + fat, 1);
  const p = g.attributes.position!;
  const v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    // By position, so shared corners stay together.
    v.multiplyScalar(1 + 0.32 * Math.sin(v.x * 17 + 1) * Math.sin(v.y * 13 + 2) * Math.sin(v.z * 19 + 3));
    p.setXYZ(i, v.x, v.y, v.z);
  }
  g.deleteAttribute('uv');
  const flat = g.index ? g.toNonIndexed() : g;
  const colours = new Float32Array(flat.attributes.position!.count * 3);
  const tones = ['#ffb428', '#ff6a10', '#5a140c', '#ff8a14', '#2a0a0a'].map((c) => new THREE.Color(c));
  for (let i = 0; i < colours.length / 3; i++) tones[(Math.floor(i / 3) * 7) % tones.length]!.toArray(colours, i * 3);
  flat.setAttribute('color', new THREE.BufferAttribute(colours, 3));
  return flat;
}

/** A toothed bronze wheel lying in the XY plane: gold hub, four spokes, saw teeth all leaning one way. */
export function wheelGeometry(fat = 0): THREE.BufferGeometry {
  const f = fat;
  const parts = [
    cut(new THREE.TorusGeometry(0.4, 0.07 + f, 4, 20), '#f0a030'),
    cut(new THREE.TorusGeometry(0.29, 0.022 + f, 4, 20), '#ffd45a'),
    cut(new THREE.CylinderGeometry(0.11 + f, 0.11 + f, 0.14 + f * 2, 8), '#ffd45a', 0, 0, 0, Math.PI / 2),
    cut(new THREE.OctahedronGeometry(0.075 + f, 0), '#a45cff', 0, 0, 0.08),
  ];
  for (let i = 0; i < 4; i++) parts.push(cut(new THREE.BoxGeometry(0.055 + f * 2, 0.36, 0.05 + f * 2).translate(0, 0.2, 0), '#d8842a', 0, 0, 0, 0, 0, (i * Math.PI) / 2));
  for (let i = 0; i < 10; i++) parts.push(cut(new THREE.ConeGeometry(0.1 + f, 0.24 + f * 2, 3).scale(1, 1, 0.45).rotateZ(-0.6).translate(0.05, 0.52, 0), '#ffc04a', 0, 0, 0, 0, 0, (i * Math.PI) / 5));
  return merge(parts);
}

/** One chain link, long in +Z. Alternate ones are rolled a quarter turn. */
export function linkGeometry(fat = 0): THREE.BufferGeometry {
  return cut(new THREE.TorusGeometry(0.085, 0.028 + fat, 4, 8).scale(1.6, 1, 1), '#c8d8e0', 0, 0, 0, 0, Math.PI / 2);
}

// ---------------------------------------------------------------- spirits

/** Parts of a spirit: unlit, so `shade` alone gives them their planes. */
function phantom(build: (add: (g: THREE.BufferGeometry, shade: number, x?: number, y?: number, z?: number, rx?: number, ry?: number, rz?: number) => void) => void): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  build((geometry, shade, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => {
    const g = geometry.index ? geometry.toNonIndexed() : geometry;
    if (g !== geometry) geometry.dispose();
    g.deleteAttribute('uv');
    g.rotateX(rx).rotateY(ry).rotateZ(rz).translate(x, y, z);
    g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(g.attributes.position!.count * 3).fill(shade), 3));
    parts.push(g);
  });
  return merge(parts);
}

/** The Tide-Gaoler's shade from the waist up: a barred helm like a cage, heavy shoulders, a ring of keys. */
export function gaolerGhostGeometry(): THREE.BufferGeometry {
  return phantom((add) => {
    add(new THREE.CylinderGeometry(0.62, 0.22, 1.1, 6), 0.6, 0, 1.7);
    add(new THREE.ConeGeometry(0.5, 1.2, 6, 1, true), 0.3, 0, 0.6, 0, Math.PI);
    add(new THREE.IcosahedronGeometry(0.17, 0), 1.5, 0, 2.5);
    // The cage: bars, a floor ring, a roof.
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      add(new THREE.CylinderGeometry(0.022, 0.022, 0.55, 4), 1.1, Math.sin(a) * 0.29, 2.52, Math.cos(a) * 0.29);
    }
    add(new THREE.TorusGeometry(0.3, 0.04, 4, 10), 1.3, 0, 2.27, 0, Math.PI / 2);
    add(new THREE.TorusGeometry(0.3, 0.04, 4, 10), 1.3, 0, 2.79, 0, Math.PI / 2);
    add(new THREE.ConeGeometry(0.33, 0.3, 8), 0.8, 0, 2.95);
    for (const s of [-1, 1]) {
      add(new THREE.ConeGeometry(0.3, 0.55, 5), 1.1, s * 0.66, 2.2, 0, 0, 0, -s * 0.9);
      // Arms flung up and out, fists closed on the chains.
      add(new THREE.CylinderGeometry(0.1, 0.16, 0.8, 5), 0.75, s * 0.95, 1.95, 0.1, 0, 0, s * 1.25);
      add(new THREE.CylinderGeometry(0.15, 0.09, 0.75, 5), 0.85, s * 1.38, 2.4, 0.2, -0.2, 0, -s * 0.35);
      add(new THREE.IcosahedronGeometry(0.19, 0), 1.2, s * 1.52, 2.82, 0.28);
    }
    add(new THREE.TorusGeometry(0.24, 0.035, 4, 10), 1.4, 0.35, 1.05, 0.35);
    for (let i = -1; i <= 1; i++) add(new THREE.BoxGeometry(0.05, 0.36, 0.04), 1.4, 0.35 + i * 0.13, 0.68 + Math.abs(i) * 0.04, 0.35, 0, 0, i * 0.35);
  });
}

/** Brasshand's hammer, head towards +Z at the end of a long haft that starts at the origin. */
export function hammerGhostGeometry(): THREE.BufferGeometry {
  return phantom((add) => {
    add(new THREE.CylinderGeometry(0.11, 0.14, 2.9, 6), 0.55, 0, 0, 1.45, Math.PI / 2);
    for (const z of [0.15, 0.55, 2.2]) add(new THREE.CylinderGeometry(0.18, 0.18, 0.16, 6), 1.4, 0, 0, z, Math.PI / 2);
    // The head: a waisted block with a flat striking face below and a spur above.
    add(new THREE.BoxGeometry(0.85, 0.5, 0.85), 0.75, 0, 0, 3.1);
    add(new THREE.BoxGeometry(1.15, 0.5, 1.1), 1, 0, -0.45, 3.1);
    add(new THREE.BoxGeometry(1.3, 0.14, 1.25), 1.5, 0, -0.75, 3.1);
    add(new THREE.ConeGeometry(0.36, 0.8, 4), 1.2, 0, 0.62, 3.1, 0, Math.PI / 4);
    for (const s of [-1, 1]) add(new THREE.OctahedronGeometry(0.2, 0), 1.5, s * 0.47, 0, 3.1);
  });
}

/** The huntress's bow, standing in the XY plane, bellied towards +Z. */
export function bowGhostGeometry(): THREE.BufferGeometry {
  return phantom((add) => {
    // Two crescent limbs, thick at the grip.
    for (const s of [-1, 1]) {
      let y = 0, z = 0.34;
      for (let i = 0; i < 6; i++) {
        const ny = s * (i + 1) * 0.23, nz = 0.34 - ((i + 1) / 6) ** 2 * 0.72 + (i === 5 ? 0.16 : 0);
        const dy = ny - y, dz = nz - z, long = Math.hypot(dy, dz);
        add(new THREE.CylinderGeometry(0.075 - i * 0.01, 0.085 - i * 0.01, long * 1.12, 5), i % 2 ? 1.2 : 0.9, 0, (y + ny) / 2, (z + nz) / 2, Math.atan2(dz, dy));
        y = ny; z = nz;
      }
      add(new THREE.ConeGeometry(0.06, 0.34, 4), 1.5, 0, y + s * 0.14, z + 0.08, s > 0 ? 0.6 : Math.PI - 0.6);
    }
    add(new THREE.CylinderGeometry(0.11, 0.11, 0.32, 6), 1.5, 0, 0, 0.34);
  });
}
