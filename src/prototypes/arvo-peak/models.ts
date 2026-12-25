import * as THREE from 'three';
import type { City, Glyph, Kind } from './cities';
import { between, type Point } from './camera';

export const KIND_COLORS: Record<Kind, string> = {
  work: '#3b4a9c',
  beach: '#b85208',
  shops: '#b02a70',
  footy: '#1f6d48',
};

const CREAM = '#fff4df';
const TRUNK = '#7a5a42';

/** Collects flat-shaded, coloured shapes into one geometry. `y` is a shape's base. Faces wind outwards, so shadows fall right. */
export class Shape {
  private points: number[] = [];
  private tints: number[] = [];
  private color = new THREE.Color();

  triangle(...corners: [number, number, number][]): void {
    for (const corner of corners) {
      this.points.push(...corner);
      this.tints.push(this.color.r, this.color.g, this.color.b);
    }
  }

  quad(a: [number, number, number], b: [number, number, number], c: [number, number, number], d: [number, number, number]): this {
    this.triangle(a, b, c);
    this.triangle(a, c, d);
    return this;
  }

  paint(color: string): this {
    this.color.set(color);
    return this;
  }

  box(x: number, y: number, z: number, w: number, h: number, d: number): this {
    return this.taper(x, y, z, w, h, d, 1);
  }

  /** A box whose top is `top` times the size of its base. */
  taper(x: number, y: number, z: number, w: number, h: number, d: number, top: number): this {
    const ring = (at: number, k: number) =>
      [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => [x + (i! * w * k) / 2, at, z + (j! * d * k) / 2] as [number, number, number]);
    return this.hull(ring(y, 1), ring(y + h, top));
  }

  /** A cylinder, cone or oval drum. */
  drum(x: number, y: number, z: number, r: number, h: number, top = r, sides = 12, squash = 1): this {
    const ring = (at: number, radius: number) =>
      Array.from({ length: sides }, (_, i) => {
        const angle = (i / sides) * Math.PI * 2;
        return [x + Math.cos(angle) * radius, at, z + Math.sin(angle) * radius * squash] as [number, number, number];
      });
    return this.hull(ring(y, r), ring(y + h, top));
  }

  private hull(low: [number, number, number][], high: [number, number, number][]): this {
    low.forEach((corner, i) => {
      const next = (i + 1) % low.length;
      this.quad(corner, high[i]!, high[next]!, low[next]!);
    });
    for (let i = 1; i < high.length - 1; i++) this.triangle(high[0]!, high[i + 1]!, high[i]!);
    return this;
  }

  /** A pitched roof with its ridge running along x. */
  roof(x: number, y: number, z: number, w: number, h: number, d: number): this {
    const [l, r, n, s] = [x - w / 2, x + w / 2, z - d / 2, z + d / 2];
    this.quad([l, y, s], [r, y, s], [r, y + h, z], [l, y + h, z]);
    this.quad([r, y, n], [l, y, n], [l, y + h, z], [r, y + h, z]);
    this.triangle([l, y, n], [l, y, s], [l, y + h, z]);
    this.triangle([r, y, s], [r, y, n], [r, y + h, z]);
    return this;
  }

  blob(x: number, y: number, z: number, r: number, tall = 1): this {
    const source = new THREE.IcosahedronGeometry(r, 0);
    const at = source.getAttribute('position');
    for (let i = 0; i < at.count; i++) {
      this.points.push(x + at.getX(i), y + at.getY(i) * tall, z + at.getZ(i));
      this.tints.push(this.color.r, this.color.g, this.color.b);
    }
    source.dispose();
    return this;
  }

