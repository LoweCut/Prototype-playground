/** Which event throws what. Four sizes, kept apart: touch (a few chips), hit (star, sparks, number), break (rings, rubble), event (fills the view). */
import { T, type BossId, type FoeKind, type ThingKind } from '../../ids';
import type { GameEvent, ShotKind, State } from '../../types';
import type { RGB } from '../kit';
import type { Marks } from './marks';
import { BAMBOO_LEAF, C, FOE_COLOR, LEAF, RARITY, SNOW, THING_COLOR, TILE_GLOW, tileTones, type Tones, WALL_COLOR } from './palette';
import type { Bit, Bits, Loose } from './particles';
import { ITEMS } from '../../data/items';

const R = Math.random, TAU = Math.PI * 2;
export interface Flash { x: number; y: number; r: number; hex: string; age: number; life: number; power: number }

export class Bursts {
  calm = false; time = 0;
  readonly flashes: Flash[] = Array.from({ length: 6 }, () => ({ x: 0, y: 0, r: 0, hex: '#ffffff', age: 1, life: 0, power: 0 })); private nextFlash = 0;
  /** Seconds since the pick clanged. */ clang = 9;
  private readonly told = new Map<number, number>();
  constructor(private readonly bits: Bits, private readonly marks: Marks) {}

  private n(k: number): number { return Math.max(1, Math.round(this.calm ? k * 0.45 : k)); }
  flash(x: number, y: number, r: number, hex: string, power = 1, life = 0.22): void { const f = this.flashes[this.nextFlash]!; this.nextFlash = (this.nextFlash + 1) % this.flashes.length; f.x = x; f.y = y; f.r = r; f.hex = hex; f.power = power; f.age = 0; f.life = life; }
  private pick(t: Tones | readonly RGB[]): RGB { return t[Math.floor(R() * t.length)]!; }
  /** A fan of loose bits: angle and half-width of the fan, speed range. */
  private fan(kind: Loose, n: number, x: number, y: number, angle: number, half: number, slow: number, fast: number, size: number, life: number, colors: readonly RGB[], glow = 0, each?: (b: Bit) => void): void {
    for (let i = 0; i < this.n(n); i++) { const a = angle + (R() * 2 - 1) * half, v = slow + R() * (fast - slow), b = this.bits.add(kind, x, y, Math.cos(a) * v, Math.sin(a) * v, size * (0.65 + R() * 0.7), life * (0.7 + R() * 0.6), this.pick(colors), glow); each?.(b); }
  }
  private puff(n: number, x: number, y: number, wide: number, speed: number, size: number, life: number, colors: readonly RGB[] = [C.dust, C.dustDark], glow = 0): void {
    for (let i = 0; i < this.n(n); i++) { const s = R() * 2 - 1; this.bits.add('dust', x + s * wide * 0.4, y + R() * 0.2, s * speed, R() * speed * 0.35, size * (0.7 + R() * 0.6), life * (0.7 + R() * 0.6), this.pick(colors), glow); }
  }
  private motes(n: number, x: number, y: number, c: readonly RGB[], life = 0.6): void { this.fan('mote', n, x, y, Math.PI / 2, 2.6, 5, 13, 0.24, life, c, 1, (b) => { b.wait = R() * 0.08; b.rank = 2; }); }

