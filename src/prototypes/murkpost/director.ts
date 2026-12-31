/** Plays what the simulation says happened, in order: models, camera, effects, sound and labels. */
import * as THREE from 'three';
import type { Sound } from './audio';
import { ITEMS } from './data/items';
import { FOES } from './data/foes';
import type { Foe, FoeId, FoeModel, Game, GameEvent, GameView, HeroAnim, HeroModel, ItemId, Statuses } from './types';
import { WEAPONS } from './types';
import type { Interface } from './ui';
import type { StageCamera } from './view/camera';
import { createFoe } from './view/foes';
import type { Fx } from './view/fx';
import type { World } from './view/world';

const HERO_X = -1.7, BOSS_X = 2;
const blob = new THREE.CircleGeometry(1, 10).rotateX(-Math.PI / 2);
/** A dark blob underfoot, so figures sit on the ground. */
export function shadow(radius: number): THREE.Mesh {
  const m = new THREE.Mesh(blob, new THREE.MeshBasicMaterial({ color: 0x0b0d14, transparent: true, opacity: 0.38, depthWrite: false }));
  m.scale.set(radius, 1, radius * 0.6);
  m.position.y = 0.012;
  return m;
}
/** The battle as far as it has been played: the simulation is already at the end of the sequence. */
type Shown = { -readonly [K in keyof GameView]: GameView[K] } & { foes: Foe[]; status: Statuses };
interface Body { model: FoeModel; under: THREE.Mesh; x: number; dying: boolean }
export interface Parts { hero: HeroModel; fx: Fx; cam: StageCamera; sound: Sound; ui: Interface; world: World; foes: THREE.Group; project(p: THREE.Vector3): { x: number; y: number } }

export class Director {
  readonly bodies = new Map<number, Body>();
  /** Seconds of hit-stop left. */
  stop = 0;
  reduced = false;
  busy = false;
  private queue: GameEvent[] = [];
  private waits = new Set<{ left: number; done: () => void }>();
  private gone = false;
  private shown: Shown | null = null;
  private lastItem: ItemId | null = null;
  constructor(private parts: Parts, private game: () => Game) {}

