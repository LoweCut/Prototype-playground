import { COLS, ROWS, type City, type Glyph, type Kind, type Weather } from './cities';
import { CYCLONE_REACH, DUST_REACH, STRIKE_TIME, NEIGHBOURS, cellAt, type Bounds, type Building, type Car, type Game } from './sim';

/** Map units per cell. The camera turns units into pixels. */
export const W = 1.7;
export const MAP_WIDTH = COLS * W;
export const MAP_HEIGHT = ROWS * W;

export const KIND_COLORS: Record<Kind, string> = {
  work: '#3b4a9c',
  beach: '#b85208',
  shops: '#b02a70',
  footy: '#1f6d48',
};

const INK = '#2b2733';
const ROAD = '#4a4553';
const FREEWAY = '#2c2a38';
const LINE = '#f7e7bd';
const WARN = '#c3261b';

/** Patience ring colours. The ring also shortens, so colour isn't the only cue. */
const moodColor = (patience: number) => (patience > 60 ? '#2e8b57' : patience > 30 ? '#d98a00' : WARN);

export interface Camera {
  /** Pixels per map unit, and where the map's top left corner is. */
  scale: number;
  x: number;
  y: number;
}

interface Point {
  x: number;
  y: number;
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
  puffs: { cell: number; good: boolean; age: number }[];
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

type Ctx = CanvasRenderingContext2D;

/** A rounded square around a cell's middle. */
function plate(ctx: Ctx, { x, y }: Point, half: number): void {
  ctx.roundRect(x - half, y - half, half * 2, half * 2, half * 0.42);
}

/** Repeatable noise from 0 to 1. */
const noise = (n: number) => {
  const v = Math.sin(n * 127.1 + 11.7) * 43758.5453;
  return v - Math.floor(v);
};

/** Cells drawn past each side of the grid, so the map fills any screen. */
const PAD_X = 34;
const PAD_Y = 16;
const RIM = 3; // cells traced past the grid; beyond that outlines run straight
const DETAIL = 6; // samples per cell

/** Which kind of ground a cell is. Past the edge, the edge repeats. */
function ground(city: City, col: number, row: number): string {
  if (city.island && (col < 0 || row < 0 || col >= COLS || row >= ROWS)) return '~';
  const clamp = (v: number, max: number) => Math.min(max, Math.max(0, v));
  return city.map[clamp(row, ROWS - 1)]![clamp(col, COLS - 1)]!;
}

/**
 * The smooth outline of all cells of one type. Neighbouring cells are joined
 * by thick strokes, sampled onto a fine grid and blurred to round the corners,
 * then traced along the halfway line.
 */
function outline(city: City, type: string, reach: number): Path2D {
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

  // Marching squares. The border counts as outside, which closes every shape.
  const at = (x: number, y: number) => (x <= 0 || y <= 0 || x >= w - 1 || y >= h - 1 ? 0 : field[y * w + x]!);
  // Points on the border are pushed out past any screen.
  const unit = (v: number, size: number, cells: number, pad: number) => {
    if (v <= 1) return -pad * W;
    if (v >= size - 2) return (cells + pad) * W;
    return ((v + 0.5) / DETAIL - RIM) * W;
  };
  /** Traced edges by the grid edge they start on, as [end edge, x, y]. */
  const edges = new Map<number, [number, number, number]>();
  for (let y = 0; y < h - 1; y++) {
    for (let x = 0; x < w - 1; x++) {
      const v = [at(x, y), at(x + 1, y), at(x + 1, y + 1), at(x, y + 1)] as const;
      const inside = v.map((value) => value >= 0.5);
      if (inside.every((i) => i === inside[0])) continue;
      const cut = (a: number, b: number) => (0.5 - v[a]!) / (v[b]! - v[a]!);
      const side = (i: number): [number, number, number] => {
        if (i === 0) return [(y * w + x) * 2, x + cut(0, 1), y];
        if (i === 1) return [(y * w + x + 1) * 2 + 1, x + 1, y + cut(1, 2)];
        if (i === 2) return [((y + 1) * w + x) * 2, x + cut(3, 2), y + 1];
        return [(y * w + x) * 2 + 1, x, y + cut(0, 3)];
      };
      // Walk with the inside on the right: leave where in turns to out, clockwise.
      for (let i = 0; i < 4; i++) {
        if (inside[i] || !inside[(i + 1) % 4]) continue;
        let j = (i + 1) % 4;
        while (inside[(j + 1) % 4]) j = (j + 1) % 4;
        const [from, fx, fy] = side(i);
        edges.set(from, [side(j)[0], fx, fy]);
      }
    }
  }
  const path = new Path2D();
  while (edges.size > 0) {
    let [key] = edges.keys();
    const points: Point[] = [];
    for (let edge = edges.get(key!); edge; edge = edges.get(key!)) {
      edges.delete(key!);
      points.push({ x: unit(edge[1], w, COLS, PAD_X), y: unit(edge[2], h, ROWS, PAD_Y) });
      key = edge[0];
    }
    // Curve through the middle of each edge, so no facets show up close.
    const middle = (i: number) => between(points[i]!, points[(i + 1) % points.length]!, 0.5);
    const start = middle(points.length - 1);
    path.moveTo(start.x, start.y);
    points.forEach((point, i) => {
      const end = middle(i);
      path.quadraticCurveTo(point.x, point.y, end.x, end.y);
    });
    path.closePath();
  }
  return path;
}

const outlines = new Map<string, { water: Path2D; bush: Path2D; rock: Path2D }>();
function outlinesOf(city: City): { water: Path2D; bush: Path2D; rock: Path2D } {
  let paths = outlines.get(city.id);
  if (!paths) outlines.set(city.id, (paths = { water: outline(city, '~', 0.47), bush: outline(city, '^', 0.6), rock: outline(city, '#', 0.5) }));
  return paths;
}

/** Ranges: a shadow to the south, then worn layers of stone running along them. */
function drawRock(ctx: Ctx, rock: Path2D, color: string): void {
  ctx.save();
  ctx.translate(0.1, 0.3);
  ctx.fillStyle = 'rgb(60 25 20 / 32%)';
  ctx.fill(rock);
  ctx.restore();
  ctx.fillStyle = color;
  ctx.fill(rock);
  ctx.save();
  ctx.clip(rock);
  for (let i = 0; i < (ROWS + PAD_Y * 2) * 3; i++) {
    const y = (i / 3 - PAD_Y) * W;
    ctx.strokeStyle = i % 2 === 0 ? 'rgb(255 190 140 / 30%)' : 'rgb(70 20 15 / 24%)';
    ctx.lineWidth = 0.1 + noise(i) * 0.14;
    ctx.beginPath();
    for (let x = -PAD_X * W; x <= (COLS + PAD_X) * W; x += 0.6) ctx.lineTo(x, y + Math.sin(x * 0.55 + i) * 0.16 + Math.sin(x * 0.21 + i * 2) * 0.2);
    ctx.stroke();
  }
  ctx.restore();
}

/** Land and water, running past the grid so the map fills any screen. */
export function drawTerrain(ctx: Ctx, city: City, view: Pick<View, 'width' | 'height' | 'ratio' | 'camera' | 'bounds'>): void {
  const { width, height, ratio, camera } = view;
  const { colors } = city;
  const { water, bush, rock } = outlinesOf(city);
  ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
  ctx.fillStyle = colors.land;
  ctx.fillRect(0, 0, width, height);
  ctx.translate(camera.x, camera.y);
  ctx.scale(camera.scale, camera.scale);
  ctx.lineJoin = 'round';

  // Broad, soft patches so the land isn't one flat colour.
  ctx.fillStyle = colors.land2;
  ctx.beginPath();
  for (let i = 0; i < 90; i++) {
    const x = (noise(i) * (COLS + PAD_X * 2) - PAD_X) * W;
    const y = (noise(i + 200) * (ROWS + PAD_Y * 2) - PAD_Y) * W;
    const r = 2 + noise(i + 400) * 3;
    ctx.moveTo(x + r * 1.5, y);
    ctx.ellipse(x, y, r * 1.5, r, 0, 0, 7);
  }
  ctx.fill();

  ctx.fillStyle = colors.bush;
  ctx.fill(bush);
  ctx.save();
  ctx.clip(bush);
  ctx.fillStyle = colors.tree;
  ctx.beginPath();
  const first = (at: number, pad: number) => Math.max(-pad, Math.floor(-at / camera.scale / W));
  const lastCol = Math.min(COLS + PAD_X, (width - camera.x) / camera.scale / W);
  const lastRow = Math.min(ROWS + PAD_Y, (height - camera.y) / camera.scale / W);
  for (let row = first(camera.y, PAD_Y); row < lastRow; row++) {
    for (let col = first(camera.x, PAD_X); col < lastCol; col++) {
      if (ground(city, col, row) !== '^') continue;
      const seed = row * 97 + col;
      for (let i = 0; i < 6; i++) {
        const x = (col + 0.15 + noise(seed + i * 7) * 0.7) * W;
        const y = (row + 0.15 + noise(seed + i * 13) * 0.7) * W;
        const r = 0.12 + noise(seed + i * 5) * 0.13;
        ctx.moveTo(x + r, y);
        ctx.arc(x, y, r, 0, 7);
      }
    }
  }
  ctx.fill();
  ctx.restore();

  if (colors.rock) drawRock(ctx, rock, colors.rock);

  // Sand along the shore, then water with the shallows inside it.
  ctx.strokeStyle = colors.sand;
  ctx.lineWidth = 0.42;
  ctx.stroke(water);
  ctx.save();
  ctx.clip(water);
  ctx.fillStyle = colors.water;
  ctx.fill(water);
  ctx.strokeStyle = colors.shallow;
  ctx.globalAlpha = 0.4;
  ctx.lineWidth = 1.5;
  ctx.stroke(water);
  ctx.globalAlpha = 1;
  ctx.lineWidth = 0.7;
  ctx.stroke(water);
  ctx.restore();

  // Beyond the edge of town you can't build, so it's washed out.
  ctx.fillStyle = 'rgb(255 255 255 / 34%)';
  ctx.beginPath();
  ctx.rect(-PAD_X * W, -PAD_Y * W, (COLS + PAD_X * 2) * W, (ROWS + PAD_Y * 2) * W);
  const { left, top, right, bottom } = view.bounds;
  ctx.roundRect(left * W, top * W, (right - left) * W, (bottom - top) * W, 0.8);
  ctx.fill('evenodd');
}

export function drawGame(ctx: Ctx, game: Game, terrain: HTMLCanvasElement, view: View): void {
  const { ratio, camera, width, height } = view;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.drawImage(terrain, 0, 0);
  ctx.setTransform(ratio * camera.scale, 0, 0, ratio * camera.scale, ratio * camera.x, ratio * camera.y);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  if (view.drawing) drawGrid(ctx, game);
  drawZones(ctx, game);
  drawRoads(ctx, game, view);
  for (const car of game.cars) if (car.state !== 'parked') drawCar(ctx, car, game);
  for (const building of game.buildings.values()) drawBuilding(ctx, building, game, view);

  if (view.cursor !== null) {
    ctx.strokeStyle = INK;
    ctx.lineWidth = 0.11;
    ctx.beginPath();
    plate(ctx, cellCentre(view.cursor), 0.8);
    ctx.stroke();
  }

  for (const puff of view.puffs) {
    const at = cellCentre(puff.cell);
    ctx.globalAlpha = Math.max(0, 1 - puff.age / 0.7);
    ctx.strokeStyle = puff.good ? '#ffffff' : WARN;
    ctx.lineWidth = 0.14;
    ctx.beginPath();
    ctx.arc(at.x, at.y, view.reduced ? 1.1 : 0.9 + puff.age * 1.1, 0, 7);
    ctx.stroke();
    ctx.globalAlpha = 1;
  }

  // Light: cool at dawn, gold in the arvo, blue at night.
  ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
  const wash = (color: string, alpha: number) => {
    if (alpha <= 0) return;
    ctx.fillStyle = `rgb(${color} / ${alpha.toFixed(3)})`;
    ctx.fillRect(0, 0, width, height);
  };
  const { hour } = game;
  wash('255 140 60', 0.13 * Math.max(0, 1 - Math.abs(hour - 17.5) / 2.5));
  wash('24 28 84', 0.36 * Math.min(1, Math.max(0, (hour - 18) / 3)) + 0.16 * Math.max(0, 1 - (hour - 6) / 1.5));
  if (game.weather === 'on') drawWeather(ctx, game, view, wash);

  ctx.setTransform(ratio * camera.scale, 0, 0, ratio * camera.scale, ratio * camera.x, ratio * camera.y);
  const queues: Box[] = [];
  for (const building of game.buildings.values()) {
    const box = drawQueue(ctx, building, view);
    if (box) queues.push(box);
  }
  drawNames(ctx, game, view, queues);
}

function drawGrid(ctx: Ctx, game: Game): void {
  ctx.strokeStyle = 'rgb(43 39 51 / 16%)';
  ctx.lineWidth = 0.05;
  ctx.beginPath();
  for (let cell = 0; cell < COLS * ROWS; cell++) if (!game.isWater(cell) && !game.isRock(cell)) plate(ctx, cellCentre(cell), 0.76);
  ctx.stroke();
}

function drawZones(ctx: Ctx, game: Game): void {
  ctx.strokeStyle = 'rgb(43 39 51 / 34%)';
  ctx.lineWidth = 0.07;
  ctx.setLineDash([0.16, 0.2]);
  ctx.beginPath();
  for (const cell of game.zoned) {
    if (game.inside(cell)) plate(ctx, cellCentre(cell), 0.46);
  }
  ctx.stroke();
  ctx.setLineDash([]);
}

/** Tint on roads the weather is slowing. Floodwater blue if not listed. */
const EXPOSED: Partial<Record<Weather, string>> = { wind: '#d9a441', fog: '#a9b8bf', blizzard: '#dfeaf2', lightning: '#f0c93a', dust: '#e8a55e' };

const between = (a: Point, b: Point, t: number): Point => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });

