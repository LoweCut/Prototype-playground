/** Capes: one grid of cloth, hemmed differently per form, moved every frame. Own geometry each time. */
import * as THREE from 'three';
import type { CloakForm } from '../../../types';
import { mat } from '../../lofi';
import { add, ball, bodyR, box, cone, group, shade, type Pat } from '../kit';
import { brass, flat, motes, trim, type Spec } from './common';

const COLS = 10, ROWS = 6;
interface Style {
  pattern: Pat;
  /** Length factor along the hem, u in 0..1. */
  hem(u: number, col: number): number;
  /** Facet colour, or null for a hole. */
  colour(col: number, row: number, s: Spec): number | null;
  flare: number;
  extra?(anchor: THREE.Group, s: Spec): void;
}
const collarBits = (g: THREE.Group, n: number, make: (p: THREE.Group, i: number) => void, y = 0.66) => {
  for (let i = 0; i < n; i++) {
    const a = Math.PI * (0.56 + (0.88 * i) / (n - 1)), r = bodyR(y) + 0.05;
    make(group(g, [Math.cos(a) * r, y, Math.sin(a) * r], [0, -a, 0]), i);
  }
};

export const CLOAK_STYLES: Record<CloakForm, Style> = {
  envelope: {
    pattern: 'paper', flare: 0.19,
    hem: (u) => 0.82 + 0.18 * (1 - Math.abs(u * 2 - 1)),
    colour: (c, r, s) => (r === 0 || Math.abs(c - 4.5) === r - 0.5 ? s.accent : (c + r) % 7 === 0 ? shade(s.main, 0.9) : s.main),
    extra: (g, s) => collarBits(g, 3, (p, i) => {
      add(p, box(0.045, 0.12, 0.1), flat(i === 1 ? s.accent : s.main, 'paper'));
      if (i === 1) add(p, ball(0.035, 0), trim(s), [0.035, 0, 0]);
    }),
  },
  leaf: {
    pattern: 'speckle', flare: 0.22,
    hem: (_u, c) => [0.7, 0.86, 0.72, 0.93, 0.8, 1.04, 0.8, 0.93, 0.72, 0.86, 0.7][c]!,
    colour: (c, r, s) => (c === 4 || c === 5 ? (r > 1 ? s.main : s.accent) : (c + r) % 4 === 0 ? s.accent : (c * 3 + r) % 11 === 0 ? 0xd9a441 : s.main),
    extra: (g, s) => collarBits(g, 2, (p) => add(p, cone(0.035, 0.16, 4), trim(s), [0, 0.04, 0], [0, 0, 0.7])),
  },
  web: {
    pattern: 'plain', flare: 0.24,
    hem: (_u, c) => (c % 2 ? 0.8 : 1),
    colour: (c, r, s) => (r === 0 ? s.accent : c % 2 && r % 2 ? null : (c + r) % 2 ? shade(s.main, 0.82) : s.main),
    extra: (g, s) => collarBits(g, 5, (p) => add(p, ball(0.045, 0), flat(s.main))),
  },
  oilskin: {
    pattern: 'plain', flare: 0.21,
    hem: () => 0.96,
    colour: (c, r, s) => (r === ROWS - 1 || r === 0 ? s.accent : c === 0 || c === COLS - 1 ? shade(s.main, 0.8) : c % 3 === 1 ? shade(s.main, 1.12) : s.main),
    extra: (g, s) => {
      collarBits(g, 5, (p) => add(p, box(0.05, 0.14, 0.18), flat(s.main), [0.01, 0.02, 0], [0, 0, 0.35]), 0.69);
      for (const z of [-1, 1]) add(g, ball(0.035, 0), flat(brass), [0.02, 0.6, z * (bodyR(0.6) + 0.09)]);
    },
  },
  'moth-fur': {
    pattern: 'fur', flare: 0.26,
    hem: (u, c) => 0.84 + (c % 2) * 0.12 + 0.08 * Math.sin(u * Math.PI),
    colour: (c, r, s) => ((c === 2 || c === 7) && (r === 2 || r === 3) ? s.accent : r >= ROWS - 1 ? s.accent : (c + r) % 3 === 0 ? shade(s.main, 1.15) : s.main),
    extra: (g, s) => collarBits(g, 7, (p, i) => add(p, ball(0.09 + (i % 2) * 0.02, 0), flat(shade(s.main, 1.2), 'fur'), [0, 0.01, 0], [i, i * 2, 0])),
  },
};