  handle(e: GameEvent, s: State): void {
    const m = this.marks, b = this.bits, h = s.hero, mid = h.y + h.h * 0.55;
    switch (e.type) {
      // ---- moving
      case 'step': if (Math.abs(h.vx) > 5) this.puff(2, e.x - h.facing * 0.2, e.y + 0.1, 0.2, 1.5, 0.15, 0.3, tileTones(e.tile)); break;
      case 'jump': if (e.air) { m.add('ring', e.x, e.y + 0.1, 1.3, 0.28, C.white, C.cloud); this.puff(8, e.x, e.y, 0.9, 6, 0.3, 0.4, [C.cloud, C.cloudDark], 0.4); } else this.puff(5, e.x, e.y + 0.1, 0.5, 4, 0.2, 0.32); break;
      case 'land': { const p = Math.min(1, e.speed / 34); if (p > 0.25) this.puff(3 + 14 * p * p, e.x, e.y + 0.1, 0.6, 4 + 9 * p, 0.16 + 0.2 * p, 0.3 + 0.2 * p, [C.dust, tileTones(e.tile)[0]]); if (p > 0.7) this.fan('chunk', 7 * p, e.x, e.y + 0.2, Math.PI / 2, 1.2, 4, 10, 0.17, 2.5, tileTones(e.tile)); break; }
      case 'dodge': {
        const a = m.add('streak', e.x, e.y, 3.6, 0.22, C.white, C.cloudDark, e.dir > 0 ? 0 : Math.PI); a.x -= e.dir * 0.3; this.puff(6, e.x, e.y + 0.1, 0.5, 4, 0.22, 0.32);
        if (e.perfect) { m.add('ring', h.x, mid, 3.6, 0.5, C.white, C.gold); m.add('ring', h.x, mid, 2, 0.32, C.white, C.jade); m.add('glint', h.x, mid + 1.4, 1.5, 0.35, C.white, C.gold); this.fan('spark', 14, h.x, mid, 0, Math.PI, 9, 18, 0.16, 0.35, [C.gold, C.white], 1); this.flash(h.x, mid, 7, '#ffe0a0', 0.9, 0.35); } break;
      }
      // ---- digging
      case 'chip': {
        const t = tileTones(e.tile), away = Math.atan2(mid - e.y, h.x - e.x), px = e.x + Math.cos(away) * 0.45, py = e.y + Math.sin(away) * 0.45;
        if (e.tough) { this.clang = 0; m.add('hit', px, py, 0.55, 0.14, C.white, C.ember, away).n = 1; this.fan('spark', 6, px, py, away, 0.9, 7, 15, 0.12, 0.25, [C.lamp, C.white], 1, front); break; }
        m.add('hit', px, py, 0.42, 0.1, C.white, t[1], away); this.fan('chunk', 4 + 2 * (1 - e.left), px, py, away + 0.35, 0.8, 4, 9, 0.2, 1.8, [t[1], t[1], t[0]], Math.max(0.35, TILE_GLOW[e.tile] ?? 0), front); if ((TILE_GLOW[e.tile] ?? 0) > 0) this.fan('spark', 2, px, py, away, 1, 5, 10, 0.1, 0.22, [t[1]], 1, front); break;
      }
      case 'break': {
        const t = tileTones(e.tile), glow = TILE_GLOW[e.tile] ?? 0; if (e.tile === T.web) { this.fan('flake', 6, e.x, e.y, 1.57, 2, 1, 4, 0.14, 1.2, t, 0.2); break; }
        this.puff(4, e.x, e.y - 0.1, 0.8, 2.6, 0.34, 0.38, [t[0], t[2]]);
        m.add('ring', e.x, e.y, 1.1, 0.18, C.cream, t[1]); this.fan('chunk', 4, e.x, e.y, Math.PI / 2, 1.9, 3, 9, 0.34, 7, [t[1], t[0]], Math.max(0.28, glow), (q) => { q.x += (R() - 0.5) * 0.5; q.y += (R() - 0.5) * 0.4; q.rank = 1; }); this.fan('chunk', 5, e.x, e.y, Math.PI / 2, 2.4, 5, 11, 0.17, 2, t, Math.max(0.28, glow));
        if (glow) { m.add('glint', e.x, e.y, 0.9, 0.3, C.white, t[1]); this.fan('spark', 6, e.x, e.y, 1.57, 3.1, 5, 11, 0.13, 0.3, [t[1], C.white], 1); } break;
      }
      case 'wallbreak': { const t = WALL_COLOR[e.wall] ?? WALL_COLOR[0]!; this.fan('chunk', 5, e.x, e.y, 1.57, 2.4, 2, 6, 0.2, 3, t, 0, (q) => { q.z = -0.6; q.vz = 2; }); this.puff(3, e.x, e.y, 0.8, 2, 0.28, 0.35, [t[0], t[2]]); break; }
      case 'place': this.puff(5, e.x, e.y - 0.4, 0.9, 3, 0.17, 0.28); m.add('glint', e.x + 0.4, e.y + 0.4, 0.5, 0.18, C.white, C.cream); break;
      case 'thinghit': this.thing(e.thing, e.x, e.y, 4, h.x); break;
      case 'thingbreak': this.fell(e, s); break;
      case 'open': if (e.thing === 'chest' && e.open) { m.add('beam', e.x, e.y, 0.9, 0.55, C.white, C.gold); m.add('ring', e.x, e.y + 0.5, 1.9, 0.4, C.white, C.gold); this.fan('spark', 16, e.x, e.y + 0.4, 1.57, 0.9, 6, 15, 0.15, 0.6, [C.gold, C.cream], 1); this.flash(e.x, e.y + 0.6, 6, '#ffd070', 1, 0.6); } else this.puff(3, e.x, e.y, 0.4, 2, 0.16, 0.3); break;

      // ---- hitting
      case 'hit': {
        const p = Math.max(0.12, Math.min(1, e.power)), a = Math.atan2(e.dy, e.dx), t = FOE_COLOR[e.kind], heavy = e.how === 'heavy';
        if (e.how === 'burn' || e.how === 'zone' || e.how === 'thorn') { this.fan('spark', 3, e.x, e.y, 1.57, 1, 3, 7, 0.12, 0.3, [C.ember, C.lamp], 1); m.number(e.damage, e.x, e.y + 0.7, C.ember, 1, false, 0.5); break; }
        const size = heavy ? 1.25 + 0.75 * p : 0.85 + 0.45 * p + (e.crit ? 0.35 : 0);
        m.add('hit', e.x, e.y, size, heavy ? 0.3 : 0.2, C.white, e.crit || heavy ? C.gold : e.how === 'power' ? C.jade : C.ember, a);
        if (heavy) { m.add('ring', e.x, e.y, 1.5 + 1.3 * p, 0.32, C.white, C.gold); this.flash(e.x, e.y, 5, '#ffe0a0', 0.8, 0.18); }
        if (e.crit) m.add('glint', e.x, e.y, 1.5, 0.26, C.white, C.gold, 0.4);
        this.fan('chunk', heavy ? 9 : 3 + 3 * p, e.x, e.y, a + 0.3 * Math.sign(e.dx || 1), 0.75, 5, heavy ? 17 : 11, heavy ? 0.2 : 0.15, 2.4, t, 0.25);
        m.number(e.damage, e.x + e.dx * 0.6, e.y + (e.crit || heavy ? 2 : 1.3), e.crit ? C.gold : heavy ? C.cream : C.white, e.crit || heavy ? 2 : 1); break;
      }
      case 'clank': m.add('hit', e.x, e.y, 0.8, 0.18, C.white, C.volt, Math.atan2(0.5, h.x - e.x)); this.fan('spark', 9, e.x, e.y, Math.atan2(0.6, h.x - e.x), 0.8, 9, 20, 0.14, 0.28, [C.volt, C.white], 1); this.flash(e.x, e.y, 3.5, '#bfe6ff', 0.6, 0.15); break;
      case 'crack': m.add('cracks', e.x, e.y, 2.3, 0.45, C.white, C.jade); m.add('burst', e.x, e.y, 1, 0.2, C.white, C.jade); this.fan('shard', 16, e.x, e.y, 1.2, 2.6, 6, 18, 0.19, 5, [C.jade, C.verdigris, C.cream], 0.35, big); this.flash(e.x, e.y, 6, '#a4f0d8', 1, 0.3); break;
      case 'kill': this.kill(e); break;
      case 'tell': if (this.time - (this.told.get(e.foe) ?? -9) > 0.35) { this.told.set(e.foe, this.time); if (this.told.size > 80) this.told.clear(); m.add('glint', e.x, e.y + 0.25, 1.05, 0.3, C.white, C.red); } break;
      case 'notice': m.add('glint', e.x, e.y + 0.4, 0.6, 0.25, C.white, C.lamp); break;
      case 'hurt': { const p = Math.max(0.2, Math.min(1, e.power)), a = Math.atan2(0.4, e.dx); m.add('hit', h.x - Math.sign(e.dx || 1) * 0.9, h.y + 1.3, 0.55 + 0.45 * p, 0.24, C.cream, C.red, a);   /* on the side it came from, so the hero still shows */ this.fan('chunk', 6 + 8 * p, e.x, h.y + 1.3, a, 0.8, 5, 13, 0.16, 1.6, [C.vermilion, C.red, C.fur], 0.4); m.number(e.damage, e.x, h.y + 2.9, C.red, p > 0.45 ? 2 : 1, false, 0.9); break; }
      case 'heal': if (e.amount >= 1) { this.rise(9, h.x, h.y, [C.heal, C.cream, C.petal]); m.number(e.amount, h.x, h.y + 2.9, C.leaf, 1, true, 0.9); } break;
      case 'sip': m.add('ring', h.x, h.y + 0.2, 1.7, 0.5, C.cream, C.heal); this.rise(12, h.x, h.y, [C.heal, C.lamp, C.cream]); break;
      case 'chargeready': { const q = m.add('ring', h.x, mid + 0.3, 1.9, 0.3, C.white, C.gold); q.follow = true; const g = m.add('glint', h.x + h.facing * 0.7, h.y + 2.5, 1.3, 0.35, C.white, C.gold); g.follow = true; this.fan('spark', 5 + 4 * e.points, h.x, mid + 0.3, 1.57, 3.1, 7, 13, 0.14, 0.3, [C.gold, C.white], 1); this.flash(h.x, mid, 4 + e.points, '#ffd070', 0.8, 0.25); break; }
      case 'focus': if (e.points >= 1) { const q = m.add('pips', h.x, h.y + 3.3, 1, 0.75); q.n = Math.min(3, Math.floor(e.points)); q.follow = true; const g = m.add('gather', h.x, mid, 1.9, 0.22, C.white, C.gold); g.follow = true; if (e.points >= 3) { const r = m.add('ring', h.x, mid, 1.6, 0.3, C.white, C.gold); r.follow = true; } } break;

      // ---- shots, blasts, zones
      case 'shoot': { const c = SHOT_FLASH[e.shot]; m.add('hit', e.x, e.y, e.shot === 'gavel' || e.shot === 'bellwave' ? 1.1 : 0.55, 0.13, C.white, c, e.angle); break; }
      case 'impact': this.impact(e.shot, e.x, e.y); break;
      case 'blast': {
        const p = Math.min(1, e.power), r = e.r; if (p < 0.15) { this.puff(7, e.x, e.y, 0.8, 4, 0.28, 0.4, [C.cloud, C.dust]); break; }
        m.add('burst', e.x, e.y, r * (0.45 + 0.3 * p), 0.2 + 0.12 * p, C.white, C.lamp); m.add('ring', e.x, e.y, r * 1.25, 0.28 + 0.12 * p, C.cream, C.dust); const t = tileTones(ground(s, e.x, e.y)); this.fan('chunk', 6 + 14 * p, e.x, e.y + 0.2, 1.57, 1.5, 6, 11 + 9 * p, 0.17 + 0.12 * p, 5, t); this.puff(6 + 10 * p, e.x, e.y + 0.1, r * 0.8, 4 + 8 * p, 0.3 + 0.18 * p, 0.55, [C.dust, C.ash, t[0]]); this.flash(e.x, e.y + 0.5, 4 + r * 1.5, '#ffe0b0', p, 0.2); break;
      }
      case 'zone': switch (e.kind) {
        case 'fire': case 'firering': case 'pillar': this.fan('spark', e.kind === 'fire' ? 7 : 18, e.x, e.y + 0.3, 1.57, 0.8, 6, 17, 0.17, 0.45, [C.lamp, C.ember, C.cream], 1); this.flash(e.x, e.y + 1, 4 + e.r, '#ff9a4a', 1, 0.35); if (e.kind === 'pillar') { m.add('ring', e.x, e.y + 0.2, 1.8, 0.3, C.cream, C.ember); this.puff(8, e.x, e.y, 1, 8, 0.32, 0.5, [C.ash, C.smoke]); } break;
        case 'shock': m.add('burst', e.x, e.y + 0.3, 0.9, 0.2, C.white, C.lamp); this.puff(12, e.x, e.y, 1.2, 9, 0.34, 0.5); break;
        case 'bloom': m.add('ring', e.x, e.y, e.r * 1.2, 0.4, C.white, C.petal); this.fan('flake', 14, e.x, e.y + 0.3, 1.57, 1.2, 4, 10, 0.2, 2, [C.petal, C.white, C.rose], 0.6); break;
        case 'thread': this.flash(e.x, e.y, 3, '#fff4e0', 0.5); break;
        case 'web': this.fan('spark', 8, e.x, e.y, 0, 3.14, 5, 11, 0.12, 0.25, [C.silk], 0.8); break;
        case 'twister': case 'sandcloud': this.puff(14, e.x, e.y + 0.3, e.r, 6, 0.4, 0.8, [C.sand, C.sandDark]); break;
      } break;
      case 'power': this.power(e, s); break;

      // ---- getting
      case 'pickup': {
        const info = ITEMS[e.stack.id], r = info?.rarity ?? 0; m.add('glint', h.x + h.facing * 0.3, mid + 0.6, 0.5 + (e.fresh ? 0.45 : 0) + r * 0.12, 0.22, C.white, RARITY[r]!).follow = true;
        this.fan('spark', 3 + r * 2, h.x, mid + 0.4, 1.57, 1.4, 4, 9, 0.1, 0.25, [RARITY[r]!, C.white], 1); if (e.fresh && r >= 2) { m.add('ring', h.x, mid, 2.2, 0.45, C.white, RARITY[r]!).follow = true; m.add('beam', h.x, h.y, 0.7, 0.5, C.white, RARITY[r]!); this.flash(h.x, mid, 6, '#ffe0a0', 0.9, 0.5); } break;
      }
      case 'will': m.add('glint', h.x, mid + 0.2, 0.4, 0.14, C.white, C.gold).follow = true; this.fan('spark', 2, h.x, mid, 1.57, 1.2, 4, 7, 0.1, 0.2, [C.gold], 1); break;
      case 'craft': this.fan('spark', 12, h.x + h.facing * 0.8, mid, 1.57, 1, 6, 13, 0.14, 0.35, [C.lamp, C.cream], 1); this.puff(5, h.x + h.facing * 0.8, mid - 0.4, 0.8, 3, 0.22, 0.35); break;
      case 'equip': case 'set': m.add('ring', h.x, h.y + 0.15, e.type === 'set' ? 2.6 : 1.4, 0.4, C.white, C.gilt).follow = true; if (e.type === 'set') { m.add('beam', h.x, h.y, 1, 0.5, C.white, C.gilt); this.rise(12, h.x, h.y, [C.gilt, C.cream]); } break;
      case 'learn': m.add('seal', h.x, mid, 2.6, 1.1).follow = true; m.add('beam', h.x, h.y, 1.4, 0.9, C.white, C.gold); this.rise(20, h.x, h.y, [C.gold, C.cream]); this.flash(h.x, mid, 9, '#ffd070', 1.2, 0.9); break;
      case 'relic': m.add('beam', h.x, h.y, 1.4, 0.9, C.white, C.jade); m.add('ring', h.x, mid, 3, 0.6, C.white, C.jade); this.rise(18, h.x, h.y, [C.jade, C.cream]); this.flash(h.x, mid, 8, '#a4f0d8', 1.1, 0.8); break;
      case 'arrive': case 'housed': this.fan('flake', 14, e.type === 'arrive' ? h.x : h.x, h.y + 4, -1.57, 2, 1, 4, 0.16, 3, [C.vermilion, C.gilt, C.cream], 0.3); break;
      case 'boss': this.boss(e.boss, e.stage, e.x, e.y, s); break;
      case 'death': m.add('burst', e.x, e.y + 1.2, 1.8, 0.35, C.white, C.red); m.add('ring', e.x, e.y + 1.2, 4, 0.6, C.cream, C.vermilion); this.fan('chunk', 26, e.x, e.y + 1.2, 1.57, 2, 5, 17, 0.24, 8, tileTones(T.stone), 0, big); this.puff(12, e.x, e.y + 0.2, 1, 7, 0.4, 0.8); break;
      case 'respawn': m.add('beam', e.x, e.y, 1.5, 0.7, C.white, C.lamp); m.add('ring', e.x, e.y + 0.2, 2.4, 0.5, C.white, C.lamp); this.puff(8, e.x, e.y, 0.8, 5, 0.3, 0.5, [C.cloud, C.dust]); this.flash(e.x, e.y + 1, 7, '#ffd9a0', 1, 0.6); break;
      case 'won': for (let i = 0; i < 4; i++) { const q = m.add('ring', h.x, mid, 4 + i * 3, 0.9, C.white, C.gold); q.wait = i * 0.18; } this.fan('flake', 40, h.x, h.y + 7, -1.57, 1.6, 1, 6, 0.2, 5, [C.vermilion, C.gilt, C.cream], 0.4, (q) => { q.x += (R() - 0.5) * 16; }); break;
      default: break;
    }
    void b;
  }

