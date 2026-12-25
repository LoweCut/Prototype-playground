/**
 * Return Address: a drowned sorting office. Six towers of parcels and pigeonholes to hide behind, the
 * airmail fence at the edge of the chart, and the colossal furniture of the post half sunk beyond it.
 * Also what the ride home is doing, which the camera and the boat follow.
 */
import * as THREE from 'three';
import type { GameView, World } from '../../types';
import { CREAM, hash, lights, NAVY } from '../kit';
import { waterHeight } from '../waves';
import { Copies } from './copies';
import { BLINK, Geo } from './geo';

const TAU = Math.PI * 2;
const smooth = THREE.MathUtils.smoothstep;
/** The towers are drawn this much shorter than they're built: enough to hide a boat, not enough to hide the boss. */
const SQUAT = 0.82;

/** Bearings, in radians from +Z: where the clock-moon hangs and where the sun comes up. */
export const CLOCK_AT = -0.2, SUN_AT = 0.36;

/** The way home, after the Lift is taken in the last arena. `t` seconds in, `lift` metres risen, `pull` 0-1 drawn into the middle. */
export const ride = { t: 0, lift: 0, pull: 0, x: 0, z: 0 };
export function stepRide(view: GameView, dt: number): void {
  const going = view.outcome === 'won' && view.world.stage === 'return';
  ride.t = going ? ride.t + dt : 0;
  ride.lift = 13 * smooth(ride.t, 0.5, 6);
  ride.pull = smooth(ride.t, 0, 3);
  const lift = view.pois.find((p) => p.kind === 'ring');
  ride.x = lift?.x ?? 0; ride.z = lift?.z ?? 0;
}

const WOOD = '#8a5a38', WOOD_DARK = '#4a2a26', PAPER = '#c99a63', PAPER_PALE = '#e3c592', PAPER_DARK = '#9c6e48', STRING = CREAM, WAX = '#ac0029', LAMP = '#ffd27a';

