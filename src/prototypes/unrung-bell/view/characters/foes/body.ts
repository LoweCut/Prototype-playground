/** One foe's body: rig, skinned meshes, its own tintable materials, spring bones and weapon anchors. */
import * as THREE from 'three';
import { hullLine, inkShader, line as inkColour } from '../../ink';
import { paint } from '../../style';
import { createRig, type Joint, type Proportions, type Rig } from '../rig';
import { ATLAS, Builder, WHITE, type V3 } from './build';

export const FURY = '#ff3b4a';

export interface Tint {
  uRim: THREE.IUniform<number>; uRimColor: THREE.IUniform<THREE.Color>;
  uLift: THREE.IUniform<number>; uFlash: THREE.IUniform<number>; uHeld: THREE.IUniform<number>; uDissolve: THREE.IUniform<number>;
}
const makeTint = (): Tint => ({ uRim: { value: 0 }, uRimColor: { value: new THREE.Color(FURY) }, uLift: { value: 0 }, uFlash: { value: 0 }, uHeld: { value: 0 }, uDissolve: { value: 0 } });

/** Rim light, hit flash, the dull gold of a held foe and a screen-door dissolve, in one program. */
function tintable(material: THREE.Material, tint: Tint, lit: boolean): void {
  material.onBeforeCompile = (shader) => {
    if (lit) inkShader(shader, 1);
    Object.assign(shader.uniforms, tint);
    const rim = lit ? 'float rim = 1.0 - abs(dot(normalize(vViewPosition), normal));\n outgoingLight = mix(outgoingLight, uRimColor, clamp(smoothstep(0.3, 0.75, rim) * uRim + max(uRim - 1.0, 0.0), 0.0, 1.0));' : 'outgoingLight = mix(outgoingLight, uRimColor, uRim);';
    shader.fragmentShader = 'uniform float uRim, uLift, uFlash, uHeld, uDissolve;\nuniform vec3 uRimColor;\n' + shader.fragmentShader.replace('#include <opaque_fragment>', `
      outgoingLight += diffuseColor.rgb * uLift;
      float held = dot(outgoingLight, vec3(0.3, 0.6, 0.1));
      outgoingLight = mix(outgoingLight, vec3(0.2, 0.1, 0.05) + held * vec3(1.25, 0.92, 0.3), uHeld);
      ${rim}
      outgoingLight = mix(outgoingLight, vec3(1.0), uFlash);
      if (uDissolve > 0.0 && fract(sin(dot(floor(gl_FragCoord.xy * 0.5), vec2(12.9898, 78.233))) * 43758.5453) < uDissolve) discard;
      #include <opaque_fragment>`);
  };
  material.customProgramCacheKey = () => (lit ? 'foe-lit' : 'foe-glow');
}

const textures = new Map<string, THREE.CanvasTexture>();
/** One sheet per kind, laid out in 128 units and painted once at four times that.
 *  The bottom right corner stays white. */
export function atlas(key: string, draw: (c: CanvasRenderingContext2D) => void): THREE.CanvasTexture {
  let t = textures.get(key);
  if (!t) {
    t = paint(ATLAS * 4, ATLAS * 4, (c) => {
      c.scale(4, 4);
      c.fillStyle = '#fff';
      c.fillRect(0, 0, ATLAS, ATLAS);
      draw(c);
      c.fillStyle = '#fff';
      c.fillRect(WHITE.x - 2, WHITE.y - 2, WHITE.w + 2, WHITE.h + 2);
    });
    textures.set(key, t);
  }
  return t;
}
export function disposeAtlases(): void {
  for (const t of textures.values()) t.dispose();
  textures.clear();
}

interface Link { bone: THREE.Object3D; dir: THREE.Vector3; length: number; point: THREE.Vector3; prev: THREE.Vector3 }
export interface ChainSpec {
  /** 0-1: how hard it returns to its resting shape, per second-ish. */
  stiff: number; gravity: number; damp?: number;
  /** Lowest the points may go above the foe's feet. */
  floor?: number;
  /** Most forward the link may point in its parent's space, so cloth stays out of the body. */
  maxZ?: number;
  /** 0-1: how far the resting shape swings to hang straight down, whatever the parent does. */
  hang?: number;
}