  /** Waits in game time, so pausing or hiding the tab holds the scene. */
  private wait(seconds: number): Promise<void> {
    return new Promise((done) => this.waits.add({ left: this.reduced ? seconds * 0.6 : seconds, done }));
  }
  push(events: GameEvent[]): void {
    this.queue.push(...events);
    if (!this.busy) void this.run();
  }
  private async run(): Promise<void> {
    this.busy = true;
    this.parts.ui.setLocked(true);
    while (this.queue.length && !this.gone) {
      const e = this.queue.shift()!;
      const played = this.one(e);
      this.tell(e);
      await played;
    }
    if (this.gone) return;
    this.busy = false;
    this.parts.ui.setLocked(false);
    this.settle();
  }
  private copy(v: GameView): Shown {
    return { ...v, status: { ...v.status }, foes: v.foes.map((f) => ({ ...f, status: { ...f.status } })) };
  }
  /** Move the numbers on screen along with the event being played. */
  private tell(e: GameEvent): void {
    const v = this.game().view;
    if (e.t === 'phase' && e.phase === 'battle') this.shown = { ...this.copy(v), phase: 'battle', block: 0, status: {}, energy: v.maxEnergy, foes: [], hp: this.shown?.hp ?? v.hp };
    const s = this.shown;
    if (!s || s.phase !== 'battle') return;
    const foe = 'target' in e ? s.foes.find((f) => f.uid === e.target) : undefined;
    switch (e.t) {
      case 'summon': {
        const f = v.foes.find((o) => o.uid === e.uid);
        if (f && !s.foes.some((o) => o.uid === e.uid)) s.foes.push({ ...f, hp: f.maxHp, block: 0, status: {} });
        break;
      }
      case 'hit': case 'block': case 'heal':
        if (e.target < 0) Object.assign(s, { hp: e.hp, block: e.block });
        else if (foe) Object.assign(foe, { hp: e.hp, block: e.block });
        break;
      case 'status': (e.target < 0 ? s.status : foe?.status ?? {})[e.status] = e.total; break;
      case 'energy': s.energy = e.energy; break;
      case 'turn':
        if (e.who === 'blot') s.block = 0;
        else for (const f of s.foes) f.block = 0;
        break;
      default: return;
    }
    this.parts.ui.live(s);
  }
  /** Match the stage to the simulation's end state. */
  settle(): void {
    const v = this.game().view;
    this.shown = this.copy(v);
    this.parts.hero.wear(v.outfit);
    this.placeFoes(v);
    this.parts.ui.sync(v);
    this.frame(v);
  }
  private frame(v: GameView): void {
    const boss = v.foes.some((f) => FOES[f.id].rank === 'boss');
    this.parts.cam.focus(v.phase === 'battle' ? (boss ? 'boss' : 'battle') : v.phase === 'loot' || v.phase === 'grow' ? 'hero' : 'wide');
  }
  private placeFoes(v: GameView): void {
    const alive = v.phase === 'battle' ? v.foes : [];
    for (const [uid, b] of this.bodies) if (!b.dying && !alive.some((f) => f.uid === uid)) this.remove(uid);
    alive.forEach((f, i) => {
      this.add(f.uid, f.id);
      const b = this.bodies.get(f.uid)!;
      const rank = FOES[f.id].rank;
      b.x = rank === 'boss' ? BOSS_X : alive.length === 1 ? 1.3 : 0.9 + i * 1.2 + (alive.some((o) => FOES[o.id].rank === 'boss') ? -0.9 : 0);
      b.model.group.position.z = rank === 'boss' ? -0.3 : alive.length > 1 ? (i % 2 ? -0.35 : 0.2) : 0;
    });
  }
  private add(uid: number, id: FoeId): void {
    if (this.bodies.has(uid)) return;
    const model = createFoe(id), x = FOES[id].rank === 'boss' ? BOSS_X : 1.3;
    model.group.position.x = x;
    const under = shadow(Math.min(1.4, model.height * 0.45));
    model.group.add(under);
    this.parts.foes.add(model.group);
    this.bodies.set(uid, { model, under, x, dying: false });
    model.play('arrive');
  }
  private remove(uid: number): void {
    const b = this.bodies.get(uid);
    if (!b) return;
    b.model.group.removeFromParent();
    b.under.removeFromParent();
    (b.under.material as THREE.Material).dispose();
    b.model.dispose();
    this.bodies.delete(uid);
  }
  private chest(target: number): THREE.Vector3 {
    const b = this.bodies.get(target);
    return target < 0 || !b
      ? new THREE.Vector3(HERO_X + 0.1, 0.65, 0.1)
      : new THREE.Vector3(b.model.group.position.x - 0.2, b.model.height * 0.5, b.model.group.position.z + 0.2);
  }
  private label(target: number, text: string, kind: Parameters<Interface['floatNumber']>[3]): void {
    const p = this.chest(target);
    p.y += 0.35;
    p.x += (Math.random() - 0.5) * 0.25;
    const at = this.parts.project(p);
    this.parts.ui.floatNumber(at.x, at.y, text, kind);
  }
  private itemAnim(id: ItemId): HeroAnim {
    const d = ITEMS[id];
    switch (d.kind) {
      case 'blade': return 'swing';
      case 'heavy': return 'smash';
      case 'reach': return d.look.form === 'whip' ? 'swing' : 'thrust';
      case 'bow': return 'shoot';
      case 'food': return 'drink';
      case 'shield': return 'guard';
      default: return d.use?.some((a) => a.do === 'hit') ? 'thrust' : 'cheer';
    }
  }

