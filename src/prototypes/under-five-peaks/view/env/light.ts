/**
 * Light spreads tile by tile: 0.91 of it survives each tile of air, 0.56 each tile of rock, so a torch is useful for
 * about fourteen tiles and rock goes black three deep. Solved for the tiles round the camera about thirty times a second and eased.
 * The texture's rgb is light; its alpha is how open the place is to the sky, which keeps snow out of caves.
 */
import * as THREE from 'three';
import { LIQUID, T, type ThingKind } from '../../ids';
import type { Frame } from '../../types';
import type { World } from '../../sim/grid';
import { LIGHT, MAX_POINTS, ease, rgb, type RGB } from '../kit';
import type { Hour } from './clock';

const MARGIN = 13, SNAP = 4, MAX = 1.4, AIR = 0.91, DIAG = Math.SQRT2;
const HALF = new Uint16Array(1025); for (let i = 0; i <= 1024; i++) HALF[i] = THREE.DataUtils.toHalfFloat((i / 1024) * MAX);
/** Underground the dim end is lifted, so a lamp shows the shape of a cave and not just the wall beside it. */
const LIFT = new Float32Array(1025); for (let i = 0; i <= 1024; i++) LIFT[i] = 1024 * (i / 1024) ** 0.6 - i;
const curve = (f: number): [number, number] => [f, f ** DIAG];
const F_AIR = curve(AIR), F_ROCK = curve(0.56), F_WATER = curve(0.84), F_WEB = curve(0.82);

/** What each thing gives off: colour, flicker, and where in its footprint the flame is. */
export const GLOW: Partial<Record<ThingKind, { c: RGB; flicker: number; x: number; y: number }>> = {
  torch: { c: [1.38, 0.98, 0.56], flicker: 0.1, x: 0.5, y: 0.8 }, lantern: { c: [1.4, 1.02, 0.62], flicker: 0.03, x: 0.5, y: 0.8 }, brazier: { c: [1.35, 0.84, 0.4], flicker: 0.13, x: 1, y: 1.6 },
  shrine: { c: [1.12, 0.8, 0.46], flicker: 0.04, x: 2.5, y: 1.3 }, kiln: { c: [1.0, 0.52, 0.24], flicker: 0.12, x: 1.5, y: 0.7 }, still: { c: [0.62, 0.42, 0.24], flicker: 0.1, x: 1, y: 0.3 },
  altar: { c: [0.86, 0.66, 0.34], flicker: 0.05, x: 1.5, y: 1.5 }, peach: { c: [0.82, 0.5, 0.42], flicker: 0.03, x: 1, y: 1.2 }, geode: { c: [0.72, 0.36, 0.2], flicker: 0.04, x: 1, y: 0.8 }, cocoon: { c: [0.16, 0.13, 0.2], flicker: 0, x: 1, y: 1 },
};
interface Lamp { x: number; y: number; z: number; r: number; c: RGB; s: number }

export class LightGrid {
  private w = 0; private h = 0; private x0 = 0; private y0 = 0;
  private goal = new Float32Array(0); private now = new Float32Array(0); private spare = new Float32Array(0); private fallA = new Float32Array(0); private fallB = new Float32Array(0); private data = new Uint16Array(0);
  private texture: THREE.DataTexture | null = null; private since = 1; private readonly lamps: Lamp[] = []; private used = 0; private hold = 1; private lampR = 8; private fresh = true;
  /** Milliseconds the last solve took, for tuning. */ cost = 0;
  constructor(private readonly world: World) {}