const head = new THREE.Vector3(), rest = new THREE.Vector3(), target = new THREE.Vector3(), dir = new THREE.Vector3(), vel = new THREE.Vector3();
const down = new THREE.Vector3(0, -1, 0);
const parentQ = new THREE.Quaternion(), worldScale = new THREE.Vector3(), worldPos = new THREE.Vector3();

/** A cheap spring on a run of bones: tails, sleeves, capes, censers. */
export class Chain {
  private links: Link[] = [];
  private fresh = true;
  private spec: ChainSpec;
  constructor(bones: THREE.Object3D[], end: THREE.Vector3, spec: ChainSpec) {
    this.spec = spec;
    bones.forEach((bone, i) => {
      const next = bones[i + 1]?.position ?? end;
      this.links.push({ bone, dir: next.clone().normalize(), length: next.length(), point: new THREE.Vector3(), prev: new THREE.Vector3() });
    });
  }
  /** The bone the run hangs from. */
  get first(): THREE.Object3D { return this.links[0]!.bone; }
  reset(): void { this.fresh = true; }
  update(dt: number, ground: number): void {
    const { stiff, gravity, damp = 0.86, floor = 0.04, maxZ, hang = 0 } = this.spec;
    const pull = 1 - Math.exp(-stiff * 12 * dt);
    for (const link of this.links) {
      const parent = link.bone.parent!;
      parent.matrixWorld.decompose(worldPos, parentQ, worldScale);
      head.copy(link.bone.position).applyMatrix4(parent.matrixWorld);
      const length = link.length * worldScale.y;
      rest.copy(link.dir).applyQuaternion(parentQ);
      if (hang) rest.lerp(down, hang).normalize();
      target.copy(rest).multiplyScalar(length).add(head);
      if (this.fresh || link.point.distanceToSquared(head) > 9) { link.point.copy(target); link.prev.copy(target); }
      vel.subVectors(link.point, link.prev).multiplyScalar(Math.pow(damp, dt * 60));
      link.prev.copy(link.point);
      link.point.add(vel);
      link.point.y -= gravity * dt * dt;
      link.point.lerp(target, pull);
      if (link.point.y < ground + floor) link.point.y = ground + floor;
      dir.subVectors(link.point, head).normalize();
      dir.applyQuaternion(parentQ.invert());
      if (maxZ !== undefined && dir.z > maxZ) { dir.z = maxZ; dir.normalize(); }
      link.bone.quaternion.setFromUnitVectors(link.dir, dir);
      link.bone.updateMatrix();
      link.bone.matrixWorld.multiplyMatrices(parent.matrixWorld, link.bone.matrix);
      parentQ.invert();
      link.point.copy(dir).applyQuaternion(parentQ).multiplyScalar(length).add(head);
    }
    this.fresh = false;
  }
}

export interface Style { hold: string; weight: number; hunch?: number; armSpread?: number; float?: number }

/**
 * Built by a kind's `make` function: add bones, loft the body into `skin`, eyes and embers into `glow`,
 * the weapon (grip space, pointing +Z) into `weapon`, then `finish`.
 */