  private rise(n: number, x: number, y: number, c: readonly RGB[]): void { for (let i = 0; i < this.n(n); i++) { const q = this.bits.add('spark', x + (R() - 0.5) * 1.5, y + R() * 1.6, 0, 3 + R() * 3, 0.15, 0.55 + R() * 0.3, this.pick(c), 1); q.drag = 0.8; q.wait = R() * 0.16; q.z = 0.7; } }

  private thing(kind: ThingKind, x: number, y: number, n: number, heroX: number): void {
    const t = THING_COLOR[kind], a = Math.atan2(0.6, heroX - x); this.fan(kind === 'tree' || kind === 'deadtree' || kind === 'bamboo' ? 'shard' : 'chunk', n, x + Math.cos(a) * 0.3, y, a, 0.8, 4, 9, 0.13, 2, t, kind === 'geode' ? 0.7 : 0);
    if (kind === 'tree' || kind === 'bamboo') { const l = kind === 'tree' ? LEAF : BAMBOO_LEAF; for (let i = 0; i < this.n(3); i++) this.bits.add('flake', x + (R() - 0.5) * 3, y + 4 + R() * 3, (R() - 0.5) * 2, 0, 0.17, 4, this.pick(l)); }
  }
  private fell(e: Extract<GameEvent, { type: 'thingbreak' }>, s: State): void {
    const t = THING_COLOR[e.thing], m = this.marks, foot = e.y - e.h / 2;
    if (e.thing === 'tree' || e.thing === 'bamboo' || e.thing === 'deadtree') {
      // Falls away from the axe: the higher the piece, the further it's thrown and the later it lands.
      const away = Math.sign(e.x - s.hero.x) || 1, l = e.biome === 'snow' ? SNOW : e.thing === 'tree' ? LEAF : BAMBOO_LEAF, bare = e.thing === 'deadtree'; m.add('hit', e.x, foot + 0.8, 1.1, 0.24, C.cream, t[1], away > 0 ? 0 : Math.PI);
      for (let i = 0; i < this.n(e.h * 2.2); i++) { const k = R(), q = this.bits.add(R() < 0.7 ? 'shard' : 'chunk', e.x + (R() - 0.5) * 0.5, foot + 0.4 + k * e.h, away * (1.5 + k * 9) + (R() - 0.5) * 2, 1 + R() * 3, 0.17 + R() * 0.1, 5, this.pick(t)); q.rank = 1; }
      if (!bare) for (let i = 0; i < this.n(26); i++) { const q = this.bits.add('flake', e.x + (R() - 0.5) * 4, foot + e.h * (0.55 + R() * 0.55), away * (1 + R() * 5), 1 + R() * 3, 0.17 + R() * 0.07, 3 + R() * 3, this.pick(l)); q.rank = 0; }
      this.puff(9, e.x, foot + 0.1, 1, 5, 0.3, 0.55); this.puff(8, e.x + away * e.h * 0.55, foot + 0.1, e.h * 0.8, 4, 0.34, 0.6); return;
    }
    const wide = Math.max(1, e.w * e.h * 0.8); m.add('burst', e.x, e.y, 0.35 + e.w * 0.2, 0.16, C.white, t[1]);
    this.fan('chunk', 7 + wide * 3, e.x, e.y, 1.57, 2, 4, 12, 0.2, 6, t, e.thing === 'geode' ? 0.8 : 0, (q) => { q.x += (R() - 0.5) * e.w * 0.7; q.y += (R() - 0.5) * e.h * 0.6; }); this.puff(5 + wide, e.x, foot + 0.2, e.w, 4, 0.28, 0.45);
    if (e.thing === 'cocoon') this.fan('flake', 14, e.x, e.y, 1.57, 2.4, 3, 9, 0.2, 2.6, t, 0.3);
    if (e.thing === 'peach') { m.add('ring', e.x, e.y, 2.6, 0.5, C.white, C.petal); this.rise(12, e.x, foot, [C.petal, C.cream]); this.flash(e.x, e.y, 6, '#ffb0a0', 1, 0.5); }
    if (e.thing === 'geode' || e.thing === 'torch' || e.thing === 'lantern' || e.thing === 'brazier') { this.fan('spark', 10, e.x, e.y, 1.57, 2, 6, 13, 0.14, 0.4, [C.ember, C.lamp], 1); this.flash(e.x, e.y, 5, '#ff9a4a', 0.9, 0.3); }
  }