/**
 * The road on one cell, from halfway to each linked neighbour. Every pair of
 * arms gets a curve, so bends are round and junctions have splayed corners.
 */
function traceTile(ctx: Ctx, cell: number, links: number[], junction: boolean): void {
  const at = cellCentre(cell);
  const ends = links.map((link) => between(at, cellCentre(link), 0.5));
  if (ends.length !== 2 || junction) {
    for (const end of ends) {
      ctx.moveTo(end.x, end.y);
      ctx.lineTo(at.x, at.y);
    }
  }
  if (junction) return;
  for (const [i, a] of ends.entries()) {
    for (const b of ends.slice(i + 1)) {
      // Curves between arms that nearly touch would only fill the gap in.
      const facing = (a.x - at.x) * (b.x - at.x) + (a.y - at.y) * (b.y - at.y);
      if (ends.length > 2 && facing > 0.1) continue;
      ctx.moveTo(a.x, a.y);
      ctx.quadraticCurveTo(at.x, at.y, b.x, b.y);
    }
  }
}

function drawRoads(ctx: Ctx, game: Game, view: View): void {
  const cells = [...game.links].filter(([, links]) => links.size > 0).map(([cell, links]) => ({ cell, links: [...links] }));
  const isFreeway = (cell: number) => !!game.tiles.get(cell)?.freeway;
  const freeways = cells
    .filter(({ cell }) => isFreeway(cell))
    .map(({ cell, links }) => ({ cell, links: links.filter(isFreeway) }))
    .filter(({ links }) => links.length > 0);
  const bridges = cells.filter(({ cell }) => game.isWater(cell));
  const stroke = (tiles: typeof cells, width: number, color: string) => {
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.beginPath();
    for (const { cell, links } of tiles) traceTile(ctx, cell, links, game.buildings.has(cell));
    ctx.stroke();
  };
  ctx.save();
  ctx.translate(0.08, 0.22);
  stroke(bridges, 0.76, 'rgb(20 30 50 / 28%)');
  ctx.restore();
  stroke(cells, 0.8, 'rgb(255 250 235 / 80%)');
  ctx.lineCap = 'butt';
  stroke(bridges, 0.98, '#fff8e6');
  ctx.lineCap = 'round';
  stroke(cells, 0.64, ROAD);
  stroke(freeways, 0.86, '#f3b32b');
  stroke(freeways, 0.74, FREEWAY);
  // Lane markings stop short of junctions.
  ctx.setLineDash([0.15, 0.19]);
  ctx.lineCap = 'butt';
  stroke(cells.filter(({ cell, links }) => links.length < 3 && !game.buildings.has(cell)), 0.05, LINE);
  ctx.setLineDash([]);
  ctx.lineCap = 'round';

  for (const [cell, tile] of game.tiles) {
    const at = cellCentre(cell);
    if (tile.roundabout) {
      ctx.fillStyle = 'rgb(255 250 235 / 80%)';
      disc(ctx, at.x, at.y, 0.77);
      ctx.fillStyle = tile.freeway ? FREEWAY : ROAD;
      disc(ctx, at.x, at.y, 0.69);
      stroke([{ cell, links: [...game.linksOf(cell)] }], 0.6, tile.freeway ? FREEWAY : ROAD);
      ctx.fillStyle = LINE;
      disc(ctx, at.x, at.y, 0.33);
      ctx.fillStyle = '#5d8f55';
      disc(ctx, at.x, at.y, 0.27);
    } else if (tile.freeway && ![...game.linksOf(cell)].some(isFreeway)) {
      ctx.strokeStyle = '#f3b32b'; // paid for, but needs a second freeway tile
      ctx.lineWidth = 0.08;
      ctx.beginPath();
      ctx.arc(at.x, at.y, 0.4, 0, 7);
      ctx.stroke();
    }
    if (game.weather !== 'clear' && game.exposed(cell)) {
      const pulse = view.reduced ? 0.5 : 0.5 + 0.2 * Math.sin(view.clock * 5);
      ctx.globalAlpha = game.weather === 'on' ? 0.72 : pulse;
      ctx.lineCap = 'butt';
      stroke([{ cell, links: [...game.linksOf(cell)] }], 0.8, EXPOSED[game.city.weather] ?? '#5f9dbd');
      ctx.lineCap = 'round';
      ctx.globalAlpha = 1;
    }
  }
}

