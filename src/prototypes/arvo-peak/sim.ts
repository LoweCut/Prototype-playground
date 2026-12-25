import { COLS, KINDS, ROWS, extraName, type City, type Kind, type Site, type Weather } from './cities';

export const DAY = 110; // seconds from 6 am to 10 pm
const GAP = 0.34; // cells between cars
const SPEED = 1.6; // cells per second
const FAST = 1.8; // freeway multiplier
// A job's fair time, from coming up until someone arrives, grows with distance.
const FAIR_BASE = 34; // seconds
const FAIR_PER_CELL = 1.5; // seconds, against about 0.6 on an empty road
const DRAIN = 0.4; // patience a place loses each second per late job
const MAX_DRAIN = 1.2;
const CALM = 0.6; // patience regained each second while nothing is late
const MAX_QUEUE = 10;
const DEMAND = 1.12; // times as many orders each day
const CARS = 2; // at each home
const CYCLONE_TIME = 34; // seconds to cross the map
/** Cells from a cyclone's eye where roads are slowed. */
export const CYCLONE_REACH = 3;
const DUST_TIME = 26; // seconds for a dust storm to cross the map
/** Cells from the middle of a dust storm to its edge. */
export const DUST_REACH = 2.5;
const STRIKE_EVERY = 2.2; // seconds between lightning strikes
/** Seconds a struck bit of road stays slow. */
export const STRIKE_TIME = 7;
const BAYS = 5; // cars a place can hold

// Each order makes the city this much bigger, so it spreads exponentially.
const SPREAD = 0.007;
const START_SIZE = 9; // cells across and down, at least

/** The part of the map that's open for building. `right` and `bottom` are just past the end. */
export interface Bounds {
  left: number;
  top: number;
  right: number;
  bottom: number;
}
export const FULL: Bounds = { left: 0, top: 0, right: COLS, bottom: ROWS };

/** Stretch bounds to take in a cell, with a cell of margin where the map allows. */
const around = (b: Bounds, col: number, row: number): Bounds => ({
  left: Math.max(0, Math.min(b.left, col - 1)),
  top: Math.max(0, Math.min(b.top, row - 1)),
  right: Math.min(COLS, Math.max(b.right, col + 2)),
  bottom: Math.min(ROWS, Math.max(b.bottom, row + 2)),
});
const areaOf = (b: Bounds) => (b.right - b.left) * (b.bottom - b.top);

export interface Tile {
  freeway: boolean;
  roundabout: boolean;
}

/** Something a place needs one person for. It waits there until they arrive. */
export interface Job {
  age: number;
  /** Seconds it can take before it counts as late. */
  fair: number;
  /** Someone's on the way. */
  taken: boolean;
}

export interface Building {
  cell: number;
  name: string;
  kind: Kind | 'suburb';
  born: number;
  /** The kind of place its people go to, or for a place, its own kind. */
  serves: Kind;
  /** Homes only. */
  carsHome: number;
  /** The rest is for places only. */
  queue: Job[];
  nextJob: number;
  /** 0 to 100. Falls while jobs here are late; at 0 the game ends. */
  patience: number;
  /** Jobs running late right now. */
  late: number;
  /** Cars here now. */
  parked: number;
}

export interface Car {
  home: Building;
  place: Building;
  state: 'out' | 'parked' | 'back';
  job: Job;
  path: number[];
  /** Driving from path[at] to path[at + 1], `p` of the way there. */
  at: number;
  p: number;
  wait: number;
  timer: number;
}

export type GrantId = 'roads' | 'bridges' | 'roundabouts' | 'freeways';
export type Stock = Record<GrantId, number>;
export const GRANTS: Record<GrantId, number> = { roads: 12, bridges: 2, roundabouts: 2, freeways: 8 };

export type GameEvent =
  | { type: 'opened'; building: Building }
  | { type: 'arrived'; cell: number }
  /** A place's patience has dropped below half, or to its last quarter. */
  | { type: 'impatient'; building: Building; urgent: boolean }
  | { type: 'strike' }
  | { type: 'warning' | 'weather' | 'cleared' }
  /** There's more land to build on, for the first time or the last. */
  | { type: 'spread'; full: boolean }
  | { type: 'dawn'; offers: GrantId[] }
  | { type: 'over'; building: Building };

/** Why a road couldn't go somewhere, or 'ok' / 'same' when nothing changed. */
export type BuildResult = 'ok' | 'same' | 'no-roads' | 'no-bridges' | 'zoned' | 'blocked' | 'rock' | 'outside';

export const cellAt = (col: number, row: number) => row * COLS + col;
const cellCount = COLS * ROWS;

