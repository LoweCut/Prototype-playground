/** Sui in the world: places the rig from `HeroView`, plays it, and adds what trails after it. */
import * as THREE from 'three';
import type { GameEvent, GameView, ToolId, ViewPart } from '../types';
import { buildSui, HEAD_RADIUS, SUI_COLOURS, type Face, type Sui } from './characters/hero';
import { Animator, swingLead, type PoseInput } from './characters/poses';
import { Trail } from './characters/trail';
import { inked } from './ink';
import { paint } from './style';

const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _c = new THREE.Vector3();
const _q = new THREE.Quaternion();
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');

// ---------------------------------------------------------------- scarf and braid

/**
 * A scarf tail: points that trail the knot under gravity and a little wind, drawn as a torn ribbon
 * with an ink edge down both sides, since a flat sheet can't carry a hull outline.
 */
class Ribbon {
  readonly mesh: THREE.Mesh;
  private static readonly ACROSS = 6;
  private readonly points: THREE.Vector3[];
  private readonly last: THREE.Vector3[];
  private readonly position: Float32Array;
  private readonly normal: THREE.BufferAttribute;
  private readonly geometry = new THREE.BufferGeometry();

  constructor(material: THREE.Material, private readonly segment: number, private readonly width: number, private readonly side: number, count = 8) {
    const n = Ribbon.ACROSS;
    this.points = Array.from({ length: count }, () => new THREE.Vector3());
    this.last = this.points.map((p) => p.clone());
    this.position = new Float32Array(count * n * 3);
    this.normal = new THREE.BufferAttribute(new Float32Array(count * n * 3), 3).setUsage(THREE.DynamicDrawUsage);
    const colour = new Float32Array(count * n * 3), index: number[] = [];
    const ink = new THREE.Color(SUI_COLOURS.ink), cloth = new THREE.Color(SUI_COLOURS.scarf), hem = new THREE.Color(SUI_COLOURS.gold);
    for (let i = 0; i < count; i++) for (let j = 0; j < n; j++) (j < 2 || j > 3 ? ink : i === count - 3 ? hem : cloth).toArray(colour, (i * n + j) * 3);
    // Three strips: ink, cloth, ink. Each has its own corners so the edge stays hard.
    for (let i = 0; i < count - 1; i++) for (let j = 0; j < n; j += 2) {
      const a = i * n + j;
      index.push(a, a + 1, a + n + 1, a, a + n + 1, a + n);
    }
    this.geometry.setIndex(index);
    this.geometry.setAttribute('position', new THREE.BufferAttribute(this.position, 3).setUsage(THREE.DynamicDrawUsage));
    this.geometry.setAttribute('color', new THREE.BufferAttribute(colour, 3));
    this.geometry.setAttribute('normal', this.normal);
    this.mesh = new THREE.Mesh(this.geometry, material);
    this.mesh.frustumCulled = false;
    this.mesh.castShadow = true;
  }

  reset(anchor: THREE.Vector3, back: THREE.Vector3): void {
    for (let i = 0; i < this.points.length; i++) {
      this.points[i]!.copy(anchor).addScaledVector(back, i * this.segment * 0.5);
      this.points[i]!.y -= i * this.segment * 0.8;
      this.last[i]!.copy(this.points[i]!);
    }
  }

