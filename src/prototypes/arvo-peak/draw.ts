import { COLS, ROWS, type City, type Kind } from './cities';
import { NEIGHBOURS, cellAt, type Building, type Car, type Game } from './sim';

/** Everything is drawn in cells: a hex has corner radius 1, and the camera scales it. */
const W = Math.sqrt(3);
export const MAP_WIDTH = (COLS + 0.5) * W;
export const MAP_HEIGHT = (ROWS - 1) * 1.5 + 2;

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

export interface Camera {
  /** Pixels per cell unit, and where the map's top left corner is. */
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
  /** Cell under the pointer or keyboard cursor. */
  cursor: number | null;
  drawing: boolean;
  /** Seconds since the game was opened, for small animations. */
  clock: number;
  reduced: boolean;
  puffs: { cell: number; good: boolean; age: number }[];
}

const centre = (col: number, row: number): Point => ({
  x: (col + 0.5 + (row & 1 ? 0.5 : 0)) * W,
  y: row * 1.5 + 1,
});
export const cellCentre = (cell: number): Point => centre(cell % COLS, Math.floor(cell / COLS));

/** The cell at a map point, or null outside the grid. `reach` < 1 ignores corners. */
export function cellFrom(x: number, y: number, reach = 1): number | null {
  const near = Math.round((y - 1) / 1.5);
  let best: number | null = null;
  let distance = reach;
  for (let row = Math.max(0, near - 1); row <= Math.min(ROWS - 1, near + 1); row++) {
    const col = Math.round(x / W - 0.5 - (row & 1 ? 0.5 : 0));
    if (col < 0 || col >= COLS) continue;
    const c = centre(col, row);
    const d = Math.hypot(c.x - x, c.y - y);
    if (d < distance) {
      distance = d;
      best = cellAt(col, row);
    }
  }
  return best;
}

type Ctx = CanvasRenderingContext2D;

function hex(ctx: Ctx, { x, y }: Point, r: number): void {
  for (let i = 0; i < 6; i++) {
    const a = (Math.PI / 3) * i + Math.PI / 6;
    if (i === 0) ctx.moveTo(x + Math.cos(a) * r, y + Math.sin(a) * r);
    else ctx.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r);
  }
  ctx.closePath();
}

/** Repeatable noise from 0 to 1. */
const noise = (n: number) => {
  const v = Math.sin(n * 127.1 + 11.7) * 43758.5453;
  return v - Math.floor(v);
};