/** A parcel tied with string, sitting on the frame. */
function packet(g: Geo, w: number, h: number, d: number, seed: number): void {
  g.ink([PAPER, PAPER_PALE, PAPER_DARK][Math.floor(hash(seed, 1) * 3)]!).box(w, h, d);
  g.ink(STRING).box(w * 0.07, h + 0.04, d + 0.06).box(w + 0.06, h + 0.03, d * 0.07);
  // An address label and its stamp on two faces.
  for (const s of [1, -1]) {
    g.ink(CREAM).at(-w * 0.22 * s, h * 0.22, (d / 2 + 0.05) * s, 0, () => g.box(w * 0.3, h * 0.36, 0.03));
    g.ink(hash(seed, 2) < 0.5 ? WAX : '#008583').at(w * 0.26 * s, h * 0.46, (d / 2 + 0.05) * s, 0, () => g.box(h * 0.24, h * 0.3, 0.04));
  }
}
/** Parcels piled to the height of a house. Fills a circle of 3.2 m. */
function parcels(g: Geo): void {
  // [width, height, depth, x, z, yaw] from the water up
  const pile = [[5.5, 2.5, 4.6, 0, 0, 0.1], [4.6, 2.2, 5, 0.2, -0.1, 0.75], [4.9, 1.7, 4, -0.2, 0.2, -0.2], [3.7, 2.1, 3.8, 0.25, 0, 0.5], [3.9, 1.3, 3.1, -0.3, -0.2, -0.45], [2.4, 1.7, 2.5, 0.2, 0.2, 0.2]] as const;
  let y = -0.7;
  pile.forEach(([w, h, d, x, z, yaw], i) => { g.at(x, y, z, yaw, () => packet(g, w, h, d, i + 3)); y += h; });
  // A lamp left burning on the top one.
  g.ink(WOOD_DARK).at(0.5, y, 0.4, 0, () => g.box(0.14, 0.8, 0.14)).ink(LAMP, 0, 1).at(0.5, y + 0.8, 0.4, 0.6, () => g.box(0.55, 0.6, 0.55)).ink(WOOD_DARK).at(0.5, y + 1.4, 0.4, 0.6, () => g.box(0.75, 0.14, 0.75));
  g.ink(CREAM).at(2.7, 0.9, 1.6, 1.1, () => g.quad([-0.8, 0, 0], [0.8, 0, 0], [0.7, 1.1, -0.5], [-0.9, 1.1, -0.5]));
}
/** One face of sorting shelves: `cols` by `rows` holes, facing +Z, standing on the frame, mostly stuffed with post. */
function shelves(g: Geo, cols: number, rows: number, w: number, h: number, seed: number, deep = 0.5): void {
  const W = cols * w, H = rows * h, rim = Math.min(w, h) * 0.12;
  g.ink('#2a1420').quad([-W / 2, 0, 0], [W / 2, 0, 0], [W / 2, H, 0], [-W / 2, H, 0]);
  g.ink(WOOD);
  for (let i = 0; i <= cols; i++) g.at(-W / 2 + i * w, 0, deep / 2, 0, () => g.box(rim, H, deep));
  g.ink('#a0704a');
  for (let j = 0; j <= rows; j++) g.at(0, j * h - rim / 2, deep / 2, 0, () => g.box(W + rim, rim, deep + 0.04));
  for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) {
    const s = seed + i * 7 + j * 13, pick = hash(s, 1);
    if (pick < 0.2) continue;
    const x = -W / 2 + (i + 0.5) * w, y = j * h + rim / 2;
    if (pick > 0.88) { g.at(x, y, deep * 0.45, 0, () => packet(g, w * 0.66, h * 0.5, deep * 0.9, s)); continue; }
    // A sheaf of letters, leaning.
    for (let k = 0; k < 1 + Math.floor(hash(s, 2) * 3); k++) {
      const lw = w * (0.55 + hash(s, k + 3) * 0.2), lh = h * (0.34 + hash(s, k + 6) * 0.3), lean = (hash(s, k + 9) - 0.5) * w * 0.3, z = deep * (0.3 + k * 0.22), ox = x + (hash(s, k + 12) - 0.5) * w * 0.12;
      g.ink(hash(s, k + 4) < 0.25 ? PAPER_PALE : CREAM).quad([ox - lw / 2, y, z], [ox + lw / 2, y, z], [ox + lw / 2 + lean, y + lh, z + 0.12], [ox - lw / 2 + lean, y + lh, z + 0.12]);
      if (hash(s, k + 15) < 0.3) g.ink(WAX).at(ox + lean * 0.5, y + lh * 0.4, z + 0.1, 0, () => g.box(rim * 1.6, rim * 1.6, 0.03));
    }
  }
}
/** A tower of pigeonholes, shelves on all four sides. */
function tower(g: Geo): void {
  g.ink(WOOD_DARK).at(0, -0.8, 0, 0, () => g.box(5.3, 1.6, 5.3));
  g.ink(WOOD_DARK).at(0, 0.8, 0, 0, () => g.box(4.2, 8.6, 4.2));
  for (let q = 0; q < 4; q++) g.at(0, 0.8, 0, (q * TAU) / 4, () => g.at(0, 0, 2.16, 0, () => shelves(g, 3, 6, 1.5, 1.43, q * 31 + 5)));
  g.ink(WOOD_DARK);
  for (const x of [-2.4, 2.4]) for (const z of [-2.4, 2.4]) g.at(x, -0.5, z, 0, () => g.box(0.55, 10.2, 0.55));
  g.ink('#a0704a').at(0, 9.35, 0, 0, () => g.box(5.7, 0.45, 5.7));
  g.at(-0.8, 9.8, 0.4, 0.4, () => packet(g, 2.4, 1.2, 1.8, 40)).at(1.3, 9.8, -0.9, -0.3, () => packet(g, 1.6, 0.9, 1.5, 41));
  g.ink(WOOD_DARK).at(1.4, 9.8, 1.4, 0, () => g.box(0.16, 1.3, 0.16)).ink(LAMP, 0, 1).at(1.4, 11.1, 1.4, 0, () => g.lathe([[0.2, 0], [0.45, 0.35], [0.28, 0.75], [0, 0.95]], 6));
}
/** Beyond the fence: a wall of pigeonholes the size of a tenement, a chunk of its top missing. */
function wall(g: Geo): void {
  g.ink(WOOD_DARK).at(0, -3, -1, 0, () => g.box(22, 6, 3));
  const tall = [5, 6, 7, 6, 4, 3];
  tall.forEach((rows, i) => g.at(-8.75 + i * 3.5, 2.6, 0, 0, () => {
    g.ink(WOOD_DARK).at(0, 0, -0.8, 0, () => g.box(3.5, rows * 2.7, 1.4));
    shelves(g, 1, rows, 3.4, 2.7, i * 17 + 3, 1);
  }));
  g.at(-5, 2.6 + 18.9, -0.6, 0.3, () => packet(g, 4, 2.4, 2.4, 61)).at(5.5, 2.6 + 10.8, -0.6, -0.4, () => packet(g, 3, 2, 2, 62));
  g.ink(LAMP, 0, 1).at(-1.8, 21.8, -0.4, 0, () => g.box(0.9, 1, 0.9));
}
/** A pillar box, very large, swallowed to the knees. */
function postbox(g: Geo): void {
  g.ink('#8f1430').lathe([[3.6, -3], [3.6, 11]], 10, 0, 1, false);
  g.ink(NAVY).lathe([[3.75, 0.6], [3.75, 2]], 10, 0, 1, false);
  g.ink('#ac0029').lathe([[4.25, 10.6], [4.25, 11.7], [3.5, 12.6], [1.9, 13.4], [0, 13.7]], 10);
  g.ink(NAVY).at(0, 8.4, 3.4, 0, () => g.box(3.4, 0.7, 0.5)).ink('#ac0029').at(0, 9.1, 3.55, 0, () => g.box(4, 0.35, 0.7));
  g.ink(CREAM).at(0, 4.6, 3.45, 0, () => g.box(2.8, 2.4, 0.35)).ink(NAVY).at(0, 5.4, 3.66, 0, () => g.text('14', 1.1));
  g.ink(CREAM).at(0.6, 8.6, 3.7, 0, () => g.quad([-0.9, -1, 0.3], [0.7, -1.2, 0.3], [0.9, 0, 0], [-0.7, 0.2, 0]));
}
/** A street lamp that has stopped caring which way is up. */
function lamppost(g: Geo): void {
  g.ink('#2c1c34').tube([[0, -2, 0], [0.2, 5, 0], [0.9, 10, 0], [2.4, 12.4, 0], [4.2, 12, 0]], 0.45, 0.2, 6);
  g.ink('#2c1c34').lathe([[0.9, -1], [0.6, 1.4]], 7);
  g.ink(LAMP, 0, 1).at(4.2, 10.3, 0, 0, () => g.lathe([[0.3, 0], [0.85, 1.1], [0.55, 1.4]], 6));
  g.ink('#2c1c34').at(4.2, 11.7, 0, 0, () => g.lathe([[1, 0], [0, 0.55]], 6));
}
/** The fence: a tied sack riding low, with a lamp on a stick. */
function marker(g: Geo): void {
  g.ink(PAPER_DARK).lathe([[0.55, -0.6], [0.85, 0], [0.6, 0.6], [0.2, 0.85], [0.38, 1.1]], 7, 0.18, 3);
  g.ink(WAX).lathe([[0.26, 0.78], [0.26, 0.93]], 7, 0, 1, false);
  g.ink(WOOD_DARK).at(0, 0.9, 0, 0, () => g.box(0.1, 1.1, 0.1)).ink(LAMP, BLINK, 1).at(0, 2, 0, 0, () => g.box(0.34, 0.38, 0.34));
}