export class Body {
  /** Placed at the foe; everything hangs off it. */
  readonly group = new THREE.Group();
  readonly rig: Rig;
  readonly bones: THREE.Object3D[] = [];
  readonly names = new Map<string, number>();
  private byName = new Map<string, THREE.Object3D>();
  readonly skin: Builder;
  readonly glow: Builder;
  readonly weapon: Builder;
  readonly weaponGlow: Builder;
  /** Blade ends for trails, the point the tell glints at, and the bone they hang on. */
  readonly tip = new THREE.Object3D();
  readonly base = new THREE.Object3D();
  readonly chains: Chain[] = [];
  readonly tint = makeTint();
  readonly glowTint = makeTint();
  readonly weaponTint = makeTint();
  /** The ink line round the figure; `view/foes.ts` turns it red and thick for fury. */
  inkWidth = 0.014;
  readonly outlineWidth = { value: 0.014 };
  outline!: THREE.SkinnedMesh;
  private owned: { dispose(): void }[] = [];
  private casters: THREE.Mesh[] = [];
  private weaponLine: THREE.Mesh | null = null;
  /** Set by the view from `FoeView.shielded` for kinds that carry a shield; left alone, the kind guesses from its state. */
  shielded?: boolean;
  /** Per-kind touches after the animator: hinges, flicker, phase changes. */
  extra: ((ctx: Pose) => void) | null = null;
  /** Called every frame after the animator and `extra`: a raised shield, and the boss phase (1 or 2). */
  onShield?: (raised: boolean, ctx: Pose) => void;
  onPhase?: (phase: number, ctx: Pose) => void;
  /** A creature that animates its own `reeling` and `toppled`; others are keeled over by `view/foes.ts`. */
  ownPosture?: boolean;
  /** Design height in metres; the body is scaled to whatever the simulation asks. */
  readonly height: number;
  readonly style: Style;
  private rigless: boolean;
  private restPose: [THREE.Object3D, THREE.Vector3, THREE.Euler][] = [];
  /** Bones that start shrunk to nothing: what the second phase reveals. Set before `finish`. */
  readonly hidden: string[] = [];
  /** Blob shadow radius. */
  shade = 0.5;
  constructor(height: number, size: Proportions, style: Style, rigless = false) {
    this.height = height;
    this.style = style;
    this.rigless = rigless;
    this.rig = createRig(size);
    for (const joint of Object.values(this.rig.joints)) this.register(joint);
    this.group.add(this.rig.root);
    this.rig.root.updateMatrixWorld(true);
    this.skin = new Builder(this.names);
    this.glow = new Builder(this.names);
    this.glow.grain = 0;
    this.weapon = new Builder(this.names);
    this.weaponGlow = new Builder(this.names);
    this.weaponGlow.grain = 0;
  }
  private register(bone: THREE.Object3D): void {
    this.names.set(bone.name, this.bones.length);
    this.byName.set(bone.name, bone);
    this.bones.push(bone);
  }
  get isCreature(): boolean { return this.rigless; }

