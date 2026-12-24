import { COLS, KINDS, ROWS, type City, type Kind } from './cities';

export const DAY = 72; // seconds from 6 am to 10 pm
const GAP = 0.34; // cells between cars
const SPEED = 1.9; // cells per second
const FAST = 1.8; // freeway multiplier
// A trip's fair time, from wanting to go until arriving, grows with distance.
const FAIR_BASE = 24; // seconds
const FAIR_PER_CELL = 1; // seconds, against about 0.5 on an empty road
const DRAIN = 1; // patience a suburb loses each second per late trip
const MAX_DRAIN = 2;
const CALM = 0.6; // patience regained each second while nothing is late
const MAX_QUEUE = 8;
/** Cyclones reach this far down the map. */
export const CYCLONE_ROWS = 6;
const BAYS = 5; // cars a place can hold

export interface Tile {
  freeway: boolean;
  roundabout: boolean;
}

export interface Trip {
  kind: Kind;
  age: number;
  /** Seconds it can take before it counts as late. */
  fair: number;
}

export interface Building {
  cell: number;
  name: string;
  kind: Kind | 'suburb';
  born: number;
  /** Suburbs only. */
  queue: Trip[];
  carsHome: number;
  nextTrip: number;
  /** 0 to 100. Falls while this suburb's trips are late; at 0 the game ends. */
  patience: number;
  /** Trips running late right now, waiting or driving. */
  late: number;
  /** Places only. */
  parked: number;
}

export interface Car {
  home: Building;
  place: Building;
  state: 'out' | 'parked' | 'back';
  trip: Trip;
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
  /** A suburb's patience has dropped below half, or to its last quarter. */
  | { type: 'impatient'; building: Building; urgent: boolean }
  | { type: 'warning' | 'weather' | 'cleared' }
  | { type: 'dawn'; offers: GrantId[] }
  | { type: 'over'; building: Building };

/** Why a road couldn't go somewhere, or 'ok' / 'same' when nothing changed. */
export type BuildResult = 'ok' | 'same' | 'no-roads' | 'no-bridges' | 'zoned' | 'blocked';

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

  private clock = 0;
  private lanes = new Map<number, Car[]>();
  private ready = new Map<number, number>();
  private suburbs: [string, number, number][];
  private places: City['places'];
  private nextSuburb = 24;
  private nextPlace = 44;
  private weatherAt = Infinity;
  private weatherLeft = 0;

  constructor(
    readonly city: City,
    private random: () => number = Math.random,
  ) {
    this.stock = { roads: city.roads ?? 26, bridges: city.bridges, roundabouts: 1, freeways: 0 };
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
    for (let i = 0; i < 3; i++) this.openSuburb();
    this.openPlace('work');
    this.openPlace('beach');
    this.planWeather();
  }

  get hour(): number {
    return 6 + (16 * this.time) / DAY;
  }

  terrain(cell: number): string {
    return this.city.map[Math.floor(cell / COLS)]![cell % COLS]!;
  }

  isWater(cell: number): boolean {
    return this.terrain(cell) === '~';
  }

  linksOf(cell: number): Set<number> {
    let set = this.links.get(cell);
    if (!set) this.links.set(cell, (set = new Set()));
    return set;
  }

  /**
   * Road this city's weather slows: low road beside water in a flood, any road
   * in a blizzard, northern road in a cyclone, road
   * through bush in a gully wind. Bridges and freeways are safe from both, but
   * not from fog, which settles on the water and everything beside it.
   */
  exposed(cell: number): boolean {
    const tile = this.tiles.get(cell);
    if (!tile) return false;
    const byWater = () => NEIGHBOURS[cell]!.some((n) => this.isWater(n));
    if (this.city.weather === 'fog') return this.isWater(cell) || byWater();
    if (tile.freeway) return false;
    if (this.city.weather === 'blizzard') return true; // only freeways get ploughed
    if (this.city.weather === 'cyclone') return rowOf(cell) <= CYCLONE_ROWS;
    if (this.city.weather === 'wind') return this.terrain(cell) === '^';
    return this.city.weather === 'flood' && !this.isWater(cell) && byWater();
  }

  // ---------- Building ----------

