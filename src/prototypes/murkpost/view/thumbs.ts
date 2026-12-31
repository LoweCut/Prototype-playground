/** Every item drawn once from the same models Blot wears, for the pack and tooltips. */
import * as THREE from 'three';
import { ITEMS, type ItemId } from '../data/items';
import type { BodyForm, BootForm, CloakForm, GloveForm, HelmForm, LampForm, PackForm, ShieldForm, TrinketForm, WeaponForm } from '../types';
import { ARMOUR_BUILDERS } from './hero/gear/armour';
import { buildCloak } from './hero/gear/cloaks';
import { main, specOf, trim, type Spec } from './hero/gear/common';
import { HELM_BUILDERS } from './hero/gear/helms';
import { BOOT_BUILDERS, GLOVE_BUILDERS, SHIELD_BUILDERS } from './hero/gear/limbs';
import { PACK_BUILDERS } from './hero/gear/pack';
import { LAMP_BUILDERS, TRINKET_BUILDERS } from './hero/gear/trinkets';
import { WEAPON_BUILDERS } from './hero/gear/weapons';
import { add, ball, group, retain, tube, type V3 } from './hero/kit';
import { lofi } from './lofi';

/** Camera direction: `yaw` from +z toward +x, then `pitch` down. */
interface Shot { object: THREE.Object3D; yaw: number; pitch: number; done?: () => void }

const DEG = Math.PI / 180;
function spin(o: THREE.Object3D, z: number): THREE.Group {
  const g = new THREE.Group();
  g.add(o);
  g.rotation.z = z;
  return g;
}
/** Poses an item to suit its shape: long things run along the long side, or corner to corner. */
function pose(id: ItemId): Shot {
  const def = ITEMS[id], s: Spec = specOf(id), f = def.look.form;
  const lengthways = s.w > s.h ? -90 * DEG : s.w === s.h ? -45 * DEG : 0;
  if (f in WEAPON_BUILDERS) {
    const o = WEAPON_BUILDERS[f as WeaponForm](s);
    // Curved and wide weapons already sit at a slant.
    const own = f === 'whip' ? (s.w > s.h ? 0.5 : 0) : f === 'bow' ? (s.w > s.h ? -90 * DEG : 0) : lengthways;
    if (f === 'anvil') {
      // Its pack shape is the anvil itself: show the head alone, side on.
      for (const c of [...o.children]) if (c.name === 'haft' || c === o.children.at(-1)) o.remove(c);
      return { object: o, yaw: 22, pitch: 14 };
    }
    // The longest pole would be a speck in its frame: draw it out further.
    if (s.w >= 4) o.scale.set(1, 1.8, 1);
    return { object: spin(o, own), yaw: 12, pitch: 8 };
  }
  switch (def.kind) {
    case 'helm': return { object: HELM_BUILDERS[f as HelmForm](s), yaw: 48, pitch: 16 };
    case 'armour': return { object: ARMOUR_BUILDERS[f as BodyForm](s), yaw: 62, pitch: 14 };
    case 'cloak': {
      // Folded flat, a web shawl reads as a striped rag; its icon is the web itself.
      if (f === 'web') return { object: web(s), yaw: 6, pitch: 4 };
      const c = buildCloak(f as CloakForm, s, 0, 0.66 * Math.min(1, (s.w / s.h) * 1.25));
      return { object: c.group, yaw: 90, pitch: 4, done: c.dispose };
    }
    case 'gloves': {
      const g = new THREE.Group();
      for (const side of [1, -1] as const) {
        const o = GLOVE_BUILDERS[f as GloveForm](s, side);
        const tall = s.h > s.w;
        // Fingers up; a pair side by side, stacked, or crossed.
        o.rotation.z = tall ? 75 * DEG : (90 - side * (s.w > s.h ? 12 : 30)) * DEG;
        o.position.set(tall ? side * 0.015 : side * (s.w > s.h ? 0.16 : 0.09), tall ? side * 0.16 : side * 0.015, side * 0.05);
        g.add(o);
      }
      return { object: g, yaw: 18, pitch: 12 };
    }
    case 'boots': {
      const g = new THREE.Group();
      for (const side of [1, -1] as const) {
        const o = BOOT_BUILDERS[f as BootForm](s, side);
        if (s.h > s.w) o.position.set(side * 0.04, side * 0.17, side * 0.07);
        else o.position.set(side * (s.w > s.h ? 0.2 : 0.07), side * -0.03, side * 0.14);
        g.add(o);
      }
      return { object: g, yaw: s.w > s.h ? 22 : 42, pitch: 18 };
    }
    // Built facing +x.
    case 'shield': return { object: SHIELD_BUILDERS[f as ShieldForm](s), yaw: 70, pitch: 8 };
    case 'trinket': {
      const o = TRINKET_BUILDERS[f as TrinketForm](s);
      return { object: spin(o, f === 'feather' && s.h === s.w ? -0.6 : 0), yaw: 14, pitch: 10 };
    }
    case 'lamp': return { object: LAMP_BUILDERS[f as LampForm](s), yaw: 16, pitch: 10 };
    default: return { object: PACK_BUILDERS[f as PackForm](s), yaw: 16, pitch: 14 };
  }
}