/** [bearing in degrees, distance, what, size, lean]. Gaps are left for the sunrise and under the clock. */
const RIM: readonly (readonly [number, number, 'wall' | 'postbox' | 'lamppost', number, number])[] = [
  [52, 90, 'wall', 1, 0.1], [70, 80, 'lamppost', 1.1, 0.25], [86, 96, 'postbox', 1.2, -0.12], [110, 88, 'wall', 1.15, -0.08], [128, 76, 'lamppost', 0.9, -0.3], [145, 93, 'wall', 0.85, 0.14],
  [168, 100, 'postbox', 1, 0.2], [188, 104, 'wall', 0.8, -0.1], [208, 82, 'lamppost', 1, 0.18], [226, 92, 'wall', 1.1, 0.07], [246, 80, 'postbox', 0.9, -0.25], [262, 98, 'wall', 1.25, -0.12],
  [285, 78, 'lamppost', 1.25, -0.2], [303, 90, 'wall', 0.95, 0.12], [320, 84, 'postbox', 1.3, 0.1], [334, 112, 'wall', 0.7, -0.05], [358, 76, 'lamppost', 0.75, 0.35], [40, 74, 'lamppost', 0.8, -0.22],
];
const MARKERS = 40;

export class Arena {
  readonly group = new THREE.Group();
  private kinds: Record<'parcels' | 'tower' | 'wall' | 'postbox' | 'lamppost' | 'marker', Copies>;
  /** How solid each tower and rim piece is drawn: they thin out rather than hide the boat. */
  private solid = new Float32Array(32).fill(1);