  /** A flat strip along a line, `width` wide. With `thick`, it has sides that deep. */
  strip(line: Point[], width: number, y: number, thick = 0, offset = 0): this {
    const edge = (i: number, side: number): [number, number, number] => {
      const a = line[Math.max(0, i - 1)]!;
      const b = line[Math.min(line.length - 1, i + 1)]!;
      const length = Math.hypot(b.x - a.x, b.y - a.y) || 1;
      const out = offset + (side * width) / 2;
      return [line[i]!.x - ((b.y - a.y) / length) * out, y, line[i]!.y + ((b.x - a.x) / length) * out];
    };
    for (let i = 0; i < line.length - 1; i++) {
      const [a, b, c, d] = [edge(i, -1), edge(i, 1), edge(i + 1, 1), edge(i + 1, -1)] as const;
      this.quad(a, b, c, d);
      if (!thick) continue;
      const down = ([px, py, pz]: [number, number, number]): [number, number, number] => [px, py - thick, pz];
      this.quad(b, down(b), down(c), c);
      this.quad(a, d, down(d), down(a));
    }
    return this;
  }

  /** Dashes along a line. */
  dashes(line: Point[], width: number, y: number, count: number): this {
    const lengths = line.slice(1).map((point, i) => Math.hypot(point.x - line[i]!.x, point.y - line[i]!.y));
    const total = lengths.reduce((sum, length) => sum + length, 0);
    const at = (t: number) => {
      let left = t * total;
      let i = 0;
      while (i < lengths.length - 1 && left > lengths[i]!) left -= lengths[i++]!;
      return between(line[i]!, line[i + 1]!, left / (lengths[i]! || 1));
    };
    for (let i = 0; i < count; i++) this.strip([at((i + 0.28) / count), at((i + 0.72) / count)], width, y);
    return this;
  }

  get empty(): boolean {
    return this.points.length === 0;
  }

  build(): THREE.BufferGeometry {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(this.points, 3));
    geometry.setAttribute('color', new THREE.Float32BufferAttribute(this.tints, 3));
    geometry.computeVertexNormals();
    return geometry;
  }
}

/** A gum with a loose crown, or a snow-dusted pine. White parts take the city's tree colour. */
export function treeModel(pine: boolean, near: boolean): { trunk: THREE.BufferGeometry; crown: THREE.BufferGeometry } {
  const trunk = new Shape().paint(TRUNK).drum(0, 0, 0, 0.05, 0.3, 0.035, 5).build();
  const crown = new Shape().paint('#ffffff');
  if (!near) crown.drum(0, pine ? 0.14 : 0.26, 0, pine ? 0.27 : 0.2, pine ? 0.6 : 0.34, pine ? 0 : 0.12, 5);
  else if (pine) crown.drum(0, 0.14, 0, 0.27, 0.36, 0.1, 7).drum(0, 0.4, 0, 0.2, 0.4, 0, 7);
  else crown.blob(0, 0.42, 0, 0.23, 0.85).blob(0.13, 0.35, 0.1, 0.15).blob(-0.13, 0.5, -0.04, 0.14);
  return { trunk, crown: crown.build() };
}

export interface Model {
  solid: THREE.BufferGeometry;
  /** Windows and lamps, which light up at night. */
  glow: THREE.BufferGeometry;
  /** Where a sign can float clear of it. */
  height: number;
}

const windows = (glow: Shape, x: number, z: number, w: number, d: number, from: number, to: number) => {
  for (let y = from; y < to - 0.08; y += 0.2) {
    // On the two sides that face the camera.
    for (const k of [-0.24, 0.24]) {
      glow.box(x + k * w, y, z + d / 2, w * 0.28, 0.1, 0.02);
      glow.box(x + w / 2, y, z + k * d, 0.02, 0.1, d * 0.28);
    }
  }
};

/** A small building with a pitched roof in its kind's colour. */
function hut(solid: Shape, glow: Shape, x: number, z: number, w: number, d: number, h: number, color: string): void {
  solid.paint(CREAM).box(x, 0.06, z, w, h, d);
  solid.paint(color).roof(x, 0.06 + h, z, w * 1.18, w * 0.42, d * 1.24);
  solid.paint('#8a5a44').box(x + w * 0.12, 0.06, z + d / 2, w * 0.2, h * 0.62, 0.03);
  glow.box(x - w * 0.24, 0.06 + h * 0.35, z + d / 2, w * 0.24, h * 0.34, 0.03);
  glow.box(x + w / 2, 0.06 + h * 0.35, z, 0.03, h * 0.34, d * 0.34);
}

