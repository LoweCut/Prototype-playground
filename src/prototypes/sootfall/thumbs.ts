import * as THREE from 'three';
import { createArmourPreview } from './models/armour';
import { matte } from './models/kit';
import { createKeepsake, createMelee, createRanged } from './models/weapons';
import { ITEMS } from './sim/items';
import type { DefId } from './types';

const SIZE = 72;

/** Pictures of items for the bag, taken once each with the game's own renderer. */
export class Thumbs {
  private readonly cache = new Map<DefId, string>();
  private readonly scene = new THREE.Scene();
  private readonly camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 40);
  private readonly target = new THREE.WebGLRenderTarget(SIZE, SIZE);
  private readonly material = matte({ smooth: true });

  constructor(private readonly renderer: THREE.WebGLRenderer) {
    const key = new THREE.DirectionalLight(0xffe2b8, 3.2);
    key.position.set(3, 5, 6);
    const rim = new THREE.DirectionalLight(0x8d8fc0, 2);
    rim.position.set(-5, 2, -3);
    this.scene.add(new THREE.HemisphereLight(0xe0d4e8, 0x5b4650, 2.2), key, rim);
  }

  get(def: DefId): string {
    const known = this.cache.get(def);
    if (known) return known;
    const url = this.take(def);
    this.cache.set(def, url);
    return url;
  }

  dispose(): void {
    this.target.dispose();
    this.material.dispose();
  }

  private take(def: DefId): string {
    const item = ITEMS[def];
    const holder = new THREE.Group();
    let model: THREE.Object3D;
    if (item.kind === 'armour') {
      model = createArmourPreview(item.id);
      model.rotation.y = 0.5;
    } else {
      model =
        item.kind === 'melee' ? createMelee(item.id, this.material)
        : item.kind === 'ranged' ? createRanged(item.id, this.material)
        : createKeepsake(item.id, this.material);
      if (item.kind === 'melee') {
        model.rotation.set(0, 0.35, -0.75);
        // Twin weapons overlap at the grip, so cross them.
        const off = model.getObjectByName('off');
        if (off) off.rotation.z = 1.4;
      } else {
        model.rotation.set(0.35, 0.55, 0);
      }
    }
    holder.add(model);
    this.scene.add(holder);
    holder.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(holder);
    const centre = box.getCenter(new THREE.Vector3());
    const size = box.getSize(new THREE.Vector3());
    const half = Math.max(size.x, size.y, 0.2) * 0.55;
    Object.assign(this.camera, { left: -half, right: half, top: half, bottom: -half });
    this.camera.position.set(centre.x, centre.y + 2, centre.z + 12);
    this.camera.lookAt(centre);
    this.camera.updateProjectionMatrix();

    const { renderer } = this;
    const clearColour = renderer.getClearColor(new THREE.Color());
    const clearAlpha = renderer.getClearAlpha();
    renderer.setRenderTarget(this.target);
    renderer.setClearColor(0, 0);
    renderer.clear();
    renderer.render(this.scene, this.camera);
    const raw = new Uint8Array(SIZE * SIZE * 4);
    renderer.readRenderTargetPixels(this.target, 0, 0, SIZE, SIZE, raw);
    renderer.setRenderTarget(null);
    renderer.setClearColor(clearColour, clearAlpha);
    this.scene.remove(holder);

    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = SIZE;
    const context = canvas.getContext('2d')!;
    const image = context.createImageData(SIZE, SIZE);
    for (let y = 0; y < SIZE; y++) {
      for (let x = 0; x < SIZE; x++) {
        const from = ((SIZE - 1 - y) * SIZE + x) * 4; // WebGL rows start at the bottom
        const to = (y * SIZE + x) * 4;
        // The target holds linear light; the page wants sRGB.
        for (let k = 0; k < 3; k++) image.data[to + k] = 255 * ((raw[from + k] ?? 0) / 255) ** (1 / 2.2);
        image.data[to + 3] = raw[from + 3] ?? 0;
      }
    }
    context.putImageData(image, 0, 0);
    return canvas.toDataURL();
  }
}