  /** A moving light for this frame only: shots, sparks, glowing eyes. */
  addLamp(x: number, y: number, z: number, radius: number, hex: string, strength: number): void {
    const l = this.lamps[this.used] ?? (this.lamps[this.used] = { x: 0, y: 0, z: 0, r: 0, c: [1, 1, 1], s: 0 }); this.used++;
    l.x = x; l.y = y; l.z = z; l.r = radius; l.c = colour(hex); l.s = strength;
  }
  /** Brightness at a point, 0 to about 1.2. */
  at(x: number, y: number): number { const i = (Math.floor(x) - this.x0), j = Math.floor(y) - this.y0; if (i < 0 || j < 0 || i >= this.w || j >= this.h) return 0; const k = (j * this.w + i) * 4; return this.now[k]! * 0.35 + this.now[k + 1]! * 0.5 + this.now[k + 2]! * 0.15; }

  update(frame: Frame, hour: Hour, changed: boolean): void {
    const { state, camera } = frame;
    // Madam Ninefold's last phase: the lamps go out
    const out = state.foes.some((f) => f.kind === 'loom' && f.phase === 3 && f.state !== 'dying'); this.hold = ease(this.hold, out ? 0.25 : 1, frame.dt, 0.5);
    this.points(frame);
    this.since += frame.realDt; if (!changed && this.since < 0.03) return;
    const began = performance.now(), dt = this.since; this.since = 0;
    const x0 = Math.floor((camera.x - camera.halfW - MARGIN) / SNAP) * SNAP, y0 = Math.floor((camera.y - camera.halfH - MARGIN) / SNAP) * SNAP, w = Math.ceil((camera.halfW * 2 + MARGIN * 2) / SNAP + 1) * SNAP, h = Math.ceil((camera.halfH * 2 + MARGIN * 2) / SNAP + 1) * SNAP;
    this.frameTo(x0, y0, w, h); this.fill(frame, hour); for (let i = 0; i < 2; i++) this.sweep();
    const { goal, now, data } = this, k = this.fresh ? 1 : 1 - Math.exp(-dt / 0.07); this.fresh = false;
    for (let i = 0; i < now.length; i++) { const v = now[i]! < 0 ? goal[i]! : now[i]! + (goal[i]! - now[i]!) * k; now[i] = v; }
    for (let i = 0; i < now.length; i += 4) {
      const open = Math.min(1, now[i + 3]!);
      for (let e = 0; e < 4; e++) { const v = now[i + e]!, n = v >= MAX ? 1024 : (v * (1024 / MAX)) | 0; data[i + e] = HALF[e === 3 ? n : (n + LIFT[n]! * (1 - open)) | 0]!; }
    }
    this.texture!.needsUpdate = true; LIGHT.uLightRect.value.set(x0, y0, w, h); this.cost += (performance.now() - began - this.cost) * 0.1;
  }

  /** Move the window over the world, keeping what's still inside. New tiles are marked -1 and take their light at once. */
  private frameTo(x0: number, y0: number, w: number, h: number): void {
    if (w !== this.w || h !== this.h) {
      const n = w * h * 4; this.goal = new Float32Array(n); this.now = new Float32Array(n).fill(-1); this.spare = new Float32Array(n); this.fallA = new Float32Array(w * h); this.fallB = new Float32Array(w * h); this.data = new Uint16Array(n);
      this.texture?.dispose(); const t = this.texture = new THREE.DataTexture(this.data, w, h, THREE.RGBAFormat, THREE.HalfFloatType); t.magFilter = t.minFilter = THREE.LinearFilter; t.colorSpace = THREE.NoColorSpace; LIGHT.uLight.value = t; this.fresh = true;
    } else if (x0 !== this.x0 || y0 !== this.y0) {
      const dx = x0 - this.x0, dy = y0 - this.y0, { now, spare } = this; spare.fill(-1);
      for (let j = Math.max(0, -dy); j < Math.min(h, h - dy); j++) { const a = Math.max(0, -dx), b = Math.min(w, w - dx); if (b > a) spare.set(now.subarray(((j + dy) * w + a + dx) * 4, ((j + dy) * w + b + dx) * 4), (j * w + a) * 4); }
      this.now = spare; this.spare = now;
    }
    this.x0 = x0; this.y0 = y0; this.w = w; this.h = h;
  }