  constructor(material: THREE.Material) {
    const make = (draw: (g: Geo) => void, max: number) => { const g = new Geo(); draw(g); const c = new Copies(g.build(), material, max); this.group.add(c.mesh); return c; };
    this.kinds = { parcels: make(parcels, 3), tower: make(tower, 3), wall: make(wall, 8), postbox: make(postbox, 4), lamppost: make(lamppost, 7), marker: make(marker, MARKERS) };
  }

  /** 1, unless this thing stands between the camera and the boat, or the camera is in it. */
  private clear(i: number, x: number, z: number, r: number, height: number, view: GameView, camera: THREE.Vector3, k: number): number {
    const bx = view.boat.x - camera.x, bz = view.boat.z - camera.z, u = THREE.MathUtils.clamp(((x - camera.x) * bx + (z - camera.z) * bz) / (bx * bx + bz * bz || 1), 0, 1);
    const between = u < 0.97 && Math.hypot(camera.x + bx * u - x, camera.z + bz * u - z) < r + 0.8 && camera.y * (1 - u) < height;
    // While it's putting on a show (coming up, breaking, dying), nothing stands in front of it either.
    const show = view.enemies.find((e) => e.kind === 'sender' && (e.state === 'arrive' || e.state === 'dying' || (e.state === 'recover' && e.move === 9)));
    let hides = false;
    if (show) {
      const sx = show.x - camera.x, sz = show.z - camera.z, v = ((x - camera.x) * sx + (z - camera.z) * sz) / (sx * sx + sz * sz || 1);
      hides = v > 0 && v < 0.9 && Math.hypot(camera.x + sx * v - x, camera.z + sz * v - z) < r + 2;
    }
    const inside = camera.y < height + 3 && Math.hypot(camera.x - x, camera.z - z) < r + 6;
    this.solid[i] = THREE.MathUtils.lerp(this.solid[i]!, inside ? 0.12 : between || hides ? 0.34 : 1, k);
    return this.solid[i]!;
  }

  update(world: World, view: GameView, dt: number, time: number, camera: THREE.Camera): void {
    const eye = camera.position, k = 1 - Math.exp(-dt / 0.15), K = this.kinds;
    for (const c of Object.values(K)) c.begin();
    world.rocks.forEach((c, i) => {
      // Turned so a face looks roughly at the middle; the piles and the towers take turns.
      const yaw = Math.atan2(-c.x, -c.z) + (hash(world.seed, i) - 0.5) * 0.7, s = c.r / 3.2;
      (i % 2 ? K.tower : K.parcels).add(c.x, 0, c.z, yaw, 0, 0, s, s * SQUAT, s, this.clear(i, c.x, c.z, c.r, 10.5 * SQUAT, view, eye, k));
    });
    let lamps = 3;
    const near = [...world.rocks].sort((a, b) => Math.hypot(a.x - view.boat.x, a.z - view.boat.z) - Math.hypot(b.x - view.boat.x, b.z - view.boat.z));
    for (const c of near) if (lamps-- > 0) lights.add(c.x, c.z, 7.5, view.dark * 0.6);
    RIM.forEach(([deg, d, what, size, lean], i) => {
      const a = (deg / 180) * Math.PI, x = Math.sin(a) * d, z = Math.cos(a) * d;
      const [half, tall] = what === 'wall' ? [11, 20] : what === 'postbox' ? [4.5, 14] : [2, 13];
      // A slow breathing sway: they're afloat, or nearly.
      K[what].add(x, Math.sin(time * 0.35 + i * 2) * 0.25 - Math.abs(lean) * 3, z, a + Math.PI + (hash(3, i) - 0.5) * 0.5, lean * 0.4, lean, size, size, size, this.clear(8 + i, x, z, half * size, tall * size, view, eye, k));
    });
    for (let i = 0; i < MARKERS; i++) {
      const a = (i / MARKERS) * TAU, x = Math.sin(a) * (world.radius + 1.2), z = Math.cos(a) * (world.radius + 1.2);
      if (Math.hypot(x - eye.x, z - eye.z) < 7) continue;
      K.marker.add(x, waterHeight(x, z, time), z, a + i, Math.sin(time * 1.3 + i) * 0.1, Math.cos(time * 1.1 + i * 2) * 0.12, 1, 1, 1);
    }
    for (const c of Object.values(K)) c.end();
  }

  dispose(): void {
    for (const c of Object.values(this.kinds)) { c.mesh.geometry.dispose(); c.mesh.dispose(); }
    this.group.removeFromParent();
  }
}