const colOf = (cell: number) => cell % COLS;
const rowOf = (cell: number) => Math.floor(cell / COLS);

/** The eight cells around each one, straight neighbours first. */
export const NEIGHBOURS: number[][] = Array.from({ length: cellCount }, (_, cell) =>
  [[-1, 0], [1, 0], [0, -1], [0, 1], [-1, -1], [1, -1], [-1, 1], [1, 1]]
    .map(([dc, dr]) => [colOf(cell) + dc!, rowOf(cell) + dr!] as const)
    .filter(([c, r]) => c >= 0 && c < COLS && r >= 0 && r < ROWS)
    .map(([c, r]) => cellAt(c, r)),
);

/** The two cells a diagonal step squeezes between. Empty for straight steps. */
function corners(a: number, b: number): number[] {
  if (colOf(a) === colOf(b) || rowOf(a) === rowOf(b)) return [];
  return [cellAt(colOf(a), rowOf(b)), cellAt(colOf(b), rowOf(a))];
}
const stepLength = (a: number, b: number) => (corners(a, b).length > 0 ? Math.SQRT2 : 1);

const bump = (hour: number, centre: number, width: number) => Math.exp(-(((hour - centre) / width) ** 2));

/** How much each kind of trip is wanted at an hour of the day. */
function demand(kind: Kind, hour: number): number {
  if (kind === 'work') return 1.3 * bump(hour, 8, 2.2) + 0.15;
  if (kind === 'beach') return bump(hour, 12, 2.6);
  if (kind === 'shops') return bump(hour, 14.5, 3);
  return 1.4 * bump(hour, 18, 1.8);
}

export class Game {
  time = 0; // seconds into the day
  day = 1;
  trips = 0;
  over = false;
  stock: Stock;
  tiles = new Map<number, Tile>();
  links = new Map<number, Set<number>>();
  buildings = new Map<number, Building>();
  /** Land set aside for buildings that haven't opened. Roads can't cross it. */
  zoned = new Set<number>();
  cars: Car[] = [];
  weather: 'clear' | 'warning' | 'on' = 'clear';
  events: GameEvent[] = [];

  bounds: Bounds;

  /** Road cells hit by lightning, and the seconds until each is clear. */
  struck = new Map<number, number>();
  private nextStrike = 0;

  private clock = 0;
  /** Everything ever asked for, which is what makes the city spread. */
  private orders = 0;
  private startBounds: Bounds;
  private startArea: number;
  /** How far the bounds have gone from where they started to the full map. */
  private spread = 0;
  private lanes = new Map<number, Car[]>();
  private ready = new Map<number, number>();
  private suburbs: Site[];
  private places: City['places'];
  private nextSuburb = 40;
  private nextPlace = 75;
  private weatherAt = Infinity;
  private weatherLeft = 0;
  /** Rows a cyclone starts at, bends towards and leaves by. */
  private track: [number, number, number] = [2, 4, 5];

  constructor(
    readonly city: City,
    private random: () => number = Math.random,
  ) {
    this.stock = { roads: city.roads ?? 26, bridges: city.bridges, roundabouts: city.roundabouts ?? 1, freeways: 0 };
    const majors = city.majors ?? 3;
    this.suburbs = [
      ...city.suburbs.slice(0, 3),
      ...this.shuffle(city.suburbs.slice(3, majors)),
      ...this.shuffle(city.suburbs.slice(majors)),
    ];
    this.places = { ...city.places };
    for (const kind of KINDS) {
      const [first, ...rest] = city.places[kind];
      this.places[kind] = [first!, ...this.shuffle(rest)];
    }
    for (const [, col, row] of [...city.suburbs, ...KINDS.flatMap((k) => city.places[k])]) {
      this.zoned.add(cellAt(col, row));
    }
    let start: Bounds = { left: COLS, top: ROWS, right: 0, bottom: 0 };
    for (const [, col, row] of [...city.suburbs.slice(0, 3), city.places.work[0]!, city.places.beach[0]!]) start = around(start, col, row);
    while (start.right - start.left < START_SIZE) start = { ...start, left: Math.max(0, start.left - 1), right: Math.min(COLS, start.right + 1) };
    while (start.bottom - start.top < START_SIZE) start = { ...start, top: Math.max(0, start.top - 1), bottom: Math.min(ROWS, start.bottom + 1) };
    this.bounds = this.startBounds = start;
    this.startArea = areaOf(start);
    this.openPlace('work');
    this.openPlace('beach');
    for (let i = 0; i < 3; i++) this.openSuburb();
    this.planWeather();
  }

