/**
 * A round chart centred on the boat, turned so that up on it is up on screen. The dock and the Lift cling to the rim
 * when far off. The last arena is small enough to show whole, with its rim, pillars and the storm closing in.
 */
import * as THREE from 'three';
import { el } from '../../../lib/dom';
import type { GameView, PoiKind } from '../types';
import { small, snap } from './pixels';

/** Two units to each real pixel. SIZE is the small chart; shown past BIG CSS pixels it gets more pixels, each FAT wide. */
const SIZE = 104, DPR = 0.5, RANGE = 80, SIGHT = 48, BIG = 160, FAT = 2.5;
const INK = '#101c31', CREAM = '#ffeed5';
const PALETTE = [INK, CREAM, '#2b7f78', '#737c12', '#a49d9c', '#ffb0f0', '#f2b63c', '#d5aa73', '#b9c6ff', '#ff617b', '#75492a', '#4a2c4a', '#5b1819'];

export class Chart {
  readonly root = el('canvas', { className: 'deepfreight-chart', width: SIZE * DPR, height: SIZE * DPR });
  private c = small(this.root);
  private last = -1e9;
  private seen = new Set<number>();
  private seed = '';
  private ahead = new THREE.Vector3();
  /** Real pixels across, to suit the size on screen. */
  private pixels = SIZE * DPR;

  constructor() {
    this.root.setAttribute('role', 'img');
    this.root.setAttribute('aria-label', 'Chart');
    new ResizeObserver(([entry]) => {
      const shown = entry!.contentRect.width;
      this.pixels = shown > BIG ? Math.round(shown / FAT) : SIZE * DPR;
    }).observe(this.root);
  }

