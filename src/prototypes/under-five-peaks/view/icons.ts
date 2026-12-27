/**
 * Little pictures for the bag, the crafting list and the hotbar: every item's own model, rendered once at 32×32 and kept
 * as a data URL. Pass the game's renderer so no second WebGL context is made; its state is put back after each picture.
 *   const icons = new Icons(renderer); img.src = icons.get('moth.body');
 */
import * as THREE from 'three';
import type { ArmourId, GourdId, ItemId, PickId, PowerId, RelicId, WeaponId } from '../ids';
import { buildArmour } from './armour/index';
import { Piece } from './armour/parts';
import { BLOCK, CURIO, MATERIAL, POWER, RELIC, THING, USE, type Draw } from './armour/trinkets';
import { bindFx, disposeTree, LIGHT, newFx } from './kit';
import { skeleton, type Skeleton } from './rig';
import { buildGourd, buildPick, buildWeapon } from './weapons/index';

const SIZE = 32, INK = [24, 19, 28] as const;
/** How a model sits in front of the camera, and which part of it has to fit. */
interface Subject { root: THREE.Object3D; pitch: number; yaw: number; roll: number; /** World box to frame; the whole model if missing. */ frame?: THREE.Box3; dispose(): void }

const TRINKETS = { ...MATERIAL, ...BLOCK, ...THING, ...USE, ...CURIO } as Partial<Record<ItemId, Draw>>;

export class Icons {
  private readonly made = new Map<string, string>();
  private readonly own: boolean;
  private renderer: THREE.WebGLRenderer | null;
  private target: THREE.WebGLRenderTarget | null = null;
  private readonly scene = new THREE.Scene(); private readonly camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 60);
  private readonly bytes = new Uint8Array(SIZE * SIZE * 4); private readonly canvas = document.createElement('canvas');

  constructor(renderer?: THREE.WebGLRenderer) { this.renderer = renderer ?? null; this.own = !renderer; this.canvas.width = this.canvas.height = SIZE; this.camera.position.z = 20; }

  get(id: ItemId): string { return this.picture(id, () => itemSubject(id)); }
  power(id: PowerId): string { return this.picture(`power:${id}`, () => trinket(POWER[id])); }
  relic(id: RelicId): string { return this.picture(`relic:${id}`, () => trinket(RELIC[id])); }
  dispose(): void { this.target?.dispose(); this.target = null; if (this.own) { this.renderer?.dispose(); this.renderer?.forceContextLoss(); } this.renderer = null; this.made.clear(); }

  private picture(key: string, make: () => Subject): string {
    let url = this.made.get(key); if (url !== undefined) return url;
    const subject = make(); try { url = this.shoot(subject); } finally { subject.dispose(); }
    this.made.set(key, url); return url;
  }
  private shoot({ root, pitch, yaw, roll, frame }: Subject): string {
    const r = (this.renderer ??= new THREE.WebGLRenderer({ alpha: true })), target = (this.target ??= new THREE.WebGLRenderTarget(SIZE, SIZE, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }));
    const stand = new THREE.Group(), turn = new THREE.Group(); stand.rotation.z = roll; turn.rotation.set(pitch, yaw, 0); stand.add(turn); turn.add(root); this.scene.add(stand); stand.updateMatrixWorld(true);
    bindFx(root, newFx());
    const box = extent(root, frame), half = Math.max(box.max.x - box.min.x, box.max.y - box.min.y) / 2 * (SIZE / (SIZE - 3)), cx = (box.min.x + box.max.x) / 2, cy = (box.min.y + box.max.y) / 2, cam = this.camera;
    cam.left = cx - half; cam.right = cx + half; cam.bottom = cy - half; cam.top = cy + half; cam.updateProjectionMatrix();
    // Full light and no lamps for one frame, then everything back as it was.
    const flat = LIGHT.uFlat.value, radii = LIGHT.uPoints.value.map((p) => p.w), before = r.getRenderTarget(), clear = r.getClearColor(new THREE.Color()), alpha = r.getClearAlpha(), auto = r.autoClear;
    LIGHT.uFlat.value = 1; for (const p of LIGHT.uPoints.value) p.w = 0;
    r.setRenderTarget(target); r.setClearColor(0, 0); r.autoClear = true; r.render(this.scene, cam); r.readRenderTargetPixels(target, 0, 0, SIZE, SIZE, this.bytes);
    r.setRenderTarget(before); r.setClearColor(clear, alpha); r.autoClear = auto; LIGHT.uFlat.value = flat; LIGHT.uPoints.value.forEach((p, i) => { p.w = radii[i]!; });
    this.scene.remove(stand); return this.develop();
  }
  /** Turn the right way up, lift the darks a little and ink the outline so it reads on any slot colour. */
  private develop(): string {
    const { bytes } = this, c = this.canvas.getContext('2d')!, image = c.createImageData(SIZE, SIZE), out = image.data, on = (x: number, y: number): boolean => x >= 0 && y >= 0 && x < SIZE && y < SIZE && bytes[((SIZE - 1 - y) * SIZE + x) * 4 + 3]! > 127;
    for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) {
      const from = ((SIZE - 1 - y) * SIZE + x) * 4, to = (y * SIZE + x) * 4;
      if (on(x, y)) { for (let k = 0; k < 3; k++) out[to + k] = Math.min(255, 14 + bytes[from + k]! * 1.08); out[to + 3] = 255; }
      else if (on(x - 1, y) || on(x + 1, y) || on(x, y - 1) || on(x, y + 1)) { out[to] = INK[0]; out[to + 1] = INK[1]; out[to + 2] = INK[2]; out[to + 3] = 255; }
    }
    c.putImageData(image, 0, 0); return this.canvas.toDataURL();
  }
}