function disc(ctx: Ctx, x: number, y: number, r: number): void {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, 7);
  ctx.fill();
}

const LANE = 0.16; // how far left of the centre line cars keep
const HOLD_BACK = 0.3; // cars are drawn this share of a cell late, so queues stop short of junctions
const RING = 0.47; // roundabout driving radius

/** Where a car is on its curve across the map, and how much of the lane offset applies. */
function along(path: number[], s: number, game: Game): Point & { lane: number } {
  const link = Math.min(path.length - 2, Math.max(0, Math.floor(s)));
  const q = s - link;
  // Each cell is crossed from halfway in to halfway out; t is how far across.
  const i = q < 0.5 ? link : link + 1;
  const t = q < 0.5 ? q + 0.5 : q - 0.5;
  const cell = path[i]!;
  const at = cellCentre(cell);
  const before = path[i - 1];
  const after = path[i + 1];
  if (before === undefined) return { ...between(at, cellCentre(after!), t - 0.5), lane: 1 };
  if (after === undefined) return { ...between(cellCentre(before), at, t + 0.5), lane: 1 };
  const a = between(at, cellCentre(before), 0.5);
  const b = between(at, cellCentre(after), 0.5);
  if (game.tiles.get(cell)?.roundabout && before !== after) {
    // Give way, then clockwise round the island.
    const enter = Math.atan2(a.y - at.y, a.x - at.x) + 0.35;
    let sweep = Math.atan2(b.y - at.y, b.x - at.x) - 0.35 - enter;
    while (sweep <= 0) sweep += Math.PI * 2;
    const ring = (angle: number) => ({ x: at.x + Math.cos(angle) * RING, y: at.y + Math.sin(angle) * RING });
    if (t < 0.25) return { ...between(a, ring(enter), t * 4), lane: 1 - t * 4 };
    if (t > 0.75) return { ...between(ring(enter + sweep), b, t * 4 - 3), lane: t * 4 - 3 };
    return { ...ring(enter + sweep * (t - 0.25) * 2), lane: 0 };
  }
  return { ...between(between(a, at, t), between(at, b, t), t), lane: 1 };
}

