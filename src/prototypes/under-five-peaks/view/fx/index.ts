/**
 * Everything that isn't a body or a place: particles, trails, shots, zones, drops, damage numbers, the dig cursor.
 * Four draw calls whatever happens: one instanced box mesh, two triangle sheets (in the world, over it), one sheet of item pictures.
 */
import * as THREE from 'three';
import type { Frame, State, ViewPart } from '../../types';
import { Atlas } from '../kit';
import { Bursts } from './bursts';
import { Cubes, Sheet } from './draw';
import { Flying } from './flying';
import { drawCursor, drawDrops, shedDrops } from './loot';
import { type Ink, Marks } from './marks';
import { C, tileTones } from './palette';
import { Bits } from './particles';
import { IconAtlas, paintSprites } from './sprites';
import { Swings } from './swings';

export { TILE_COLOR } from './palette';
export interface EffectsOptions {
  /** Item id to a 32×32 data URL, for drops. */ iconOf(id: string): string;
  /** A light for this frame only. The strongest four of ours are passed on. */ addLamp?(x: number, y: number, z: number, radius: number, hex: string, strength: number): void;
  /** Height of the 3D picture in pixels (default 270): keeps digits and icons on whole pixels. */ lines?: number;
  /** World position of the weapon's tip, for the charge glow. */ tip?(out: { x: number; y: number }): void;
}
interface Lamp { x: number; y: number; z: number; r: number; hex: string; s: number }

export class Effects implements ViewPart {
  readonly group = new THREE.Group();
  /** Set on resize if the picture's height changes. */ lines: number;
  private readonly atlas = new Atlas(256, 11); private readonly icons: IconAtlas;
  private readonly cubes: Cubes; private readonly back: Sheet; private readonly over: Sheet; private readonly cards: Sheet;
  private readonly bits = new Bits(Math.random); private readonly marks = new Marks(); private readonly swings = new Swings(); private readonly flying = new Flying(); private readonly bursts = new Bursts(this.bits, this.marks);
  private readonly ink: Ink; private readonly lamps: Lamp[] = Array.from({ length: 24 }, () => ({ x: 0, y: 0, z: 0, r: 0, hex: '#ffffff', s: 0 })); private lit = 0;
  private heroX = 0; private heroY = 0; private glow = 0; private was: State['hero']['state'] = 'move';
  private readonly tip = { x: 0, y: 0 };

  constructor(private readonly options: EffectsOptions) {
    this.lines = options.lines ?? 270; const art = paintSprites(this.atlas); this.icons = new IconAtlas(options.iconOf);
    this.cubes = new Cubes(this.atlas, 640); this.back = new Sheet(this.atlas.texture, this.atlas.plain, 9000, false); this.over = new Sheet(this.atlas.texture, this.atlas.plain, 12000, true); this.cards = new Sheet(this.icons.atlas.texture, this.icons.atlas.plain, 3000, false);
    this.group.add(this.cubes.mesh, this.back.mesh, this.cards.mesh, this.over.mesh);
    this.ink = { back: this.back, over: this.over, cubes: this.cubes, art, time: 0, px: 0.07, calm: false, lamp: (x, y, z, r, hex, s) => { if (this.lit < this.lamps.length && s > 0.02) { const l = this.lamps[this.lit++]!; l.x = x; l.y = y; l.z = z; l.r = r; l.hex = hex; l.s = s; } } };
  }
  /** Draw calls and live particles, for the performance check. */
  get load(): { calls: number; bits: number; triangles: number } { return { calls: this.group.children.filter((c) => c.visible).length, bits: this.bits.count, triangles: this.cubes.n * 12 + (this.back.used + this.over.used + this.cards.used) / 3 }; }
  /** Forget everything in the air: new game, title, a jump across the map. */
  clear(): void { this.bits.clear(); this.marks.clear(); this.swings.clear(); this.flying.clear(); }

  update(frame: Frame): void {
    const { state: s, events, realDt, calm, camera } = frame, h = s.hero, { ink, bursts, bits, marks } = this;
    // Sparks creep on through a hit-stop: a dead-still picture reads as a dropped frame.
    const dt = Math.min(0.05, frame.dt + Math.max(0, realDt - frame.dt) * 0.22), jump = Math.hypot(h.x - this.heroX, h.y - this.heroY) > 25;
    ink.time = frame.time; ink.calm = calm; ink.px = (camera.halfH * 2) / this.lines; bursts.calm = calm; bursts.time = frame.time; bursts.clang += realDt; this.lit = 0;
    const dx = jump ? 0 : h.x - this.heroX, dy = jump ? 0 : h.y - this.heroY; this.heroX = h.x; this.heroY = h.y;

    // Age what's there first, so whatever starts now is drawn at full size on its first frame.
    bits.update(dt, s.world, h.x, h.y + 1.3); marks.update(dt, realDt, h.x, h.y, dx, dy); this.swings.update(dt, s, bits, calm); this.flying.update(frame.dt, s, bits, calm); shedDrops(frame.dt, s.drops, bits, calm);
    const reachX = camera.halfW + 10, reachY = camera.halfH + 10;
    for (const e of events) { if ('x' in e && (Math.abs(e.x - camera.x) > reachX || Math.abs(e.y - camera.y) > reachY)) continue; if (e.type === 'swing') this.swings.add(e, h); bursts.handle(e, s); }
    this.body(s, frame.dt, calm);

    this.cubes.begin(); this.back.begin(); this.over.begin(); this.cards.begin();
    this.flying.zones(ink, s.zones); drawDrops(ink, this.cards, this.icons, s.drops); this.flying.shots(ink, s.shots); this.flying.foes(ink, s.world, s.foes);
    this.swings.draw(ink); this.charge(s, realDt); bits.draw(this.cubes, this.back, this.over, frame.time); drawCursor(ink, this.cards, this.icons, s, bursts.clang); marks.draw(ink);
    this.cubes.end(); this.back.end(); this.over.end(); this.cards.end();
    this.shine(realDt);
  }