  update(view: GameView, camera: THREE.Camera, now: number): void {
    // Resizing wipes the canvas, so it happens only here, just before drawing.
    const resized = this.root.width !== this.pixels;
    if (!resized && now - this.last < 66) return;
    if (resized) this.root.width = this.root.height = this.pixels;
    const size = this.pixels / DPR, big = size > SIZE;
    // Marks grow a little on the big chart, but not in step with it.
    const m = big ? 1.3 : 1;
    this.last = now;
    const { boat, world } = view;
    const place = `${world.seed}/${world.index}`;
    if (place !== this.seed) (this.seed = place), this.seen.clear();
    const moon = view.items.has('moon'), arena = world.stage === 'return', whole = moon || arena;
    for (const p of view.pois) if (p.kind === 'dock' || Math.hypot(p.x - boat.x, p.z - boat.z) < SIGHT) this.seen.add(p.id);

    camera.getWorldDirection(this.ahead);
    const yaw = Math.atan2(this.ahead.x, this.ahead.z), s = Math.sin(yaw), cos = Math.cos(yaw);
    // The big chart reaches a little further.
    const range = whole ? world.radius * 1.1 : big ? RANGE * 1.2 : RANGE;
    const cx = whole ? 0 : boat.x, cz = whole ? 0 : boat.z;
    const R = size / 2, k = (R - 8) / range;
    const at = (x: number, z: number, rim = false): [number, number, boolean] => {
      const dx = x - cx, dz = z - cz;
      let px = (dz * s - dx * cos) * k, py = -(dx * s + dz * cos) * k;
      const d = Math.hypot(px, py), far = d > R - 14;
      if (rim && far) (px *= (R - 14) / d), (py *= (R - 14) / d);
      return [R + px, R + py, far];
    };
    const { c } = this;
    c.setTransform(DPR, 0, 0, DPR, 0, 0);
    c.clearRect(0, 0, size, size);
    c.save();
    c.beginPath();
    c.arc(R, R, R - 3, 0, 7);
    c.fillStyle = INK;
    c.fill();
    c.clip();
    const disc = (x: number, z: number, r: number, color: string) => {
      const [px, py] = at(x, z);
      if (Math.hypot(px - R, py - R) > R + r * k) return;
      c.fillStyle = color;
      c.beginPath();
      c.arc(px, py, Math.max(1.2, r * k), 0, 7);
      c.fill();
    };
    disc(0, 0, world.radius, arena ? '#4a2c4a' : '#2b7f78');
    for (const i of world.islands) for (const l of i.lobes) disc(l.x, l.z, l.r + 2.5, CREAM);
    for (const i of world.islands) for (const l of i.lobes) disc(l.x, l.z, l.r, i.kind === 'land' ? '#737c12' : '#a49d9c');
    if (!arena) for (const r of world.rocks) disc(r.x, r.z, r.r, '#a49d9c');
    else {
      const [mx, my] = at(0, 0);
      const circle = (r: number) => (c.moveTo(mx + r * k, my), c.arc(mx, my, r * k, 0, 7));
      const stroke = (r: number, color: string) => {
        c.beginPath();
        circle(r);
        c.lineWidth = 2;
        c.strokeStyle = color;
        c.stroke();
      };
      // Outside the closing edge is storm.
      for (const z of view.zones) {
        if (z.kind !== 'edge') continue;
        c.beginPath();
        circle(world.radius);
        circle(z.r);
        c.fillStyle = '#5b1819';
        c.fill('evenodd');
        stroke(z.r, '#ff617b');
      }
      stroke(world.radius, '#d5aa73');
      for (const r of world.rocks) (disc(r.x, r.z, r.r * 1.9, INK), disc(r.x, r.z, r.r * 1.4, CREAM));
    }
    for (const spot of view.spots) {
      if (!spot.up || spot.stock <= 0 || (!moon && Math.hypot(spot.x - boat.x, spot.z - boat.z) > SIGHT)) continue;
      const [x, y] = at(spot.x, spot.z);
      c.lineWidth = 2;
      c.strokeStyle = spot.aberrant ? '#ffb0f0' : CREAM;
      c.beginPath();
      c.arc(x, y, 3 * m, 0, 7);
      c.stroke();
    }
    c.restore();
    // A porthole: ink, brass, ink.
    for (const [w, r, color] of [[2, 1, INK], [4, 4, '#d5aa73'], [2, 7, INK]] as const) {
      c.lineWidth = w;
      c.strokeStyle = color;
      c.beginPath();
      c.arc(R, R, R - r, 0, 7);
      c.stroke();
    }
    for (const p of view.pois) {
      if (p.used && p.kind !== 'dock' && p.kind !== 'ring') continue;
      // The arena's Lift is under water until it's wanted, and then it's no secret.
      if (p.kind === 'ring' && view.ring.phase === 'sunk') continue;
      if (!whole && !this.seen.has(p.id)) continue;
      const rim = p.kind === 'dock' || p.kind === 'ring';
      const [x, y, far] = at(p.x, p.z, rim);
      if (!rim && far) continue;
      c.save();
      c.translate(x, y);
      c.scale(m, m);
      this.mark(p.kind, 0, 0);
      c.restore();
    }
    for (const e of view.enemies) {
      if (!e.boss) continue;
      const [x, y] = at(e.x, e.z, true);
      // The sender is a sealed envelope, bigger than anything else on the sea.
      if (e.kind === 'sender') {
        const move = (points: [number, number][]) => points.map(([a, b]) => [x + a * m, y + b * m] as [number, number]);
        this.shape(move([[-8, -6], [8, -6], [8, 6], [-8, 6]]), '#ff617b');
        this.shape(move([[-6, -4], [0, 1], [6, -4]]), CREAM);
        continue;
      }
      c.fillStyle = '#ff617b';
      c.strokeStyle = INK;
      c.lineWidth = 2;
      c.beginPath();
      c.arc(x, y, 4.5 * m, 0, 7);
      c.stroke();
      c.fill();
    }
    const [bx, by] = at(boat.x, boat.z);
    c.save();
    c.translate(bx, by);
    // On screen, a heading turns the other way round from an angle in the world.
    c.rotate(yaw - boat.heading);
    c.scale(m, m);
    this.shape([[0, -9], [7, 7], [0, 3], [-7, 7]], CREAM);
    c.restore();
    snap(c, PALETTE);
  }

  private mark(kind: PoiKind, x: number, y: number): void {
    const { c } = this;
    const move = (points: [number, number][]) => points.map(([a, b]) => [x + a, y + b] as [number, number]);
    if (kind === 'dock') this.shape(move([[-5, 5], [-5, -1], [0, -6], [5, -1], [5, 5]]), CREAM);
    else if (kind === 'pod') this.shape(move([[0, -4], [4, 0], [0, 4], [-4, 0]]), '#f2b63c');
    else if (kind === 'bigpod') this.shape(move([[0, -6], [6, 0], [0, 6], [-6, 0]]), '#f2b63c');
    else if (kind === 'wreck') this.shape(move([[-5, 2], [-4, -3], [5, -5], [3, 3]]), '#d5aa73');
    else if (kind === 'shrine') this.shape(move([[0, -5], [4.5, 4], [-4.5, 4]]), '#b9c6ff');
    else {
      for (const [w, color] of [[6, INK], [2.6, '#f2b63c']] as const) {
        c.lineWidth = w;
        c.strokeStyle = color;
        c.beginPath();
        c.arc(x, y, 5, 0, 7);
        c.stroke();
      }
    }
  }
  private shape(points: [number, number][], color: string): void {
    const { c } = this;
    c.beginPath();
    points.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
    c.closePath();
    c.lineJoin = 'round';
    c.lineWidth = 3;
    c.strokeStyle = INK;
    c.stroke();
    c.fillStyle = color;
    c.fill();
  }
}