/** A ute, on the left. Its colour says where it's off to; empty trays are coming home. */
function drawCar(ctx: Ctx, car: Car, game: Game): void {
  const { hour } = game;
  const s = Math.max(0, car.at + car.p - HOLD_BACK);
  const spot = along(car.path, s, game);
  const back = along(car.path, Math.max(0, s - 0.03), game);
  const front = along(car.path, s + 0.03, game);
  ctx.save();
  ctx.translate(spot.x, spot.y);
  ctx.rotate(Math.atan2(front.y - back.y, front.x - back.x));
  ctx.translate(0, -LANE * spot.lane);
  if (hour > 18.5) {
    ctx.fillStyle = 'rgb(255 236 160 / 45%)';
    ctx.beginPath();
    ctx.moveTo(0.2, 0);
    ctx.lineTo(0.75, -0.17);
    ctx.lineTo(0.75, 0.17);
    ctx.fill();
  }
  ctx.fillStyle = car.state === 'out' && car.job.age > car.job.fair ? WARN : '#fffaf0';
  ctx.beginPath();
  ctx.roundRect(-0.25, -0.125, 0.5, 0.25, 0.06);
  ctx.fill();
  ctx.fillStyle = car.state === 'out' ? KIND_COLORS[car.home.serves] : '#a59d94';
  ctx.fillRect(-0.21, -0.09, 0.23, 0.18);
  ctx.fillStyle = INK;
  ctx.fillRect(0.08, -0.09, 0.07, 0.18);
  ctx.restore();
}

