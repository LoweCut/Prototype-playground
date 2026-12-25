/** A round chart centred on the boat, turned so that up on it is up on screen. The dock and the Lift cling to the rim when far off. */
import * as THREE from 'three';
import { el } from '../../../lib/dom';
import type { GameView, PoiKind } from '../types';

const SIZE = 104, DPR = 2, RANGE = 80, SIGHT = 48;
const INK = '#101c31', CREAM = '#ffeed5';

export class Chart {
  readonly root = el('canvas', { className: 'deepfreight-chart', width: SIZE * DPR, height: SIZE * DPR });
  private c = this.root.getContext('2d')!;
  private last = -1e9;
  private seen = new Set<number>();
  private seed = '';
  private ahead = new THREE.Vector3();

  constructor() {
    this.root.setAttribute('role', 'img');
    this.root.setAttribute('aria-label', 'Chart');
  }

  update(view: GameView, camera: THREE.Camera, now: number): void {
    if (now - this.last < 66) return;
    this.last = now;
    const { boat, world } = view;
    const place = `${world.seed}/${world.index}`;
    if (place !== this.seed) (this.seed = place), this.seen.clear();
    const moon = view.items.has('moon');
    for (const p of view.pois) if (p.kind === 'dock' || Math.hypot(p.x - boat.x, p.z - boat.z) < SIGHT) this.seen.add(p.id);

    camera.getWorldDirection(this.ahead);
    const yaw = Math.atan2(this.ahead.x, this.ahead.z), s = Math.sin(yaw), cos = Math.cos(yaw);
    const range = moon ? world.radius * 1.1 : RANGE;
    const cx = moon ? 0 : boat.x, cz = moon ? 0 : boat.z;
    const R = SIZE / 2, k = (R - 5) / range;
    const at = (x: number, z: number, rim = false): [number, number, boolean] => {
      const dx = x - cx, dz = z - cz;
      let px = (dz * s - dx * cos) * k, py = -(dx * s + dz * cos) * k;
      const d = Math.hypot(px, py), far = d > R - 10;
      if (rim && far) (px *= (R - 10) / d), (py *= (R - 10) / d);
      return [R + px, R + py, far];
    };
    const { c } = this;
    c.setTransform(DPR, 0, 0, DPR, 0, 0);
    c.clearRect(0, 0, SIZE, SIZE);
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
    disc(0, 0, world.radius, '#2b7f78');
    for (const i of world.islands) for (const l of i.lobes) disc(l.x, l.z, l.r + 2.5, CREAM);
    for (const i of world.islands) for (const l of i.lobes) disc(l.x, l.z, l.r, i.kind === 'land' ? '#737c12' : '#a49d9c');
    for (const r of world.rocks) disc(r.x, r.z, r.r, '#d8cfc4');
    for (const spot of view.spots) {
      if (!spot.up || spot.stock <= 0 || (!moon && Math.hypot(spot.x - boat.x, spot.z - boat.z) > SIGHT)) continue;
      const [x, y] = at(spot.x, spot.z);
      c.lineWidth = 1.6;
      c.strokeStyle = spot.aberrant ? '#ffb0f0' : CREAM;
      c.beginPath();
      c.arc(x, y, 2.6, 0, 7);
      c.stroke();
    }
    c.restore();
    c.lineWidth = 3;
    c.strokeStyle = CREAM;
    c.beginPath();
    c.arc(R, R, R - 3, 0, 7);
    c.stroke();
    for (const p of view.pois) {
      if (p.used && p.kind !== 'dock' && p.kind !== 'ring') continue;
      if (!moon && !this.seen.has(p.id)) continue;
      const rim = p.kind === 'dock' || p.kind === 'ring';
      const [x, y, far] = at(p.x, p.z, rim);
      if (rim || !far) this.mark(p.kind, x, y);
    }
    for (const e of view.enemies) {
      if (!e.boss) continue;
      const [x, y] = at(e.x, e.z, true);
      c.fillStyle = '#ff617b';
      c.strokeStyle = INK;
      c.lineWidth = 2;
      c.beginPath();
      c.arc(x, y, 4.5, 0, 7);
      c.stroke();
      c.fill();
    }
    const [bx, by] = at(boat.x, boat.z);
    c.save();
    c.translate(bx, by);
    // On screen, a heading turns the other way round from an angle in the world.
    c.rotate(yaw - boat.heading);
    this.shape([[0, -7], [5, 5], [0, 2.4], [-5, 5]], CREAM);
    c.restore();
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
