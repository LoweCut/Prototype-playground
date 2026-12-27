/** The map: every tile seen lit, in flat colours, with what's worth walking to marked on top. */
import { LocateFixed, ZoomIn, ZoomOut } from 'lucide';
import { el } from '../../../lib/dom';
import { T, W, type ThingKind } from '../ids';
import type { State } from '../types';
import type { Page } from './bag';
import { button, div, span, type Ports } from './dom';

const TILE: Record<number, string> = {
  [T.dirt]: '#5e4a3a', [T.grass]: '#5d6b46', [T.snow]: '#c3cbd4', [T.stone]: '#6a6d70', [T.clay]: '#8a5a44', [T.sand]: '#b99a68', [T.loess]: '#a37c4a', [T.sandstone]: '#8c6a42', [T.silkstone]: '#5a4862', [T.web]: '#9a92a2',
  [T.basalt]: '#3a3740', [T.temple]: '#857a68', [T.bronze]: '#c58a4a', [T.sunore]: '#f0c04c', [T.jade]: '#5fbf96', [T.ember]: '#ff8a3c', [T.planks]: '#9a7448', [T.bamboo]: '#8f9a5c', [T.brick]: '#8f4a3c', [T.rooftile]: '#4a5a6a',
  [T.platform]: '#8a6a44', [T.ice]: '#9cc0d0', [T.bone]: '#cfc0a0', [T.glowcap]: '#5aa08c', [T.bedrock]: '#1c1a20',
};
const WALL: Record<number, string> = { [W.dirt]: '#2e2620', [W.stone]: '#2c2e31', [W.loess]: '#43351f', [W.silk]: '#2b2232', [W.basalt]: '#201c22', [W.temple]: '#3a352d', [W.planks]: '#4a3a28', [W.bamboo]: '#444a30', [W.brick]: '#452a24' };
type Mark = 'you' | 'goal' | 'shrine' | 'people' | 'chest' | 'altar' | 'peach';
const MARKS: Record<Mark, [string, string]> = { you: ['You', '#e4d6b0'], goal: ['Goal', '#e0523f'], shrine: ['Shrine', '#d9a441'], people: ['Neighbour', '#7fc4ad'], chest: ['Chest', '#c58a4a'], altar: ['Altar', '#a88bd0'], peach: ['Peach', '#f0957a'] };
const THING: Partial<Record<ThingKind, Mark>> = { shrine: 'shrine', chest: 'chest', altar: 'altar', peach: 'peach' };
const rgb = (hex: string): number => { const n = parseInt(hex.slice(1), 16); return 0xff000000 | ((n & 255) << 16) | (n & 0xff00) | (n >> 16); };
const TILE_N = Object.fromEntries(Object.entries(TILE).map(([k, v]) => [k, rgb(v)])) as Record<number, number>;
const WALL_N = Object.fromEntries(Object.entries(WALL).map(([k, v]) => [k, rgb(v)])) as Record<number, number>;
const SKY = rgb('#3c4a58'), DEEP = rgb('#15161a'), WATER = rgb('#3c6e88'), LAVA = rgb('#e0582c'), DARK = rgb('#0b0d11');

export class MapPage implements Page {
  readonly root = div('page-map');
  private readonly canvas = el('canvas', { className: 'ufp-map' });
  private readonly land = el('canvas');
  private zoom = 4;
  private x = 0;
  private y = 0;
  private raf = 0;

