import { COLS, ROWS, type City, type Glyph, type Kind } from './cities';
import { TURN, W, cellCentre, noise, project, type Point, type View } from './camera';
import { KIND_COLORS } from './models';
import { CYCLONE_REACH, DUST_REACH, STRIKE_TIME, NEIGHBOURS, type Building, type Game } from './sim';

const INK = '#2b2733';
const PAPER = '#fffaf0';
const WARN = '#c3261b';

/** Patience ring colours. The ring also shortens, so colour isn't the only cue. */
const moodColor = (patience: number) => (patience > 60 ? '#2e8b57' : patience > 30 ? '#d98a00' : WARN);

type Ctx = CanvasRenderingContext2D;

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

/** Everything that lies flat on the screen, drawn in pixels over the 3D scene. */
export function drawOverlay(ctx: Ctx, game: Game, view: View, heightOf: (building: Building) => number): void {
  const { ratio, camera, width, height } = view;
  ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
  ctx.clearRect(0, 0, width, height);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  const ellipse = (at: Point, r: number) => {
    const middle = project(camera, at);
    ctx.beginPath();
    ctx.ellipse(middle.x, middle.y, r * camera.scale, r * camera.scale * Math.sin(camera.pitch), 0, 0, 7);
  };
  for (const puff of view.puffs) {
    ctx.globalAlpha = Math.max(0, 1 - puff.age / 0.7);
    ctx.strokeStyle = puff.good ? '#ffffff' : WARN;
    ctx.lineWidth = 0.14 * camera.scale;
    ellipse(cellCentre(puff.cell), view.reduced ? 1.2 : 1 + puff.age * 1.2);
    ctx.stroke();
  }
  if (game.rush) {
    const beat = view.reduced ? 0.5 : (view.clock * 0.8) % 1;
    ctx.globalAlpha = 1 - beat;
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 0.12 * camera.scale;
    for (const building of game.buildings.values()) {
      if (building.kind !== game.rush) continue;
      ellipse(cellCentre(building.cell), 1.05 + beat * 0.8);
      ctx.stroke();
    }
  }
  ctx.globalAlpha = 1;

  if (game.weather === 'on') {
    drawWeather(ctx, game, view, (color, alpha) => {
      ctx.fillStyle = `rgb(${color} / ${alpha})`;
      ctx.fillRect(0, 0, width, height);
    });
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
  }

  // Far to near, so closer signs sit in front.
  const buildings = [...game.buildings.values()].sort((a, b) => depth(a) - depth(b));
  const signs: Box[] = [];
  for (const building of buildings) {
    const top = project(camera, cellCentre(building.cell), heightOf(building));
    if (building.kind === 'suburb') {
      const r = Math.max(4.5, 0.2 * camera.scale);
      ctx.lineWidth = r * 0.7;
      ctx.strokeStyle = PAPER;
      ctx.fillStyle = KIND_COLORS[building.serves];
      kindShape(ctx, building.serves, top.x, top.y, r);
      ctx.stroke();
      ctx.fill();
      continue;
    }
    const r = Math.max(9, 0.46 * camera.scale);
    const at = { x: top.x, y: top.y - r };
    drawPatience(ctx, building, at, r, view);
    drawBadge(ctx, building.kind, at.x, at.y, r, game.city);
    signs.push({ ...at, w: r * 2.4, h: r * 2.4 });
    const queue = drawQueue(ctx, building, { x: at.x, y: at.y - r * 1.5 }, view);
    if (queue) signs.push(queue);
  }
  drawNames(ctx, game, view, signs);
}

const depth = ({ cell }: Building) => (cell % COLS) + Math.floor(cell / COLS);

/** What's left of a place's patience, around its sign. It beats while jobs are late. */
function drawPatience(ctx: Ctx, { patience, late }: Building, { x, y }: Point, r: number, view: View): void {
  if (patience >= 99.5) return;
  const beat = late > 0 && !view.reduced ? 0.05 * Math.sin(view.clock * 7) : 0;
  ctx.beginPath();
  ctx.arc(x, y, r * 1.32, 0, 7);
  ctx.fillStyle = 'rgb(255 250 240 / 90%)';
  ctx.fill();
  ctx.beginPath();
  ctx.arc(x, y, r * 1.32, -Math.PI / 2, -Math.PI / 2 + (Math.PI * 2 * patience) / 100);
  ctx.strokeStyle = moodColor(patience);
  ctx.lineWidth = r * (0.24 + beat);
  ctx.stroke();
}