  private kill(e: Extract<GameEvent, { type: 'kill' }>): void {
    const m = this.marks, t = FOE_COLOR[e.kind], a = Math.atan2(e.dy + 0.35, e.dx), y = e.y;
    if (e.boss) {
      m.add('burst', e.x, y, 3.4, 0.5, C.white, C.lamp); for (let i = 0; i < 3; i++) { const q = m.add('ring', e.x, y, 5 + i * 3, 0.7, C.white, i === 1 ? t[1] : C.gold); q.wait = i * 0.09; } m.add('beam', e.x, y - 3, 3, 0.9, C.white, C.lamp);
      this.fan('chunk', 46, e.x, y, 1.57, 2.6, 6, 24, 0.34, 9, t, 0.3, big); this.fan('spark', 30, e.x, y, 0, 3.14, 14, 34, 0.26, 0.7, [C.gold, C.white, t[1]], 1); this.puff(18, e.x, y - 1, 3, 11, 0.6, 1.1, [C.dust, C.smoke, t[0]]); this.motes(16, e.x, y, [C.gold, C.cream], 1.3); this.flash(e.x, y, 16, '#ffe0b0', 1.4, 0.8); return;
    }
    const k = e.elite ? 1.6 : 1; m.add('burst', e.x, y, 0.85 * k, 0.2, C.white, t[1]); m.add('ring', e.x, y, 1.9 * k, 0.3, C.white, e.elite ? C.gold : t[1]); this.puff(6 * k, e.x, y - 0.3, 0.8, 4, 0.34, 0.5, [C.dust, C.ash]);
    const fly = (kind: Loose, n: number, size: number, life: number, c: readonly RGB[], glow = 0, half = 1.1, fast = 15) => this.fan(kind, n * k, e.x, y, a, half, 4, fast, size, life, c, Math.max(0.3, glow));
    switch (e.kind) {
      case 'frog': fly('chunk', 14, 0.2, 5, [t[0], t[1], C.gilt], 0.45, 1.4); this.fan('dust', 7, e.x, y - 0.3, 1.57, 1.8, 3, 7, 0.28, 0.5, [t[0], t[2]]); break;
      case 'crow': fly('flake', 18, 0.24, 3.5, [t[0], t[1], t[2]], 0.05, 2.2, 13); fly('chunk', 4, 0.17, 4, [C.vermilion, C.ink]); break;
      case 'lantern': fly('flake', 15, 0.24, 3, [t[0], t[1], C.cream], 0.5, 2.2, 11); this.fan('spark', 14, e.x, y, 1.57, 1.5, 5, 14, 0.18, 0.6, [C.lamp, C.ember], 1); this.flash(e.x, y, 6, '#ff9a4a', 1, 0.4); break;
      case 'moth': fly('flake', 16, 0.21, 3, t, 0.2, 2.6, 9); this.fan('dust', 10, e.x, y, 0, 3.1, 2, 6, 0.24, 0.8, [C.sand, C.cream]); break;
      case 'bat': fly('flake', 9, 0.2, 2.5, t, 0, 2.4); fly('chunk', 5, 0.16, 3, t); break;
      case 'spider': case 'spiderling': fly('flake', e.kind === 'spider' ? 11 : 5, 0.18, 2.4, [C.silk, C.violet], 0.3, 2.4, 10); fly('shard', e.kind === 'spider' ? 8 : 4, 0.17, 4, t); break;
      case 'mantis': fly('shard', 14, 0.19, 5, t, 0.1); fly('flake', 6, 0.18, 3, [t[1], C.leaf], 0.2, 2); break;
      case 'golem': fly('shard', 12, 0.22, 7, [C.verdigris, C.jade], 0.25, 1.8, 17); fly('chunk', 16, 0.28, 8, [t[2], tileTones(T.clay)[0], tileTones(T.clay)[1]], 0, 1.8, 13); break;
      case 'ox': fly('shard', 9, 0.21, 7, [C.bone, t[0]], 0.1, 1.7); fly('chunk', 12, 0.25, 6, t, 0, 1.7); break;
      case 'worm': fly('chunk', 18, 0.23, 5, t, 0, 2.2); this.fan('dust', 9, e.x, y, 1.57, 2.6, 3, 8, 0.32, 0.6, [C.sand, C.sandDark]); break;
      case 'imp': fly('chunk', 12, 0.17, 4, t, 0.8, 1.8); this.fan('spark', 16, e.x, y, 1.57, 2.2, 6, 17, 0.18, 0.5, [C.lamp, C.flame], 1); this.flash(e.x, y, 6, '#ff8a3c', 1, 0.35); break;
      default: fly('chunk', 15, 0.23, 5, [t[0], t[1], C.bone], 0.4, 1.2); fly('flake', 9, 0.22, 3, [t[0], C.vermilion, C.cream], 0.4, 1.8);   // rags and dust: rats, wolves, archers
    }
    this.motes(e.elite ? 7 : 3, e.x, y, [C.gold, C.cream]);
  }