  /** What the hero's own body stirs up between events. */
  private body(s: State, dt: number, calm: boolean): void {
    const h = s.hero, R = Math.random, f = calm ? 0.4 : 1, foot = tileTones(s.world.tile(Math.floor(h.x), Math.floor(h.y - 0.1)));
    if (h.grounded && Math.abs(h.vx) > 3 && s.mode === 'play') {
      const skid = h.state === 'move' && h.action === null && Math.sign(h.vx) !== h.facing;   // turned, still sliding the other way
      if (R() < dt * (skid ? 55 : h.state === 'dodge' ? 40 : 0) * f) this.bits.add('dust', h.x + Math.sign(h.vx) * 0.3, h.y + 0.12, h.vx * 0.35, 1 + R() * 2, 0.2, 0.35, R() < 0.5 ? C.dust : foot[0]).rank = 0;
    }
    if (h.state === 'boulder') { if (h.grounded && R() < dt * 45 * f * Math.min(1, Math.abs(h.vx) / 12)) { const b = this.bits.add(R() < 0.45 ? 'chunk' : 'dust', h.x - Math.sign(h.vx) * 0.7, h.y + 0.15, -h.vx * 0.25, 2 + R() * 6, 0.24, 0.8, foot[Math.floor(R() * 3)]!); b.rank = 0; } }
    else if (this.was === 'boulder') { this.marks.add('ring', h.x, h.y + 0.9, 2, 0.3, C.white, C.dust); for (let i = 0; i < 16 * f; i++) this.bits.add('chunk', h.x, h.y + 0.9, (R() - 0.5) * 16, 3 + R() * 9, 0.2 + R() * 0.14, 5, tileTones(4)[i % 3]!); }
    this.was = h.state;
    for (const q of s.foes) if (q.burn > 0 && R() < dt * 14 * f) this.bits.add('spark', q.x + (R() - 0.5) * q.w, q.y + R() * q.h, 0, 4 + R() * 3, 0.15, 0.35, R() < 0.5 ? C.lamp : C.flame, 1).rank = 0;
    if ((h.buffs.burn ?? 0) > 0 && R() < dt * 16 * f) this.bits.add('spark', h.x + (R() - 0.5) * 0.8, h.y + R() * 2, 0, 4, 0.14, 0.35, C.flame, 1).rank = 0;
  }

  /** Winding up a heavy: a knot of gold at the weapon that steps up a size with each focus point. */
  private charge(s: State, dt: number): void {
    const h = s.hero, a = h.action, on = h.state === 'heavy' && a?.phase === 'windup'; this.glow = Math.max(0, Math.min(1, this.glow + (on ? dt / 0.12 : -dt / 0.08))); if (this.glow <= 0) return;
    this.tip.x = h.x - h.facing * 0.8; this.tip.y = h.y + 2.6; if (on) this.options.tip?.(this.tip); const o = this.over, t = this.ink.time, points = Math.min(3, Math.floor(h.focus)), k = a?.charge ?? 0, { x, y } = this.tip, r = (0.2 + 0.24 * points + 0.18 * k) * this.glow * (1 + (this.ink.calm ? 0 : 0.12 * Math.sin(t * 40))); o.z = 0.7;
    const main = [C.dust, C.lamp, C.gold, C.ember][points]!; o.ink(main, 1); o.star(x, y, r * 1.7, 0.4, 4 + points, t * (2 + points)); o.ink(C.white, 1); o.star(x, y, r, 0.5, 4, -t * 3);
    for (let i = 0; i < 3 + points * 2; i++) { const p = (t * (1.6 + points * 0.5) + i * 0.37) % 1, q = i * 2.399, d = (1 - p) * (1 + points * 0.45); o.ink(i & 1 ? C.white : main, 1); o.line(x + Math.cos(q) * (d + 0.3), y + Math.sin(q) * (d + 0.3), x + Math.cos(q) * d, y + Math.sin(q) * d, 0.04, 0.13); }
    for (let i = 0; i < points; i++) { const q = t * 3 + (i / points) * Math.PI * 2; o.ink(C.gold, 1); o.rect(h.x + Math.cos(q) * 1.15, h.y + 1.2 + Math.sin(q) * 0.35, 0.26, 0.26, 0.785); }
    this.ink.lamp(x, y, 0.8, 2.5 + points * 1.3, '#ffc46b', 0.35 + 0.2 * points);
  }

  /** Pass on the strongest few lights; the shader only has room for six in all. */
  private shine(dt: number): void {
    for (const f of this.bursts.flashes) if (f.age < f.life) { const k = 1 - f.age / f.life; this.ink.lamp(f.x, f.y, 1.2, f.r, f.hex, f.power * k * k * (this.ink.calm ? 0.5 : 0.9)); f.age += dt; }
    if (!this.options.addLamp) return; for (let i = 0; i < 4 && i < this.lit; i++) { let best = i; for (let j = i + 1; j < this.lit; j++) if (this.lamps[j]!.s * this.lamps[j]!.r > this.lamps[best]!.s * this.lamps[best]!.r) best = j; const l = this.lamps[best]!; this.lamps[best] = this.lamps[i]!; this.lamps[i] = l; this.options.addLamp(l.x, l.y, l.z, l.r, l.hex, l.s); }
  }
  dispose(): void { this.cubes.dispose(); this.back.dispose(); this.over.dispose(); this.cards.dispose(); this.atlas.dispose(); this.icons.dispose(); this.group.removeFromParent(); }
}