/** In pixels, from the middle. */
interface Box extends Point {
  w: number;
  h: number;
}
const overlap = (a: Box, b: Box) => Math.abs(a.x - b.x) * 2 < a.w + b.w && Math.abs(a.y - b.y) * 2 < a.h + b.h;

/** Slide something `w` wide sideways so the screen's edge doesn't cut it off, if it belongs on screen. */
function keepOn(view: View, x: number, w: number): number {
  if (x < 0 || x > view.width || w > view.width) return x;
  return Math.min(Math.max(x, 3 + w / 2), view.width - 3 - w / 2);
}

/** Below this many pixels per map unit, there's only room for the essentials. */
const ROOMY = 30;
const SMALL = 17;

/**
 * Jobs piled up at a place, in rows of five, resting on `base`. Solid ones
 * still need somebody; outlined ones have a car on the way. Zoomed out, a long
 * queue becomes one of each with a number.
 */
function drawQueue(ctx: Ctx, building: Building, base: Point, view: View): Box | null {
  const { queue, serves } = building;
  if (queue.length === 0) return null;
  const { scale } = view.camera;
  const r = Math.min(8, Math.max(4, 0.18 * scale));
  const step = r * 2.7;
  const chip = (x: number, y: number, taken: boolean) => {
    kindShape(ctx, serves, x, y, taken ? r * 0.8 : r);
    if (taken) ctx.stroke();
    else ctx.fill();
  };
  const plaque = (w: number, h: number): Box => {
    const box = { x: keepOn(view, base.x, w), y: base.y - h / 2, w, h };
    ctx.fillStyle = PAPER;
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
    ctx.font = '700 11px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    shown.forEach(([count, isTaken], i) => {
      const left = box.x + (i - shown.length / 2) * cell;
      ctx.fillStyle = KIND_COLORS[serves];
      chip(left + r * 1.5, box.y, isTaken);
      ctx.fillStyle = INK;
      ctx.fillText(String(count), left + r * 3, box.y + 0.5);
    });
    return box;
  }

  const rows = Math.ceil(queue.length / 5);
  const cols = Math.min(5, queue.length);
  const box = plaque((cols - 1) * step + r * 3.4, (rows - 1) * step + r * 3.4);
  const left = box.x - ((cols - 1) * step) / 2;
  [...queue]
    .sort((a, b) => Number(a.taken) - Number(b.taken))
    .forEach((job, i) => chip(left + (i % 5) * step, base.y - r * 1.7 - Math.floor(i / 5) * step, job.taken));
  return box;
}

/**
 * Names under buildings. The one pointed at always shows, then places in
 * trouble and anything new. The rest show only where they cover nothing, and
 * zoomed out that leaves homes to their colours.
 */
function drawNames(ctx: Ctx, game: Game, view: View, signs: Box[]): void {
  const { camera } = view;
  const { scale } = camera;
  const pointed = (b: Building) => b.cell === view.cursor && !view.drawing;
  const troubled = (b: Building) => b.kind !== 'suburb' && b.patience < 50;
  const rank = (b: Building) => (pointed(b) ? -200 : troubled(b) ? b.patience - 100 : game.isNew(b) ? 0 : b.kind === 'suburb' ? 200 : b.patience);
  const buildings = [...game.buildings.values()].sort((a, b) => rank(a) - rank(b));
  const bodies = buildings.map((b) => ({ ...project(camera, cellCentre(b.cell), 0.3), w: 1.7 * scale, h: 1.5 * scale }));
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
    const foot = project(camera, { x: at.x + 0.66, y: at.y + 0.66 });
    const w = ctx.measureText(text).width + 10;
    const box = { x: keepOn(view, foot.x, w), y: foot.y + 7, w, h: 16 };
    if (names.some((other) => overlap(box, other))) return;
    if (!matters && (signs.some((sign) => overlap(box, sign)) || bodies.some((body, j) => j !== i && overlap(box, body)))) return;
    names.push(box);
    ctx.fillStyle = 'rgb(255 250 240 / 92%)';
    ctx.beginPath();
    ctx.roundRect(box.x - w / 2, box.y - 8, w, 16, 8);
    ctx.fill();
    ctx.fillStyle = INK;
    ctx.fillText(text, box.x, box.y + 0.5);
  });
}