  /** `back` and `right` are the body's; `wall` is a point on its back nothing may pass through. */
  update(anchor: THREE.Vector3, back: THREE.Vector3, right: THREE.Vector3, wall: THREE.Vector3, floor: number, dt: number, time: number): void {
    const h = Math.min(dt, 1 / 30);
    const wind = reduced.matches ? 0 : 1;
    this.points[0]!.copy(anchor);
    for (let i = 1; i < this.points.length; i++) {
      const p = this.points[i]!, q = this.last[i]!;
      _a.subVectors(p, q).multiplyScalar(0.88);
      q.copy(p);
      p.add(_a);
      p.y -= 5 * h * h;
      const gust = (Math.sin(time * 3.1 + i * 0.9 + this.side * 2) + 1) * 0.5;
      p.addScaledVector(back, (1.5 + gust * 2.4 * wind) * h * h);
      p.addScaledVector(right, (this.side * 2.2 + Math.sin(time * 4.3 + i) * 1.6 * wind) * h * h);
    }
    for (let pass = 0; pass < 3; pass++) for (let i = 1; i < this.points.length; i++) {
      const p = this.points[i]!, up = this.points[i - 1]!;
      _a.subVectors(p, up).setLength(this.segment);
      p.copy(up).add(_a);
      // Stay behind the body.
      const depth = _b.subVectors(p, wall).dot(back);
      if (depth < 0) p.addScaledVector(back, -depth);
      p.y = Math.max(p.y, floor + 0.02);
    }
    const count = this.points.length, n = Ribbon.ACROSS;
    for (let i = 0; i < count; i++) {
      const t = i / (count - 1);
      // Narrow at the knot, broad in the middle, ragged at the end.
      const half = (this.width / 2) * (i === 0 ? 0.55 : i === count - 1 ? 0.5 : 0.85 + 0.3 * Math.sin(t * Math.PI));
      const p = this.points[i]!;
      // Across the ribbon and along it, so light turns with the cloth.
      _a.subVectors(this.points[Math.min(i + 1, count - 1)]!, this.points[Math.max(i - 1, 0)]!);
      _b.crossVectors(right, _a).normalize();
      _c.copy(_a).normalize();
      for (let v = 0; v < n; v++) {
        const at = (i * n + v) * 3;
        this.normal.setXYZ(i * n + v, _b.x, _b.y, _b.z);
        const edge = Math.floor((v + 1) / 2);
        const s = edge === 0 ? -half - 0.009 : edge === 1 ? -half : edge === 2 ? half : half + 0.009;
        // The torn end: one side hangs on in a long point.
        const tear = i === count - 1 ? (edge < 2 ? this.segment * 0.7 : -this.segment * 0.35) * this.side : 0;
        this.position[at] = p.x + right.x * s + _c.x * tear; this.position[at + 1] = p.y + right.y * s + _c.y * tear; this.position[at + 2] = p.z + right.z * s + _c.z * tear;
      }
    }
    this.geometry.attributes.position!.needsUpdate = this.normal.needsUpdate = true;
  }

  dispose(): void { this.geometry.dispose(); }
}

/** A long braid from the nape: each point springs after its place in a curve that falls behind the back. */
class Braid {
  readonly mesh: THREE.Mesh;
  private static readonly COUNT = 12;
  private static readonly SIDES = 6;
  private readonly points = Array.from({ length: Braid.COUNT }, () => new THREE.Vector3());
  private readonly velocity = Array.from({ length: Braid.COUNT }, () => new THREE.Vector3());
  private readonly position = new Float32Array(Braid.COUNT * Braid.SIDES * 3);
  private readonly geometry = new THREE.BufferGeometry();
  /** Back and down from the root, in metres. */
  private static readonly SHAPE: [number, number][] = [[0, 0], [0.06, -0.025], [0.105, -0.075], [0.125, -0.14], [0.13, -0.21], [0.132, -0.28], [0.135, -0.35], [0.145, -0.42], [0.16, -0.485], [0.175, -0.53], [0.195, -0.575], [0.225, -0.625]];
  /** Plaits swell and pinch; then a ring and a loose brush. */
  private static readonly RADIUS = [0.034, 0.038, 0.025, 0.036, 0.023, 0.033, 0.021, 0.029, 0.016, 0.022, 0.028, 0.002];

