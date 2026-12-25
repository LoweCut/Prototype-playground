import * as THREE from 'three';
import { COLS, ROWS, type City } from './cities';
import { W, noise } from './camera';

/** Cells drawn past each side of the grid, so the land fills any screen. */
const PAD = 44;
const RIM = 3; // cells sampled past the grid; beyond that everything runs straight
const DETAIL = 6; // samples per cell
const SAMPLES_ACROSS = (COLS + RIM * 2) * DETAIL;
const SAMPLES_DOWN = (ROWS + RIM * 2) * DETAIL;

export const WATER_LEVEL = -0.2;
const SEABED = -0.55;
const RANGE = 0.8; // how high the ranges stand

/** Which kind of ground a cell is. Past the edge, the edge repeats. */
export function ground(city: City, col: number, row: number): string {
  if (city.island && (col < 0 || row < 0 || col >= COLS || row >= ROWS)) return '~';
  const clamp = (v: number, max: number) => Math.min(max, Math.max(0, v));
  return city.map[clamp(row, ROWS - 1)]![clamp(col, COLS - 1)]!;
}

/**
 * How much each sample point belongs to one kind of ground, from 0 to 1.
 * Neighbouring cells are joined by thick strokes, then blurred, so a shoreline
 * drawn halfway comes out smooth and round.
 */
function sample(city: City, type: string, reach: number): Float32Array {
  const cols = COLS + RIM * 2;
  const rows = ROWS + RIM * 2;
  const w = cols * DETAIL;
  const h = rows * DETAIL;
  const is = (c: number, r: number) => ground(city, c - RIM, r - RIM) === type;
  let field = new Float32Array(w * h);

  for (let row = 0; row < rows; row++) {
    for (let col = 0; col < cols; col++) {
      if (!is(col, row)) continue;
      const near = [[1, 0], [0, 1], [1, 1], [-1, 1]].filter(([c, r]) => is(col + c!, row + r!));
      const solid = near.length >= 3 && is(col + 1, row) && is(col, row + 1) && is(col + 1, row + 1);
      const cx = (col + 0.5) * DETAIL - 0.5;
      const cy = (row + 0.5) * DETAIL - 0.5;
      const span = Math.ceil(1.5 * DETAIL);
      for (let y = Math.max(0, Math.floor(cy) - DETAIL); y <= Math.min(h - 1, cy + span); y++) {
        for (let x = Math.max(0, Math.floor(cx) - span); x <= Math.min(w - 1, cx + span); x++) {
          const dx = (x - cx) / DETAIL;
          const dy = (y - cy) / DETAIL;
          const hit =
            (solid && dx >= 0 && dx <= 1 && dy >= 0 && dy <= 1) ||
            Math.hypot(dx, dy) <= reach ||
            near.some(([c, r]) => {
              const t = Math.min(1, Math.max(0, (dx * c! + dy * r!) / (c! * c! + r! * r!)));
              // A diagonal beside a full corner only softens it, so headlands keep their tips.
              const spare = c !== 0 && r !== 0 && (is(col + c!, row) || is(col, row + r!));
              return Math.hypot(dx - c! * t, dy - r! * t) <= (spare ? 0.28 : reach);
            });
          if (hit) field[y * w + x] = 1;
        }
      }
    }
  }

  // Three passes of a small box blur, each way, come close to a Gaussian.
  for (let pass = 0; pass < 6; pass++) {
    const next = new Float32Array(w * h);
    const across = pass % 2 === 0;
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        let sum = 0;
        for (let i = -2; i <= 2; i++) {
          const sx = across ? Math.min(w - 1, Math.max(0, x + i)) : x;
          const sy = across ? y : Math.min(h - 1, Math.max(0, y + i));
          sum += field[sy * w + sx]!;
        }
        next[y * w + x] = sum / 5;
      }
    }
    field = next;
  }
  return field;
}

const smooth = (from: number, to: number, value: number) => {
  const t = Math.min(1, Math.max(0, (value - from) / (to - from)));
  return t * t * (3 - 2 * t);
};

/** Sample columns or rows to make vertices from, with a far one each side to run to the horizon. */
function steps(samples: number, cells: number): { index: number; at: number }[] {
  const list = [];
  const first = DETAIL / 2;
  const last = samples - 1 - DETAIL / 2;
  for (let index = first; index <= last; index++) list.push({ index, at: ((index + 0.5) / DETAIL - RIM) * W });
  return [{ index: first, at: -PAD * W }, ...list, { index: last, at: (cells + PAD) * W }];
}