// ---------------------------------------------------------------- what to photograph
function itemSubject(id: ItemId): Subject {
  if (id.includes('.') && !id.startsWith('wall.')) return armour(id as ArmourId);
  const draw = TRINKETS[id]; if (draw) return trinket(draw);
  if (id.startsWith('gourd')) { const root = buildGourd(id as GourdId); return { root, pitch: 0.12, yaw: 0.5, roll: -0.15, dispose: () => disposeTree(root) }; }
  const pick = id.startsWith('pick'), model = pick ? buildPick(id as PickId) : buildWeapon(id as WeaponId);
  model.update?.(3, 0.4, 0);
  // Edge-on models: turn the blade to face us, lean the shaft from corner to corner, and keep the business end.
  const head = Math.min(model.length, pick ? 1.5 : 1.7);
  return { root: model.group, pitch: 0, yaw: HALF_TURN + 0.25, roll: -Math.PI / 4, frame: new THREE.Box3(new THREE.Vector3(-9, model.length - head, -9), new THREE.Vector3(9, 99, 9)), dispose() { model.dispose(); disposeTree(model.group); } };
}
const HALF_TURN = Math.PI / 2;
function trinket(draw: Draw): Subject {
  const piece = new Piece(), [pitch, yaw, roll = 0] = draw(piece.on('hips'), piece) ?? [0.32, -0.5], model = piece.finish(), root = new THREE.Group(); root.add(model.on.hips!);
  return { root, pitch, yaw, roll, dispose: () => model.dispose() };
}
/** The empty clothes, hung on a bare skeleton with the arms a little out. */
function armour(id: ArmourId): Subject {
  const s = skeleton(false), model = buildArmour(id), J = s.joints, body = id.endsWith('.body'), legs = id.endsWith('.legs');
  for (const [joint, node] of Object.entries(model.on)) (joint === 'back' ? s.back : J[joint as keyof Skeleton['joints']]).add(node);
  J.armL.rotation.z = 0.3; J.armR.rotation.z = -0.3; J.foreL.rotation.x = J.foreR.rotation.x = -0.35; if (legs) { J.legL.rotation.z = 0.12; J.legR.rotation.z = -0.12; }
  return { root: s.root, pitch: 0.12, yaw: body ? 0.62 : 0.72, roll: 0, dispose: () => model.dispose() };
}
const corner = new THREE.Vector3(), local = new THREE.Vector3(), inverse = new THREE.Matrix4();
/** Screen bounds of every vertex, or of those inside `frame` (in the model's own space). */
function extent(root: THREE.Object3D, frame?: THREE.Box3): THREE.Box3 {
  const box = new THREE.Box3(); inverse.copy(root.matrixWorld).invert();
  root.traverse((n) => { if (!(n instanceof THREE.Mesh)) return; const at = n.geometry.getAttribute('position'); for (let i = 0; i < at.count; i++) { corner.fromBufferAttribute(at, i).applyMatrix4(n.matrixWorld); if (frame && !frame.containsPoint(local.copy(corner).applyMatrix4(inverse))) continue; box.expandByPoint(corner); } });
  if (box.isEmpty()) box.set(new THREE.Vector3(-1, -1, 0), new THREE.Vector3(1, 1, 0)); return box;
}