  constructor(material: THREE.Material) {
    const n = Braid.SIDES;
    const index: number[] = [];
    for (let i = 0; i < Braid.COUNT - 1; i++) for (let j = 0; j < n; j++) {
      const a = i * n + j, b = i * n + ((j + 1) % n);
      index.push(a, b, b + n, a, b + n, a + n);
    }
    const colour = new Float32Array(this.position.length);
    const hair = new THREE.Color(SUI_COLOURS.hair), deep = new THREE.Color(SUI_COLOURS.hairDeep), ring = new THREE.Color(SUI_COLOURS.gold), end = new THREE.Color(SUI_COLOURS.streak);
    for (let i = 0; i < Braid.COUNT * n; i++) {
      const row = Math.floor(i / n);
      (row === 8 ? ring : row > 8 ? end : i % n < 2 ? deep : hair).toArray(colour, i * 3);
    }
    this.geometry.setIndex(index);
    this.geometry.setAttribute('position', new THREE.BufferAttribute(this.position, 3).setUsage(THREE.DynamicDrawUsage));
    this.geometry.setAttribute('color', new THREE.BufferAttribute(colour, 3));
    this.geometry.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(this.position.length), 3));
    this.mesh = new THREE.Mesh(this.geometry, material);
    this.mesh.frustumCulled = false;
    this.mesh.castShadow = true;
  }

  /** `wall` is a point on her back the braid stays behind. */
  update(root: THREE.Vector3, back: THREE.Vector3, right: THREE.Vector3, wall: THREE.Vector3, floor: number, lift: number, dt: number, time: number, snap: boolean): void {
    const sway = reduced.matches ? 0 : 1;
    for (let i = 0; i < Braid.COUNT; i++) {
      const [z, y] = Braid.SHAPE[i]!;
      const t = i / (Braid.COUNT - 1);
      _a.copy(root).addScaledVector(back, z + lift * t * 0.2).addScaledVector(right, Math.sin(time * 1.6 - t * 2.6) * 0.045 * t * sway);
      _a.y += y + lift * t * t * 0.3;
      _a.y = Math.max(_a.y, floor + 0.03);
      const p = this.points[i]!, v = this.velocity[i]!;
      if (snap || i === 0) { p.copy(_a); v.set(0, 0, 0); continue; }
      const stiff = 30 - t * 17;
      for (let left = Math.min(dt, 0.1); left > 1e-6; left -= 1 / 120) {
        const h = Math.min(left, 1 / 120);
        v.addScaledVector(_b.subVectors(_a, p), stiff * stiff * h).addScaledVector(v, -2 * 0.55 * stiff * h);
        p.addScaledVector(v, h);
      }
      const depth = _b.subVectors(p, wall).dot(back);
      if (depth < 0 && i > 1) p.addScaledVector(back, -depth);
      p.y = Math.max(p.y, floor + 0.025);
    }
    const n = Braid.SIDES;
    const normal = this.geometry.attributes.normal as THREE.BufferAttribute;
    for (let i = 0; i < Braid.COUNT; i++) {
      _a.subVectors(this.points[Math.min(i + 1, Braid.COUNT - 1)]!, this.points[Math.max(i - 1, 0)]!).normalize();
      _b.copy(right).addScaledVector(_a, -right.dot(_a)).normalize();
      _c.crossVectors(_a, _b);
      const radius = Braid.RADIUS[i]!;
      for (let j = 0; j < n; j++) {
        const a = (j / n) * Math.PI * 2 + i * 0.5, cos = Math.cos(a), sin = Math.sin(a);
        const x = _b.x * cos + _c.x * sin, y = _b.y * cos + _c.y * sin, z = _b.z * cos + _c.z * sin;
        const p = this.points[i]!;
        const at = (i * n + j) * 3;
        this.position[at] = p.x + x * radius; this.position[at + 1] = p.y + y * radius; this.position[at + 2] = p.z + z * radius;
        normal.setXYZ(i * n + j, x, y, z);
      }
    }
    this.geometry.attributes.position!.needsUpdate = true;
    normal.needsUpdate = true;
  }

  dispose(): void { this.geometry.dispose(); }
}

// ---------------------------------------------------------------- the body

const DUST = 140;
/** Height of the point the tumble turns about. */
const TUCK = 0.64;
const SWING = '#b36bff', CHARGED = '#ffa51f';

export class HeroBody implements ViewPart {
  readonly group = new THREE.Group();
  /** 0 solid to 1 gone, for when the camera is close. */
  fade = 0;
  /** Light of her own by dusk and night, or she is lost against the floor. */
  private bright = 0;