function web(s: Spec): THREE.Group {
  const g = group(), wide = 0.24, tall = wide * Math.min(2.4, s.h / s.w);
  const at = (i: number, k: number): V3 => [Math.cos((i / 8) * Math.PI * 2) * wide * k, Math.sin((i / 8) * Math.PI * 2) * tall * k, 0];
  for (let i = 0; i < 8; i++) {
    add(g, tube([[0, 0, 0], at(i, 1.12)], 0.014, 1, 3), trim(s));
    for (const k of [0.34, 0.66, 0.98]) add(g, tube([at(i, k), at(i + 1, k)], 0.017, 1, 3), main(s));
  }
  add(g, ball(0.04, 0), main(s));
  return g;
}

export function createThumbs(): { icon(id: ItemId, px?: number): HTMLCanvasElement; dispose(): void } {
  const release = retain();
  let renderer: THREE.WebGLRenderer | undefined;
  const scene = new THREE.Scene();
  scene.add(new THREE.HemisphereLight(0xeef4ff, 0x6a5a4a, 2.1));
  const sun = new THREE.DirectionalLight(0xfff0d8, 1.8);
  sun.position.set(1.5, 2.5, 2);
  scene.add(sun);
  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 20);
  const cache = new Map<string, HTMLCanvasElement>();

  function render(id: ItemId, px: number): HTMLCanvasElement {
    const def = ITEMS[id], s = specOf(id);
    const W = Math.max(8, Math.round((px * s.w) / Math.max(s.w, s.h))), H = Math.max(8, Math.round((px * s.h) / Math.max(s.w, s.h)));
    renderer ??= new THREE.WebGLRenderer({ alpha: true, antialias: false, preserveDrawingBuffer: true });
    renderer.setPixelRatio(1);
    renderer.setSize(W, H, false);
    renderer.setClearColor(0, 0);
    const shot = pose(id);
    scene.add(shot.object);

    const yaw = shot.yaw * DEG, pitch = shot.pitch * DEG;
    camera.position.set(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch)).multiplyScalar(6);
    camera.lookAt(0, 0, 0);
    camera.updateMatrixWorld();
    scene.updateMatrixWorld(true);
    // Fit the exact vertices as the camera sees them.
    const box = new THREE.Box3(), v = new THREE.Vector3();
    shot.object.traverse((o) => {
      if (!(o instanceof THREE.Mesh)) return;
      const p = o.geometry.getAttribute('position');
      for (let i = 0; i < p.count; i++) box.expandByPoint(v.fromBufferAttribute(p, i).applyMatrix4(o.matrixWorld).applyMatrix4(camera.matrixWorldInverse));
    });
    const bw = box.max.x - box.min.x, bh = box.max.y - box.min.y;
    // Fill the frame, less a pixel for the outline; allow a little stretch to suit the shape.
    let halfW = bw / 2 / ((W - 4) / W), halfH = bh / 2 / ((H - 4) / H);
    const want = W / H, have = halfW / halfH, stretch = THREE.MathUtils.clamp(have / want, 1 / 1.3, 1.3);
    if (have / stretch > want) halfH = halfW / stretch / want;
    else halfW = halfH * want * stretch;
    const cx = (box.max.x + box.min.x) / 2, cy = (box.max.y + box.min.y) / 2;
    camera.left = cx - halfW;
    camera.right = cx + halfW;
    camera.top = cy + halfH;
    camera.bottom = cy - halfH;
    camera.updateProjectionMatrix();

    // The materials snap to the game's render size; borrow it for this one.
    const before = lofi.size.value.clone();
    lofi.size.value.set(W, H);
    renderer.render(scene, camera);
    lofi.size.value.copy(before);
    scene.remove(shot.object);
    shot.done?.();

    const c = document.createElement('canvas');
    c.width = W;
    c.height = H;
    const g = c.getContext('2d')!;
    g.drawImage(renderer.domElement, 0, 0);
    outline(g, W, H, def.kind === 'curse' ? [150, 90, 170] : [14, 12, 22]);
    return c;
  }

  return {
    icon(id, px = 64) {
      const key = `${id}@${px}`;
      let master = cache.get(key);
      if (!master) cache.set(key, (master = render(id, px)));
      const copy = document.createElement('canvas');
      copy.width = master.width;
      copy.height = master.height;
      copy.getContext('2d')!.drawImage(master, 0, 0);
      return copy;
    },
    dispose() {
      cache.clear();
      renderer?.dispose();
      renderer?.forceContextLoss();
      renderer = undefined;
      release();
    },
  };
}

/** A one-pixel rim so small things read on any background. */
function outline(g: CanvasRenderingContext2D, W: number, H: number, rgb: number[]): void {
  const image = g.getImageData(0, 0, W, H), d = image.data;
  const solid = new Uint8Array(W * H);
  for (let i = 0; i < W * H; i++) solid[i] = d[i * 4 + 3]! > 40 ? 1 : 0;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = y * W + x;
    if (solid[i]) continue;
    if ((x > 0 && solid[i - 1]) || (x < W - 1 && solid[i + 1]) || (y > 0 && solid[i - W]) || (y < H - 1 && solid[i + W])) {
      d[i * 4] = rgb[0]!; d[i * 4 + 1] = rgb[1]!; d[i * 4 + 2] = rgb[2]!; d[i * 4 + 3] = 255;
    }
  }
  g.putImageData(image, 0, 0);
}