export function homeModel(serves: Kind, city: City): Model {
  const solid = new Shape();
  const glow = new Shape().paint('#ffffff');
  const color = KIND_COLORS[serves];
  solid.paint('#f3ead6').box(0, 0, 0, 1.42, 0.06, 1.42);
  solid.paint(city.colors.bush).box(0, 0.03, 0, 1.24, 0.05, 1.24);
  hut(solid, glow, -0.26, -0.3, 0.56, 0.48, 0.3, color);
  hut(solid, glow, 0.28, 0.26, 0.56, 0.48, 0.3, color);
  solid.paint(TRUNK).drum(0.42, 0.06, -0.4, 0.03, 0.18, 0.03, 5);
  solid.paint(city.colors.tree).blob(0.42, 0.36, -0.4, 0.17);
  solid.blob(-0.42, 0.16, 0.38, 0.11);
  return { solid: solid.build(), glow: glow.build(), height: 1.32 };
}

export function placeModel(kind: Kind, city: City): Model {
  const solid = new Shape();
  const glow = new Shape().paint('#ffffff');
  const color = KIND_COLORS[kind];
  const look: Glyph = city.kinds?.[kind]?.glyph ?? kind;
  solid.paint(CREAM).box(0, 0, 0, 1.5, 0.06, 1.5);
  let height = 1.2;

  if (look === 'work') {
    for (const [x, z, w, h] of [[-0.32, -0.34, 0.56, 1.35], [0.36, -0.3, 0.46, 0.8], [-0.28, 0.36, 0.52, 0.62]] as const) {
      solid.paint(color).box(x, 0.06, z, w, h, w);
      solid.paint('#8f9bd8').box(x, 0.06 + h, z, w * 0.7, 0.07, w * 0.7);
      windows(glow, x, z, w, w, 0.2, h);
    }
    solid.paint(city.colors.tree).blob(0.4, 0.24, 0.4, 0.17);
    height = 1.65;
  } else if (look === 'beach') {
    solid.paint('#f6e3b4').box(0, 0.04, 0, 1.36, 0.05, 1.36);
    solid.paint('#5fc3cf').drum(0.36, 0.06, 0.34, 0.36, 0.04, 0.36, 16, 0.8);
    for (const [x, z, size] of [[-0.3, -0.28, 0.42], [0.36, -0.36, 0.3]] as const) {
      solid.paint(CREAM).drum(x, 0.06, z, 0.025, 0.62, 0.025, 5);
      solid.paint(color).drum(x, 0.62, z, size, 0.24, 0, 8);
    }
    solid.paint('#ffffff').box(-0.36, 0.09, 0.3, 0.2, 0.03, 0.42);
    solid.paint(color).box(-0.36, 0.11, 0.18, 0.2, 0.03, 0.1);
    glow.blob(-0.3, 0.9, -0.28, 0.05);
  } else if (look === 'tree') {
    solid.paint('#8fb36a').box(0, 0.04, 0, 1.36, 0.05, 1.36);
    solid.paint(CREAM).strip([{ x: -0.68, y: 0.5 }, { x: -0.1, y: 0.3 }, { x: 0.68, y: 0.46 }], 0.14, 0.1);
    for (const [x, z, size] of [[-0.32, -0.26, 0.34], [0.34, -0.34, 0.28], [0.44, 0.1, 0.2]] as const) {
      solid.paint(TRUNK).drum(x, 0.06, z, 0.05, 0.4, 0.04, 5);
      solid.paint(color).blob(x, 0.62, z, size);
    }
    glow.blob(-0.12, 0.42, 0.4, 0.05);
  } else if (look === 'mountain') {
    solid.paint('#8fa3b3').drum(-0.1, 0.06, -0.1, 0.72, 0.5, 0.42, 7);
    solid.paint('#ffffff').drum(-0.1, 0.56, -0.1, 0.42, 0.55, 0, 7);
    solid.paint(color);
    for (const [x, z] of [[0.52, 0.3], [0.26, 0.56]] as const) solid.drum(x, 0.06, z, 0.02, 0.42, 0.02, 4).box(x + 0.09, 0.36, z, 0.18, 0.12, 0.02);
    glow.blob(0.56, 0.12, 0.56, 0.05);
    height = 1.35;
  } else if (look === 'shops') {
    solid.paint(CREAM).box(0, 0.06, -0.12, 1.24, 0.5, 0.86);
    solid.paint(color).box(0, 0.56, -0.12, 1.32, 0.1, 0.94);
    for (let i = 0; i < 6; i++) solid.paint(i % 2 ? '#ffffff' : color).taper(-0.52 + i * 0.208, 0.34, 0.42, 0.2, 0.06, 0.3, 0.96);
    solid.paint(color).box(-0.3, 0.66, -0.2, 0.5, 0.26, 0.4);
    glow.box(0, 0.14, 0.31, 1.0, 0.18, 0.02);
    glow.box(0.62, 0.18, -0.12, 0.02, 0.22, 0.6);
  } else if (look === 'footy') {
    solid.paint(color).drum(0, 0.06, 0, 0.74, 0.22, 0.74, 20, 0.86);
    solid.paint('#e9e2cf').drum(0, 0.28, 0, 0.7, 0.02, 0.7, 20, 0.86);
    solid.paint('#6fae55').drum(0, 0.29, 0, 0.55, 0.02, 0.55, 20, 0.82);
    solid.paint('#ffffff');
    for (const x of [-0.42, 0.42]) for (const z of [-0.1, 0, 0.1]) solid.box(x, 0.3, z, 0.025, 0.26, 0.025);
    solid.paint('#9aa39f');
    for (const [x, z] of [[-0.56, -0.5], [0.56, -0.5], [-0.56, 0.5], [0.56, 0.5]] as const) {
      solid.drum(x, 0.06, z, 0.025, 0.86, 0.02, 5);
      glow.box(x, 0.9, z, 0.18, 0.1, 0.05);
    }
  } else {
    // Ski school, canteen and pub: a lodge flying its kind's flag.
    hut(solid, glow, -0.12, 0, 0.86, 0.8, 0.5, color);
    solid.paint(CREAM).drum(0.54, 0.06, 0.44, 0.025, 1.0, 0.025, 5);
    solid.paint(color).box(0.68, 0.86, 0.44, 0.28, 0.18, 0.02);
    height = 1.35;
  }
  return { solid: solid.build(), glow: glow.build(), height };
}

/** A ute heading along x: the body and tray are tinted per car. */
export function uteModel(): { body: THREE.BufferGeometry; load: THREE.BufferGeometry; trim: THREE.BufferGeometry } {
  const body = new Shape().paint('#ffffff').box(0, 0.06, 0, 0.56, 0.09, 0.27).taper(0.07, 0.15, 0, 0.2, 0.11, 0.24, 0.8).build();
  const load = new Shape().paint('#ffffff').box(-0.155, 0.13, 0, 0.23, 0.09, 0.24).build();
  const trim = new Shape().paint('#2b2733');
  for (const x of [-0.17, 0.17]) for (const z of [-0.13, 0.13]) trim.box(x, 0.02, z, 0.11, 0.09, 0.04);
  trim.box(0.165, 0.17, 0, 0.02, 0.06, 0.18);
  for (const z of [-0.112, 0.112]) trim.box(0.07, 0.17, z, 0.12, 0.05, 0.015);
  return { body, load, trim: trim.build() };
}
