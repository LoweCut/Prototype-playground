/** The live hero in the bag: drawn with the game's own renderer into a small target, then copied to a plain canvas. */
import * as THREE from 'three';
import type { Look } from '../types';
import type { DollPort } from '../ui/dom';
import { Doll } from './hero/index';
import { LIGHT } from './kit';

const W = 88, H = 112;

export class Mirror implements DollPort {
  readonly canvas = document.createElement('canvas');
  private readonly ctx: CanvasRenderingContext2D;
  private readonly target = new THREE.WebGLRenderTarget(W, H, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, colorSpace: THREE.NoColorSpace });
  private readonly scene = new THREE.Scene();
  // Room for tall hats above, and behind him (screen left) for the shouldered weapon and whatever trails. Same shape as the canvas.
  private readonly camera = new THREE.OrthographicCamera(-2.3, -2.3 + W / H * 5.3, 4.9, -0.4, 0.1, 40);
  private readonly bytes = new Uint8Array(W * H * 4);
  private readonly picture = new ImageData(W, H);
  private readonly stand = new THREE.Group();
  private doll: Doll | null = null;
  private on = false; private time = 0;

  constructor(private readonly renderer: THREE.WebGLRenderer) {
    this.canvas.width = W; this.canvas.height = H; this.canvas.style.imageRendering = 'pixelated';
    this.ctx = this.canvas.getContext('2d')!;
    this.camera.position.z = 20; this.scene.add(this.stand);
  }
  show(look: Look | null): void {
    this.on = look !== null;
    if (!look) return;
    if (this.doll) this.doll.setLook(look); else { this.doll = new Doll(look); this.stand.add(this.doll.root); }
  }
  turn(radians: number): void { this.stand.rotation.y = radians; }
  update(dt: number): void {
    if (!this.on || !this.doll) return;
    this.time += dt; this.doll.pose('idle', this.time);
    const { renderer: r } = this, before = r.getRenderTarget(), flat = LIGHT.uFlat.value, alpha = r.getClearAlpha();
    LIGHT.uFlat.value = 1; r.setRenderTarget(this.target); r.setClearAlpha(0); r.clear(); r.render(this.scene, this.camera);
    r.readRenderTargetPixels(this.target, 0, 0, W, H, this.bytes);
    r.setRenderTarget(before); r.setClearAlpha(alpha); LIGHT.uFlat.value = flat;
    for (let y = 0; y < H; y++) this.picture.data.set(this.bytes.subarray((H - 1 - y) * W * 4, (H - y) * W * 4), y * W * 4);
    this.ctx.putImageData(this.picture, 0, 0);
  }
  dispose(): void { this.doll?.dispose(); this.target.dispose(); }
}