  get hour(): number {
    return 6 + (16 * this.time) / DAY;
  }

  terrain(cell: number): string {
    return this.city.map[Math.floor(cell / COLS)]![cell % COLS]!;
  }

  isRock(cell: number): boolean {
    return this.terrain(cell) === '#';
  }

  isWater(cell: number): boolean {
    return this.terrain(cell) === '~';
  }

  /** Whether the city has spread as far as this cell. */
  inside(cell: number): boolean {
    const { left, top, right, bottom } = this.bounds;
    return colOf(cell) >= left && colOf(cell) < right && rowOf(cell) >= top && rowOf(cell) < bottom;
  }

  private updateBounds(): void {
    const before = areaOf(this.bounds);
    const full = areaOf(FULL);
    if (before === full) return;
    const target = Math.min(full, this.startArea * Math.exp(SPREAD * this.orders));
    const s = this.startBounds;
    const at = (t: number): Bounds => ({
      left: Math.round(s.left * (1 - t)),
      top: Math.round(s.top * (1 - t)),
      right: Math.round(s.right + (COLS - s.right) * t),
      bottom: Math.round(s.bottom + (ROWS - s.bottom) * t),
    });
    while (this.spread < 1 && areaOf(at(this.spread)) < target) this.spread = Math.min(1, this.spread + 0.01);
    this.bounds = at(this.spread);
    const after = areaOf(this.bounds);
    if (after > before && (after === full || before === this.startArea)) this.events.push({ type: 'spread', full: after === full });
  }

  /**
   * Take a named site from the list: the first one the city has reached or,
   * if `stretch` is set, the nearest one, with the city growing out to it.
   */
  private takeSite(sites: Site[], stretch: boolean): Site | undefined {
    let index = sites.findIndex(([, col, row]) => this.inside(cellAt(col, row)));
    if (index < 0 && stretch && sites.length > 0) {
      const extra = sites.map(([, col, row]) => areaOf(around(this.bounds, col, row)));
      index = extra.indexOf(Math.min(...extra));
      const [, col, row] = sites[index]!;
      this.startBounds = around(this.startBounds, col, row);
      this.updateBounds();
    }
    return index < 0 ? undefined : sites.splice(index, 1)[0];
  }

  linksOf(cell: number): Set<number> {
    let set = this.links.get(cell);
    if (!set) this.links.set(cell, (set = new Set()));
    return set;
  }

  /**
   * Road this city's weather slows: low road beside water in a flood, any road
   * in a blizzard, road under a cyclone, road
   * in a dust storm, road just hit by lightning, road
   * through bush in a gully wind. Bridges and freeways are safe from both, but
   * not from fog, which settles on the water and everything beside it.
   */
  exposed(cell: number): boolean {
    const tile = this.tiles.get(cell);
    if (!tile) return false;
    const byWater = () => NEIGHBOURS[cell]!.some((n) => this.isWater(n));
    if (this.city.weather === 'fog') return this.isWater(cell) || byWater();
    if (tile.freeway) return false;
    if (this.city.weather === 'dust') return this.dust !== null && Math.abs(colOf(cell) - this.dust) <= DUST_REACH;
    if (this.city.weather === 'lightning') return this.struck.has(cell);
    if (this.city.weather === 'blizzard') return true; // only freeways get ploughed
    if (this.city.weather === 'cyclone') {
      const eye = this.cyclone;
      return !!eye && Math.hypot(colOf(cell) - eye.col, rowOf(cell) - eye.row) <= CYCLONE_REACH;
    }
    if (this.city.weather === 'wind') return this.terrain(cell) === '^';
    return this.city.weather === 'flood' && !this.isWater(cell) && byWater();
  }

  // ---------- Building ----------

  /** A diagonal can't slip across a river, between rocks or through another diagonal. */
  isBlocked(a: number, b: number): boolean {
    const [c, d] = corners(a, b);
    if (c === undefined || d === undefined) return false;
    return this.linksOf(c).has(d) || (this.isRock(c) && this.isRock(d)) || (this.isWater(c) && this.isWater(d) && !this.isWater(a) && !this.isWater(b));
  }

  /** Like connect, but a blocked diagonal goes by way of a corner instead. */
  join(a: number, b: number): BuildResult {
    const result = this.connect(a, b);
    if (result !== 'blocked') return result;
    const via = corners(a, b).filter((c) => this.inside(c) && !this.isRock(c) && !this.zoned.has(c) && !this.buildings.has(c));
    const bare = (c: number) => (this.tiles.has(c) ? 0 : 1);
    via.sort((c, d) => bare(c) - bare(d));
    if (via[0] === undefined) return 'blocked';
    const first = this.connect(a, via[0]);
    return first === 'ok' || first === 'same' ? this.connect(via[0], b) : first;
  }

