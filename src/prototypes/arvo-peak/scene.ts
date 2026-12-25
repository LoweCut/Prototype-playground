import * as THREE from 'three';
import { COLS, ROWS, type City, type Weather } from './cities';
import { FULL, Game, type Building, type Car } from './sim';
import { HEADROOM, ISOMETRIC, W, between, cellCentre, extent, unproject, type Point, type View } from './camera';
import { KIND_COLORS, Shape, homeModel, placeModel, treeModel, uteModel, type Model } from './models';
import { WATER_LEVEL, plant, sculpt, type Tree } from './terrain';

const ROAD = '#4a4553';
const FREEWAY = '#2c2a38';
const LINE = '#f7e7bd';
const KERB = '#f3ead6';
const GOLD = '#f3b32b';
const WARN = '#c3261b';

/** Tint on roads the weather is slowing. Floodwater blue if not listed. */
const EXPOSED: Partial<Record<Weather, string>> = {
  wind: '#d9a441', fog: '#a9b8bf', blizzard: '#dfeaf2', lightning: '#f0c93a', dust: '#e8a55e',
};

const LANE = 0.17; // how far left of the centre line cars keep
const HOLD_BACK = 0.3; // cars are drawn this share of a cell late, so queues stop short of junctions
const RING = 0.47; // roundabout driving radius
const MAX_CARS = 240;

/**
 * The road on one cell, from halfway to each linked neighbour. Every pair of
 * arms gets a curve, so bends are round and junctions have splayed corners.
 */
function roadLines(cell: number, links: number[], junction: boolean): Point[][] {
  const at = cellCentre(cell);
  const ends = links.map((link) => between(at, cellCentre(link), 0.5));
  const lines: Point[][] = [];
  if (ends.length !== 2 || junction) for (const end of ends) lines.push([end, at]);
  if (junction) return lines;
  for (const [i, a] of ends.entries()) {
    for (const b of ends.slice(i + 1)) {
      // Curves between arms that nearly touch would only fill the gap in.
      const facing = (a.x - at.x) * (b.x - at.x) + (a.y - at.y) * (b.y - at.y);
      if (ends.length > 2 && facing > 0.1) continue;
      lines.push(Array.from({ length: 11 }, (_, k) => between(between(a, at, k / 10), between(at, b, k / 10), k / 10)));
    }
  }
  return lines;
}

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

/** The light through the day, as [hour, sun colour, sun strength, sky colour, sky strength]. */
const LIGHT: [number, string, number, string, number][] = [
  [6, '#ffe0bd', 2.0, '#e2e6fa', 1.7],
  [8, '#fff1da', 2.1, '#eef3ff', 1.65],
  [15.5, '#fff1da', 2.1, '#eef3ff', 1.65],
  [17.5, '#ffbd7d', 2.1, '#ffe0c8', 1.5],
  [19, '#d3a4c8', 1.3, '#bcbfee', 1.6],
  [20.5, '#a4b4ff', 1.0, '#a3aeec', 1.6],
  [22, '#a4b4ff', 1.0, '#a3aeec', 1.6],
];

interface Standing {
  building: Building;
  solid: THREE.Mesh;
  glow: THREE.Mesh;
  lost: THREE.Mesh | null;
}

