import {
  Building2, CircleDot, Eraser, FastForward, HeartHandshake, Map as MapIcon, Milestone, Pause, Play, RotateCcw, Route,
  Volume2, type IconNode,
} from 'lucide';
import { el } from '../../lib/dom';
import { icon } from '../../lib/icon';
import { useStyles } from '../../lib/styles';
import type { MountContext } from '../../shell/types';
import { Sound } from './audio';
import { CITIES, COLS, KINDS, PLANNED, ROWS, homeName, kindName, type City } from './cities';
import {
  MAP_HEIGHT, MAP_WIDTH, W, cellFrom, cellsBetween, drawBadge, drawGame, drawTerrain, type View,
} from './draw';
import { FULL, GRANTS, Game, NEIGHBOURS, cellAt, type Building, type GameEvent, type GrantId } from './sim';
import css from './style.css?inline';

type Tool = 'road' | 'freeway' | 'roundabout' | 'erase';
const TOOLS: [Tool, string, IconNode][] = [
  ['road', 'Road', Route],
  ['freeway', 'Freeway', Milestone],
  ['roundabout', 'Roundabout', CircleDot],
  ['erase', 'Erase', Eraser],
];
const GRANT_TEXT: Record<GrantId, [string, string]> = {
  roads: [`${GRANTS.roads} extra roads`, 'For new links and second routes'],
  bridges: [`${GRANTS.bridges} bridges`, 'Each one covers a tile of water'],
  roundabouts: [`${GRANTS.roundabouts} roundabouts`, 'Put on a junction so more cars get through'],
  freeways: [`${GRANTS.freeways} freeway upgrades`, 'Paint over roads: faster, and safe from most weather'],
};
const WEATHER_TEXT = {
  doctor: ['A sea breeze is building off Freo.', 'The Fremantle Doctor’s in! Everyone’s patience recovers.', 'The Doctor has gone home.'],
  sitting: ['The pollies are flying in. Work traffic soon.', 'Parliament’s sitting! Everyone’s off to work.', 'Parliament has risen for the day.'],
  dust: ['Red haze out west. Dust is coming.', 'Dust storm! Roads inside it are slower as it crosses.', 'The dust has settled.'],
  lightning: ['The Build-Up’s about to break.', 'Lightning! Roads it hits are slower for a few seconds.', 'The storm has moved offshore.'],
  cyclone: ['Cyclone forming in the Coral Sea.', 'Cyclone! Roads underneath it are much slower.', 'The cyclone has blown out.'],
  blizzard: ['Cloud’s rolling in. Snow soon.', 'Blizzard! Only freeways are ploughed.', 'The blizzard has cleared.'],
  fog: ['Fog’s forming upriver.', 'The Bridgewater Jerry’s in! Bridges and riverside roads are slower.', 'The fog has lifted.'],
  surf: ['Swell’s building. Beach traffic soon.', 'Surf’s up! Everyone wants the beach.', 'The swell has dropped.'],
  heat: ['It’s warming up. Beach traffic soon.', 'Scorcher! Everyone wants the beach.', 'The heat has eased.'],
  shower: ['Dark clouds. A shower’s close.', 'Shower! All roads are slower.', 'The shower has passed.'],
  flood: ['Storm coming. Low roads by the water will flood.', 'Storm! Low roads by the water are flooded.', 'The water has gone down.'],
  wind: ['The wind’s turning. Bush roads will slow soon.', 'Gully winds! Roads through the bush are slower.', 'The wind has dropped.'],
};
const STEP = 1 / 30;
const count = (n: number, noun: string) => `${n} ${noun}${n === 1 ? '' : 's'}`;
const MAX_ZOOM = 2.6;

interface Best {
  trips: number;
  day: number;
}
const bestKey = (city: City) => `arvo-peak:best:${city.id}`;
function readBest(city: City): Best | null {
  try {
    return JSON.parse(localStorage.getItem(bestKey(city)) ?? 'null') as Best | null;
  } catch {
    return null;
  }
}
function save(key: string, value: string): void {
  try {
    localStorage.setItem(key, value);
  } catch {
    // Private browsing: scores just last for this visit.
  }
}