  /** Join two neighbouring cells, paving either one if it's bare. */
  connect(a: number, b: number): BuildResult {
    if (this.linksOf(a).has(b)) return 'same';
    if (!this.inside(a) || !this.inside(b)) return 'outside';
    if (this.zoned.has(a) || this.zoned.has(b)) return 'zoned';
    if (this.isRock(a) || this.isRock(b)) return 'rock';
    if (this.isBlocked(a, b)) return 'blocked';
    let roads = 0;
    let bridges = 0;
    const bare = [a, b].filter((cell) => !this.tiles.has(cell) && !this.buildings.has(cell));
    for (const cell of bare) {
      if (this.isWater(cell)) bridges++;
      else roads += this.roadCost(cell);
    }
    if (bridges > this.stock.bridges) return 'no-bridges';
    if (roads > this.stock.roads) return 'no-roads';
    this.stock.bridges -= bridges;
    this.stock.roads -= roads;
    for (const cell of bare) this.tiles.set(cell, { freeway: false, roundabout: false });
    this.linksOf(a).add(b);
    this.linksOf(b).add(a);
    return 'ok';
  }

  /** Remove everything the player built on a cell and hand the parts back. */
  erase(cell: number): boolean {
    const links = this.linksOf(cell);
    const tile = this.tiles.get(cell);
    if (!tile && links.size === 0) return false;
    const touched = [...links];
    for (const other of touched) this.linksOf(other).delete(cell);
    links.clear();
    if (tile) this.scrap(cell, tile);
    for (const other of touched) {
      const rest = this.tiles.get(other);
      if (!rest) continue;
      const size = this.linksOf(other).size;
      if (size === 0) this.scrap(other, rest); // a lone tile joins nothing
      else if (size < 3 && rest.roundabout) {
        rest.roundabout = false;
        this.stock.roundabouts++;
      }
    }
    this.reroute();
    return true;
  }

  addFreeway(cell: number): 'ok' | 'same' | 'none' | 'no-road' {
    const tile = this.tiles.get(cell);
    if (!tile) return 'no-road';
    if (tile.freeway) return 'same';
    if (this.stock.freeways < 1) return 'none';
    this.stock.freeways--;
    tile.freeway = true;
    return 'ok';
  }

  addRoundabout(cell: number): 'ok' | 'same' | 'none' | 'no-junction' {
    const tile = this.tiles.get(cell);
    if (!tile || this.linksOf(cell).size < 3) return 'no-junction';
    if (tile.roundabout) return 'same';
    if (this.stock.roundabouts < 1) return 'none';
    this.stock.roundabouts--;
    tile.roundabout = true;
    return 'ok';
  }

  private roadCost(cell: number): number {
    return this.terrain(cell) === '^' ? 2 : 1;
  }

  private scrap(cell: number, tile: Tile): void {
    if (this.isWater(cell)) this.stock.bridges++;
    else this.stock.roads += this.roadCost(cell);
    if (tile.freeway) this.stock.freeways++;
    if (tile.roundabout) this.stock.roundabouts++;
    this.tiles.delete(cell);
  }

  /** Start the next day with the chosen grant. */
  accept(grant: GrantId): void {
    this.stock.roads += 8;
    this.stock[grant] += GRANTS[grant];
    this.day++;
    this.time = 0;
    this.planWeather();
  }

  // ---------- Time ----------

  step(dt: number): void {
    if (this.over || this.time >= DAY) return;
    this.time += dt;
    this.clock += dt;
    this.growCity(dt);
    this.updateWeather(dt);
    this.updatePlaces(dt);
    this.moveCars(dt);
    const angry = this.updatePatience(dt);
    if (angry) {
      this.over = true;
      this.events.push({ type: 'over', building: angry });
    } else if (this.time >= DAY) {
      if (this.weather !== 'clear') this.clearWeather();
      const offers = this.shuffle(Object.keys(GRANTS) as GrantId[]).slice(0, 2);
      this.events.push({ type: 'dawn', offers });
    }
  }

  private growCity(dt: number): void {
    this.nextSuburb -= dt;
    if (this.nextSuburb <= 0) {
      this.openSuburb();
      this.nextSuburb = Math.max(24, 42 - this.day * 2);
    }
    this.nextPlace -= dt;
    if (this.nextPlace <= 0) {
      // Shops then footy arrive first; after that, take turns so every kind keeps growing.
      const [kind] = [...KINDS].sort((a, b) => this.count(a, false) - this.count(b, false));
      this.openPlace(kind!);
      this.nextPlace = Math.max(45, 85 - this.day * 5);
    }
  }