  private impact(shot: ShotKind, x: number, y: number): void {
    const m = this.marks, c = SHOT_FLASH[shot], big = shot === 'gavel' || shot === 'coal' || shot === 'bellwave' ? 1 : 0.55; m.add('hit', x, y, big, 0.16, C.white, c, 1.57);
    switch (shot) {
      case 'arrow': case 'needle': this.fan('shard', 4, x, y, 1.57, 1.6, 3, 8, 0.12, 2.5, [C.bone, C.vermilion]); break;
      case 'petal': this.fan('flake', 6, x, y, 1.57, 3, 2, 6, 0.16, 1.4, [C.petal, C.white], 0.6); break;
      case 'webspit': this.fan('flake', 6, x, y, 1.57, 3, 2, 6, 0.15, 1, [C.silk], 0.4); break;
      case 'dust': case 'sandblade': this.puff(8, x, y, 0.6, 4, 0.26, 0.5, [C.sand, C.sandDark]); break;
      case 'shard': case 'peachpit': this.fan('chunk', 7, x, y, 1.57, 1.8, 4, 10, 0.15, 3, shot === 'shard' ? [C.jade, C.verdigris] : [C.fur, C.bronze]); break;
      case 'gavel': this.fan('chunk', 12, x, y, 1.57, 1.6, 6, 14, 0.24, 5, [C.vermilion, C.gilt, C.bronze]); this.puff(10, x, y, 1.2, 8, 0.36, 0.5); break;
      case 'windcutter': this.fan('spark', 7, x, y, 1.57, 3, 6, 13, 0.12, 0.25, [C.wind, C.white], 1); break;
      case 'bellwave': m.add('ring', x, y, 1.8, 0.3, C.cream, C.gold); break;
      default: this.fan('spark', 8, x, y, 1.57, 1.8, 5, 13, 0.15, 0.35, [C.ember, C.lamp], 1); this.puff(4, x, y, 0.5, 3, 0.26, 0.45, [C.smoke, C.ash]); this.flash(x, y, 3.5, '#ff9a4a', 0.7, 0.2);
    }
  }