/** Each kind has its own outline, so colour is never the only cue. */
export function kindShape(ctx: Ctx, kind: Kind, x: number, y: number, r: number): void {
  ctx.beginPath();
  if (kind === 'work') ctx.roundRect(x - r * 0.88, y - r * 0.88, r * 1.76, r * 1.76, r * 0.22);
  else if (kind === 'beach') ctx.arc(x, y, r, 0, 7);
  else if (kind === 'footy') ctx.ellipse(x, y, r * 1.18, r * 0.78, 0, 0, 7);
  else {
    ctx.moveTo(x, y - r * 1.15);
    ctx.lineTo(x + r * 1.15, y);
    ctx.lineTo(x, y + r * 1.15);
    ctx.lineTo(x - r * 1.15, y);
    ctx.closePath();
  }
}

/** White picture inside a place's badge. */
function glyph(ctx: Ctx, kind: Glyph, x: number, y: number, r: number): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(r, r);
  ctx.fillStyle = ctx.strokeStyle = '#fff';
  ctx.lineWidth = 0.14;
  ctx.beginPath();
  if (kind === 'work') {
    ctx.rect(-0.55, -0.1, 0.3, 0.65);
    ctx.rect(-0.16, -0.58, 0.32, 1.13);
    ctx.rect(0.25, -0.28, 0.3, 0.83);
    ctx.fill();
  } else if (kind === 'beach') {
    ctx.arc(0, -0.05, 0.32, Math.PI, 0);
    ctx.fill();
    for (const y2 of [0.2, 0.48]) {
      ctx.beginPath();
      ctx.moveTo(-0.6, y2);
      ctx.quadraticCurveTo(-0.3, y2 - 0.22, 0, y2);
      ctx.quadraticCurveTo(0.3, y2 + 0.22, 0.6, y2);
      ctx.stroke();
    }
  } else if (kind === 'shops') {
    ctx.roundRect(-0.42, -0.2, 0.84, 0.66, 0.08);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(0, -0.2, 0.22, Math.PI, 0);
    ctx.stroke();
  } else if (kind === 'flag') {
    ctx.moveTo(-0.32, 0.6);
    ctx.lineTo(-0.32, -0.55);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-0.26, -0.58);
    ctx.lineTo(0.5, -0.28);
    ctx.lineTo(-0.26, 0.06);
    ctx.fill();
  } else if (kind === 'mountain') {
    ctx.moveTo(-0.68, 0.42);
    ctx.lineTo(-0.12, -0.55);
    ctx.lineTo(0.16, -0.08);
    ctx.lineTo(0.3, -0.28);
    ctx.lineTo(0.68, 0.42);
    ctx.fill();
  } else if (kind === 'tree') {
    ctx.rect(-0.08, 0.1, 0.16, 0.5);
    ctx.fill();
    for (const [dx, dy] of [[0, -0.32], [-0.27, 0], [0.27, 0]] as const) {
      ctx.beginPath();
      ctx.arc(dx, dy, 0.3, 0, 7);
      ctx.fill();
    }
  } else if (kind === 'mug') {
    ctx.roundRect(-0.42, -0.12, 0.6, 0.56, 0.1);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(0.2, 0.12, 0.17, -Math.PI / 2, Math.PI / 2);
    for (const px of [-0.26, 0.02]) {
      ctx.moveTo(px, -0.24);
      ctx.lineTo(px, -0.5);
    }
    ctx.stroke();
  } else if (kind === 'glass') {
    ctx.moveTo(-0.34, -0.36);
    ctx.lineTo(0.34, -0.36);
    ctx.lineTo(0.24, 0.52);
    ctx.lineTo(-0.24, 0.52);
    ctx.fill();
    ctx.beginPath();
    for (const px of [-0.22, 0, 0.22]) {
      ctx.moveTo(px + 0.16, -0.42);
      ctx.arc(px, -0.42, 0.16, 0, 7);
    }
    ctx.fill();
  } else {
    for (const [px, h] of [[-0.45, 0.28], [-0.16, 0.5], [0.16, 0.5], [0.45, 0.28]] as const) {
      ctx.moveTo(px, 0.42);
      ctx.lineTo(px, -h);
    }
    ctx.stroke();
  }
  ctx.restore();
}

export function drawBadge(ctx: Ctx, kind: Kind, x: number, y: number, r: number, city?: City): void {
  ctx.fillStyle = KIND_COLORS[kind];
  kindShape(ctx, kind, x, y, r);
  ctx.fill();
  ctx.lineWidth = r * 0.14;
  ctx.strokeStyle = '#fffaf0';
  ctx.stroke();
  glyph(ctx, city?.kinds?.[kind]?.glyph ?? kind, x, y, r * (kind === 'footy' ? 0.85 : 0.95));
}