  private count(kind: Kind, homes: boolean): number {
    return [...this.buildings.values()].filter((b) => b.serves === kind && (b.kind === 'suburb') === homes).length;
  }

  /** Open a home for whichever open kind has the fewest homes per place. */
  private openSuburb(): void {
    const need = (kind: Kind) => this.count(kind, true) / this.count(kind, false);
    const kinds = KINDS.filter((kind) => this.count(kind, false) > 0).sort((a, b) => need(a) - need(b));
    const site = this.takeSite(this.suburbs, false) ?? this.findSite('suburb', kinds[0]!) ?? this.takeSite(this.suburbs, true);
    if (site) this.open(site, 'suburb', kinds[0]!);
  }

  private openPlace(kind: Kind): void {
    const sites = this.places[kind];
    const first = this.count(kind, false) === 0;
    const site = this.takeSite(sites, first) ?? this.findSite(kind, kind) ?? this.takeSite(sites, true);
    if (!site) return;
    this.open(site, kind, kind);
    // The first of its kind needs somebody to go there.
    if (this.clock > 0 && this.count(kind, true) === 0) this.openSuburb();
  }

  /**
   * Somewhere free for the city to grow once its named sites are used up: open
   * land with room around it and clear of any gap in the ranges, a fair drive from what it needs to reach.
   */
  private findSite(kind: Building['kind'], serves: Kind): Site | null {
    const all = [...this.buildings.values()];
    const names = new Set(all.map((b) => b.name));
    const partners = all.filter((b) => b.serves === serves && (b.kind === 'suburb') !== (kind === 'suburb'));
    const gap = (cell: number, b: Building) => Math.hypot(colOf(cell) - colOf(b.cell), rowOf(cell) - rowOf(b.cell));
    // Real beaches need water. Perisher's slopes don't.
    const coastal = kind === 'beach' && !this.city.kinds?.beach;
    const sites: Site[] = [];
    for (let cell = 0; cell < cellCount; cell++) {
      if (!this.inside(cell) || this.terrain(cell) !== '.' || this.tiles.has(cell) || this.zoned.has(cell) || this.buildings.has(cell)) continue;
      const near = NEIGHBOURS[cell]!;
      if (near.some((n) => this.buildings.has(n) || this.isRock(n)) || (coastal && !near.some((n) => this.isWater(n)))) continue;
      if (near.filter((n) => !this.isWater(n) && !this.isRock(n) && !this.zoned.has(n)).length < 3) continue;
      if (partners.length > 0 && !partners.some((b) => gap(cell, b) >= 2 && gap(cell, b) <= 6)) continue;
      const [town] = all.filter((b) => b.kind === 'suburb' && !/ (North|South|East|West)$/.test(b.name)).sort((a, b) => gap(cell, a) - gap(cell, b));
      if (!town) continue;
      const across = colOf(cell) - colOf(town.cell);
      const down = rowOf(cell) - rowOf(town.cell);
      const side = Math.abs(across) > Math.abs(down) ? (across > 0 ? 'East' : 'West') : down > 0 ? 'South' : 'North';
      const name = `${town.name} ${kind === 'suburb' ? side : extraName(kind, this.city)}`;
      if (!names.has(name)) sites.push([name, colOf(cell), rowOf(cell)]);
    }
    // Pick from the roomiest few so buildings don't bunch up.
    const room = ([, col, row]: Site) => Math.min(...all.map((b) => gap(cellAt(col, row), b)));
    sites.sort((a, b) => room(b) - room(a));
    return sites[Math.floor(this.random() * Math.ceil(sites.length / 4))] ?? null;
  }

  /** Opened in the last few seconds. */
  isNew(building: Building): boolean {
    return this.clock > 0 && this.clock - building.born < 12;
  }

  private open([name, col, row]: Site, kind: Building['kind'], serves: Kind): void {
    const cell = cellAt(col, row);
    const building: Building = {
      cell, name, kind, serves, born: this.clock, carsHome: CARS, queue: [],
      nextJob: this.clock === 0 ? 10 : 22, patience: 100, late: 0, parked: 0,
    };
    this.zoned.delete(cell);
    this.buildings.set(cell, building);
    if (this.clock > 0) this.events.push({ type: 'opened', building });
  }