  private readonly body = new THREE.Group();
  /** Turns about the middle of the body, for the dodge tumble. */
  private readonly tumble = new THREE.Group();
  private readonly sui: Sui = buildSui();
  private readonly animator: Animator;
  private readonly input: PoseInput = { speed: 0, heading: 0, state: 'move', time: 0, length: Infinity, action: null, lookYaw: 0, lookPitch: 0, charge: 0 };
  private readonly trail = new Trail(SWING, 56);
  private readonly ribbons: Ribbon[];
  private readonly braid: Braid;
  /** The scarf keeps some light of its own, by its own colour so its ink edges stay ink: it must read saffron from either side. */
  private readonly cloth = inked({ vertexColors: true, side: THREE.DoubleSide }, 1, {
    key: 'scarf',
    edit: (shader) => { shader.fragmentShader = shader.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance += diffuseColor.rgb * 0.34;'); },
  });
  private readonly hair = inked({ vertexColors: true });
  private readonly surfaces: THREE.MeshLambertMaterial[];
  private readonly shadow: THREE.Mesh;
  private readonly glow: THREE.Sprite;
  private readonly ghost: THREE.Object3D;
  private readonly ghostMaterial = new THREE.MeshBasicMaterial({ color: '#a466ff', transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending });
  private readonly live: THREE.Object3D[] = [];
  private readonly echoes: THREE.Object3D[] = [];
  private readonly dust: THREE.Points;
  private readonly dustStart = new Float32Array(DUST * 3);
  private readonly textures: THREE.Texture[] = [];
  private ghostAge = 9;
  private flash = 0;
  private open = 0;
  private shownTool: ToolId | null = null;
  private armHeld = 0;
  private blink = 2;
  private dead = 0;
  private placed = false;

  constructor() {
    this.surfaces = [...this.sui.materials, this.cloth, this.hair];
    this.animator = new Animator(this.sui.rig, { hold: 'staff', weight: 0.15, head: HEAD_RADIUS });
    this.tumble.position.y = TUCK;
    this.sui.rig.root.position.y = -TUCK;
    this.tumble.add(this.sui.rig.root);
    this.body.add(this.tumble);
    this.group.add(this.body, this.trail.mesh);

    // The afterimage is a copy of the whole figure, posed only when it's needed.
    this.ghost = this.body.clone(true);
    this.ghost.traverse((o) => { if (o.userData.line) o.visible = false; else if ((o as THREE.Mesh).isMesh) { (o as THREE.Mesh).material = this.ghostMaterial; o.castShadow = false; } });
    this.body.traverse((o) => this.live.push(o));
    this.ghost.traverse((o) => this.echoes.push(o));
    this.ghost.visible = false;
    this.group.add(this.ghost);

    this.ribbons = [new Ribbon(this.cloth, 0.092, 0.084, 1), new Ribbon(this.cloth, 0.07, 0.058, -1)];
    this.braid = new Braid(this.hair);
    this.group.add(this.ribbons[0]!.mesh, this.ribbons[1]!.mesh, this.braid.mesh);

    const radial = (inner: string, outer: string): THREE.CanvasTexture => {
      const texture = paint(64, 64, (c) => {
        const g = c.createRadialGradient(32, 32, 2, 32, 32, 31);
        g.addColorStop(0, inner); g.addColorStop(1, outer);
        c.fillStyle = g; c.fillRect(0, 0, 64, 64);
      });
      texture.magFilter = THREE.LinearFilter;
      this.textures.push(texture);
      return texture;
    };
    const disc = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
    this.shadow = new THREE.Mesh(disc, new THREE.MeshBasicMaterial({ map: radial('rgba(12,8,20,0.55)', 'rgba(12,8,20,0)'), transparent: true, depthWrite: false }));
    this.shadow.renderOrder = -1;
    this.group.add(this.shadow);

    this.glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: radial('rgba(230,252,255,1)', 'rgba(127,233,255,0)'), color: '#7fe9ff', transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
    this.glow.visible = false;
    this.group.add(this.glow);

    const dustGeometry = new THREE.BufferGeometry();
    dustGeometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(DUST * 3), 3).setUsage(THREE.DynamicDrawUsage));
    this.dust = new THREE.Points(dustGeometry, new THREE.PointsMaterial({ color: '#ffc45c', size: 0.035, transparent: true, depthWrite: false }));
    this.dust.frustumCulled = false;
    this.dust.visible = false;
    this.group.add(this.dust);
  }

  tip(out: THREE.Vector3): THREE.Vector3 { return this.sui.staffTip.getWorldPosition(out); }
  base(out: THREE.Vector3): THREE.Vector3 { return this.sui.staffBase.getWorldPosition(out); }
  muzzle(out: THREE.Vector3): THREE.Vector3 { return this.sui.muzzle.getWorldPosition(out); }

  handle(events: readonly GameEvent[]): void {
    for (const event of events) {
      if (event.type === 'hurt') this.flash = 1;
      else if (event.type === 'perfectdodge') this.echo();
      else if (event.type === 'shoot' && event.who === 'hero') this.armHeld = 0.5;
      else if (event.type === 'thread') this.armHeld = 0.6;
      else if (event.type === 'tool') this.armHeld = 0.9;
    }
  }

  private echo(): void {
    for (let i = 0; i < this.live.length; i++) {
      const from = this.live[i]!, to = this.echoes[i]!;
      to.position.copy(from.position);
      to.quaternion.copy(from.quaternion);
      to.scale.copy(from.scale);
      to.visible = from.visible;
    }
    this.ghost.visible = true;
    this.ghostAge = 0;
  }

  update(view: GameView, dt: number, time: number): void {
    const hero = view.hero;
    const sui = this.sui;
    const jumped = !this.placed || _a.set(hero.pos.x, hero.pos.y, hero.pos.z).distanceTo(this.body.position) > 1.5;
    this.placed = true;
    this.body.position.set(hero.pos.x, hero.pos.y, hero.pos.z);
    this.body.rotation.y = hero.yaw;

    const input = this.input;
    input.speed = Math.hypot(hero.vx, hero.vz);
    input.heading = input.speed > 0.05 ? Math.atan2(hero.vx, hero.vz) - hero.yaw : 0;
    input.state = hero.state;
    input.time = hero.time;
    input.length = hero.length;
    input.action = hero.action;
    input.charge = Math.max(hero.action?.charge ?? 0, hero.shotCharge);
    let look = 0;
    if (hero.lock !== null && (hero.state === 'move' || hero.state === 'guard' || hero.state === 'aim')) {
      const foe = view.foes.find((f) => f.id === hero.lock);
      if (foe) {
        const turn = Math.atan2(foe.pos.x - hero.pos.x, foe.pos.z - hero.pos.z) - hero.yaw;
        look = THREE.MathUtils.clamp(Math.atan2(Math.sin(turn), Math.cos(turn)), -0.9, 0.9);
      }
    }
    input.lookYaw! += (look - input.lookYaw!) * (1 - Math.exp(-dt * 10));
    this.animator.update(input, dt);
    sui.skirt();
    this.roll(hero.state === 'dodge' ? hero.time / hero.length : 0, input.heading);
    this.lunge(view);

    this.expression(view, dt);

    // The arm opens for the tool while it's in use and for a moment after.
    this.armHeld -= dt;
    let away = false;
    for (const shot of view.shots) if (shot.kind === 'wheel' && shot.side === 'hero') away = true;
    const using = away || hero.aiming || hero.state === 'aim' || hero.state === 'shoot' || hero.shotCharge > 0 || this.armHeld > 0;
    if (using) this.shownTool = away ? 'wheel' : hero.tool;
    this.open += ((using ? 1 : 0) - this.open) * (1 - Math.exp(-dt * (using ? 24 : 9)));
    sui.arm(this.shownTool, this.open, away);
    sui.beads(Math.floor(hero.qi + 1e-6));
    const drinking = hero.state === 'drink';
    sui.gourdHand.visible = drinking;
    sui.gourdHip.visible = !drinking;

    // Fall, then go to dust.
    this.dead = hero.state === 'dead' ? this.dead + dt : 0;
    const crumble = THREE.MathUtils.clamp((this.dead - 1.5) / 1.2, 0, 1);
    const solid = (1 - THREE.MathUtils.clamp(this.fade, 0, 1)) * (1 - crumble);

    this.flash = Math.max(0, this.flash - dt * 6);
    const charged = hero.action && hero.action.phase === 'windup' && hero.action.charge >= 0.99 ? 0.12 + Math.sin(time * 30) * 0.05 : 0;
    const dusk = view.area === 'temple' ? 0.12 : view.area === 'lake' ? 0.3 : view.area === 'stairs' ? 0.14 : 0.1;
    this.bright += (dusk - this.bright) * (1 - Math.exp(-dt / 0.6));
    sui.self.value = this.bright;
    for (const m of this.surfaces) {
      const own = m.userData.own as THREE.Color | undefined;
      // The painted face glows only at the eyes; its glow map would mask a flash anyway.
      if (!m.emissiveMap) m.emissive.setRGB(this.flash * 0.22 + charged + (own?.r ?? 0), this.flash * 0.07 + charged * 0.9 + (own?.g ?? 0), this.flash * 0.04 + charged * 0.6 + (own?.b ?? 0));
      const see = solid < 0.995;
      if (m.transparent !== see) { m.transparent = see; m.needsUpdate = true; }
      m.opacity = solid;
    }
    this.body.visible = solid > 0.01;

    this.group.updateMatrixWorld(true);
    this.trailing(view, dt, time, jumped, solid);

    const floor = view.level.height(hero.pos.x, hero.pos.z);
    sui.rig.joints.hips.getWorldPosition(_a);
    const air = Math.max(0, _a.y - floor - sui.rig.hipHeight);
    this.shadow.position.set(_a.x, floor + 0.015, _a.z);
    this.shadow.scale.setScalar(Math.max(0.35, 0.92 - air * 0.6));
    (this.shadow.material as THREE.MeshBasicMaterial).opacity = 1 - crumble;

    const act = hero.action;
    const swinging = act !== null && act.anim !== 'shoot' && act.anim !== 'cast' && (act.phase === 'active' || (act.phase === 'windup' && (1 - act.k) * act.duration < swingLead(act)));
    this.trail.setColor(hero.action && hero.action.charge > 0.5 ? CHARGED : SWING);
    this.trail.update(this.base(_a), this.tip(_b), swinging || (hero.state === 'fatal' && hero.time > hero.length * 0.4 && hero.time < hero.length * 0.55), dt);

    const qi = Math.max(hero.shotCharge, hero.state === 'aim' ? 0.25 : 0, hero.state === 'shoot' && hero.time < 0.12 ? 1 : 0);
    this.glow.visible = qi > 0 && solid > 0.5;
    if (this.glow.visible) {
      this.muzzle(this.glow.position);
      this.glow.scale.setScalar(0.12 + qi * 0.3 + (hero.shotCharge >= 1 ? Math.sin(time * 40) * 0.03 : 0));
    }

    this.ghostAge += dt;
    this.ghost.visible = this.ghostAge < 0.45;
    this.ghostMaterial.opacity = 0.4 * Math.max(0, 1 - this.ghostAge / 0.45);
    this.crumble(crumble);
  }

  /** The sim's reach is longer than her arms and staff: she steps into the blow so it is seen to arrive. */
  private lunge(view: GameView): void {
    const hero = view.hero, act = hero.action;
    if (!act || act.reach <= 0 || act.anim === 'shoot' || act.anim === 'throw' || act.anim === 'cast' || act.move === 'heavycharge') return;
    const lead = swingLead(act);
    const weight = act.phase === 'windup' ? THREE.MathUtils.clamp(1 - ((1 - act.k) * act.duration) / (lead * 1.8), 0, 1)
      : act.phase === 'active' ? 1 : 1 - THREE.MathUtils.smoothstep(act.k, 0, 0.7);
    let best = 1e9, dx = 0, dz = 0, gap = 0;
    for (const f of view.foes) {
      if (f.state === 'dead' || f.state === 'dying') continue;
      const x = f.pos.x - hero.pos.x, z = f.pos.z - hero.pos.z, d = Math.hypot(x, z);
      const facing = (x * Math.sin(hero.yaw) + z * Math.cos(hero.yaw)) / (d || 1);
      if (facing < 0.5 || d - f.radius > act.reach + 0.3 || d >= best) continue;
      best = d; dx = x / d; dz = z / d; gap = d - f.radius - 1.3;
    }
    const step = THREE.MathUtils.clamp(gap, 0, 0.8) * weight;
    this.body.position.x += dx * step;
    this.body.position.z += dz * step;
  }

  /** Her dodge is a tumble: once over, along the way it's going, hopping to clear the ground. */
  private roll(t: number, heading: number): void {
    const u = THREE.MathUtils.clamp((t - 0.04) / 0.72, 0, 1);
    const turn = u * u * (3 - 2 * u) * 0.6 + u * 0.4;
    this.tumble.quaternion.setFromAxisAngle(_a.set(Math.cos(heading), 0, -Math.sin(heading)), turn * Math.PI * 2);
    this.tumble.position.y = TUCK + Math.sin(turn * Math.PI) * 0.24;
  }

  private expression(view: GameView, dt: number): void {
    const { state, action } = view.hero;
    this.blink -= dt;
    if (this.blink < -0.12) this.blink = 1.8 + Math.random() * 3;
    let face: Face = this.blink < 0 ? 'blink' : 'open';
    if (state === 'hurt' || state === 'down' || state === 'broken') face = 'hurt';
    else if (state === 'dead' || state === 'rest' || state === 'drink') face = 'shut';
    else if (action || state === 'dodge' || state === 'guard' || state === 'parry' || state === 'fatal' || state === 'still') face = 'effort';
    this.sui.face(face);
  }

  private trailing(view: GameView, dt: number, time: number, jumped: boolean, solid: number): void {
    const hero = view.hero;
    const j = this.sui.rig.joints;
    const floor = view.level.height(hero.pos.x, hero.pos.z);
    // Back and right of the torso as posed, flattened so cloth still hangs when Sui is bent over.
    j.chest.getWorldQuaternion(_q);
    const back = _back.set(0, 0, -1).applyQuaternion(_q);
    back.y *= 0.3;
    back.normalize();
    const right = _right.set(-1, 0, 0).applyQuaternion(_q);
    const anchor = j.neck.localToWorld(_anchor.set(0.052, -0.008, -0.1));
    const wall = j.chest.localToWorld(_wall.set(0, 0.05, -0.17));
    for (const ribbon of this.ribbons) {
      if (jumped) ribbon.reset(anchor, back);
      ribbon.update(anchor, back, right, wall, floor, dt, time);
      ribbon.mesh.visible = solid > 0.3;
    }
    const side = _side.crossVectors(back, _up).normalize();
    const root = j.head.localToWorld(_root.set(-0.012, 0.045, -0.095));
    const speed = Math.hypot(hero.vx, hero.vz);
    this.braid.update(root, back, side, wall, floor, Math.min(1, speed / 4), dt, time, jumped);
    this.braid.mesh.visible = solid > 0.3;
  }

  private crumble(amount: number): void {
    const position = this.dust.geometry.attributes.position as THREE.BufferAttribute;
    if (amount <= 0) { this.dust.visible = false; return; }
    if (!this.dust.visible) {
      // Seed the motes over the fallen body.
      const parts = Object.values(this.sui.rig.joints);
      for (let i = 0; i < DUST; i++) {
        parts[1 + (i % (parts.length - 1))]!.getWorldPosition(_a);
        const s = Math.sin(i * 12.9898) * 43758.5453, r = s - Math.floor(s);
        this.dustStart.set([_a.x + (r - 0.5) * 0.18, _a.y + ((r * 7) % 1) * 0.08, _a.z + (((r * 13) % 1) - 0.5) * 0.18], i * 3);
      }
      this.dust.visible = true;
    }
    for (let i = 0; i < DUST; i++) {
      const t = Math.max(0, this.dead - 1.5 - (i % 17) * 0.035);
      position.setXYZ(i, this.dustStart[i * 3]! + Math.sin(t * 2 + i) * 0.08 * t, this.dustStart[i * 3 + 1]! + t * (0.18 + (i % 5) * 0.07), this.dustStart[i * 3 + 2]! + Math.cos(t * 1.7 + i) * 0.08 * t);
    }
    position.needsUpdate = true;
    (this.dust.material as THREE.PointsMaterial).opacity = THREE.MathUtils.clamp(3.4 - this.dead, 0, 1) * Math.min(1, amount * 4);
  }

  dispose(): void {
    this.group.removeFromParent();
    this.sui.dispose();
    this.trail.dispose();
    for (const ribbon of this.ribbons) ribbon.dispose();
    this.braid.dispose();
    for (const m of [this.cloth, this.hair, this.ghostMaterial]) m.dispose();
    this.shadow.geometry.dispose();
    (this.shadow.material as THREE.Material).dispose();
    this.glow.material.dispose();
    this.dust.geometry.dispose();
    (this.dust.material as THREE.Material).dispose();
    for (const texture of this.textures) texture.dispose();
  }
}

const _back = new THREE.Vector3(), _right = new THREE.Vector3(), _anchor = new THREE.Vector3(), _wall = new THREE.Vector3();
const _side = new THREE.Vector3(), _root = new THREE.Vector3(), _up = new THREE.Vector3(0, 1, 0);