function drawBuilding(ctx: Ctx, building: Building, game: Game, view: View): void {
  const { x, y } = cellCentre(building.cell);
  if (building.kind !== 'suburb') {
    ctx.fillStyle = 'rgb(43 39 51 / 25%)';
    kindShape(ctx, building.kind, x + 0.06, y + 0.14, 0.86);
    ctx.fill();
    drawBadge(ctx, building.kind, x, y, 0.82, game.city);
    if (building.kind === game.rush) {
      const beat = view.reduced ? 0.5 : (view.clock * 0.8) % 1;
      ctx.globalAlpha = 1 - beat;
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 0.12;
      ctx.beginPath();
      ctx.arc(x, y, 0.95 + beat * 0.8, 0, 7);
      ctx.stroke();
      ctx.globalAlpha = 1;
    }
    drawPatience(ctx, building, view);
    return;
  }
  ctx.fillStyle = '#fffaf0';
  ctx.beginPath();
  plate(ctx, { x, y }, 0.76);
  ctx.fill();
  if (game.linksOf(building.cell).size === 0) {
    // Not on the network yet.
    ctx.strokeStyle = WARN;
    ctx.lineWidth = 0.1;
    ctx.setLineDash([0.25, 0.22]);
    ctx.lineDashOffset = view.reduced ? 0 : -view.clock * 0.5;
    ctx.stroke();
    ctx.setLineDash([]);
  }
  // Roofs and the badge in front say where these people go.
  const color = KIND_COLORS[building.serves];
  for (const [dx, dy, s] of [[-0.34, -0.2, 0.33], [0.34, -0.2, 0.33]] as const) {
    ctx.fillStyle = '#d9cdb8';
    ctx.fillRect(x + dx - s * 0.75, y + dy - s * 0.1, s * 1.5, s * 0.85);
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(x + dx - s, y + dy);
    ctx.lineTo(x + dx, y + dy - s * 0.95);
    ctx.lineTo(x + dx + s, y + dy);
    ctx.fill();
  }
  ctx.fillStyle = color;
  kindShape(ctx, building.serves, x, y + 0.36, 0.26);
  ctx.fill();
}

/** What's left of a place's patience. It beats while jobs are late. */
function drawPatience(ctx: Ctx, building: Building, view: View): void {
  const { x, y } = cellCentre(building.cell);
  if (building.patience < 99.5) {
    const beat = building.late > 0 && !view.reduced ? 0.04 * Math.sin(view.clock * 7) : 0;
    ctx.beginPath();
    ctx.arc(x, y, 1.04, 0, 7);
    ctx.strokeStyle = 'rgb(255 250 240 / 85%)';
    ctx.lineWidth = 0.26;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(x, y, 1.04, -Math.PI / 2, -Math.PI / 2 + (Math.PI * 2 * building.patience) / 100);
    ctx.strokeStyle = moodColor(building.patience);
    ctx.lineWidth = 0.17 + beat;
    ctx.stroke();
  }
}

/** Map units, from the middle. */
interface Box extends Point {
  w: number;
  h: number;
}
const overlap = (a: Box, b: Box) => Math.abs(a.x - b.x) * 2 < a.w + b.w && Math.abs(a.y - b.y) * 2 < a.h + b.h;

/** Slide something `w` wide sideways so the screen's edge doesn't cut it off, if it belongs on screen. */
function keepOn(view: View, x: number, w: number): number {
  const edge = (px: number) => (px - view.camera.x) / view.camera.scale;
  if (x < edge(0) || x > edge(view.width) || w > view.width / view.camera.scale) return x;
  return Math.min(Math.max(x, edge(3) + w / 2), edge(view.width - 3) - w / 2);
}

/** Below this many pixels per map unit, there's only room for the essentials. */
const ROOMY = 26;
const SMALL = 17;

/**
 * Jobs piled up at a place, in rows of five. Solid ones still need somebody;
 * outlined ones have a car on the way. Zoomed out, a long queue becomes one of
 * each with a number. Drawn above the light to stay readable.
 */
function drawQueue(ctx: Ctx, building: Building, view: View): Box | null {
  const { queue, serves } = building;
  if (queue.length === 0) return null;
  const { scale } = view.camera;
  const { x, y } = cellCentre(building.cell);
  const r = Math.max(0.2, 4 / scale);
  const step = r * 2.7;
  const bottom = y - 1.12;
  const chip = (cx: number, cy: number, taken: boolean) => {
    kindShape(ctx, serves, cx, cy, taken ? r * 0.8 : r);
    if (taken) ctx.stroke();
    else ctx.fill();
  };
  const plaque = (w: number, h: number): Box => {
    const box = { x: keepOn(view, x, w), y: bottom + r * 1.7 - h / 2, w, h };
    ctx.fillStyle = '#fffaf0';
    ctx.beginPath();
    ctx.roundRect(box.x - w / 2, box.y - h / 2, w, h, r * 1.7);
    ctx.fill();
    ctx.fillStyle = ctx.strokeStyle = KIND_COLORS[serves];
    ctx.lineWidth = r * 0.45;
    return box;
  };

  if (scale < ROOMY && queue.length > 3) {
    const taken = queue.filter((job) => job.taken).length;
    const groups = [[queue.length - taken, false], [taken, true]] as const;
    const shown = groups.filter(([count]) => count > 0);
    const cell = r * 5.4;
    const box = plaque(shown.length * cell + r, r * 3.7);
    shown.forEach(([count, isTaken], i) => {
      const left = box.x + (i - shown.length / 2) * cell;
      chip(left + r * 1.5, box.y, isTaken);
      ctx.save();
      ctx.translate(left + r * 3, box.y);
      ctx.scale(1 / scale, 1 / scale);
      ctx.font = '700 11px system-ui, sans-serif';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = INK;
      ctx.fillText(String(count), 0, 0.5);
      ctx.restore();
    });
    return box;
  }

  const rows = Math.ceil(queue.length / 5);
  const cols = Math.min(5, queue.length);
  const box = plaque((cols - 1) * step + r * 3.4, (rows - 1) * step + r * 3.4);
  const left = box.x - ((cols - 1) * step) / 2;
  [...queue]
    .sort((a, b) => Number(a.taken) - Number(b.taken))
    .forEach((job, i) => chip(left + (i % 5) * step, bottom - Math.floor(i / 5) * step, job.taken));
  return box;
}

/**
 * Names under buildings. The one pointed at always shows, then places in
 * trouble and anything new. The rest show only where they cover nothing, and
 * zoomed out that leaves homes to their colours.
 */