  private planWeather(): void {
    const start = { heat: 10, shower: 9 + this.random() * 7, flood: 15, wind: 17.5, surf: 7, fog: 7.5, cyclone: 12, doctor: 13, sitting: 7.5, lightning: 14.5, dust: 13, blizzard: 9 + this.random() * 5 }[this.city.weather];
    const comes = this.day > 1 && (this.city.weather === 'shower' || this.day % 2 === 0);
    this.weatherAt = comes ? ((start - 6) / 16) * DAY : Infinity;
  }

  private updateWeather(dt: number): void {
    if (this.weather === 'on') {
      this.weatherLeft -= dt;
      if (this.city.weather === 'lightning') this.updateLightning(dt);
      if (this.weatherLeft <= 0) this.clearWeather();
    } else if (this.time >= this.weatherAt) {
      this.weatherAt = Infinity;
      this.weather = 'on';
      this.weatherLeft = { heat: 24, surf: 24, sitting: 24, lightning: 24, dust: DUST_TIME, cyclone: CYCLONE_TIME }[this.city.weather as string] ?? 14;
      this.track = [1 + this.random() * 3, 3 + this.random() * 6, 2 + this.random() * 7];
      this.events.push({ type: 'weather' });
    } else if (this.weather === 'clear' && this.time >= this.weatherAt - 6) {
      this.weather = 'warning';
      this.events.push({ type: 'warning' });
    }
  }

  /** Hit a bit of road every so often. Freeways are spared. */
  private updateLightning(dt: number): void {
    for (const [cell, left] of this.struck) {
      if (left > dt) this.struck.set(cell, left - dt);
      else this.struck.delete(cell);
    }
    this.nextStrike -= dt;
    if (this.nextStrike > 0) return;
    this.nextStrike = STRIKE_EVERY;
    const targets = [...this.tiles].filter(([cell, tile]) => !tile.freeway && !this.struck.has(cell)).map(([cell]) => cell);
    const cell = targets[Math.floor(this.random() * targets.length)];
    if (cell === undefined) return;
    this.struck.set(cell, STRIKE_TIME);
    this.events.push({ type: 'strike' });
  }

  /** The column a dust storm has reached, from the west. */
  get dust(): number | null {
    if (this.weather !== 'on' || this.city.weather !== 'dust') return null;
    return (COLS + DUST_REACH * 2) * (1 - this.weatherLeft / DUST_TIME) - DUST_REACH;
  }

  /** The eye of the cyclone, in cells. It curves in from the Coral Sea and out to the west. */
  get cyclone(): { col: number; row: number } | null {
    if (this.weather !== 'on' || this.city.weather !== 'cyclone') return null;
    const t = 1 - this.weatherLeft / CYCLONE_TIME;
    const [start, middle, end] = this.track;
    return { col: 17 - 19 * t, row: start * (1 - t) ** 2 + middle * 2 * t * (1 - t) + end * t ** 2 };
  }

  private clearWeather(): void {
    this.weather = 'clear';
    this.struck.clear();
    this.events.push({ type: 'cleared' });
  }

  /** A cool breeze: patience recovers everywhere, even where jobs are late. */
  get soothed(): boolean {
    return this.weather === 'on' && this.city.weather === 'doctor';
  }

  /** The kind of place the weather, or Parliament, is sending everyone to. */
  get rush(): Kind | null {
    if (this.weather !== 'on') return null;
    return ({ heat: 'beach', surf: 'beach', sitting: 'work' } as Partial<Record<Weather, Kind>>)[this.city.weather] ?? null;
  }

  /** How busy a kind of place is at the moment, around 0.4 to 1.5, or 2 in a rush. */
  private bustle(kind: Kind): number {
    const rushed = this.rush === kind;
    // Surfers don't wait for midday.
    const early = rushed && this.city.weather === 'surf' ? 0.4 : 0;
    const love = (kind === 'beach' ? (this.city.beachLove ?? 1) : 1) * (rushed ? (kind === 'work' ? 1.7 : 2) : 1);
    return 0.4 + (demand(kind, this.hour) + early) * 0.6 * love;
  }

  /** Demand grows by the same share each day, so every run ends eventually. */
  private get growth(): number {
    return DEMAND ** (this.day - 1);
  }

  private updatePlaces(dt: number): void {
    for (const place of this.buildings.values()) {
      if (place.kind === 'suburb') continue;
      place.nextJob -= dt * this.bustle(place.kind) * this.growth;
      if (place.nextJob <= 0) {
        if (place.queue.length < MAX_QUEUE) {
          place.queue.push({ age: 0, fair: this.fairTime(place), taken: false });
          this.orders++;
          this.updateBounds();
        }
        place.nextJob = 6 + this.random() * 4;
      }
      for (const job of place.queue) job.age += dt;
      this.dispatch(place);
    }
  }