export function mount(stage: HTMLElement, { signal }: MountContext): () => void {
  useStyles(css, signal);
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const sound = new Sound();
  try {
    sound.on = localStorage.getItem('arvo-peak:sound') !== 'off';
  } catch {
    // Keep the default.
  }

  let city = CITIES[0]!;
  let game = new Game(city);
  let mode: 'menu' | 'playing' | 'paused' | 'dawn' | 'over' = 'menu';
  let tool: Tool = 'road';
  let fast = false;
  let frame = 0;
  let last = 0;
  let owed = 0;
  let terrainStale = true;

  // ---------- Elements ----------

  const canvas = el('canvas', { className: 'arvo-peak__canvas', tabIndex: 0 });
  canvas.setAttribute('role', 'application');
  canvas.setAttribute('aria-label', 'City map. Arrow keys move, Enter starts and stops the chosen tool.');
  const ctx = canvas.getContext('2d')!;
  const terrain = document.createElement('canvas');

  const dayText = el('strong');
  const tripsText = el('span');
  const bridgesText = el('span');
  const patienceText = el('span');
  const patienceFill = el('span', { className: 'arvo-peak__fill' });
  const patience = el(
    'div',
    { className: 'arvo-peak__patience' },
    el('div', {}, icon(HeartHandshake, 16), patienceText),
    el('span', { className: 'arvo-peak__meter' }, patienceFill),
  );

  const button = (className: string, node: IconNode, ...label: string[]) =>
    el('button', { type: 'button', className: `btn ${className}` }, icon(node), ...label);
  const fastButton = button('arvo-peak__fast', FastForward, 'Fast');
  fastButton.setAttribute('aria-pressed', 'false');
  const pauseButton = button('btn--icon', Pause);
  pauseButton.setAttribute('aria-label', 'Pause');
  for (const b of [fastButton, pauseButton]) b.querySelector('svg')!.classList.add('icon--media');

  const hud = el(
    'div',
    { className: 'arvo-peak__hud' },
    el('div', { className: 'arvo-peak__stats' }, dayText, tripsText, bridgesText),
    patience,
    el('div', { className: 'arvo-peak__time' }, fastButton, pauseButton),
  );

  const toast = el('p', { className: 'arvo-peak__toast' });
  toast.setAttribute('role', 'status');
  const field = el('div', { className: 'arvo-peak__field' }, canvas, toast);

  const counts = {} as Record<Tool, HTMLElement>;
  const radios = {} as Record<Tool, HTMLInputElement>;
  const tools = el(
    'fieldset',
    { className: 'segmented arvo-peak__tools' },
    el('legend', { className: 'visually-hidden' }, 'Tool'),
  );
  for (const [id, label, node] of TOOLS) {
    const radio = el('input', { type: 'radio', name: 'arvo-peak-tool', className: 'visually-hidden', checked: id === tool });
    radio.addEventListener('change', () => pickTool(id));
    radios[id] = radio;
    counts[id] = el('b');
    const name = el('span', { className: 'arvo-peak__tool-name' }, label);
    tools.append(el('label', {}, radio, el('span', { className: 'arvo-peak__tool-top' }, icon(node), counts[id]), name));
  }

  const play = el('div', { className: 'arvo-peak__play' }, hud, field, tools);
  const overlay = el('div', { className: 'arvo-peak__overlay' });
  const root = el('div', { className: 'arvo-peak' }, play, overlay);
  stage.append(root);

  // ---------- View ----------

  const view: View = {
    width: 0, height: 0, ratio: 1, camera: { scale: 1, x: 0, y: 0 }, bounds: FULL, cursor: null, drawing: false, clock: 0,
    reduced: reducedMotion.matches, puffs: [],
  };
  reducedMotion.addEventListener('change', () => (view.reduced = reducedMotion.matches), { signal });
  let zoom = 1;

  const fit = (cols: number, rows: number) => Math.min(view.width / (cols * W), view.height / (rows * W + 0.8));
  const fitScale = () => fit(view.bounds.right - view.bounds.left, view.bounds.bottom - view.bounds.top);
  /** The closest view is the same however far the city has spread. */
  const maxZoom = () => Math.max(1, (MAX_ZOOM * fit(COLS, ROWS)) / fitScale());

  /** Keep the open land in frame: centred when it fits, otherwise no gap past its edges. */
  function setCamera(x: number, y: number): void {
    const { camera, width, height } = view;
    camera.scale = fitScale() * zoom;
    const { left, top, right, bottom } = view.bounds;
    const hold = (at: number, from: number, to: number, room: number) => {
      const start = from * camera.scale;
      const size = (to - from) * camera.scale;
      return size <= room ? (room - size) / 2 - start : Math.min(-start, Math.max(room - size - start, at));
    };
    camera.x = hold(x, left * W, right * W, width);
    camera.y = hold(y, top * W, bottom * W + 0.4, height);
    terrainStale = true;
  }

  function zoomAt(x: number, y: number, factor: number): void {
    const { camera } = view;
    const next = Math.min(maxZoom(), Math.max(1, zoom * factor));
    const ratio = next / zoom;
    zoom = next;
    setCamera(x - (x - camera.x) * ratio, y - (y - camera.y) * ratio);
  }

  /** Ease out to the city's new edge, but never under a finger that's drawing. */
  function followSpread(dt: number): void {
    const from = view.bounds;
    const to = game.bounds;
    if (from === to || pointers.size > 0) return;
    const sides = ['left', 'top', 'right', 'bottom'] as const;
    const ease = 1 - Math.exp(-dt * 3);
    const next = { ...from };
    for (const side of sides) next[side] += (to[side] - from[side]) * ease;
    const { scale, x, y } = view.camera;
    view.bounds = view.reduced || sides.every((side) => Math.abs(to[side] - next[side]) < 0.02) ? to : next;
    // Someone zoomed in stays exactly where they are.
    if (zoom > 1) zoom = Math.max(1, scale / fitScale());
    setCamera(x, y);
  }

  const resizer = new ResizeObserver(() => {
    view.width = canvas.clientWidth;
    view.height = canvas.clientHeight;
    view.ratio = Math.min(devicePixelRatio, 2);
    for (const c of [canvas, terrain]) {
      c.width = Math.round(view.width * view.ratio);
      c.height = Math.round(view.height * view.ratio);
    }
    setCamera(view.camera.x, view.camera.y);
    draw();
  });
  resizer.observe(canvas);

  function draw(): void {
    if (view.width === 0 || view.height === 0) return;
    if (terrainStale) {
      drawTerrain(terrain.getContext('2d')!, city, view);
      terrainStale = false;
    }
    drawGame(ctx, game, terrain, view);
  }

  // ---------- Talking back ----------

  let toastTimer = 0;
  function say(text: string, urgent = false): void {
    toast.textContent = text;
    toast.classList.add('is-on');
    toast.classList.toggle('is-urgent', urgent);
    clearTimeout(toastTimer);
    toastTimer = window.setTimeout(() => toast.classList.remove('is-on'), 3400);
  }
  function refuse(text: string): void {
    sound.no();
    say(text, true);
  }

  const setText = (node: HTMLElement, text: string) => {
    if (node.textContent !== text) node.textContent = text;
  };
  function updateHud(): void {
    const minutes = Math.min(22 * 60, Math.floor((game.hour * 60) / 15) * 15);
    const hour = Math.floor(minutes / 60);
    setText(dayText, `Day ${game.day}, ${hour % 12 || 12}:${String(minutes % 60).padStart(2, '0')} ${hour < 12 ? 'am' : 'pm'}`);
    setText(tripsText, count(game.trips, 'trip'));
    setText(bridgesText, `${count(game.stock.bridges, 'bridge')} left`);
    const least = game.leastPatient;
    setText(patienceText, least.patience > 99.5 ? 'Everyone’s happy' : `Least patient: ${least.name} ${Math.ceil(least.patience)}%`);
    patienceFill.style.transform = `scaleX(${least.patience / 100})`;
    patience.classList.toggle('is-low', least.patience < 30);
    setText(counts.road, String(game.stock.roads));
    setText(counts.freeway, String(game.stock.freeways));
    setText(counts.roundabout, String(game.stock.roundabouts));
  }

  // ---------- Tools ----------

  const TOOL_HINT: Record<Tool, string> = {
    road: 'Drag to lay road',
    freeway: 'Drag along a road to upgrade it',
    roundabout: 'Tap a junction where three or more roads meet',
    erase: 'Drag over roads to get them back',
  };
  function pickTool(next: Tool): void {
    tool = next;
    radios[next].checked = true;
    say(TOOL_HINT[next]);
  }

  /** Last thing refused in this drag, so one drag complains once. */
  let refused = '';
  function useTool(from: number | null, cell: number): void {
    let problem = '';
    if (tool === 'road') {
      if (from === null) return;
      const result = game.join(from, cell);
      if (result === 'ok') sound.pave();
      if (result === 'no-roads') problem = game.stock.roads > 0 ? 'Rough country takes 2 roads per tile.' : 'No roads left. Erase some or wait for tomorrow.';
      if (result === 'no-bridges') problem = 'No bridges left. Go around, or ask for more at dawn.';
      if (result === 'blocked') problem = 'Another road is in the way. Go around it.';
      if (result === 'outside') problem = 'That’s past the edge of town. It spreads as more people head out.';
      if (result === 'rock') problem = 'You can’t build on the ranges. Go through a gap.';
      if (result === 'zoned') problem = 'That lot is set aside. Go around it.';
    } else if (tool === 'freeway') {
      const result = game.addFreeway(cell);
      if (result === 'ok') sound.pave();
      if (result === 'none') problem = 'No freeway upgrades left. Look for them at dawn.';
      if (result === 'no-road') problem = 'Freeways go on top of a road.';
    } else if (tool === 'roundabout') {
      const result = game.addRoundabout(cell);
      if (result === 'ok') sound.opened();
      if (result === 'none') problem = 'No roundabouts left. Look for them at dawn.';
      if (result === 'no-junction') problem = 'Roundabouts go where three or more roads meet.';
    } else if (game.erase(cell)) {
      sound.dig();
    }
    if (problem && problem !== refused) refuse(problem);
    refused = problem || refused;
    updateHud();
  }

  // ---------- Pointer ----------

  const pointers = new Map<number, { x: number; y: number }>();
  let strokeCell: number | null = null;
  /** A building pressed but not dragged from. */
  let tapped: Building | undefined;
  let strokeFrom = { x: 0, y: 0 };

  const toMap = (p: { x: number; y: number }) => ({
    x: (p.x - view.camera.x) / view.camera.scale,
    y: (p.y - view.camera.y) / view.camera.scale,
  });
  const cellUnder = (p: { x: number; y: number }, reach?: number) => {
    const at = toMap(p);
    return cellFrom(at.x, at.y, reach);
  };

  function moveStroke(to: { x: number; y: number }): void {
    // Sample along the drag. Corners are ignored, so it can graze a cell without paving it.
    const steps = Math.max(1, Math.ceil(Math.hypot(to.x - strokeFrom.x, to.y - strokeFrom.y) / (view.camera.scale * 0.2)));
    for (let i = 1; i <= steps; i++) {
      const point = {
        x: strokeFrom.x + ((to.x - strokeFrom.x) * i) / steps,
        y: strokeFrom.y + ((to.y - strokeFrom.y) * i) / steps,
      };
      const cell = cellUnder(point, 0.7);
      if (cell === null || cell === strokeCell) continue;
      const way = strokeCell === null ? [cell] : cellsBetween(strokeCell, cell, (c) => game.isWater(c) || game.isRock(c) || game.zoned.has(c));
      tapped = undefined;
      for (const next of way) {
        useTool(strokeCell, next);
        strokeCell = next;
      }
      view.cursor = cell;
    }
    strokeFrom = to;
  }

  /** Names can be hidden when the map's busy, so a tap says what's there. */
  function describe({ name, kind, serves, queue, patience }: Building): string {
    if (kind === 'suburb') return `${name}: home for ${kindName(serves, city).toLowerCase()}`;
    return `${name}: ${count(queue.length, 'job')} in the queue, ${Math.ceil(patience)}% patience`;
  }

  function endStroke(): void {
    view.drawing = false;
    strokeCell = null;
    refused = '';
  }

  canvas.addEventListener('pointerdown', (event) => {
    if (mode !== 'playing' || (event.pointerType === 'mouse' && event.button !== 0)) return;
    canvas.setPointerCapture(event.pointerId);
    const point = { x: event.offsetX, y: event.offsetY };
    pointers.set(event.pointerId, point);
    endStroke();
    tapped = undefined;
    if (pointers.size > 1) return; // two fingers zoom and pan
    const cell = cellUnder(point);
    if (cell === null) return;
    view.drawing = true;
    view.cursor = strokeCell = cell;
    strokeFrom = point;
    if (tool !== 'road') useTool(null, cell);
    else tapped = game.buildings.get(cell);
  });
  canvas.addEventListener('pointermove', (event) => {
    const point = { x: event.offsetX, y: event.offsetY };
    const before = pointers.get(event.pointerId);
    if (!before) {
      if (event.pointerType === 'mouse' && mode === 'playing') view.cursor = cellUnder(point);
      return;
    }
    if (pointers.size === 2) {
      const other = [...pointers].find(([id]) => id !== event.pointerId)![1];
      const spread = (p: { x: number; y: number }) => Math.hypot(p.x - other.x, p.y - other.y) || 1;
      setCamera(view.camera.x + (point.x - before.x) / 2, view.camera.y + (point.y - before.y) / 2);
      zoomAt((point.x + other.x) / 2, (point.y + other.y) / 2, spread(point) / spread(before));
    } else if (view.drawing) {
      moveStroke(point);
    }
    pointers.set(event.pointerId, point);
  });
  canvas.addEventListener('lostpointercapture', (event) => {
    pointers.delete(event.pointerId);
    endStroke();
    if (tapped && mode === 'playing') say(describe(tapped));
    tapped = undefined;
    if (event.pointerType !== 'mouse') view.cursor = null;
  });
  canvas.addEventListener('pointerleave', () => {
    if (pointers.size === 0) view.cursor = null;
  });
  canvas.addEventListener(
    'wheel',
    (event) => {
      if (mode !== 'playing') return;
      event.preventDefault();
      zoomAt(event.offsetX, event.offsetY, Math.exp(-event.deltaY * 0.0015));
    },
    { passive: false },
  );

  // ---------- Keyboard ----------

  canvas.addEventListener('keydown', (event) => {
    if (mode !== 'playing' || event.ctrlKey || event.metaKey || event.altKey) return;
    const { left, top, right, bottom } = game.bounds;
    const cell = view.cursor ?? cellAt((left + right) >> 1, (top + bottom) >> 1);
    const row = Math.floor(cell / COLS);
    const step = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -COLS, ArrowDown: COLS }[event.key];
    if (step !== undefined) {
      event.preventDefault();
      const next = cell + step;
      const sameRow = Math.floor(next / COLS) === row;
      if (!game.inside(next) || (Math.abs(step) === 1 && !sameRow)) return;
      view.cursor = next;
      if (view.drawing && NEIGHBOURS[cell]!.includes(next)) {
        useTool(cell, next);
        strokeCell = next;
      }
    } else if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      view.cursor = cell;
      if (view.drawing) {
        endStroke();
        say('Stopped');
      } else {
        view.drawing = true;
        strokeCell = cell;
        if (tool !== 'road') useTool(null, cell);
        else say('Drawing. Arrows lay road, Enter stops.');
      }
    }
  });
  document.addEventListener(
    'keydown',
    (event) => {
      if (event.ctrlKey || event.metaKey || event.altKey) return;
      if (mode === 'playing') {
        const picked = TOOLS[Number(event.key) - 1];
        if (picked) pickTool(picked[0]);
        else if (event.key === 'p' || event.key === 'Escape') pause();
      } else if (mode === 'paused' && (event.key === 'p' || event.key === 'Escape')) resume();
    },
    { signal },
  );

  // ---------- Overlays ----------

  function show(panel: HTMLElement): void {
    endStroke();
    play.inert = true;
    overlay.replaceChildren(panel);
    overlay.hidden = false;
    overlay.scrollTop = 0;
    panel.querySelector<HTMLElement>('h2')?.focus({ preventScroll: true });
  }
  const panel = (title: string, ...children: (Node | string)[]) =>
    el('section', { className: 'arvo-peak__panel enter' }, el('h2', { tabIndex: -1 }, title), ...children);
  const action = (className: string, node: IconNode, label: string, run: () => void) => {
    const b = button(className, node, label);
    b.addEventListener('click', run);
    return b;
  };

  function legend(at?: City): HTMLElement {
    const list = el('ul', { className: 'arvo-peak__legend' });
    list.setAttribute('role', 'list');
    for (const kind of KINDS) {
      const badge = el('canvas', { width: 64, height: 64 });
      badge.setAttribute('aria-hidden', 'true');
      drawBadge(badge.getContext('2d')!, kind, 32, 32, 24, at);
      list.append(el('li', {}, badge, kindName(kind, at)));
    }
    return list;
  }

  function showMenu(): void {
    mode = 'menu';
    const cards = el('div', { className: 'arvo-peak__cities' });
    for (const option of CITIES) {
      const art = el('canvas', { width: 320, height: 240 });
      art.setAttribute('aria-hidden', 'true');
      const scale = 320 / MAP_WIDTH;
      drawTerrain(art.getContext('2d')!, option, {
        width: 320, height: 240, ratio: 1, bounds: FULL, camera: { scale, x: 0, y: (240 - MAP_HEIGHT * scale) / 2 },
      });
      const best = readBest(option);
      const card = el(
        'button',
        { type: 'button', className: 'arvo-peak__city' },
        art,
        el(
          'span',
          {},
          el('b', {}, option.name),
          el('span', {}, option.blurb),
          el('span', { className: 'arvo-peak__best' }, best ? `Best: ${count(best.trips, 'trip')}, day ${best.day}` : 'Not played yet'),
        ),
      );
      card.addEventListener('click', () => {
        sound.start();
        start(option);
      });
      cards.append(card);
    }
    show(
      panel(
        'Pick a city',
        el('p', {}, 'Join each home to a place with the same colour and shape. Jobs pile up at each place: solid markers need someone, outlined ones have someone on the way. Leave jobs too long and the place loses patience. If any place runs out, the game’s over.'),
        legend(),
        cards,
        ...(PLANNED.length > 0 ? [el('p', { className: 'arvo-peak__note' }, `On the drawing board: ${PLANNED.join(', ')}.`)] : []),
      ),
    );
  }

  function pause(): void {
    if (mode !== 'playing') return;
    mode = 'paused';
    const soundButton = button('arvo-peak__toggle', Volume2, 'Sound');
    soundButton.setAttribute('aria-pressed', String(sound.on));
    soundButton.addEventListener('click', () => {
      sound.on = !sound.on;
      soundButton.setAttribute('aria-pressed', String(sound.on));
      save('arvo-peak:sound', sound.on ? 'on' : 'off');
      sound.opened();
    });
    show(
      panel(
        'Paused',
        el('p', {}, `${city.name}, day ${game.day}. ${count(game.trips, 'trip')} so far.`),
        legend(city),
        el('p', { className: 'arvo-peak__note' }, 'Tap a building to see what it is. Pinch or scroll to zoom. Keys: 1 to 4 pick a tool, P pauses.'),
        el(
          'div',
          { className: 'arvo-peak__actions' },
          action('btn--primary', Play, 'Resume', resume),
          soundButton,
          action('', RotateCcw, 'Restart', () => start(city)),
          action('', MapIcon, 'Change city', showMenu),
        ),
      ),
    );
  }

  function resume(): void {
    mode = 'playing';
    overlay.hidden = true;
    overlay.replaceChildren();
    play.inert = false;
    canvas.focus({ preventScroll: true });
    owed = 0;
    wake();
  }

  function showDawn(offers: GrantId[]): void {
    mode = 'dawn';
    sound.dawn();
    const choices = el('div', { className: 'arvo-peak__grants' });
    for (const id of offers) {
      const [title, text] = GRANT_TEXT[id];
      const choice = el('button', { type: 'button', className: 'arvo-peak__grant' }, el('b', {}, title), el('span', {}, text));
      choice.addEventListener('click', () => {
        game.accept(id);
        updateHud();
        resume();
        say(`Day ${game.day}. ${title} and 8 roads added.`);
      });
      choices.append(choice);
    }
    show(
      panel(
        `Day ${game.day} done`,
        el('p', {}, `${count(game.trips, 'trip')} so far. Council has 8 more roads for you, plus one of these:`),
        choices,
      ),
    );
  }

  function showOver(place: string): void {
    mode = 'over';
    sound.over();
    const best = readBest(city);
    const record = !best || game.trips > best.trips;
    if (record) save(bestKey(city), JSON.stringify({ trips: game.trips, day: game.day }));
    show(
      panel(
        `${place} has had enough`,
        el('p', {}, `People were taking too long to get there, so that’s it for ${city.name}.`),
        el('p', { className: 'arvo-peak__score' }, `${count(game.trips, 'trip')} in ${count(game.day, 'day')}`),
        el('p', {}, record ? 'That’s your best run here.' : `Your best here is ${count(best.trips, 'trip')}.`),
        el(
          'div',
          { className: 'arvo-peak__actions' },
          action('btn--primary', RotateCcw, 'Try again', () => start(city)),
          action('', Building2, 'Change city', showMenu),
        ),
      ),
    );
  }

  function start(next: City): void {
    city = next;
    game = new Game(city);
    zoom = 1;
    view.bounds = game.bounds;
    view.puffs = [];
    view.cursor = null;
    setCamera(0, 0);
    setFast(false);
    pickTool('road');
    updateHud();
    resume();
    say(`Drag a road from each ${homeName(city)} to the place with the same colour.`);
  }

  function setFast(on: boolean): void {
    fast = on;
    fastButton.setAttribute('aria-pressed', String(on));
  }
  fastButton.addEventListener('click', () => setFast(!fast));
  pauseButton.addEventListener('click', pause);

  // ---------- Loop ----------

  function handle(event: GameEvent): void {
    const weather = WEATHER_TEXT[city.weather];
    if (event.type === 'opened') {
      const { building } = event;
      sound.opened();
      view.puffs.push({ cell: building.cell, good: true, age: 0 });
      say(building.kind === 'suburb' ? `New ${homeName(city)}: ${building.name}, for ${kindName(building.serves, city).toLowerCase()}` : `Now open: ${building.name} (${kindName(building.kind, city).toLowerCase()})`);
    } else if (event.type === 'arrived') {
      sound.arrive();
      view.puffs.push({ cell: event.cell, good: true, age: 0 });
    } else if (event.type === 'impatient') {
      const { building, urgent } = event;
      sound.lost();
      view.puffs.push({ cell: building.cell, good: false, age: 0 });
      say(urgent ? `${building.name} is nearly out of patience!` : `People are taking too long to reach ${building.name}.`, urgent);
    } else if (event.type === 'warning') say(weather[0]!);
    else if (event.type === 'weather') say(weather[1]!, !game.soothed);
    else if (event.type === 'cleared') say(weather[2]!);
    else if (event.type === 'spread') say(event.full ? `That’s all of ${city.name} open for building.` : `${city.name} is spreading. There’s more room to build.`);
    else if (event.type === 'dawn') showDawn(event.offers);
    else if (event.type === 'over') showOver(event.building.name);
  }

  function tick(now: number): void {
    const dt = Math.min((now - last) / 1000, 0.1);
    last = now;
    view.clock += dt;
    for (const puff of view.puffs) puff.age += dt;
    view.puffs = view.puffs.filter((puff) => puff.age < 0.7);
    owed += dt * (fast ? 2.5 : 1);
    while (owed >= STEP && mode === 'playing') {
      owed -= STEP;
      game.step(STEP);
      for (const event of game.events.splice(0)) handle(event);
    }
    followSpread(dt);
    updateHud();
    draw();
    frame = mode === 'playing' ? requestAnimationFrame(tick) : 0;
  }
  function wake(): void {
    if (frame || document.hidden || mode !== 'playing') return;
    last = performance.now();
    frame = requestAnimationFrame(tick);
  }
  document.addEventListener(
    'visibilitychange',
    () => {
      if (!document.hidden) return wake();
      cancelAnimationFrame(frame);
      frame = 0;
      pause();
    },
    { signal },
  );

  updateHud();
  showMenu();

  return () => {
    cancelAnimationFrame(frame);
    clearTimeout(toastTimer);
    resizer.disconnect();
    sound.close();
    mode = 'menu';
  };
}