function drawNames(ctx: Ctx, game: Game, view: View, queues: Box[]): void {
  const { scale } = view.camera;
  const pointed = (b: Building) => b.cell === view.cursor && !view.drawing;
  const troubled = (b: Building) => b.kind !== 'suburb' && b.patience < 50;
  const rank = (b: Building) => (pointed(b) ? -200 : troubled(b) ? b.patience - 100 : game.isNew(b) ? 0 : b.kind === 'suburb' ? 200 : b.patience);
  const buildings = [...game.buildings.values()].sort((a, b) => rank(a) - rank(b));
  const plates = buildings.map((b) => ({ ...cellCentre(b.cell), w: 1.5, h: 1.5 }));
  const names: Box[] = [];
  ctx.font = '600 11px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  buildings.forEach((building, i) => {
    const { name, patience, kind, cell } = building;
    const matters = pointed(building) || troubled(building) || game.isNew(building);
    if (!matters && (scale < SMALL || (scale < ROOMY && kind === 'suburb'))) return;
    const text = kind !== 'suburb' && patience < 99.5 ? `${name} ${Math.ceil(patience)}%` : name;
    const at = cellCentre(cell);
    const box = { x: at.x, y: at.y + 1.02, w: (ctx.measureText(text).width + 10) / scale, h: 16 / scale };
    box.x = keepOn(view, box.x, box.w);
    if (names.some((other) => overlap(box, other))) return;
    if (!matters && (queues.some((q) => overlap(box, q)) || plates.some((p, j) => j !== i && overlap(box, p)))) return;
    names.push(box);
    ctx.save();
    ctx.translate(box.x, box.y);
    ctx.scale(1 / scale, 1 / scale);
    const w = box.w * scale;
    ctx.fillStyle = 'rgb(255 250 240 / 92%)';
    ctx.beginPath();
    ctx.roundRect(-w / 2, -8, w, 16, 8);
    ctx.fill();
    ctx.fillStyle = INK;
    ctx.fillText(text, 0, 0.5);
    ctx.restore();
  });
}

function drawWeather(ctx: Ctx, game: Game, view: View, wash: (color: string, alpha: number) => void): void {
  if (game.rush) return wash(game.rush === 'work' ? '70 80 170' : '255 190 40', game.rush === 'work' ? 0.07 : 0.14);
  if (game.city.weather === 'wind') return drawWind(ctx, view, -1);
  if (game.soothed) return drawWind(ctx, view, 1);
  if (game.city.weather === 'fog') return drawFog(ctx, game.city, view);
  if (game.city.weather === 'blizzard') return drawSnow(ctx, view, wash);
  if (game.city.weather === 'cyclone') return drawCyclone(ctx, game, view);
  if (game.dust !== null) return drawDust(ctx, game.dust, view);
  wash('40 55 80', 0.2);
  ctx.strokeStyle = 'rgb(235 244 255 / 45%)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  const count = Math.round((view.width * view.height) / 7000);
  const t = view.reduced ? 0 : view.clock;
  for (let i = 0; i < count; i++) {
    const x = noise(i) * (view.width + 60);
    const y = ((noise(i + 500) + t * (1.1 + noise(i + 900) * 0.5)) % 1) * (view.height + 40) - 20;
    ctx.moveTo(x, y);
    ctx.lineTo(x - 4, y + 13);
  }
  ctx.stroke();
  if (game.city.weather === 'lightning') drawBolts(ctx, game, view);
}