  private put(x: number, y: number, r: number, g: number, b: number): void {
    const i = Math.floor(x) - this.x0, j = Math.floor(y) - this.y0; if (i < 0 || j < 0 || i >= this.w || j >= this.h) return;
    const k = (j * this.w + i) * 4, G = this.goal; if (r > G[k]!) G[k] = r; if (g > G[k + 1]!) G[k + 1] = g; if (b > G[k + 2]!) G[k + 2] = b;
  }
  private fill(frame: Frame, hour: Hour): void {
    const { world, goal, w, h, x0, y0, fallA, fallB, hold } = this, { tiles, walls, liquid, liquidKind, surface } = world, L = hour.light, s = frame.state, t12 = Math.floor(frame.time * 12), glint = (s.bag?.curios ?? []).some((c) => c?.id === 'snuffbottle');
    goal.fill(0);
    for (let j = 0; j < h; j++) { const y = y0 + j; for (let i = 0; i < w; i++) {
      const x = x0 + i, c = j * w + i, k = c * 4, inside = world.inside(x, y), n = inside ? y * world.w + x : 0, t = inside ? tiles[n]! : y >= world.h ? T.air : T.bedrock;
      let f = F_ROCK;
      if (t === T.air || t === T.platform || t === T.web) {
        f = t === T.web ? F_WEB : F_AIR;
        if (inside && liquid[n]! > 0) { if (liquidKind[n] === LIQUID.lava) { const b = 0.9 + 0.08 * Math.sin(frame.time * 1.3 + x * 0.7); goal[k] = 1.25 * b; goal[k + 1] = 0.56 * b; goal[k + 2] = 0.2 * b; } else f = F_WATER; }
        if (t !== T.web && (!inside || walls[n] === 0) && y > (surface[x < 0 ? 0 : x >= world.w ? world.w - 1 : x] ?? 0) - 14) { goal[k] = L[0] * hold; goal[k + 1] = L[1] * hold; goal[k + 2] = L[2] * hold; goal[k + 3] = 1; }
      } else if (t === T.glowcap) { const b = 0.94 + 0.06 * Math.sin(frame.time * 0.9 + x + y * 2); goal[k] = 0.46 * b; goal[k + 1] = 0.52 * b; goal[k + 2] = 0.74 * b; }
      else if (t === T.ember) { goal[k] = 0.8; goal[k + 1] = 0.36; goal[k + 2] = 0.15; }
      else if (glint && t >= T.bronze && t <= T.jade) { goal[k] = goal[k + 1] = 0.5; goal[k + 2] = 0.45; }
      fallA[c] = f[0]; fallB[c] = f[1];
    } }
    for (const thing of world.things.values()) {
      if (thing.x > x0 + w || thing.y > y0 + h || thing.x + thing.w < x0 || thing.y + thing.h < y0) continue;
      if (thing.kind === 'door' && !thing.open) for (let j = 0; j < thing.h; j++) { const a = thing.x - x0, b = thing.y + j - y0; if (a >= 0 && b >= 0 && a < w && b < h) { fallA[b * w + a] = F_ROCK[0]; fallB[b * w + a] = F_ROCK[1]; } }
      const g = GLOW[thing.kind]; if (!g || (thing.kind === 'altar' && !thing.power)) continue;
      const n = (Math.sin(t12 * 0.9 + thing.id * 7.3) + Math.sin(t12 * 2.3 + thing.id * 3.1)) * 0.5, b = (1 + n * g.flicker * (frame.calm ? 0.3 : 1)) * hold; this.put(thing.x + g.x, thing.y + g.y, g.c[0] * b, g.c[1] * b, g.c[2] * b);
    }
    for (const z of s.zones) if (z.warning <= 0) { const b = Math.min(1, (z.life) * 3) * (0.94 + 0.06 * Math.sin(t12 * 1.7 + z.id)); if (z.kind === 'fire' || z.kind === 'firering' || z.kind === 'pillar') this.put(z.x, z.y + 0.5, 1.25 * b, 0.8 * b, 0.36 * b); else if (z.kind === 'bloom') this.put(z.x, z.y + 0.5, 0.95 * b, 0.62 * b, 0.7 * b); }
    // his own small light goes through the grid too, so it spreads round corners and stops at rock
    const o = s.hero; this.put(o.x, o.y + 1.2, 0.54, 0.49, 0.44);
  }