/** Land and water, running past the grid so the map fills any screen. */
export function drawTerrain(ctx: Ctx, city: City, view: Pick<View, 'width' | 'height' | 'ratio' | 'camera'>): void {
  const { width, height, ratio, camera } = view;
  const { colors } = city;
  ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
  ctx.fillStyle = colors.water;
  ctx.fillRect(0, 0, width, height);
  ctx.translate(camera.x, camera.y);
  ctx.scale(camera.scale, camera.scale);

  const left = Math.floor(-camera.x / camera.scale / W) - 1;
  const right = Math.ceil((width - camera.x) / camera.scale / W) + 1;
  const top = Math.floor(-camera.y / camera.scale / 1.5) - 1;
  const bottom = Math.ceil((height - camera.y) / camera.scale / 1.5) + 1;
  const clamp = (v: number, max: number) => Math.min(max, Math.max(0, v));
  const land: { at: Point; bush: boolean; seed: number; outside: boolean }[] = [];
  for (let row = top; row <= bottom; row++) {
    for (let col = left; col <= right; col++) {
      const type = city.map[clamp(row, ROWS - 1)]![clamp(col, COLS - 1)]!;
      if (type === '~') continue;
      const outside = row < 0 || row >= ROWS || col < 0 || col >= COLS;
      land.push({ at: centre(col, row), bush: type === '^', seed: row * 97 + col, outside });
    }
  }

  ctx.lineJoin = 'round';
  const all = new Path2D();
  for (const { at } of land) {
    for (let i = 0; i < 6; i++) {
      const a = (Math.PI / 3) * i + Math.PI / 6;
      all[i ? 'lineTo' : 'moveTo'](at.x + Math.cos(a), at.y + Math.sin(a));
    }
    all.closePath();
  }
  ctx.strokeStyle = colors.shallow;
  ctx.globalAlpha = 0.45;
  ctx.lineWidth = 1.5;
  ctx.stroke(all);
  ctx.globalAlpha = 1;
  ctx.lineWidth = 0.75;
  ctx.stroke(all);
  ctx.strokeStyle = colors.sand;
  ctx.lineWidth = 0.32;
  ctx.stroke(all);

  for (const { at, bush, seed } of land) {
    ctx.fillStyle = bush ? colors.bush : noise(seed) > 0.5 ? colors.land : colors.land2;
    ctx.beginPath();
    hex(ctx, at, 1.01);
    ctx.fill();
  }
  ctx.fillStyle = colors.tree;
  for (const { at, bush, seed } of land) {
    if (!bush) continue;
    ctx.beginPath();
    for (let i = 0; i < 5; i++) {
      const a = noise(seed + i * 7) * 6.3;
      const d = 0.2 + noise(seed + i * 13) * 0.5;
      const r = 0.13 + noise(seed + i * 5) * 0.12;
      const x = at.x + Math.cos(a) * d;
      const y = at.y + Math.sin(a) * d;
      ctx.moveTo(x + r, y);
      ctx.arc(x, y, r, 0, 7);
    }
    ctx.fill();
  }
  // Beyond the council boundary you can't build, so it's washed out.
  ctx.fillStyle = 'rgb(255 255 255 / 28%)';
  ctx.beginPath();
  for (const { at, outside } of land) if (outside) hex(ctx, at, 1.01);
  ctx.fill();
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
  for (const car of game.cars) if (car.state !== 'parked') drawCar(ctx, car, game.hour);
  for (const building of game.buildings.values()) drawBuilding(ctx, building, game, view);

  if (view.cursor !== null) {
    ctx.strokeStyle = INK;
    ctx.lineWidth = 0.11;
    ctx.beginPath();
    hex(ctx, cellCentre(view.cursor), 0.93);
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
  for (const building of game.buildings.values()) drawLabels(ctx, building, view);
}

function drawGrid(ctx: Ctx, game: Game): void {
  ctx.strokeStyle = 'rgb(43 39 51 / 16%)';
  ctx.lineWidth = 0.04;
  ctx.beginPath();
  for (let cell = 0; cell < COLS * ROWS; cell++) if (!game.isWater(cell)) hex(ctx, cellCentre(cell), 1);
  ctx.stroke();
}

function drawZones(ctx: Ctx, game: Game): void {
  ctx.strokeStyle = 'rgb(43 39 51 / 34%)';
  ctx.lineWidth = 0.07;
  ctx.setLineDash([0.16, 0.2]);
  ctx.beginPath();
  for (const cell of game.zoned) {
    const at = cellCentre(cell);
    ctx.moveTo(at.x + 0.42, at.y);
    ctx.arc(at.x, at.y, 0.42, 0, 7);
  }
  ctx.stroke();
  ctx.setLineDash([]);
}

function drawRoads(ctx: Ctx, game: Game, view: View): void {
  const roads: [Point, Point][] = [];
  const bridges: [Point, Point][] = [];
  const freeways: [Point, Point][] = [];
  for (const [a, links] of game.links) {
    for (const b of links) {
      if (b < a) continue;
      const line: [Point, Point] = [cellCentre(a), cellCentre(b)];
      roads.push(line);
      if (game.isWater(a) || game.isWater(b)) bridges.push(line);
      if (game.tiles.get(a)?.freeway && game.tiles.get(b)?.freeway) freeways.push(line);
    }
  }
  const stroke = (lines: [Point, Point][], width: number, color: string) => {
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.beginPath();
    for (const [a, b] of lines) {
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
    }
    ctx.stroke();
  };
  ctx.save();
  ctx.translate(0.08, 0.22);
  stroke(bridges, 0.72, 'rgb(20 30 50 / 28%)');
  ctx.restore();
  stroke(bridges, 0.94, '#fff8e6');
  stroke(roads, 0.78, 'rgb(255 250 235 / 75%)');
  stroke(roads, 0.62, ROAD);
  stroke(freeways, 0.84, '#f3b32b');
  stroke(freeways, 0.72, FREEWAY);
  ctx.setLineDash([0.14, 0.2]);
  ctx.lineCap = 'butt';
  stroke(roads, 0.045, LINE);
  ctx.setLineDash([]);
  ctx.lineCap = 'round';

  for (const [cell, tile] of game.tiles) {
    const at = cellCentre(cell);
    if (tile.roundabout) {
      ctx.fillStyle = tile.freeway ? FREEWAY : ROAD;
      disc(ctx, at.x, at.y, 0.66);
      ctx.fillStyle = LINE;
      disc(ctx, at.x, at.y, 0.27);
      ctx.fillStyle = '#5d8f55';
      disc(ctx, at.x, at.y, 0.21);
    } else if (game.linksOf(cell).size > 2) {
      ctx.fillStyle = tile.freeway ? FREEWAY : ROAD;
      disc(ctx, at.x, at.y, 0.38);
    } else if (tile.freeway && ![...game.linksOf(cell)].some((n) => game.tiles.get(n)?.freeway)) {
      ctx.strokeStyle = '#f3b32b'; // paid for, but needs a second freeway tile
      ctx.lineWidth = 0.08;
      ctx.beginPath();
      ctx.arc(at.x, at.y, 0.4, 0, 7);
      ctx.stroke();
    }
    if (game.weather !== 'clear' && game.exposed(cell)) {
      const pulse = view.reduced ? 0.5 : 0.5 + 0.2 * Math.sin(view.clock * 5);
      ctx.globalAlpha = game.weather === 'on' ? 0.72 : pulse;
      ctx.fillStyle = game.city.weather === 'wind' ? '#d9a441' : '#5f9dbd';
      disc(ctx, at.x, at.y, 0.62);
      ctx.globalAlpha = 1;
    }
  }
}

function disc(ctx: Ctx, x: number, y: number, r: number): void {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, 7);
  ctx.fill();
}