/** The city in 3D. Everything flat on the screen, like names and queues, is drawn over it by overlay.ts. */
export class Scene {
  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 1, 500);
  private sun = new THREE.DirectionalLight('#ffffff', 2);
  private sky = new THREE.HemisphereLight('#ffffff', '#e2d6c6', 1.6);
  /** The open part of the map, which land past the edge of town fades outside of. */
  private open = { value: new THREE.Vector4(0, 0, COLS * W, ROWS * W) };

  private solid = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
  private ground = this.fading(new THREE.MeshLambertMaterial({ vertexColors: true }));
  private water = this.fading(new THREE.MeshLambertMaterial({ transparent: true, opacity: 0.62 }));
  private crown = this.fading(new THREE.MeshLambertMaterial({ side: THREE.DoubleSide }));
  private trunk = this.fading(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }));
  private tinted = new THREE.MeshLambertMaterial({ side: THREE.DoubleSide });
  private lamps = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide });
  private lines = new THREE.MeshBasicMaterial({ color: '#2b2733', transparent: true, opacity: 0.34, side: THREE.DoubleSide, depthWrite: false });
  private gridLines = new THREE.MeshBasicMaterial({ color: '#2b2733', transparent: true, opacity: 0.17, side: THREE.DoubleSide, depthWrite: false });
  private warning = new THREE.MeshBasicMaterial({ color: WARN, side: THREE.DoubleSide });
  private ink = new THREE.MeshBasicMaterial({ color: '#2b2733', side: THREE.DoubleSide });
  private tint = new THREE.MeshBasicMaterial({ transparent: true, side: THREE.DoubleSide, depthWrite: false });
  private mist = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false });
  private shade = new THREE.MeshBasicMaterial({ color: '#1b1826', transparent: true, opacity: 0.22, depthWrite: false });
  private beam = new THREE.MeshBasicMaterial({ color: '#ffe9a0', transparent: true, opacity: 0.4, side: THREE.DoubleSide, depthWrite: false });

  private land = new THREE.Mesh(new THREE.BufferGeometry(), this.ground);
  private sea = new THREE.Mesh(new THREE.PlaneGeometry(400, 400), this.water);
  private fog = new THREE.Mesh(new THREE.BufferGeometry(), this.mist);
  private roads = new THREE.Mesh(new THREE.BufferGeometry(), this.solid);
  private slowed = new THREE.Mesh(new THREE.BufferGeometry(), this.tint);
  private lots = new THREE.Mesh(new THREE.BufferGeometry(), this.lines);
  private grid = new THREE.Mesh(new THREE.BufferGeometry(), this.gridLines);
  private cursor: THREE.Mesh;
  private forest: THREE.InstancedMesh[] = [];
  private cars: Record<'body' | 'load' | 'trim' | 'shade' | 'beam', THREE.InstancedMesh>;

  private trees: Tree[] = [];
  private standing = new Map<number, Standing>();
  private models = new Map<string, Model>();
  private dash: THREE.BufferGeometry;
  private lotOutline: Point[];
  private city: City | null = null;
  private game: Game | null = null;
  /** What the roads, slowed roads and lots were last built from. */
  private built = { roads: '', slowed: '', lots: '', grid: '' };

  constructor(canvas: HTMLCanvasElement) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.shadowMap.autoUpdate = false; // the sun stays put, so only when something's built

    // A phone can take the graphics context away and give it back with the shadows gone.
    canvas.addEventListener('webglcontextrestored', () => {
      this.renderer.shadowMap.needsUpdate = true;
    });

    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(2048, 2048);
    this.sun.shadow.intensity = 0.75;
    this.sun.shadow.normalBias = 0.03;
    const middle = new THREE.Vector3((COLS * W) / 2, 0, (ROWS * W) / 2);
    this.sun.target.position.copy(middle);
    this.sun.position.copy(middle).add(new THREE.Vector3(-12, 46, 28));
    const reach = Math.hypot(COLS, ROWS) * W * 0.52;
    Object.assign(this.sun.shadow.camera, { left: -reach, right: reach, top: reach, bottom: -reach, near: 5, far: 110 });

    this.sea.rotation.x = -Math.PI / 2;
    this.sea.position.y = WATER_LEVEL;
    this.land.receiveShadow = true;
    this.land.castShadow = true;
    this.roads.receiveShadow = true;
    this.roads.castShadow = true;
    this.fog.renderOrder = 5;

    const square = (half: number): Point[] => {
      const corner = half * 0.42;
      const points: Point[] = [];
      for (const [i, [sx, sy]] of ([[1, 1], [-1, 1], [-1, -1], [1, -1]] as const).entries()) {
        for (let k = 0; k <= 4; k++) {
          const angle = (i + k / 4) * (Math.PI / 2);
          points.push({ x: sx * (half - corner) + Math.cos(angle) * corner, y: sy * (half - corner) + Math.sin(angle) * corner });
        }
      }
      return [...points, points[0]!, points[1]!];
    };
    this.lotOutline = square(0.46);
    this.cursor = new THREE.Mesh(new Shape().strip(square(0.8), 0.12, 0.09).build(), this.ink);
    this.dash = new Shape().dashes(square(0.82), 0.12, 0.08, 14).build();

    const ute = uteModel();
    const many = (geometry: THREE.BufferGeometry, material: THREE.Material) => {
      const mesh = new THREE.InstancedMesh(geometry, material, MAX_CARS);
      mesh.frustumCulled = false;
      mesh.count = 0;
      return mesh;
    };
    const flat = new THREE.PlaneGeometry(0.66, 0.36).rotateX(-Math.PI / 2).translate(0.04, 0.012, 0.05);
    this.cars = {
      body: many(ute.body, this.tinted),
      load: many(ute.load, this.tinted),
      trim: many(ute.trim, this.solid),
      shade: many(flat, this.shade),
      beam: many(new Shape().quad([0.28, 0.02, -0.06], [0.28, 0.02, 0.06], [0.95, 0.02, 0.22], [0.95, 0.02, -0.22]).build(), this.beam),
    };

    this.scene.add(
      this.sun, this.sun.target, this.sky, this.land, this.sea, this.fog, this.roads, this.slowed, this.lots, this.grid, this.cursor,
      ...Object.values(this.cars),
    );
  }

  /** Make a material fade to pale outside the open land. */
  private fading<M extends THREE.Material>(material: M): M {
    material.onBeforeCompile = (shader) => {
      shader.uniforms.open = this.open;
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nvarying vec2 vOnMap;')
        .replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
          vec4 onMap = vec4(transformed, 1.0);
          #ifdef USE_INSTANCING
            onMap = instanceMatrix * onMap;
          #endif
          vOnMap = (modelMatrix * onMap).xz;`,
        );
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', '#include <common>\nvarying vec2 vOnMap;\nuniform vec4 open;')
        .replace(
          '#include <color_fragment>',
          `#include <color_fragment>
          vec2 past = abs(vOnMap - (open.xy + open.zw) * 0.5) - (open.zw - open.xy) * 0.5 + 0.8;
          float beyond = length(max(past, 0.0)) + min(max(past.x, past.y), 0.0) - 0.8;
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.9, 0.88, 0.84), 0.5 * smoothstep(-0.04, 0.04, beyond));`,
        );
    };
    return material;
  }

  resize(width: number, height: number, ratio: number): void {
    this.renderer.setPixelRatio(ratio);
    this.renderer.setSize(width, height, false);
  }

  private setCity(city: City): void {
    if (this.city === city) return;
    this.city = city;
    this.land.geometry.dispose();
    this.fog.geometry.dispose();
    const { land, fog } = sculpt(city);
    this.land.geometry = land;
    this.fog.geometry = fog;
    this.water.color.set(city.colors.water);
    for (const model of this.models.values()) {
      model.solid.dispose();
      model.glow.dispose();
    }
    this.models.clear();
    for (const mesh of this.forest) {
      this.scene.remove(mesh);
      mesh.geometry.dispose();
      mesh.dispose();
    }
    this.trees = plant(city);
    this.crown.color.set(city.colors.tree);
    this.forest = [];
    // Trees off the grid never change or cast a shadow anyone sees, so they're kept apart.
    for (const inside of [true, false]) {
      const group = this.trees.filter((tree) => (tree.cell !== null) === inside);
      const { trunk, crown } = treeModel(city.weather === 'blizzard', inside);
      for (const [geometry, material] of [[trunk, this.trunk], [crown, this.crown]] as const) {
        const mesh = new THREE.InstancedMesh(geometry, material, Math.max(1, group.length));
        mesh.count = group.length;
        group.forEach((tree, i) => mesh.setMatrixAt(i, tree.matrix));
        mesh.castShadow = mesh.receiveShadow = inside;
        mesh.frustumCulled = false;
        this.forest.push(mesh);
        this.scene.add(mesh);
      }
    }
  }

  private setGame(game: Game): void {
    if (this.game === game) return;
    this.game = game;
    for (const standing of this.standing.values()) this.scene.remove(standing.solid, standing.glow, ...(standing.lost ? [standing.lost] : []));
    this.standing.clear();
    this.setCity(game.city);
    this.built = { roads: '-', slowed: '-', lots: '-', grid: '-' };
  }

  private model(building: Building, city: City): Model {
    const key = `${building.kind}:${building.serves}`;
    let model = this.models.get(key);
    if (!model) this.models.set(key, (model = building.kind === 'suburb' ? homeModel(building.serves, city) : placeModel(building.kind, city)));
    return model;
  }

  /** How high a building's sign should float. */
  heightOf = (building: Building): number => this.model(building, this.city!).height;

  private updateBuildings(game: Game, view: View): boolean {
    let changed = false;
    for (const building of game.buildings.values()) {
      let standing = this.standing.get(building.cell);
      if (!standing) {
        const model = this.model(building, game.city);
        const at = cellCentre(building.cell);
        const make = (geometry: THREE.BufferGeometry, material: THREE.Material) => {
          const mesh = new THREE.Mesh(geometry, material);
          mesh.position.set(at.x, 0, at.y);
          this.scene.add(mesh);
          return mesh;
        };
        standing = {
          building,
          solid: make(model.solid, this.solid),
          glow: make(model.glow, this.lamps),
          lost: building.kind === 'suburb' ? make(this.dash, this.warning) : null,
        };
        standing.solid.castShadow = standing.solid.receiveShadow = true;
        this.standing.set(building.cell, standing);
        changed = true;
      }
      if (standing.lost) standing.lost.visible = game.linksOf(building.cell).size === 0;
      // New buildings pop up out of the ground.
      const puff = view.reduced ? undefined : view.puffs.find((p) => p.cell === building.cell && p.opening);
      const grown = puff ? 1 - (1 - Math.min(1, puff.age / 0.45)) ** 3 : 1;
      if (standing.solid.scale.y !== grown) {
        standing.solid.scale.y = standing.glow.scale.y = Math.max(0.01, grown);
        changed = true;
      }
    }
    return changed;
  }

  private updateRoads(game: Game): boolean {
    const cells = [...game.links].filter(([, links]) => links.size > 0).map(([cell, links]) => ({ cell, links: [...links] }));
    const key = `${cells.map(({ cell, links }) => `${cell}:${links}`).join()}|${[...game.tiles].map(([c, t]) => `${c}${t.freeway ? 'f' : ''}${t.roundabout ? 'r' : ''}`).join()}`;
    if (key === this.built.roads) return false;
    this.built.roads = key;
    const shape = new Shape();
    const isFreeway = (cell: number) => !!game.tiles.get(cell)?.freeway;
    const lay = (cell: number, links: number[], width: number, y: number, color: string, thick = 0) => {
      const at = cellCentre(cell);
      shape.paint(color);
      const building = game.buildings.has(cell);
      for (const line of roadLines(cell, links, building)) shape.strip(line, width, y, thick);
      if (links.length !== 2 || building) shape.drum(at.x, y - 0.012, at.y, width / 2, 0.012, width / 2, 18);
    };
    for (const { cell, links } of cells) {
      const at = cellCentre(cell);
      const bridge = game.isWater(cell);
      lay(cell, links, bridge ? 0.98 : 0.82, 0.03, KERB, bridge ? 0.14 : 0.03);
      lay(cell, links, 0.64, 0.045, ROAD);
      if (bridge) {
        shape.paint(KERB);
        if (links.length === 2) for (const line of roadLines(cell, links, false)) for (const side of [-0.45, 0.45]) shape.strip(line, 0.07, 0.17, 0.14, side);
        shape.paint('#cfc4ae').drum(at.x, -0.6, at.y, 0.2, 0.55, 0.2, 8);
      }
      const fast = isFreeway(cell) ? links.filter(isFreeway) : [];
      if (fast.length > 0) {
        lay(cell, fast, 0.86, 0.055, GOLD);
        lay(cell, fast, 0.74, 0.065, FREEWAY);
      }
      // Lane markings stop short of junctions.
      if (links.length < 3 && !game.buildings.has(cell)) for (const line of roadLines(cell, links, false)) shape.paint(LINE).dashes(line, 0.055, 0.078, links.length === 1 ? 2 : 4);
    }
    for (const [cell, tile] of game.tiles) {
      const at = cellCentre(cell);
      if (tile.roundabout) {
        shape.paint(KERB).drum(at.x, 0.06, at.y, 0.79, 0.012, 0.79, 28);
        shape.paint(tile.freeway ? FREEWAY : ROAD).drum(at.x, 0.075, at.y, 0.71, 0.01, 0.71, 28);
        for (const link of game.linksOf(cell)) shape.strip([between(at, cellCentre(link), 0.5), at], 0.6, 0.086);
        shape.paint(KERB).drum(at.x, 0.08, at.y, 0.33, 0.06, 0.31, 18);
        shape.paint('#6d9f5d').drum(at.x, 0.13, at.y, 0.27, 0.04, 0.22, 18);
        shape.paint('#4f7f49').blob(at.x, 0.32, at.y, 0.17);
      } else if (tile.freeway && ![...game.linksOf(cell)].some(isFreeway)) {
        // Paid for, but needs a second freeway tile.
        const ring = Array.from({ length: 20 }, (_, i) => ({ x: at.x + Math.cos((i / 18) * Math.PI * 2) * 0.4, y: at.y + Math.sin((i / 18) * Math.PI * 2) * 0.4 }));
        shape.paint(GOLD).strip(ring, 0.09, 0.085);
      }
    }
    this.swap(this.roads, shape);

    // Clear the trees that roads and buildings stand on.
    const none = new THREE.Matrix4().makeScale(0, 0, 0);
    const inside = this.trees.filter((tree) => tree.cell !== null);
    for (const mesh of this.forest.slice(0, 2)) {
      inside.forEach((tree, i) => mesh.setMatrixAt(i, game.tiles.has(tree.cell!) || game.buildings.has(tree.cell!) ? none : tree.matrix));
      mesh.instanceMatrix.needsUpdate = true;
    }
    return true;
  }

  private swap(mesh: THREE.Mesh, shape: Shape): void {
    mesh.geometry.dispose();
    mesh.geometry = shape.build();
    mesh.visible = !shape.empty;
  }

  private updateSlowed(game: Game, view: View): void {
    const cells = game.weather === 'clear' ? [] : [...game.tiles.keys()].filter((cell) => game.exposed(cell));
    const key = `${cells}|${this.built.roads.length}`;
    if (key !== this.built.slowed) {
      this.built.slowed = key;
      const shape = new Shape();
      for (const cell of cells) for (const line of roadLines(cell, [...game.linksOf(cell)], false)) shape.strip(line, 0.82, 0.1);
      this.swap(this.slowed, shape);
      this.tint.color.set(EXPOSED[game.city.weather] ?? '#5f9dbd');
    }
    this.tint.opacity = game.weather === 'on' ? 0.68 : view.reduced ? 0.45 : 0.45 + 0.18 * Math.sin(view.clock * 5);
  }

  /** Lots set aside for buildings to come, and the grid that shows while drawing. */
  private updateGuides(game: Game, view: View): void {
    const { left, top, right, bottom } = game.bounds;
    const place = (shape: Shape, cell: number, dashes: number) => {
      const at = cellCentre(cell);
      const line = this.lotOutline.map(({ x, y }) => ({ x: at.x + x, y: at.y + y }));
      if (dashes) shape.dashes(line, 0.08, 0.02, dashes);
      else shape.strip(line.map(({ x, y }) => ({ x: at.x + (x - at.x) * 1.65, y: at.y + (y - at.y) * 1.65 })), 0.05, 0.015);
    };
    const lots = `${[...game.zoned]}|${left},${top},${right},${bottom}`;
    if (lots !== this.built.lots) {
      this.built.lots = lots;
      const shape = new Shape();
      for (const cell of game.zoned) if (game.inside(cell)) place(shape, cell, 12);
      this.swap(this.lots, shape);
    }
    this.grid.visible = view.drawing;
    const grid = `${lots}|${game.buildings.size}`;
    if (view.drawing && grid !== this.built.grid) {
      this.built.grid = grid;
      const shape = new Shape();
      for (let cell = 0; cell < COLS * ROWS; cell++) {
        if (game.inside(cell) && !game.isWater(cell) && !game.isRock(cell) && !game.buildings.has(cell) && !game.zoned.has(cell)) place(shape, cell, 0);
      }
      this.swap(this.grid, shape);
      this.grid.visible = true;
    }
    this.cursor.visible = view.cursor !== null;
    if (view.cursor !== null) {
      const at = cellCentre(view.cursor);
      this.cursor.position.set(at.x, 0, at.y);
    }
  }

  private updateCars(game: Game): void {
    const { body, load, trim, shade, beam } = this.cars;
    const spin = new THREE.Quaternion();
    const up = new THREE.Vector3(0, 1, 0);
    const size = new THREE.Vector3(1.12, 1.12, 1.12);
    const matrix = new THREE.Matrix4();
    const color = new THREE.Color();
    let n = 0;
    const put = (car: Car) => {
      const s = Math.max(0, car.at + car.p - HOLD_BACK);
      const spot = along(car.path, s, game);
      const back = along(car.path, Math.max(0, s - 0.03), game);
      const front = along(car.path, s + 0.03, game);
      const angle = Math.atan2(front.y - back.y, front.x - back.x);
      const lane = LANE * spot.lane;
      matrix.compose(new THREE.Vector3(spot.x + Math.sin(angle) * lane, 0.09, spot.y - Math.cos(angle) * lane), spin.setFromAxisAngle(up, -angle), size);
      for (const mesh of [body, load, trim, shade, beam]) mesh.setMatrixAt(n, matrix);
      body.setColorAt(n, color.set(car.state === 'out' && car.job.age > car.job.fair ? WARN : '#fffaf0'));
      // The load says where it's off to; empty trays are coming home.
      load.setColorAt(n, color.set(car.state === 'out' ? KIND_COLORS[car.home.serves] : '#a59d94'));
      n++;
    };
    for (const car of game.cars) if (car.state !== 'parked' && n < MAX_CARS) put(car);
    for (const mesh of [body, load, trim, shade, beam]) {
      mesh.count = n;
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    }
    beam.visible = game.hour > 18.5;
  }

  private updateLight(hour: number): void {
    const next = Math.max(1, LIGHT.findIndex(([at]) => at >= hour));
    const [from, sunA, powerA, skyA, glowA] = LIGHT[next - 1]!;
    const [to, sunB, powerB, skyB, glowB] = LIGHT[next]!;
    const t = Math.min(1, Math.max(0, (hour - from) / (to - from)));
    const other = new THREE.Color();
    this.sun.color.set(sunA).lerp(other.set(sunB), t);
    this.sun.intensity = powerA + (powerB - powerA) * t;
    this.sky.color.set(skyA).lerp(other.set(skyB), t);
    this.sky.intensity = glowA + (glowB - glowA) * t;
    const night = Math.min(1, Math.max(0, (hour - 17.5) / 1.5, (6.8 - hour) / 0.8));
    this.lamps.color.set('#5f7088').lerp(other.set('#ffd978'), night);
  }

  render(game: Game, view: View): void {
    this.setGame(game);
    const { bounds, camera, width, height } = view;
    this.open.value.set(bounds.left * W, bounds.top * W, bounds.right * W, bounds.bottom * W);
    const grown = this.updateBuildings(game, view);
    const laid = this.updateRoads(game);
    if (grown || laid) this.renderer.shadowMap.needsUpdate = true;
    this.updateSlowed(game, view);
    this.updateGuides(game, view);
    this.updateCars(game);
    this.updateLight(game.hour);
    this.fog.visible = game.weather === 'on' && game.city.weather === 'fog';
    if (this.fog.visible) this.fog.position.y = view.reduced ? 0 : Math.sin(view.clock * 0.9) * 0.08;

    // Line the camera up with the flat drawing on top.
    const middle = unproject(camera, { x: width / 2, y: height / 2 });
    const flat = Math.cos(camera.pitch) * Math.SQRT1_2;
    this.camera.position.set(middle.x + flat * 200, Math.sin(camera.pitch) * 200, middle.y + flat * 200);
    this.camera.lookAt(middle.x, 0, middle.y);
    const w = width / 2 / camera.scale;
    const h = height / 2 / camera.scale;
    Object.assign(this.camera, { left: -w, right: w, top: h, bottom: -h });
    this.camera.updateProjectionMatrix();
    this.renderer.render(this.scene, this.camera);
  }

  /** A little picture of a city for its menu card. Uses this scene, so render the game again afterwards. */
  snapshot(city: City, art: HTMLCanvasElement): void {
    const { width, height } = art;
    this.resize(width, height, 1);
    const pitch = ISOMETRIC;
    const [left, right, top, bottom] = extent(FULL, pitch);
    // Fill the card: the corners can go.
    const scale = Math.max(width / (right - left), height / (bottom - top - HEADROOM)) * 1.25;
    const game = new Game(city, () => 0.5);
    game.time = 40;
    this.render(game, {
      width, height, ratio: 1, bounds: FULL, cursor: null, drawing: false, clock: 0, reduced: true, puffs: [],
      camera: { scale, pitch, x: width / 2 - ((left + right) / 2) * scale, y: height / 2 - ((top + bottom) / 2) * scale },
    });
    art.getContext('2d')!.drawImage(this.renderer.domElement, 0, 0);
  }

  dispose(): void {
    this.scene.traverse((node) => {
      if (node instanceof THREE.Mesh) node.geometry.dispose();
      if (node instanceof THREE.InstancedMesh) node.dispose();
    });
    this.sun.dispose();
    this.dash.dispose();
    for (const model of this.models.values()) {
      model.solid.dispose();
      model.glow.dispose();
    }
    for (const material of [
      this.solid, this.ground, this.water, this.crown, this.trunk, this.tinted, this.lamps, this.lines, this.gridLines, this.warning,
      this.ink, this.tint, this.mist, this.shade, this.beam,
    ]) material.dispose();
    this.renderer.dispose();
    this.renderer.forceContextLoss();
  }
}
