import { COLS, ROWS } from './cities';
import { cellAt, type Bounds } from './sim';

/** Map units per cell. The camera turns units into pixels. */
export const W = 1.7;

/** The map is seen from the south-east, turned an eighth of a circle. */
export const TURN = Math.SQRT1_2;
/** How steeply the camera looks down: true isometric, or steeper on tall screens, where there's height to spare. */
export const ISOMETRIC = Math.atan(Math.SQRT1_2);
export const STEEP = 0.86;
/** Room kept above the furthest corner for what stands there. */
export const HEADROOM = 2.2;

export interface Point {
  x: number;
  y: number;
}

export interface Camera {
  /** Pixels per map unit, and where the map's top corner is on screen. */
  scale: number;
  x: number;
  y: number;
  pitch: number;
}

export interface View {
  width: number;
  height: number;
  ratio: number;
  camera: Camera;
  /** The open part of the map as drawn, easing towards the game's. */
  bounds: Bounds;
  /** Cell under the pointer or keyboard cursor. */
  cursor: number | null;
  drawing: boolean;
  /** Seconds since the game was opened, for small animations. */
  clock: number;
  reduced: boolean;
  puffs: { cell: number; good: boolean; age: number; /** A building that's just opened. */ opening?: boolean }[];
}

/** Where a map point, `up` units off the ground, lands on screen. */
export function project({ scale, x, y, pitch }: Camera, point: Point, up = 0): Point {
  return {
    x: x + (point.x - point.y) * TURN * scale,
    y: y + ((point.x + point.y) * TURN * Math.sin(pitch) - up * Math.cos(pitch)) * scale,
  };
}

/** The point on the ground under a point on screen. */
export function unproject({ scale, x, y, pitch }: Camera, point: Point): Point {
  const across = (point.x - x) / (scale * TURN);
  const down = (point.y - y) / (scale * TURN * Math.sin(pitch));
  return { x: (across + down) / 2, y: (down - across) / 2 };
}

/** The open land's edges on screen, in map units before scaling: left, right, top and bottom. */
export function extent({ left, top, right, bottom }: Bounds, pitch: number): [number, number, number, number] {
  const down = W * TURN * Math.sin(pitch);
  return [(left - bottom) * W * TURN, (right - top) * W * TURN, (left + top) * down - HEADROOM * Math.cos(pitch), (right + bottom) * down + 0.5];
}

export const cellCentre = (cell: number): Point => ({
  x: ((cell % COLS) + 0.5) * W,
  y: (Math.floor(cell / COLS) + 0.5) * W,
});

/** The cell at a map point, or null outside the grid. A `reach` ignores points further from its middle. */
export function cellFrom(x: number, y: number, reach = Infinity): number | null {
  const col = Math.floor(x / W);
  const row = Math.floor(y / W);
  if (col < 0 || col >= COLS || row < 0 || row >= ROWS) return null;
  const cell = cellAt(col, row);
  const middle = cellCentre(cell);
  return Math.hypot(middle.x - x, middle.y - y) <= reach ? cell : null;
}

export const between = (a: Point, b: Point, t: number): Point => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });

/** Repeatable noise from 0 to 1. */
export const noise = (n: number) => {
  const v = Math.sin(n * 127.1 + 11.7) * 43758.5453;
  return v - Math.floor(v);
};