export interface Cloak {
  group: THREE.Group;
  /** `swing` pushes the hem back, `side` sideways, `flutter` ripples it. */
  update(time: number, swing: number, side: number, flutter: number): void;
  dispose(): void;
}
/** Worn: wraps the back half of Blot. `flatW` set: hangs flat in the y/z plane instead (icons). */
export function buildCloak(form: CloakForm, s: Spec, pad = 0, flatW?: number): Cloak {
  const st = CLOAK_STYLES[form];
  const grid: number[] = [], colors: number[] = [], uvs: number[] = [], c = new THREE.Color();
  for (let j = 0; j < ROWS; j++) for (let i = 0; i < COLS; i++) {
    const hex = st.colour(i, j, s);
    if (hex === null) continue;
    c.setHex(hex);
    for (const [a, b] of [[i, j], [i, j + 1], [i + 1, j], [i + 1, j], [i, j + 1], [i + 1, j + 1]] as const) {
      grid.push(a, b); colors.push(c.r, c.g, c.b); uvs.push(a / 3, b / 4);
    }
  }
  const geometry = new THREE.BufferGeometry();
  const position = new THREE.BufferAttribute(new Float32Array((grid.length / 2) * 3), 3);
  geometry.setAttribute('position', position);
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  const g = group();
  const cloth = new THREE.Mesh(geometry, mat(0xffffff, st.pattern, { vertexColors: true, double: true, ...(s.tier === 3 ? { glow: 0.2 } : {}) }));
  cloth.frustumCulled = false;
  g.add(cloth);
  const update: Cloak['update'] = (time, swing, side, flutter) => {
    for (let k = 0; k < grid.length / 2; k++) {
      const i = grid[k * 2]!, j = grid[k * 2 + 1]!, u = i / COLS, v = j / ROWS;
      const drop = v * st.hem(u, i);
      const ripple = Math.sin(time * 3.1 + i * 1.7 - v * 3) * flutter * v * v;
      if (flatW !== undefined) {
        const w = flatW * (0.6 + 0.4 * Math.min(1, v * 1.5));
        position.setXYZ(k, Math.sin(u * Math.PI * 3) * 0.04 * v, 0.68 - drop * 0.66, (u - 0.5) * w);
        continue;
      }
      const y = 0.68 - drop * 0.6;
      const a = Math.PI + (u - 0.5) * Math.PI * (1.1 + v * 0.16);
      // Hang from the widest point rather than tucking back in under the belly.
      const r = Math.max(bodyR(y), y < 0.4 ? 0.43 : 0) + 0.045 + pad + st.flare * v * v + Math.abs(Math.sin(u * Math.PI * 4)) * 0.03 * v;
      position.setXYZ(k, Math.cos(a) * r - (swing + ripple) * v * v, y + Math.max(0, swing) * v * v * 0.35, Math.sin(a) * r + side * v * v);
    }
    position.needsUpdate = true;
    geometry.computeVertexNormals();
  };
  update(0, 0, 0, 0);
  if (flatW === undefined) st.extra?.(g, s);
  if (s.tier >= 2 && flatW === undefined) for (const z of [-1, 1]) add(g, ball(0.04, 0), trim(s), [-0.06, 0.66, z * (bodyR(0.66) + 0.07 + pad)]);
  motes(g, s, [[-0.5, 0.8, 0.3], [-0.6, 0.3, -0.4]]);
  return { group: g, update, dispose: () => geometry.dispose() };
}