  /** Rest position of a bone plus an offset, in model space. */
  at(name: Joint | string, x = 0, y = 0, z = 0): V3 {
    const p = this.bone(name).getWorldPosition(new THREE.Vector3());
    return [p.x + x, p.y + y, p.z + z];
  }
  bone(name: string): THREE.Object3D {
    const b = this.byName.get(name);
    if (!b) throw new Error(`no bone ${name}`);
    return b;
  }
  /** A new bone under `parent`, at a model-space point. */
  add(name: string, parent: string, p: V3): THREE.Object3D {
    const bone = new THREE.Group();
    bone.name = name;
    const owner = this.bone(parent);
    bone.position.set(...p).sub(owner.getWorldPosition(new THREE.Vector3()));
    owner.add(bone);
    bone.updateMatrixWorld(true);
    this.register(bone);
    return bone;
  }
  /** Bones along `points`, each the child of the last, sprung. Returns their names; the last point only sets the end. */
  chain(name: string, parent: string, points: readonly V3[], spec: ChainSpec): string[] {
    const names: string[] = [];
    let owner = parent;
    for (let i = 0; i < points.length - 1; i++) {
      this.add(`${name}${i}`, owner, points[i]!);
      owner = `${name}${i}`;
      names.push(owner);
    }
    const a = points[points.length - 2]!, b = points[points.length - 1]!;
    this.chains.push(new Chain(names.map((n) => this.bone(n)), new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]), spec));
    return names;
  }

  finish(map: THREE.CanvasTexture): this {
    this.rig.root.updateMatrixWorld(true);
    const skeleton = new THREE.Skeleton(this.bones as unknown as THREE.Bone[]);
    const lit = new THREE.MeshLambertMaterial({ vertexColors: true, map, side: THREE.DoubleSide });
    tintable(lit, this.tint, true);
    const basic = new THREE.MeshBasicMaterial({ vertexColors: true, map, side: THREE.DoubleSide });
    tintable(basic, this.glowTint, false);
    const skinned = (g: THREE.BufferGeometry, m: THREE.Material): THREE.SkinnedMesh => {
      const mesh = new THREE.SkinnedMesh(g, m);
      mesh.castShadow = mesh.receiveShadow = m === lit;
      if (mesh.castShadow) this.casters.push(mesh);
      this.group.add(mesh);
      mesh.bind(skeleton, new THREE.Matrix4());
      mesh.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, this.height / 2, 0), this.height * 1.4);
      this.owned.push(g);
      return mesh;
    };
    const geometry = this.skin.geometry();
    skinned(geometry, lit);
    if (!this.glow.empty) skinned(this.glow.geometry(), basic);
    this.group.userData.glowMaterial = basic;
    // Grown along unsplit normals, or the outline would tear open at every sharp edge.
    const line = hullLine(this.outlineWidth, {}, 'hull');
    this.outline = skinned(geometry, line);
    this.plainLine();
    this.owned.push(lit, basic, line, skeleton);
    const held = (builder: Builder, tint: Tint, isLit: boolean): void => {
      if (builder.empty) return;
      const g = builder.geometry();
      g.deleteAttribute('skinIndex');
      g.deleteAttribute('skinWeight');
      const m = isLit ? new THREE.MeshLambertMaterial({ vertexColors: true, map, side: THREE.DoubleSide }) : new THREE.MeshBasicMaterial({ vertexColors: true, map });
      tintable(m, tint, isLit);
      const mesh = new THREE.Mesh(g, m);
      mesh.castShadow = mesh.receiveShadow = isLit;
      if (isLit) this.casters.push(mesh);
      this.rig.grip.add(mesh);
      this.owned.push(g, m);
      if (!isLit) return;
      const edge = hullLine(this.outlineWidth, {}, 'hull');
      this.weaponLine = new THREE.Mesh(g, edge);
      this.rig.grip.add(this.weaponLine);
      this.owned.push(edge);
    };
    held(this.weapon, this.weaponTint, true);
    held(this.weaponGlow, this.glowTint, false);
    if (!this.tip.parent) this.rig.grip.add(this.tip);
    if (!this.base.parent) this.rig.grip.add(this.base);
    this.restPose = this.bones.map((b) => [b, b.position.clone(), b.rotation.clone()]);
    this.shrink();
    return this;
  }

  /** Back to the built pose, for reuse from the pool. */
  reset(): void {
    for (const [bone, p, r] of this.restPose) {
      bone.position.copy(p);
      bone.rotation.copy(r);
      bone.scale.setScalar(1);
    }
    for (const chain of this.chains) chain.reset();
    this.shielded = undefined;
    this.shrink();
    for (const t of [this.tint, this.glowTint, this.weaponTint]) t.uRim.value = t.uFlash.value = t.uHeld.value = t.uDissolve.value = 0;
    this.plainLine();
  }
  /** Back to an ordinary ink line. */
  plainLine(): void {
    this.outline.visible = true;
    this.outlineWidth.value = this.inkWidth;
    (this.outline.material as THREE.MeshBasicMaterial).color.copy(inkColour.value);
  }
  /** The weapon's own line, which is a separate mesh. Null colour is plain ink. */
  markWeapon(colour: THREE.Color | null): void {
    if (this.weaponLine) (this.weaponLine.material as THREE.MeshBasicMaterial).color.copy(colour ?? inkColour.value);
  }
  /** Off for a body coming apart, which the dither can't hide from the shadow or weapon-line passes. */
  solid(on: boolean): void {
    if (this.weaponLine) this.weaponLine.visible = on;
    for (const mesh of this.casters) mesh.castShadow = on;
  }
  private shrink(): void {
    for (const name of this.hidden) this.bone(name).scale.setScalar(0.001);
  }
  dispose(): void {
    for (const o of this.owned) o.dispose();
    this.group.removeFromParent();
  }
}

/** What `extra` gets each frame. */
export interface Pose {
  body: Body;
  dt: number; time: number;
  state: string; k: number; stateTime: number;
  phase: number; windup: number; active: boolean; fury: boolean;
  anim: string | null; speed: number; reduced: boolean;
}