/** A ute, on the left. Its colour says where it's off to; empty trays are coming home. */
function drawCar(ctx: Ctx, car: Car, hour: number): void {
  const a = cellCentre(car.path[car.at]!);
  const b = cellCentre(car.path[car.at + 1]!);
  const angle = Math.atan2(b.y - a.y, b.x - a.x);
  ctx.save();
  ctx.translate(a.x + (b.x - a.x) * car.p, a.y + (b.y - a.y) * car.p);
  ctx.rotate(angle);
  ctx.translate(0, -0.155);
  if (hour > 18.5) {
    ctx.fillStyle = 'rgb(255 236 160 / 45%)';
    ctx.beginPath();
    ctx.moveTo(0.2, 0);
    ctx.lineTo(0.75, -0.17);
    ctx.lineTo(0.75, 0.17);
    ctx.fill();
  }
  ctx.fillStyle = car.late ? WARN : '#fffaf0';
  ctx.beginPath();
  ctx.roundRect(-0.25, -0.125, 0.5, 0.25, 0.06);
  ctx.fill();
  ctx.fillStyle = car.state === 'out' ? KIND_COLORS[car.trip.kind] : '#a59d94';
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
function glyph(ctx: Ctx, kind: Kind, x: number, y: number, r: number): void {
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
  } else {
    for (const [px, h] of [[-0.45, 0.28], [-0.16, 0.5], [0.16, 0.5], [0.45, 0.28]] as const) {
      ctx.moveTo(px, 0.42);
      ctx.lineTo(px, -h);
    }
    ctx.stroke();
  }
  ctx.restore();
}

export function drawBadge(ctx: Ctx, kind: Kind, x: number, y: number, r: number): void {
  ctx.fillStyle = KIND_COLORS[kind];
  kindShape(ctx, kind, x, y, r);
  ctx.fill();
  ctx.lineWidth = r * 0.14;
  ctx.strokeStyle = '#fffaf0';
  ctx.stroke();
  glyph(ctx, kind, x, y, r * (kind === 'footy' ? 0.85 : 0.95));
}