/** A bolt onto each road just struck. It fades once and never flashes. */
function drawBolts(ctx: Ctx, game: Game, view: View): void {
  const { camera, ratio } = view;
  ctx.setTransform(ratio * camera.scale, 0, 0, ratio * camera.scale, ratio * camera.x, ratio * camera.y);
  ctx.lineJoin = 'round';
  for (const [cell, left] of game.struck) {
    const alpha = 1 - (STRIKE_TIME - left) / 0.9;
    if (alpha <= 0) continue;
    const { x, y } = cellCentre(cell);
    ctx.globalAlpha = alpha;
    ctx.beginPath();
    ctx.moveTo(x, y);
    for (let i = 1; i <= 6; i++) ctx.lineTo(x + (noise(cell * 7 + i) - 0.4) * 1.5, y - i * 1.1);
    ctx.strokeStyle = 'rgb(240 201 58 / 55%)';
    ctx.lineWidth = 0.5;
    ctx.stroke();
    ctx.strokeStyle = '#fffbe6';
    ctx.lineWidth = 0.18;
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
}

function drawSnow(ctx: Ctx, view: View, wash: (color: string, alpha: number) => void): void {
  wash('235 243 250', 0.3);
  ctx.fillStyle = '#ffffff';
  ctx.strokeStyle = 'rgb(70 100 130 / 45%)'; // keeps flakes visible over snow
  ctx.lineWidth = 0.7;
  ctx.beginPath();
  const count = Math.round((view.width * view.height) / 3500);
  const t = view.reduced ? 0 : view.clock;
  for (let i = 0; i < count; i++) {
    const r = 1.4 + noise(i + 300) * 1.8;
    const fall = (noise(i + 500) + t * (0.12 + r * 0.05)) % 1;
    const x = ((noise(i) + t * 0.12) % 1) * (view.width + 20) - 10 + Math.sin(t * 2 + i) * 4;
    const y = fall * (view.height + 20) - 10;
    ctx.moveTo(x + r, y);
    ctx.arc(x, y, r, 0, 7);
  }
  ctx.fill();
  ctx.stroke();
}

/** A spiral following the cyclone's eye. Storms down here turn clockwise. */
function drawCyclone(ctx: Ctx, game: Game, view: View): void {
  const eye = game.cyclone;
  if (!eye) return;
  const { camera, ratio } = view;
  ctx.setTransform(ratio * camera.scale, 0, 0, ratio * camera.scale, ratio * camera.x, ratio * camera.y);
  ctx.translate((eye.col + 0.5) * W, (eye.row + 0.5) * W);
  // The dark patch covers the roads it slows, with a soft edge just outside.
  const reach = (CYCLONE_REACH + 0.9) * W;
  const shade = ctx.createRadialGradient(0, 0, 0, 0, 0, reach);
  shade.addColorStop(0, 'rgb(40 55 80 / 46%)');
  shade.addColorStop(0.8, 'rgb(40 55 80 / 34%)');
  shade.addColorStop(1, 'rgb(40 55 80 / 0%)');
  ctx.fillStyle = shade;
  disc(ctx, 0, 0, reach);
  ctx.rotate(view.reduced ? 0 : view.clock * 1.3);
  ctx.fillStyle = 'rgb(245 250 255 / 62%)';
  for (let arm = 0; arm < 4; arm++) {
    ctx.rotate(Math.PI / 2);
    // One tapering shape per arm: out along its front edge, back along the other.
    ctx.beginPath();
    for (let i = 0; i <= 32; i++) {
      const n = i <= 16 ? i : 32 - i;
      const r = 0.7 + n * 0.24 + (i <= 16 ? 1 : -1) * (0.3 - n * 0.0185);
      ctx.lineTo(Math.cos(-n * 0.17) * r, Math.sin(-n * 0.17) * r);
    }
    ctx.fill();
  }
}

/** A bank of fog lying on the water, thinning out over the shore. */
function drawFog(ctx: Ctx, city: City, view: View): void {
  const { water } = outlinesOf(city);
  const { camera, ratio } = view;
  const drift = view.reduced ? 0 : Math.sin(view.clock * 0.9) * 0.2;
  ctx.setTransform(ratio * camera.scale, 0, 0, ratio * camera.scale, ratio * camera.x, ratio * camera.y);
  ctx.fillStyle = 'rgb(240 245 247 / 42%)';
  ctx.fill(water);
  ctx.strokeStyle = 'rgb(240 245 247 / 17%)';
  for (const width of [1.2, 2.4, 3.6]) {
    ctx.lineWidth = width + drift;
    ctx.stroke(water);
  }
}

/** A wall of red dust, as wide as the roads it slows, with billows inside. */
function drawDust(ctx: Ctx, col: number, view: View): void {
  const { camera, ratio, height } = view;
  ctx.setTransform(ratio * camera.scale, 0, 0, ratio * camera.scale, ratio * camera.x, ratio * camera.y);
  const middle = (col + 0.5) * W;
  const reach = (DUST_REACH + 1.2) * W;
  const top = -camera.y / camera.scale;
  const tall = height / camera.scale;
  const wall = ctx.createLinearGradient(middle - reach, 0, middle + reach, 0);
  wall.addColorStop(0, 'rgb(196 104 52 / 0%)');
  wall.addColorStop(0.3, 'rgb(196 104 52 / 32%)');
  wall.addColorStop(0.8, 'rgb(180 88 42 / 40%)');
  wall.addColorStop(1, 'rgb(180 88 42 / 0%)');
  ctx.fillStyle = wall;
  ctx.fillRect(middle - reach, top, reach * 2, tall);
  ctx.fillStyle = 'rgb(244 190 134 / 16%)';
  const t = view.reduced ? 0 : view.clock;
  for (let i = 0; i < 26; i++) {
    const x = middle + (noise(i) - 0.5) * reach * 1.3 + Math.sin(t * 0.8 + i) * 0.4;
    disc(ctx, x, top + ((noise(i + 60) + t * 0.02) % 1) * tall, 0.8 + noise(i + 120) * 1.5);
  }
}

/** Long gusts, heading east (1) or west (-1). */
function drawWind(ctx: Ctx, view: View, way: 1 | -1): void {
  ctx.strokeStyle = 'rgb(255 250 235 / 50%)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  const count = Math.round((view.width * view.height) / 16000);
  const t = view.reduced ? 0 : view.clock;
  for (let i = 0; i < count; i++) {
    const length = 30 + noise(i + 300) * 50;
    const run = (noise(i) + t * (0.3 + noise(i + 900) * 0.25)) % 1;
    const x = (way > 0 ? run : 1 - run) * (view.width + 160) - 80;
    const y = noise(i + 500) * view.height;
    ctx.moveTo(x, y);
    ctx.bezierCurveTo(x + length * 0.3, y - 7, x + length * 0.6, y + 7, x + length, y);
  }
  ctx.stroke();
}

/**
 * Every cell on the way from one to another, for drags that outrun the pointer
 * events. When two ways are as short, it keeps off cells to `avoid`.
 */
export function cellsBetween(from: number, to: number, avoid: (cell: number) => boolean): number[] {
  const goal = cellCentre(to);
  const cells: number[] = [];
  let cell = from;
  while (cell !== to && cells.length < COLS + ROWS) {
    const distance = (c: number) => Math.hypot(cellCentre(c).x - goal.x, cellCentre(c).y - goal.y) + (c !== to && avoid(c) ? 0.01 : 0);
    cell = NEIGHBOURS[cell]!.reduce((best, n) => (distance(n) < distance(best) ? n : best));
    cells.push(cell);
  }
  return cells;
}