/** Draw in map units, as if on a sheet lying `up` off the ground. */
function layFlat(ctx: Ctx, { ratio, camera }: View, up: number): void {
  const across = TURN * camera.scale * ratio;
  const down = across * Math.sin(camera.pitch);
  ctx.setTransform(across, down, -across, down, camera.x * ratio, (camera.y - up * Math.cos(camera.pitch) * camera.scale) * ratio);
}

function drawWeather(ctx: Ctx, game: Game, view: View, wash: (color: string, alpha: number) => void): void {
  if (game.rush) return wash(game.rush === 'work' ? '70 80 170' : '255 190 40', game.rush === 'work' ? 0.07 : 0.12);
  if (game.city.weather === 'wind') return drawWind(ctx, view, -1);
  if (game.soothed) return drawWind(ctx, view, 1);
  if (game.city.weather === 'fog') return; // lies on the water, in the 3D scene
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
  const { camera } = view;
  for (const [cell, left] of game.struck) {
    const alpha = 1 - (STRIKE_TIME - left) / 0.9;
    if (alpha <= 0) continue;
    const { x, y } = project(camera, cellCentre(cell));
    ctx.globalAlpha = alpha;
    ctx.beginPath();
    ctx.moveTo(x, y);
    for (let i = 1; i <= 6; i++) ctx.lineTo(x + (noise(cell * 7 + i) - 0.4) * 1.5 * camera.scale, y - i * 1.1 * camera.scale);
    ctx.strokeStyle = 'rgb(240 201 58 / 55%)';
    ctx.lineWidth = 0.5 * camera.scale;
    ctx.stroke();
    ctx.strokeStyle = '#fffbe6';
    ctx.lineWidth = 0.18 * camera.scale;
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
}

/** A spiral following the cyclone's eye, over the shadow it casts on the roads it slows. */
function drawCyclone(ctx: Ctx, game: Game, view: View): void {
  const eye = game.cyclone;
  if (!eye) return;
  const middle = { x: (eye.col + 0.5) * W, y: (eye.row + 0.5) * W };
  const reach = (CYCLONE_REACH + 0.9) * W;
  layFlat(ctx, view, 0);
  ctx.translate(middle.x, middle.y);
  const shade = ctx.createRadialGradient(0, 0, 0, 0, 0, reach);
  shade.addColorStop(0, 'rgb(40 55 80 / 46%)');
  shade.addColorStop(0.8, 'rgb(40 55 80 / 34%)');
  shade.addColorStop(1, 'rgb(40 55 80 / 0%)');
  ctx.fillStyle = shade;
  ctx.fillRect(-reach, -reach, reach * 2, reach * 2);
  layFlat(ctx, view, 2.2);
  ctx.translate(middle.x, middle.y);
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

/** A wall of red dust over the roads it slows, with billows rolling inside. */
function drawDust(ctx: Ctx, col: number, view: View): void {
  const middle = (col + 0.5) * W;
  const reach = (DUST_REACH + 1) * W;
  for (const up of [0, 0.9, 1.8]) {
    layFlat(ctx, view, up);
    const wall = ctx.createLinearGradient(middle - reach, 0, middle + reach, 0);
    wall.addColorStop(0, 'rgb(196 104 52 / 0%)');
    wall.addColorStop(0.35, 'rgb(196 104 52 / 17%)');
    wall.addColorStop(0.75, 'rgb(180 88 42 / 21%)');
    wall.addColorStop(1, 'rgb(180 88 42 / 0%)');
    ctx.fillStyle = wall;
    ctx.fillRect(middle - reach, -60, reach * 2, 160);
  }
  ctx.setTransform(view.ratio, 0, 0, view.ratio, 0, 0);
  ctx.fillStyle = 'rgb(244 190 134 / 17%)';
  const t = view.reduced ? 0 : view.clock;
  for (let i = 0; i < 40; i++) {
    const along = ((noise(i + 60) + t * 0.02) % 1) * (ROWS + 24) - 12;
    const x = middle + (noise(i) - 0.5) * reach * 1.4 + Math.sin(t * 0.8 + i) * 0.4;
    const at = project(view.camera, { x, y: along * W }, noise(i + 30) * 2.5);
    ctx.beginPath();
    ctx.arc(at.x, at.y, (0.7 + noise(i + 120) * 1.3) * view.camera.scale, 0, 7);
    ctx.fill();
  }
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
