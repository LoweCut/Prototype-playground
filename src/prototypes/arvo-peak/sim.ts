import { COLS, KINDS, ROWS, type City, type Kind } from './cities';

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
const CARS = 2; // at each home
/** Cyclones reach this far down the map. */
export const CYCLONE_ROWS = 6;
const BAYS = 5; // cars a place can hold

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
  private nextSuburb = 40;
  private nextPlace = 75;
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
      this.nextSuburb = 42;
    }
    this.nextPlace -= dt;
    if (this.nextPlace <= 0) {
      const count = (kind: Kind) => this.city.places[kind].length - this.places[kind].length;
      const options = KINDS.filter((kind) => this.places[kind].length > 0);
      // Shops then footy arrive first; after that, whichever there's least of.
      options.sort((a, b) => count(a) - count(b) || KINDS.indexOf(a) - KINDS.indexOf(b));
      // Leave enough homes to go round.
      if (options[0] && this.suburbs.length > 0) this.openPlace(options[0]);
      this.nextPlace = 85;
    }
  }

  private count(kind: Kind, homes: boolean): number {
    return [...this.buildings.values()].filter((b) => b.serves === kind && (b.kind === 'suburb') === homes).length;
  }

  /** Open a home for whichever open kind has the fewest homes per place. */
  private openSuburb(): void {
    const site = this.suburbs.shift();
    if (!site) return;
    const need = (kind: Kind) => this.count(kind, true) / this.count(kind, false);
    const kinds = KINDS.filter((kind) => this.count(kind, false) > 0).sort((a, b) => need(a) - need(b));
    this.open(site, 'suburb', kinds[0]!);
  }

  private openPlace(kind: Kind): void {
    const [site, ...rest] = this.places[kind];
    this.places[kind] = rest;
    if (!site) return;
    this.open(site, kind, kind);
    // The first of its kind needs somebody to go there.
    if (this.clock > 0 && this.count(kind, true) === 0) this.openSuburb();
  }

  private open([name, col, row]: [string, number, number], kind: Building['kind'], serves: Kind): void {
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

  /** How busy a kind of place is at the moment, around 0.4 to 1.5. */
  private bustle(kind: Kind): number {
    if (kind !== 'beach') return 0.4 + demand(kind, this.hour) * 0.6;
    // Surfers don't wait for midday.
    const early = this.beachRush && this.city.weather === 'surf' ? 0.4 : 0;
    const love = (this.city.beachLove ?? 1) * (this.beachRush ? 2 : 1);
    return 0.4 + (demand(kind, this.hour) + early) * 0.6 * love;
  }

  /** Demand creeps up at first, then climbs, so every run ends eventually. */
  private get growth(): number {
    const days = this.day - 1;
    return 1 + 0.15 * days + 0.04 * days ** 2;
  }

  private updatePlaces(dt: number): void {
    for (const place of this.buildings.values()) {
      if (place.kind === 'suburb') continue;
      place.nextJob -= dt * this.bustle(place.kind) * this.growth;
      if (place.nextJob <= 0) {
        if (place.queue.length < MAX_QUEUE) place.queue.push({ age: 0, fair: this.fairTime(place), taken: false });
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
      const change = b.late > 0 ? -Math.min(MAX_DRAIN, b.late * DRAIN) : CALM;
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