  private power(e: Extract<GameEvent, { type: 'power' }>, s: State): void {
    const m = this.marks, h = s.hero, { x, y } = e;
    switch (e.power) {
      case 'bind': m.add('seal', x, y, 5.5, 0.85); m.add('ring', x, y, 5.6, 0.35, C.white, C.gold); this.fan('spark', 26, x, y, 0, 3.14, 14, 24, 0.17, 0.4, [C.gold, C.white], 1); this.flash(x, y, 10, '#ffd070', 1.2, 0.6); break;
      case 'cloudstep': { this.puff(22, x, y + 1, 1.6, 8, 0.62, 0.6, [C.cloud, C.cloudDark], 0.5); const d = [...s.doubles].reverse().find((q) => q.kind === 'decoy'); if (d) { this.puff(22, d.x, d.y + 1, 1.4, 7, 0.62, 0.7, [C.cloud, C.cloudDark], 0.4); for (let i = 1; i < 7; i++) { const k = i / 7; this.bits.add('dust', d.x + (x - d.x) * k, d.y + 1.2 + (y - d.y) * k, 0, 0.6, 0.34, 0.25 + k * 0.25, C.cloud, 0.5); } } m.add('ring', x, y + 1.2, 3, 0.36, C.white, C.cloud); break; }
      case 'firering': m.add('burst', x, y + 1, 1.7, 0.24, C.white, C.lamp); m.add('ring', x, y + 0.5, 5.6, 0.4, C.white, C.ember); for (let i = 0; i < this.n(28); i++) { const a = (i / this.n(28)) * TAU; this.bits.add('spark', x + Math.cos(a) * 5.4, y + 0.2, 0, 7 + R() * 7, 0.18, 0.5, this.pick([C.lamp, C.ember, C.cream]), 1); } this.flash(x, y + 1, 11, '#ffb060', 1.2, 0.5); break;
      case 'hairs': m.add('ring', h.x, h.y + 2, 1.6, 0.3, C.white, C.gold); for (const d of s.doubles) if (d.kind === 'hair') { for (let i = 0; i < this.n(7); i++) { const q = this.bits.add('shard', h.x, h.y + 2.2, (d.x - h.x) * 3 + (R() - 0.5) * 8, 5 + R() * 5, 0.11, 0.8, this.pick([C.fur, C.gold, C.cream]), 0.7); q.gravity = 14; } this.puff(9, d.x, d.y + 1, 0.8, 4, 0.4, 0.5, [C.cloud, C.cream], 0.4); m.add('glint', d.x, d.y + 1.5, 1, 0.3, C.white, C.gold); } break;
      case 'boulder': m.add('burst', x, y + 0.9, 1.4, 0.2, C.white, C.dust); m.add('cracks', x, y + 0.9, 1.8, 0.35, C.cream, C.dust); this.fan('chunk', 22, x, y + 0.6, 1.57, 1.7, 6, 16, 0.27, 6, tileTones(T.stone), 0, big); this.puff(12, x, y + 0.1, 1.4, 8, 0.42, 0.6); break;
    }
  }