  /** How long people should take to get here, judged by the nearest matching home. */
  private fairTime(place: Building): number {
    let nearest = Infinity;
    for (const { cell, kind, serves } of this.buildings.values()) {
      if (kind !== 'suburb' || serves !== place.kind) continue;
      const across = Math.abs(colOf(cell) - colOf(place.cell));
      const down = Math.abs(rowOf(cell) - rowOf(place.cell));
      nearest = Math.min(nearest, Math.max(across, down) + (Math.SQRT2 - 1) * Math.min(across, down));
    }
    return FAIR_BASE + (nearest === Infinity ? 0 : nearest * FAIR_PER_CELL);
  }

  /** The place closest to running out of patience. */
  get leastPatient(): Building {
    let least: Building | undefined;
    for (const b of this.buildings.values()) {
      if (b.kind !== 'suburb' && (!least || b.patience < least.patience)) least = b;
    }
    return least!;
  }

  /** Wear down places whose jobs are late. Returns one that has run out, if any. */
  private updatePatience(dt: number): Building | undefined {
    for (const b of this.buildings.values()) {
      if (b.kind === 'suburb') continue;
      b.late = b.queue.filter((job) => job.age > job.fair).length;
      const before = b.patience;
      const change = this.soothed ? CALM * 3 : b.late > 0 ? -Math.min(MAX_DRAIN, b.late * DRAIN) : CALM;
      b.patience = Math.min(100, Math.max(0, before + change * dt));
      if (b.patience === 0) return b;
      for (const mark of [50, 25]) {
        if (before >= mark && b.patience < mark) this.events.push({ type: 'impatient', building: b, urgent: mark === 25 });
      }
    }
    return undefined;
  }

  /** Send the closest free car from a matching home to the oldest job nobody has taken. */
  private dispatch(place: Building): void {
    const job = place.queue.find((j) => !j.taken);
    if (!job || this.linksOf(place.cell).size === 0) return;
    const ready = (b: Building | undefined) => b?.kind === 'suburb' && b.serves === place.kind && b.carsHome > 0;
    if (![...this.buildings.values()].some(ready)) return;
    const back = this.route(place.cell, (cell) => ready(this.buildings.get(cell)));
    if (!back) return;
    const home = this.buildings.get(back.at(-1)!)!;
    const path = this.route(home.cell, (cell) => cell === place.cell);
    if (!path || !this.hasRoom(path[0]!, path[1]!)) return;
    job.taken = true;
    home.carsHome--;
    const car: Car = { home, place, state: 'out', job, path, at: 0, p: 0, wait: 0, timer: 0 };
    this.cars.push(car);
    this.lane(path[0]!, path[1]!).push(car);
  }

  // ---------- Traffic ----------

  private lane(from: number, to: number): Car[] {
    const key = from * cellCount + to;
    let lane = this.lanes.get(key);
    if (!lane) this.lanes.set(key, (lane = []));
    return lane;
  }

  private hasRoom(from: number, to: number): boolean {
    const last = this.lane(from, to).at(-1);
    return !last || last.p >= GAP / stepLength(from, to);
  }

  /** Share of the way between two cells covered each second. */
  private speed(from: number, to: number): number {
    const fast = this.tiles.get(from)?.freeway && this.tiles.get(to)?.freeway;
    let speed = SPEED * (fast ? FAST : 1);
    if (this.weather === 'on') {
      if (this.city.weather === 'shower') speed *= 0.6;
      if (this.exposed(from) || this.exposed(to)) speed *= ['fog', 'blizzard'].includes(this.city.weather) ? 0.5 : 0.3;
    }
    return speed / stepLength(from, to);
  }

  /** Seconds a junction is held after each car goes through. */
  private hold(cell: number): number {
    if (this.linksOf(cell).size < 3) return 0;
    const tile = this.tiles.get(cell);
    return tile?.roundabout ? 0.14 : tile?.freeway ? 0.32 : 0.46;
  }

  /** Quickest way right now, counting queues. Only the ends can be buildings. */
  route(from: number, isEnd: (cell: number) => boolean): number[] | null {
    const cost = new Map([[from, 0]]);
    const previous = new Map<number, number>();
    const open = new Set([from]);
    while (open.size > 0) {
      let cell = -1;
      for (const c of open) if (cell < 0 || cost.get(c)! < cost.get(cell)!) cell = c;
      open.delete(cell);
      if (cell !== from) {
        if (isEnd(cell)) {
          const path = [cell];
          while (path[0] !== from) path.unshift(previous.get(path[0]!)!);
          return path;
        }
        if (this.buildings.has(cell)) continue;
      }
      for (const next of this.linksOf(cell)) {
        const place = this.buildings.get(next);
        const busy = this.lane(cell, next).length * 0.4 + (place ? place.parked * 0.3 : this.hold(next));
        const total = cost.get(cell)! + 1 / this.speed(cell, next) + busy;
        if (total < (cost.get(next) ?? Infinity)) {
          cost.set(next, total);
          previous.set(next, cell);
          open.add(next);
        }
      }
    }
    return null;
  }