function grid(points: number[], across: number, down: number): THREE.BufferGeometry {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
  const index: number[] = [];
  for (let row = 0; row < down - 1; row++) {
    for (let col = 0; col < across - 1; col++) {
      const a = row * across + col;
      index.push(a, a + across, a + 1, a + 1, a + across, a + across + 1);
    }
  }
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  return geometry;
}

/** The land as one sheet that dips under the water and rises into ranges, and a sheet of fog for its rivers. */
export function sculpt(city: City): { land: THREE.BufferGeometry; fog: THREE.BufferGeometry } {
  const { colors } = city;
  const water = sample(city, '~', 0.47);
  const bush = sample(city, '^', 0.6);
  const rock = colors.rock ? sample(city, '#', 0.5) : null;
  const shade = (hex: string) => new THREE.Color(hex);
  const [land, land2, scrub, sand, shallow, deep] = [colors.land, colors.land2, colors.bush, colors.sand, colors.shallow, colors.water].map(shade) as [
    THREE.Color, THREE.Color, THREE.Color, THREE.Color, THREE.Color, THREE.Color,
  ];
  const stone = shade(colors.rock ?? '#888888');
  const xs = steps(SAMPLES_ACROSS, COLS);
  const zs = steps(SAMPLES_DOWN, ROWS);
  const points: number[] = [];
  const mist: number[] = [];
  const tints: number[] = [];
  const thickness: number[] = [];
  const color = new THREE.Color();
  for (const z of zs) {
    for (const x of xs) {
      const at = z.index * SAMPLES_ACROSS + x.index;
      const wet = water[at]!;
      const high = rock ? smooth(0.3, 0.72, rock[at]!) : 0;
      const patch = Math.sin(x.at * 0.31 + Math.sin(z.at * 0.23) * 2) + Math.sin(z.at * 0.37 + x.at * 0.11);
      const rough = high * (Math.sin(x.at * 1.7) * 0.1 + Math.sin(x.at * 0.6 + z.at) * 0.12);
      points.push(x.at, smooth(0.34, 0.72, wet) * SEABED + high * RANGE + rough, z.at);
      color.copy(land).lerp(land2, smooth(0.1, 0.5, patch)).lerp(scrub, smooth(0.38, 0.62, bush[at]!));
      color.lerp(sand, smooth(0.2, 0.36, wet)).lerp(shallow, smooth(0.5, 0.62, wet)).lerp(deep, smooth(0.66, 0.98, wet));
      if (high > 0.05) {
        color.lerp(stone, smooth(0.05, 0.3, high));
        // Worn layers running along the range.
        color.multiplyScalar(1 + 0.2 * Math.sin(z.at * 5.2 + Math.sin(x.at * 0.5) * 0.9) * high);
      }
      tints.push(color.r, color.g, color.b);
      mist.push(x.at, 0.7, z.at);
      thickness.push(1, 1, 1, smooth(0, 0.4, wet) * 0.6);
    }
  }
  const sheet = grid(points, xs.length, zs.length);
  sheet.setAttribute('color', new THREE.Float32BufferAttribute(tints, 3));
  const fog = grid(mist, xs.length, zs.length);
  fog.setAttribute('color', new THREE.Float32BufferAttribute(thickness, 4));
  return { land: sheet, fog };
}

export interface Tree {
  /** The cell it stands on, or null past the edge of the grid. */
  cell: number | null;
  matrix: THREE.Matrix4;
}

/** Trees over every bush cell, thinner past the edge of the grid. */
export function plant(city: City): Tree[] {
  const trees: Tree[] = [];
  const past = 18;
  const turn = new THREE.Quaternion();
  const up = new THREE.Vector3(0, 1, 0);
  for (let row = -past; row < ROWS + past; row++) {
    for (let col = -past; col < COLS + past; col++) {
      if (ground(city, col, row) !== '^') continue;
      const inside = col >= 0 && row >= 0 && col < COLS && row < ROWS;
      const seed = (row + past) * 97 + col + past;
      for (let i = 0; i < (inside ? 5 : 2); i++) {
        const size = 0.7 + noise(seed + i * 5) * 0.6;
        trees.push({
          cell: inside ? row * COLS + col : null,
          matrix: new THREE.Matrix4().compose(
            new THREE.Vector3((col + 0.1 + noise(seed + i * 7) * 0.8) * W, 0, (row + 0.1 + noise(seed + i * 13) * 0.8) * W),
            turn.setFromAxisAngle(up, noise(seed + i) * 6.3),
            new THREE.Vector3(size, size * (0.85 + noise(seed + i * 3) * 0.4), size),
          ),
        });
      }
    }
  }
  return trees;
}
