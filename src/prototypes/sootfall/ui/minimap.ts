import { el } from '../../../lib/dom';
import { TILE, type GameView, type Level } from '../types';

const SIZE = 192; // backing pixels; CSS decides how big it looks
const PX = 5.2; // backing pixels per world unit
const SIGHT = 9; // world units revealed around the hero

/** Small round map: only what the hero has walked near, turned so that up matches the screen. */
export class Minimap {
  readonly canvas = el('canvas', { className: 'sootfall__map', width: SIZE, height: SIZE });
  private readonly ctx = this.canvas.getContext('2d');
  private level: Level | null = null;
  private seen = new Uint8Array(0);
  private wait = 0;

  constructor() {
    this.canvas.setAttribute('role', 'img');
    this.canvas.setAttribute('aria-label', 'Map of where you have been');
  }

  update(view: GameView, dt: number): void {
    const { level, hero } = view;
    if (level !== this.level) {
      this.level = level;
      this.seen = new Uint8Array(level.cols * level.rows);
      this.wait = 0;
    }
    if ((this.wait -= dt) > 0) return;
    this.wait = 0.12;
    this.reveal(level, hero.at.x, hero.at.z);
    this.draw(view);
  }

  private isSeen(level: Level, x: number, z: number): boolean {
    const i = Math.floor(z / TILE) * level.cols + Math.floor(x / TILE);
    return this.seen[i] === 1;
  }

  private reveal(level: Level, x: number, z: number): void {
    const r = Math.ceil(SIGHT / TILE);
    const cx = Math.floor(x / TILE);
    const cz = Math.floor(z / TILE);
    for (let j = Math.max(0, cz - r); j <= Math.min(level.rows - 1, cz + r); j++) {
      for (let i = Math.max(0, cx - r); i <= Math.min(level.cols - 1, cx + r); i++) {
        if ((i - cx) ** 2 + (j - cz) ** 2 <= r * r) this.seen[j * level.cols + i] = 1;
      }
    }
  }

  private draw(view: GameView): void {
    const ctx = this.ctx;
    const { level, hero } = view;
    if (!ctx) return;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = '#1b131e';
    ctx.fillRect(0, 0, SIZE, SIZE);
    // World (x, z) to screen: the camera looks along (-x, -z), so it's a 45 degree turn.
    const k = PX * Math.SQRT1_2;
    const ox = SIZE / 2 - k * (hero.at.x - hero.at.z);
    const oy = SIZE / 2 - k * (hero.at.x + hero.at.z);
    ctx.setTransform(k, k, -k, k, ox, oy);

    for (let j = 0; j < level.rows; j++) {
      for (let i = 0; i < level.cols; i++) {
        const n = j * level.cols + i;
        if (!this.seen[n] || level.cells[n] === 0) continue;
        ctx.fillStyle = level.cells[n] === 1 ? '#6d5a70' : '#352739';
        ctx.fillRect(i * TILE, j * TILE, TILE + 0.15, TILE + 0.15);
      }
    }

    ctx.strokeStyle = '#d8a46a';
    ctx.lineWidth = 0.6;
    ctx.setLineDash([1.2, 1.2]);
    ctx.beginPath();
    let pen = false;
    for (const p of level.path) {
      if (!this.isSeen(level, p.x, p.z)) {
        pen = false;
        continue;
      }
      if (pen) ctx.lineTo(p.x, p.z);
      else ctx.moveTo(p.x, p.z);
      pen = true;
    }
    ctx.stroke();
    ctx.setLineDash([]);

    // Shapes differ as well as colours: lamps are rings, chests squares, foes dots, gates bars.
    for (const lamp of level.lamps) {
      if (!this.isSeen(level, lamp.at.x, lamp.at.z)) continue;
      ctx.strokeStyle = view.litLamps.has(lamp.id) ? '#ffd27a' : '#a99cae';
      ctx.lineWidth = 0.8;
      ctx.beginPath();
      ctx.arc(lamp.at.x, lamp.at.z, 1.2, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.fillStyle = '#ffb040';
    for (const chest of level.chests) {
      if (view.openChests.has(chest.id) || !this.isSeen(level, chest.at.x, chest.at.z)) continue;
      const s = chest.tier === 'grand' ? 2.6 : 1.8;
      ctx.fillRect(chest.at.x - s / 2, chest.at.z - s / 2, s, s);
    }
    ctx.fillStyle = '#ff6a52';
    for (const gate of level.gates) {
      if (!view.shutGates.has(gate.id)) continue;
      const w = gate.axis === 'x' ? gate.width : 0.8;
      const h = gate.axis === 'z' ? gate.width : 0.8;
      ctx.fillRect(gate.at.x - w / 2, gate.at.z - h / 2, w, h);
    }
    for (const foe of view.foes) {
      if (foe.state === 'dying' || !this.isSeen(level, foe.at.x, foe.at.z)) continue;
      ctx.beginPath();
      ctx.arc(foe.at.x, foe.at.z, foe.id === 'samovar' ? 2 : 0.75, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = '#fff3d6';
    ctx.strokeStyle = '#1b131e';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(SIZE / 2, SIZE / 2, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
}