  private moveCars(dt: number): void {
    const waiting = new Map<number, Car[]>();
    for (const [key, lane] of this.lanes) {
      if (lane.length === 0) continue;
      const to = key % cellCount;
      const from = Math.floor(key / cellCount);
      const move = this.speed(from, to) * dt;
      const gap = GAP / stepLength(from, to);
      let limit = 1;
      for (const car of lane) {
        car.p = Math.max(car.p, Math.min(car.p + move, limit));
        limit = car.p - gap;
      }
      const head = lane[0]!;
      if (head.p >= 1) {
        head.wait += dt;
        const queue = waiting.get(to);
        if (queue) queue.push(head);
        else waiting.set(to, [head]);
      }
    }

    for (const [cell, heads] of waiting) {
      heads.sort((a, b) => b.wait - a.wait);
      for (const car of heads) this.enter(cell, car);
    }

    for (const car of [...this.cars]) {
      if (car.state === 'parked' && (car.timer -= dt) <= 0) this.leavePlace(car);
    }
  }

  /** Take a car past the end of its lane if the way is clear. */
  private enter(cell: number, car: Car): void {
    const from = car.path[car.at]!;
    const next = car.path[car.at + 2];
    if (next === undefined) {
      if (car.state === 'out') {
        if (car.place.parked >= BAYS) return;
        car.place.parked++;
        car.state = 'parked';
        car.timer = 1.6;
        this.trips++;
        // The quicker the trip, the happier the place.
        const { place, job } = car;
        place.queue.splice(place.queue.indexOf(job), 1);
        const spare = Math.max(0, 1 - job.age / job.fair);
        place.patience = Math.min(100, place.patience + spare * 10);
        this.events.push({ type: 'arrived', cell });
      } else {
        this.goHome(car);
      }
      this.lane(from, cell).shift();
      return;
    }
    if (this.clock < (this.ready.get(cell) ?? 0)) return;
    // Cars nose in after a long wait, so a full loop can't lock up for good.
    if (!this.hasRoom(cell, next) && car.wait < 6) return;
    this.lane(from, cell).shift();
    this.lane(cell, next).push(car);
    car.at++;
    car.p = 0;
    car.wait = 0;
    this.ready.set(cell, this.clock + this.hold(cell));
  }

  private leavePlace(car: Car): void {
    const path = this.route(car.place.cell, (cell) => cell === car.home.cell);
    if (path && this.hasRoom(path[0]!, path[1]!)) {
      Object.assign(car, { state: 'back', path, at: 0, p: 0, wait: 0 });
      car.place.parked--;
      this.lane(path[0]!, path[1]!).push(car);
    } else if (!path && car.timer < -8) {
      car.place.parked--; // cut off: they get a lift
      this.goHome(car);
    }
  }

  private goHome(car: Car): void {
    car.home.carsHome++;
    this.cars.splice(this.cars.indexOf(car), 1);
  }

  /** After a road goes, send every car whose way is gone another way. */
  private reroute(): void {
    for (const car of [...this.cars]) {
      if (car.state === 'parked') continue;
      const gone = car.path.findIndex((cell, i) => i >= car.at && i + 1 < car.path.length && !this.linksOf(cell).has(car.path[i + 1]!));
      if (gone < 0) continue;
      const from = car.path[car.at]!;
      const to = car.path[car.at + 1]!;
      const goal = car.path.at(-1)!;
      const rest = gone === car.at ? null : this.route(to, (cell) => cell === goal);
      if (rest) {
        car.path = [...car.path.slice(0, car.at + 1), ...rest];
        continue;
      }
      const lane = this.lane(from, to);
      lane.splice(lane.indexOf(car), 1);
      if (car.state === 'out') car.job.taken = false;
      this.goHome(car);
    }
  }

  private shuffle<T>(items: T[]): T[] {
    const list = [...items];
    for (let i = list.length - 1; i > 0; i--) {
      const j = Math.floor(this.random() * (i + 1));
      [list[i], list[j]] = [list[j]!, list[i]!];
    }
    return list;
  }
}