function drawBuilding(ctx: Ctx, building: Building, game: Game, view: View): void {
  const { x, y } = cellCentre(building.cell);
  if (building.kind !== 'suburb') {
    ctx.fillStyle = 'rgb(43 39 51 / 25%)';
    kindShape(ctx, building.kind, x + 0.06, y + 0.14, 0.86);
    ctx.fill();
    drawBadge(ctx, building.kind, x, y, 0.82);
    return;
  }
  ctx.fillStyle = '#fffaf0';
  ctx.beginPath();
  hex(ctx, { x, y }, 0.84);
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
  for (const [dx, dy, s] of [[-0.32, -0.08, 0.3], [0.32, -0.12, 0.3], [0, 0.3, 0.34]] as const) {
    ctx.fillStyle = '#d9cdb8';
    ctx.fillRect(x + dx - s * 0.75, y + dy - s * 0.1, s * 1.5, s * 0.85);
    ctx.fillStyle = '#b5512f';
    ctx.beginPath();
    ctx.moveTo(x + dx - s, y + dy);
    ctx.lineTo(x + dx, y + dy - s * 0.95);
    ctx.lineTo(x + dx + s, y + dy);
    ctx.fill();
  }
  const oldest = building.queue[0]?.age ?? 0;
  if (oldest > 14) {
    ctx.strokeStyle = WARN;
    ctx.lineWidth = 0.17;
    ctx.beginPath();
    ctx.arc(x, y, 0.98, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.min(1, (oldest - 14) / 22));
    ctx.stroke();
  }
}

/** Queues and names, above the light so they stay readable at night. */
function drawLabels(ctx: Ctx, building: Building, view: View): void {
  const { x, y } = cellCentre(building.cell);
  const { scale } = view.camera;
  if (building.queue.length > 0) {
    const shown = building.queue.slice(0, 5);
    const r = Math.max(0.2, 4 / scale);
    const step = r * 2.7;
    const left = x - ((shown.length - 1) * step) / 2;
    const top = y - 1.1;
    ctx.fillStyle = '#fffaf0';
    ctx.beginPath();
    ctx.roundRect(left - r * 1.7, top - r * 1.7, (shown.length - 1) * step + r * 3.4, r * 3.4, r * 1.7);
    ctx.fill();
    shown.forEach((trip, i) => {
      ctx.fillStyle = KIND_COLORS[trip.kind];
      kindShape(ctx, trip.kind, left + i * step, top, r);
      ctx.fill();
    });
  }
  // On small screens names would cover the map; the status line announces them instead.
  if (scale < 19) return;
  ctx.save();
  ctx.translate(x, y + 1.02);
  ctx.scale(1 / scale, 1 / scale);
  ctx.font = '600 11px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const w = ctx.measureText(building.name).width + 10;
  ctx.fillStyle = 'rgb(255 250 240 / 92%)';
  ctx.beginPath();
  ctx.roundRect(-w / 2, -8, w, 16, 8);
  ctx.fill();
  ctx.fillStyle = INK;
  ctx.fillText(building.name, 0, 0.5);
  ctx.restore();
}

function drawWeather(ctx: Ctx, game: Game, view: View, wash: (color: string, alpha: number) => void): void {
  if (game.city.weather === 'heat') return wash('255 190 40', 0.14);
  if (game.city.weather === 'wind') return drawWind(ctx, view);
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
}

/** Long gusts running off the Hills, east to west. */
function drawWind(ctx: Ctx, view: View): void {
  ctx.strokeStyle = 'rgb(255 250 235 / 50%)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  const count = Math.round((view.width * view.height) / 16000);
  const t = view.reduced ? 0 : view.clock;
  for (let i = 0; i < count; i++) {
    const length = 30 + noise(i + 300) * 50;
    const x = (1 - ((noise(i) + t * (0.3 + noise(i + 900) * 0.25)) % 1)) * (view.width + 160) - 80;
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