  /** A diagonal can't slip across a river or through another diagonal. */
  isBlocked(a: number, b: number): boolean {
    const [c, d] = corners(a, b);
    if (c === undefined || d === undefined) return false;
    return this.linksOf(c).has(d) || (this.isWater(c) && this.isWater(d) && !this.isWater(a) && !this.isWater(b));
  }

  /** Like connect, but a blocked diagonal goes by way of a corner instead. */
  join(a: number, b: number): BuildResult {
    const result = this.connect(a, b);
    if (result !== 'blocked') return result;
    const via = corners(a, b).filter((c) => !this.zoned.has(c) && !this.buildings.has(c));
    const bare = (c: number) => (this.tiles.has(c) ? 0 : 1);
    via.sort((c, d) => bare(c) - bare(d));
    if (via[0] === undefined) return 'blocked';
    const first = this.connect(a, via[0]);
    return first === 'ok' || first === 'same' ? this.connect(via[0], b) : first;
  }

  /** Join two neighbouring cells, paving either one if it's bare. */
  connect(a: number, b: number): BuildResult {
    if (this.linksOf(a).has(b)) return 'same';
    if (this.zoned.has(a) || this.zoned.has(b)) return 'zoned';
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
    this.updateSuburbs(dt);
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
      this.nextSuburb = 30;
    }
    this.nextPlace -= dt;
    if (this.nextPlace <= 0) {
      const count = (kind: Kind) => this.city.places[kind].length - this.places[kind].length;
      const options = KINDS.filter((kind) => this.places[kind].length > 0);
      // Shops then footy arrive first; after that, whichever there's least of.
      options.sort((a, b) => count(a) - count(b) || KINDS.indexOf(a) - KINDS.indexOf(b));
      if (options[0]) this.openPlace(options[0]);
      this.nextPlace = 46;
    }
  }

  private openSuburb(): void {
    const site = this.suburbs.shift();
    if (site) this.open(site, 'suburb');
  }

  private openPlace(kind: Kind): void {
    const [site, ...rest] = this.places[kind];
    this.places[kind] = rest;
    if (site) this.open(site, kind);
  }

  private open([name, col, row]: [string, number, number], kind: Building['kind']): void {
    const cell = cellAt(col, row);
    const nextTrip = this.clock === 0 ? 8 + this.random() * 5 : 14;
    const building: Building = { cell, name, kind, born: this.clock, queue: [], carsHome: 4, nextTrip, patience: 100, late: 0, parked: 0 };
    this.zoned.delete(cell);
    this.buildings.set(cell, building);
    if (this.clock > 0) this.events.push({ type: 'opened', building });
  }

  private planWeather(): void {
    const start = { heat: 10, shower: 9 + this.random() * 7, flood: 15, wind: 17.5, surf: 7, fog: 7.5, cyclone: 12, blizzard: 9 + this.random() * 5 }[this.city.weather];
    const comes = this.day > 1 && (this.city.weather === 'shower' || this.day % 2 === 0);
    this.weatherAt = comes ? ((start - 6) / 16) * DAY : Infinity;
  }

  private updateWeather(dt: number): void {
    if (this.weather === 'on') {
      this.weatherLeft -= dt;
      if (this.weatherLeft <= 0) this.clearWeather();
    } else if (this.time >= this.weatherAt) {
      this.weatherAt = Infinity;
      this.weather = 'on';
      this.weatherLeft = this.city.weather === 'heat' || this.city.weather === 'surf' ? 24 : 14;
      this.events.push({ type: 'weather' });
    } else if (this.weather === 'clear' && this.time >= this.weatherAt - 6) {
      this.weather = 'warning';
      this.events.push({ type: 'warning' });
    }
  }

  private clearWeather(): void {
    this.weather = 'clear';
    this.events.push({ type: 'cleared' });
  }

  /** Heat or good surf is sending everyone to the beach. */
  get beachRush(): boolean {
    return this.weather === 'on' && (this.city.weather === 'heat' || this.city.weather === 'surf');
  }

  private updateSuburbs(dt: number): void {
    const open = KINDS.filter((kind) => [...this.buildings.values()].some((b) => b.kind === kind));
    const weights = open.map((kind) => {
      const love = kind === 'beach' ? (this.city.beachLove ?? 1) * (this.beachRush ? 2.4 : 1) : 1;
      // Surfers don't wait for midday.
      const early = kind === 'beach' && this.beachRush && this.city.weather === 'surf' ? 0.4 : 0;
      return (demand(kind, this.hour) + early) * love;
    });
    const total = weights.reduce((sum, w) => sum + w, 0);
    for (const suburb of this.buildings.values()) {
      if (suburb.kind !== 'suburb') continue;
      suburb.nextTrip -= dt * (0.35 + total * 0.65) * (1 + 0.13 * (this.day - 1));
      if (suburb.nextTrip <= 0) {
        let pick = this.random() * total;
        const kind = open.find((_, i) => (pick -= weights[i]!) <= 0) ?? 'work';
        if (suburb.queue.length < MAX_QUEUE) suburb.queue.push({ kind, age: 0, fair: this.fairTime(suburb.cell, kind) });
        suburb.nextTrip = 7 + this.random() * 5;
      }
      for (const trip of suburb.queue) trip.age += dt;
      this.dispatch(suburb);
    }
  }

  /** How long a trip should take, judged by the nearest place of its kind. */
  private fairTime(from: number, kind: Kind): number {
    let nearest = Infinity;
    for (const { cell, kind: other } of this.buildings.values()) {
      if (other !== kind) continue;
      const across = Math.abs(colOf(cell) - colOf(from));
      const down = Math.abs(rowOf(cell) - rowOf(from));
      nearest = Math.min(nearest, Math.max(across, down) + (Math.SQRT2 - 1) * Math.min(across, down));
    }
    return FAIR_BASE + nearest * FAIR_PER_CELL;
  }

  /** The suburb closest to running out of patience. */
  get leastPatient(): Building {
    let least: Building | undefined;
    for (const b of this.buildings.values()) {
      if (b.kind === 'suburb' && (!least || b.patience < least.patience)) least = b;
    }
    return least!;
  }

  /** Wear down suburbs whose trips are late. Returns one that has run out, if any. */
  private updatePatience(dt: number): Building | undefined {
    for (const b of this.buildings.values()) b.late = b.queue.filter((trip) => trip.age > trip.fair).length;
    for (const car of this.cars) if (car.state === 'out' && car.trip.age > car.trip.fair) car.home.late++;
    for (const b of this.buildings.values()) {
      if (b.kind !== 'suburb') continue;
      const before = b.patience;
      const change = b.late > 0 ? -Math.min(MAX_DRAIN, b.late * DRAIN) : CALM;
      b.patience = Math.min(100, Math.max(0, before + change * dt));
      if (b.patience === 0) return b;
      for (const mark of [50, 25]) {
        if (before >= mark && b.patience < mark) this.events.push({ type: 'impatient', building: b, urgent: mark === 25 });
      }
    }
    return undefined;
  }

  private dispatch(suburb: Building): void {
    if (suburb.carsHome === 0 || suburb.queue.length === 0 || this.linksOf(suburb.cell).size === 0) return;
    const tried = new Set<Kind>();
    for (const [i, trip] of suburb.queue.entries()) {
      if (tried.has(trip.kind)) continue;
      tried.add(trip.kind);
      const path = this.route(suburb.cell, (cell) => this.buildings.get(cell)?.kind === trip.kind);
      if (!path || !this.hasRoom(path[0]!, path[1]!)) continue;
      suburb.queue.splice(i, 1);
      suburb.carsHome--;
      const place = this.buildings.get(path.at(-1)!)!;
      const car: Car = { home: suburb, place, state: 'out', trip, path, at: 0, p: 0, wait: 0, timer: 0 };
      this.cars.push(car);
      this.lane(path[0]!, path[1]!).push(car);
      return;
    }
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
      car.trip.age += dt;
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
        // The quicker the trip, the happier the suburb.
        const spare = Math.max(0, 1 - car.trip.age / car.trip.fair);
        car.home.patience = Math.min(100, car.home.patience + spare * 10);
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
      if (car.state === 'out') car.home.queue.unshift(car.trip);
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