  /** Spread through all eight neighbours, down-left to up-right and back. Two rounds are enough for light to turn corners. */
  private sweep(): void {
    const { goal: G, w, h, fallA, fallB } = this, row = w * 4;
    for (let dir = 0; dir < 2; dir++) { const s = dir ? -1 : 1;
      for (let jj = 1; jj < h - 1; jj++) { const j = dir ? h - 1 - jj : jj; for (let ii = 1; ii < w - 1; ii++) {
        const c = j * w + (dir ? w - 1 - ii : ii), k = c * 4, a = fallA[c]!, b = fallB[c]!, p = k - s * 4, q = k - s * row, u = q - s * 4, v = q + s * 4;
        for (let e = 0; e < 4; e++) { const tint = e === 0 ? 1.004 : e === 2 ? 0.992 : 1; let m = G[p + e]!; const n = G[q + e]!; if (n > m) m = n; m *= a * tint; let d = G[u + e]!; const d2 = G[v + e]!; if (d2 > d) d = d2; d *= b * tint; if (d > m) m = d; if (m > G[k + e]!) G[k + e] = m; }
      } }
      // the other diagonal pair: along each row the opposite way
      for (let jj = 1; jj < h - 1; jj++) { const j = dir ? h - 1 - jj : jj; for (let ii = 1; ii < w - 1; ii++) { const c = j * w + (dir ? ii : w - 1 - ii), k = c * 4, a = fallA[c]!, p = k + s * 4; for (let e = 0; e < 4; e++) { const m = G[p + e]! * a; if (m > G[k + e]!) G[k + e] = m; } } }
    }
  }

  /** The six strongest moving lights go to the shader directly. The hero's own lamp always has a place. */
  private points(frame: Frame): void {
    const { state, camera } = frame, h = state.hero, sees = (h.sets?.moth ?? 0) > 0 || (state.bag?.curios ?? []).some((c) => c?.id === 'catseye'), night = (h.buffs?.night ?? 0) > 0;
    this.lampR = ease(this.lampR, 8 + (sees ? 4 : 0) + (night ? 4 : 0), frame.dt, 0.4);
    const P = LIGHT.uPoints.value, C = LIGHT.uPointColors.value; P[0]!.set(h.x, h.y + 1.6, 2.2, this.lampR); const b = 0.5 + (sees ? 0.06 : 0) + (night ? 0.08 : 0); C[0]!.set(b * 1.06, b, b * 0.92);
    const near = this.lamps.slice(0, this.used).filter((l) => Math.abs(l.x - camera.x) < camera.halfW + l.r && Math.abs(l.y - camera.y) < camera.halfH + l.r).sort((p, q) => q.s * q.r - p.s * p.r); this.used = 0;
    for (let i = 1; i < MAX_POINTS; i++) { const l = near[i - 1]; if (l) { P[i]!.set(l.x, l.y, l.z, l.r); C[i]!.set(l.c[0] * l.s, l.c[1] * l.s, l.c[2] * l.s); } else P[i]!.w = 0; }
  }
  dispose(): void { this.texture?.dispose(); LIGHT.uLight.value = BLANK; LIGHT.uLightRect.value.set(-1e4, -1e4, 2e4, 2e4); for (const p of LIGHT.uPoints.value) p.w = 0; }
}
const BLANK = LIGHT.uLight.value;
const known = new Map<string, RGB>();
function colour(hex: string): RGB { let c = known.get(hex); if (!c) known.set(hex, c = rgb(hex)); return c; }