  private boss(id: BossId, stage: string, x: number, y: number, s: State): void {
    const m = this.marks, t: Tones = FOE_COLOR[id as FoeKind], loud = stage === 'enter' ? 1 : stage === 'shift' ? 0.8 : 0.4; if (stage === 'left') { this.puff(16, x, y + 1, 2, 7, 0.5, 0.9, [C.smoke, C.dust]); return; } if (stage === 'beaten') { m.add('ring', x, y + 1.5, 11, 1, C.white, C.gold); this.fan('flake', 30, x, y + 5, -1.57, 2.4, 2, 8, 0.2, 5, [C.gilt, C.cream, t[0]], 0.4); return; }
    if (stage !== 'coming') { m.add('ring', x, y + 2, 9 * loud, 0.7, C.white, t[1]); const q = m.add('ring', x, y + 2, 6 * loud, 0.6, C.white, C.lamp); q.wait = 0.12; this.flash(x, y + 2, 13, '#ffe0b0', loud, 0.6); }
    switch (id) {
      case 'cinderpaw': for (let i = 0; i < 4; i++) { const q = m.add('ring', x, y + 2, 4 + i * 2.6, 0.75, C.cream, C.gilt); q.wait = i * 0.16; } this.fan('spark', 34 * loud, x, y + 1, 1.57, 1.5, 6, 20, 0.2, 0.9, [C.ember, C.lamp], 1); this.puff(14 * loud, x, y, 3, 9, 0.5, 0.9, [C.ash, C.smoke]); break;
      case 'magistrate': for (const d of [-1, 1]) { const q = m.add('wall', x + d * 1.5, y, 6.5 * loud + 1.5, 0.9, C.sand, C.sandDark, d > 0 ? 0 : Math.PI); q.n = d; } this.puff(30 * loud, x, y + 0.2, 4, 15, 0.6, 1, [C.sand, C.sandDark]); this.fan('chunk', 26 * loud, x, y, 1.57, 1.2, 6, 20, 0.24, 6, tileTones(T.sandstone), 0, big); break;
      case 'loom': for (let i = 0; i < 9; i++) { const a = m.add('hit', x + (R() - 0.5) * 10, y + 1 + R() * 6, 0.6, 0.5, C.white, C.violet, R() * 6); a.kind = 'glint'; a.r = 0.7 + R() * 0.5; a.wait = i * 0.07; const q = m.add('bolt', x, y + 3, 9 * loud + 2, 0.5, C.white, C.violet, (i / 9) * TAU); q.kind = 'gather'; q.r = 5 + i * 0.5; q.wait = i * 0.05; } this.fan('flake', 26 * loud, x, y + 4, 1.57, 3, 2, 9, 0.17, 3.5, [C.silk, C.violet, C.gilt], 0.4); break;
      case 'oldkiln': m.add('burst', x, y + 2, 3.2 * loud, 0.35, C.cream, C.ember); m.add('beam', x, y, 2.4, 0.8, C.cream, C.ember); this.fan('spark', 44 * loud, x, y + 1.5, 1.57, 1.3, 8, 28, 0.26, 0.9, [C.ember, C.lamp, C.flame], 1); this.fan('chunk', 22 * loud, x, y + 1, 1.57, 1.8, 6, 19, 0.28, 7, t, 0.4, big); this.puff(14, x, y, 3, 10, 0.6, 1.1, [C.smoke, C.ash]); break;
    }
    void s;
  }
}
const front = (b: Bit): void => { b.z = 1.08 + R() * 0.2; b.vz = 0.3; b.rank = 1; };
const big = (b: Bit): void => { b.size *= 0.8 + R() * 0.6; b.rank = 2; };
const ground = (s: State, x: number, y: number): number => { const X = Math.floor(x); for (let i = 0; i < 4; i++) { const t = s.world.tile(X, Math.floor(y - 0.05) - i); if (t !== T.air) return t; } return T.stone; };
const SHOT_FLASH: Record<ShotKind, RGB> = { windcutter: C.wind, petal: C.petal, spark: C.gold, arrow: C.red, emberling: C.ember, webspit: C.violet, dust: C.sand, coal: C.ember, bellwave: C.gold, gavel: C.gilt, sandblade: C.sand, needle: C.gilt, drip: C.ember, shard: C.jade, peachpit: C.fur };