  constructor(private readonly ports: Ports, signal: AbortSignal) {
    this.canvas.setAttribute('role', 'img'); this.canvas.setAttribute('aria-label', 'Map of what you have seen');
    this.canvas.tabIndex = 0;
    const by = (k: number) => () => { this.zoomTo(this.zoom * k); ports.sound('press'); this.draw(); };
    const legend = div('legend', ...(Object.keys(MARKS) as Mark[]).map((m) => { const dot = span(`dot m-${m}`); dot.style.background = MARKS[m][1]; return span('legend-item', dot, MARKS[m][0]); }));
    this.root.append(div('map-frame', this.canvas, div('map-tools', button('Closer', ZoomIn, '', by(1.5)), button('Further', ZoomOut, '', by(1 / 1.5)), button('Find me', LocateFixed, '', () => { this.centre(); ports.sound('press'); this.draw(); }))), legend);
    const points = new Map<number, { x: number; y: number }>();
    const spread = () => { const [a, b] = [...points.values()]; return a && b ? Math.hypot(a.x - b.x, a.y - b.y) : 0; };
    this.canvas.addEventListener('pointerdown', (e) => { this.canvas.setPointerCapture(e.pointerId); points.set(e.pointerId, { x: e.clientX, y: e.clientY }); });
    this.canvas.addEventListener('pointermove', (e) => {
      const p = points.get(e.pointerId);
      if (!p) return;
      const before = spread();
      this.x -= (e.clientX - p.x) / this.zoom / points.size; this.y += (e.clientY - p.y) / this.zoom / points.size;
      p.x = e.clientX; p.y = e.clientY;
      if (points.size > 1 && before > 0) this.zoomTo((this.zoom * spread()) / before);
      this.later();
    });
    for (const t of ['pointerup', 'pointercancel'] as const) this.canvas.addEventListener(t, (e) => points.delete(e.pointerId));
    this.canvas.addEventListener('wheel', (e) => { e.preventDefault(); this.zoomTo(this.zoom * Math.exp(-e.deltaY * 0.0015)); this.later(); }, { passive: false });
    this.canvas.addEventListener('keydown', (e) => {
      const go = ({ ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] } as Record<string, [number, number]>)[e.key];
      if (go) { e.preventDefault(); e.stopPropagation(); this.x += (go[0] * 50) / this.zoom; this.y += (go[1] * 50) / this.zoom; this.later(); }
    });
    const size = new ResizeObserver(() => { if (this.root.offsetParent) this.draw(); });
    size.observe(this.canvas);
    signal.addEventListener('abort', () => { size.disconnect(); cancelAnimationFrame(this.raf); }, { once: true });
  }
  /** Out as far as the whole width fits, however narrow the screen. */
  private zoomTo(z: number): void {
    const least = Math.min(1, (this.canvas.clientWidth || 800) / this.ports.state().world.w);
    this.zoom = Math.max(least, Math.min(12, z));
  }
  private centre(): void { const h = this.ports.state().hero; this.x = h.x; this.y = h.y; }
  private later(): void { this.raf ||= requestAnimationFrame(() => { this.raf = 0; this.draw(); }); }
  open(): void { this.centre(); this.zoom = this.root.clientWidth < 600 ? 3 : 5; this.paint(this.ports.state()); this.draw(); }
  refresh(): void { /* drawn when opened: nothing on the map moves while it's up */ }

  /** One pixel a tile, once per opening. */
  private paint(s: State): void {
    const { w, h, tiles, walls, liquid, liquidKind, surface } = s.world, image = new ImageData(w, h), out = new Uint32Array(image.data.buffer);
    this.land.width = w; this.land.height = h;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const i = y * w + x, o = (h - 1 - y) * w + x;
      out[o] = !s.seen[i] ? DARK : tiles[i] ? TILE_N[tiles[i]!] ?? DARK : liquid[i]! > 2 ? (liquidKind[i] === 2 ? LAVA : WATER) : walls[i] ? WALL_N[walls[i]!] ?? DEEP : y >= surface[x]! - 1 ? SKY : DEEP;
    }
    this.land.getContext('2d')!.putImageData(image, 0, 0);
  }
  private draw(): void {
    const c = this.canvas, r = Math.min(2, devicePixelRatio || 1), cw = c.clientWidth, ch = c.clientHeight, s = this.ports.state(), z = this.zoom;
    if (!cw || !ch) return;
    if (c.width !== Math.round(cw * r) || c.height !== Math.round(ch * r)) { c.width = Math.round(cw * r); c.height = Math.round(ch * r); }
    // Where the whole of a side fits there is nothing to pan along it, so it sits in the middle.
    const hold = (v: number, size: number, room: number) => (size * z <= room ? size / 2 : Math.max(0, Math.min(size, v)));
    this.x = hold(this.x, s.world.w, cw); this.y = hold(this.y, s.world.h, ch);
    const g = c.getContext('2d')!;
    g.setTransform(r, 0, 0, r, 0, 0); g.imageSmoothingEnabled = false;
    g.fillStyle = '#0b0d11'; g.fillRect(0, 0, cw, ch);
    const px = (x: number) => Math.round((x - this.x) * z + cw / 2), py = (y: number) => Math.round((this.y - y) * z + ch / 2);
    g.drawImage(this.land, px(0), py(s.world.h), s.world.w * z, s.world.h * z);
    const mark = (m: Mark, x: number, y: number, big = false) => {
      const a = Math.max(5, Math.min(cw - 5, px(x))), b = Math.max(5, Math.min(ch - 5, py(y))), n = big ? 5 : 4;
      if (!big && (a !== px(x) || b !== py(y))) return;            // only you and the goal are pinned to the edge
      g.fillStyle = '#0b0d11'; g.fillRect(a - n - 1, b - n + 1, n * 2 + 2, n * 2 - 2); g.fillRect(a - n + 1, b - n - 1, n * 2 - 2, n * 2 + 2);
      g.fillStyle = MARKS[m][1]; g.fillRect(a - n + 1, b - n + 1, n * 2 - 2, n * 2 - 2);
      if (big) { g.fillStyle = '#0b0d11'; g.fillRect(a - 1, b - 1, 2, 2); }
    };
    for (const t of s.world.things.values()) {
      const m = THING[t.kind];
      if (m && s.seen[t.y * s.world.w + t.x] && !(t.kind === 'chest' && t.open && !t.loot?.some(Boolean))) mark(m, t.x + t.w / 2, t.y + t.h / 2);
    }
    for (const n of s.npcs) mark('people', n.x, n.y + 1);
    if (s.goal?.at) mark('goal', s.goal.at.x, s.goal.at.y + 1, true);
    mark('you', s.hero.x, s.hero.y + 1, true);
  }
}