  private async one(e: GameEvent): Promise<void> {
    const { hero, fx, cam, sound, ui, world } = this.parts;
    const v = this.game().view;
    switch (e.t) {
      case 'phase': {
        // Foes must be on stage before the rest of the opening plays.
        if (e.phase === 'battle') {
          fx.clearDecals();
          this.placeFoes(v);
          const boss = v.foes.find((f) => FOES[f.id].rank === 'boss');
          if (boss) ui.banner(FOES[boss.id].name);
          sound.place(v.district, boss ? 'boss' : 'battle');
          this.frame(v);
          await this.wait(boss ? 1.2 : 0.55);
        } else if (e.phase === 'dead') {
          sound.place(v.district, 'dead');
          await this.wait(1.1);
        } else if (e.phase === 'won') {
          sound.place(v.district, 'won');
          hero.play('cheer');
          await this.wait(1.2);
        } else {
          sound.place(v.district, e.phase === 'rest' ? 'rest' : 'map');
          if (e.phase === 'loot') {
            hero.play('cheer');
            if (v.rooms.find((r) => r.id === v.room)?.kind === 'chest') {
              world.openChest();
              sound.play('open');
              await this.wait(0.5);
            }
          }
        }
        break;
      }
      case 'moved': {
        const room = v.rooms.find((r) => r.id === e.room);
        sound.play('step');
        hero.play('walk');
        await this.wait(0.2);
        world.setPlace(v.district, room?.kind ?? 'start', v.seed * 31 + v.floor * 101 + e.room);
        fx.clearDecals();
        break;
      }
      case 'floor':
        world.setPlace(v.district, 'start', v.seed * 31 + e.floor * 101);
        ui.banner(`${['Frost Cellars', 'Mildew Exchange', 'The Kilnworks'][e.floor >> 1]} · ${(e.floor % 2) + 1}`);
        await this.wait(0.7);
        break;
      case 'turn':
        if (e.turn > 1 || e.who === 'foes') sound.play('turn', { strength: e.who === 'blot' ? 1 : 0.5 });
        await this.wait(0.18);
        break;
      case 'use': {
        const d = ITEMS[e.id];
        this.lastItem = e.id;
        ui.pulseItem(e.uid);
        if (WEAPONS.includes(d.kind)) hero.wear({ ...v.outfit, weapon: e.id });
        const contact = hero.play(this.itemAnim(e.id));
        if (d.use?.some((a) => a.do === 'hit') || d.kind === 'bow') sound.play('swing', { kind: d.kind });
        else sound.play(d.kind === 'food' ? 'eat' : 'tap', { kind: d.kind });
        if (d.kind === 'bow') {
          const next = this.queue.find((q) => q.t === 'hit' || q.t === 'status');
          await this.wait(contact);
          if (next && next.target >= 0) fx.shot(this.chest(-1), this.chest(next.target), 0.12);
          await this.wait(0.12);
        } else await this.wait(contact);
        break;
      }
      case 'trigger':
        ui.pulseItem(e.uid);
        this.lastItem = null;
        await this.wait(0.05);
        break;
      case 'hit': {
        const at = this.chest(e.target), onBlot = e.target < 0, strength = Math.min(1, (e.dealt + e.blocked * 0.4) / 22);
        const kind = this.lastItem ? ITEMS[this.lastItem].kind : null;
        if (e.blocked) {
          fx.block(at);
          sound.play('block', { strength });
          this.label(e.target, `${e.blocked}`, 'block');
        }
        if (e.dealt) {
          if (e.from === 'venom') {
            fx.status(at, 'venom');
            sound.play('venom');
          } else {
            fx.hit(at, strength, kind === 'heavy' ? 'thud' : kind === 'reach' || kind === 'bow' ? 'pierce' : onBlot ? 'thud' : 'slash');
            sound.play(onBlot ? 'hurt' : 'hit', { strength, ...(kind && !onBlot ? { kind } : {}) });
            if (onBlot) fx.ink(at, 3 + strength * 8);
            cam.kick(onBlot ? -1 : 1, strength);
            if (strength > 0.45) cam.shake(strength);
            if (!this.reduced) this.stop = 0.03 + strength * 0.09;
          }
          this.label(e.target, `${e.dealt}`, e.from === 'venom' ? 'venom' : e.dealt >= 16 ? 'crit' : 'hit');
          if (onBlot) hero.play('hurt');
          else this.bodies.get(e.target)?.model.play('hurt');
        }
        await this.wait(e.from === 'item' ? 0.16 : 0.24);
        break;
      }
      case 'block':
        if (e.n <= 0) break; // Soot can cancel it out.
        this.label(e.target, `+${e.n}`, 'block');
        fx.block(this.chest(e.target));
        sound.play('guard');
        await this.wait(0.14);
        break;
      case 'heal':
        if (e.n <= 0) break;
        this.label(e.target, `+${e.n}`, 'heal');
        fx.heal(this.chest(e.target));
        sound.play('heal');
        await this.wait(0.18);
        break;
      case 'status':
        if (e.n > 0) {
          this.label(e.target, `${e.status} +${e.n}`, 'status');
          fx.status(this.chest(e.target), e.status);
          sound.play(e.status);
          await this.wait(0.14);
        }
        break;
      case 'energy':
        if (e.n > 0) sound.play('energy');
        break;
      case 'foe-move': {
        const b = this.bodies.get(e.uid);
        this.lastItem = null;
        if (e.kind === 'stunned') {
          this.label(e.uid, 'Stunned', 'status');
          await this.wait(0.4);
          break;
        }
        const contact = b?.model.play(e.kind === 'attack' ? 'attack' : e.kind === 'guard' ? 'guard' : 'spell') ?? 0.2;
        this.label(e.uid, e.name, 'status');
        if (e.kind !== 'guard') sound.play(e.kind === 'attack' ? 'foe-attack' : 'foe-spell');
        await this.wait(contact);
        break;
      }
      case 'summon':
        this.add(e.uid, e.id);
        this.placeFoes(v);
        await this.wait(0.35);
        break;
      case 'die': {
        fx.die(this.chest(e.target));
        if (e.target < 0) {
          hero.play('die');
          sound.play('die');
          await this.wait(1);
          break;
        }
        const b = this.bodies.get(e.target);
        if (!b) break;
        b.dying = true;
        b.model.play('die');
        const boss = v.foes.find((f) => f.uid === e.target)?.maxHp ?? b.model.height * 40;
        sound.play(b.model.height > 2.2 || boss > 150 ? 'boss-die' : 'die');
        if (!this.reduced) this.stop = 0.12;
        void this.wait(1.25).then(() => this.remove(e.target));
        await this.wait(b.model.height > 2.2 ? 1.2 : 0.45);
        break;
      }
      case 'spent': ui.toast(`${ITEMS[e.id].name} is used up`); break;
      case 'curse':
        sound.play('curse');
        ui.toast(`${ITEMS[e.id].name}: you’ll have to pack it`);
        await this.wait(0.3);
        break;
      case 'stamps': if (e.n > 0) sound.play('coin'); break;
      case 'xp': break;
      case 'level':
        fx.levelUp(this.chest(-1));
        sound.play('level');
        ui.toast(`Level ${e.level}: your satchel grows`);
        await this.wait(0.4);
        break;
      case 'outfit': hero.wear(v.outfit); break;
      case 'bought': sound.play('coin'); break;
      case 'refused':
        sound.play('deny');
        ui.toast(e.why);
        break;
    }
  }

  update(dt: number, time: number): void {
    for (const w of [...this.waits]) {
      w.left -= dt;
      if (w.left <= 0) {
        this.waits.delete(w);
        w.done();
      }
    }
    for (const b of this.bodies.values()) {
      b.model.group.position.x += (b.x - b.model.group.position.x) * (1 - Math.exp(-dt * 8));
      b.model.update(dt, time);
    }
  }
  /** Drop everything on stage, for a new run. */
  reset(): void {
    this.queue.length = 0;
    for (const uid of [...this.bodies.keys()]) this.remove(uid);
  }
  dispose(): void {
    this.gone = true;
    this.reset();
    this.waits.clear();
  }
}
