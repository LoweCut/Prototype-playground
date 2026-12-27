/** The game: steps the hero, foes and shots, and runs the climb around them. */
import type { AreaId, Encounter, Game, GameEvent, GameView, Input, Level, PickupSpec, Prompt, Save, ShrineSpec, SparkId, SpawnSpec, SpiritId, ToolId, Vec } from '../types';
import { createFoe } from './foes';
import { alive, Hero, wrap, type Buffered, type Host, type Pad } from './hero';
import { bell, level } from './level';
import type { Blow, CreateFoe, Foe, World } from './ports';
import { AREA_NAMES, BOSS_SPIRITS, BOSS_TITLES, BOSS_TOOLS, loadProgress, sparkList, toSave, type Progress } from './progress';
import { Shots } from './shots';
import { BUFFER, HERO, LOCK, SPARK, STEP } from './tuning';

export interface GameOptions {
  save?: Save | null;
  seed?: number;
  /** Stand-ins, for tests. */
  parts?: { createFoe?: CreateFoe; level?: Level; bell?: { x: number; z: number } };
}

const TOOL_TEXT: Record<ToolId, { title: string; text: string }> = {
  needles: { title: 'Bronze needles', text: 'Three quills in a fan. 1 qi.' },
  lance: { title: 'Fire lance', text: 'Hold to charge a shell that topples a reeling foe. 2 qi.' },
  thread: { title: 'Binding thread', text: 'Drags light foes to you, or you to heavy ones. 1 qi.' },
  wheel: { title: 'Bronze wheel', text: 'Flies out through every foe in its way, and back again. 2 qi.' },
};
const BUFFERED: Buffered[] = ['dodge', 'guard', 'light', 'heavy', 'shoot', 'gourd', 'still', 'spirit'];

const still = (): Input => ({
  moveX: 0, moveZ: 0, sprintHeld: false, dodgePressed: false, lightPressed: false, heavyPressed: false, heavyHeld: false, guardPressed: false, guardHeld: false,
  shootPressed: false, shootHeld: false, tool: null, nextTool: false, lockPressed: false, lockShift: 0, gourdPressed: false, stillPressed: false, spiritPressed: false,
  interactPressed: false, aimYaw: 0, aimPitch: 0,
});

function mulberry(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), a | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function createGame(options: GameOptions = {}): Game {
  return new Sim(options);
}

class Sim implements Game, Host {
  readonly level: Level;
  readonly foes: Foe[] = [];
  readonly shut = new Set<string>();
  readonly shots: Shots;
  readonly prog: Progress;
  readonly view: GameView;
  private readonly make: CreateFoe;
  private readonly bellAt: { x: number; z: number };
  private readonly sui: Hero;
  private readonly rand: () => number;
  private events: GameEvent[] = [];
  private readonly pad: Pad = { input: still(), buffer: { dodge: 0, guard: 0, light: 0, heavy: 0, shoot: 0, gourd: 0, still: 0, spirit: 0 } };
  private interact = 0;
  private lockPress = false;
  private shift = 0;
  private toolPick: ToolId | null = null;
  private toolNext = false;
  private readonly owner = new Map<number, Encounter>();
  private nextId = 1;
  private mode: GameView['mode'] = 'play';
  private areaNow: AreaId | null = null;
  private prompt: Prompt | null = null;
  private boss: number | null = null;
  private bossPhase = 1;
  private readonly bossSaid = new Set<string>();
  private remains: { pos: Vec; amount: number } | null = null;
  private lockHidden = 0;
  private stride = 0;
  private kills: number[] = [];

  constructor(options: GameOptions) {
    this.level = options.parts?.level ?? level;
    this.make = options.parts?.createFoe ?? createFoe;
    this.bellAt = options.parts?.bell ?? bell;
    this.rand = mulberry(options.seed ?? 1);
    this.prog = loadProgress(options.save, this.level);
    this.sui = new Hero(this);
    this.shots = new Shots(this, () => this.sui);
    const sim = this;
    this.view = {
      get level() { return sim.level; },
      get hero() { return sim.hero; },
      get foes() { return sim.foes; },
      get shots() { return sim.shots.views; },
      get hazards() { return sim.shots.hazards; },
      get area() { return sim.areaNow ?? sim.level.area(sim.hero.pos.x, sim.hero.pos.z); },
      get prompt() { return sim.prompt; },
      get boss() { return sim.boss; },
      get shut() { return sim.shut; },
      get taken() { return sim.prog.cleared; },
      get litShrines() { return sim.prog.litShrines; },
      get remains() { return sim.remains; },
      get mode() { return sim.mode; },
      get shrine() { return sim.prog.shrine; },
      get time() { return sim.prog.time; },
      get deaths() { return sim.prog.deaths; },
      get parries() { return sim.prog.parries; },
    };
    this.resetWorld();
    this.wake();
  }

  get hero() { return this.sui.view; }

  // ------------------------------------------------------------ what foes may do

  random(): number { return this.rand(); }

  emit(event: GameEvent): void {
    if (event.type === 'boss') {
      const key = `${event.foe}:${event.stage}`;
      if (this.bossSaid.has(key)) return;
      this.bossSaid.add(key);
    }
    this.events.push(event);
    if (event.type === 'parry') this.prog.parries++;
    if (event.type === 'kill') {
      this.kills.push(event.foe);
      if (this.prog.sparks.includes('ichor')) this.sui.heal(SPARK.ichor.heal);
      if (event.embers > 0) {
        this.prog.embers += event.embers;
        this.events.push({ type: 'embers', amount: event.embers, recovered: false });
      }
    }
  }

  strikeHero(blow: Blow): ReturnType<World['strikeHero']> {
    return this.mode === 'play' ? this.sui.strike(blow) : 'missed';
  }

  shoot(spec: Parameters<World['shoot']>[0]): void { this.shots.foeShot(spec); }
  hazard(spec: Parameters<World['hazard']>[0]): void { this.shots.hazard(spec); }

  spawn(spec: SpawnSpec, awake = false): Foe {
    const foe = this.make(this.nextId++, spec, this.level);
    this.foes.push(foe);
    if (awake) foe.wake(this);
    return foe;
  }

  // ------------------------------------------------------------ the world's state

  /** Everything that isn't beaten stands up again. */
  private resetWorld(): void {
    this.foes.length = 0;
    this.owner.clear();
    this.shots.clear();
    this.bossSaid.clear();
    this.kills.length = 0;
    this.boss = null;
    for (const e of this.level.encounters) {
      if (e.boss && this.prog.cleared.has(e.id)) continue;
      for (const spec of e.foes) this.owner.set(this.spawn(spec).id, e);
    }
    for (const g of this.level.gates) {
      const closed = g.kind === 'seal' && !this.prog.cleared.has(g.id) && !this.prog.cleared.has(g.encounter);
      this.setGate(g.id, closed);
    }
  }

  private setGate(id: string, shut: boolean): void {
    if (this.shut.has(id) === shut) return;
    if (shut) this.shut.add(id); else this.shut.delete(id);
    this.emit({ type: 'gate', id, shut });
  }

  /** Put the hero at her checkpoint. */
  private wake(): void {
    const s = this.level.shrines[this.prog.shrine];
    let x = this.level.start.x, z = this.level.start.z, yaw = this.level.start.yaw;
    if (s) { yaw = s.yaw; x = s.x + Math.sin(yaw) * 1.2; z = s.z + Math.cos(yaw) * 1.2; }
    const out = { x, z };
    this.level.resolve(x, z, HERO.radius, this.shut, out);
    this.sui.reset(out.x, out.z, yaw);
    this.mode = 'play';
    this.prompt = null;
    this.areaNow = null;
  }

  // ------------------------------------------------------------ the public face

  drain(): GameEvent[] {
    const out = this.events;
    this.events = [];
    return out;
  }

  sparks() { return sparkList(this.prog.sparks, this.prog.cleared); }

  kindle(id: SparkId): boolean {
    if (this.mode !== 'rest') return false;
    const spark = this.sparks().find((s) => s.id === id);
    if (!spark || spark.owned || spark.locked || this.prog.embers < spark.cost) return false;
    this.prog.embers -= spark.cost;
    this.prog.sparks.push(id);
    this.hero.embers = this.prog.embers;
    this.sui.refresh();
    this.sui.restore();
    return true;
  }

  follow(id: SpiritId): boolean {
    if (this.mode !== 'rest' || !this.prog.spirits.includes(id)) return false;
    this.prog.spirit = this.hero.spirit = id;
    return true;
  }

  leaveShrine(): void {
    if (this.mode !== 'rest') return;
    this.mode = 'play';
    this.clearPresses();
    this.sui.enter('move');
  }

  revive(): void {
    if (this.mode !== 'dead') return;
    this.clearPresses();
    this.resetWorld();
    this.wake();
  }

  save(): Save { return toSave(this.prog, this.remains?.amount ?? 0); }

  // ------------------------------------------------------------ stepping

  private latch(i: Input): void {
    // Keep the levers and sticks; presses go into the buffer so a frozen or zero step can't lose them.
    Object.assign(this.pad.input, i);
    const b = this.pad.buffer;
    if (i.dodgePressed) b.dodge = BUFFER;
    if (i.guardPressed) b.guard = BUFFER;
    if (i.lightPressed) b.light = BUFFER;
    if (i.heavyPressed) b.heavy = BUFFER;
    if (i.shootPressed) b.shoot = BUFFER;
    if (i.gourdPressed) b.gourd = BUFFER;
    if (i.stillPressed) b.still = BUFFER;
    if (i.spiritPressed) b.spirit = BUFFER;
    if (i.interactPressed) this.interact = BUFFER;
    if (i.lockPressed) this.lockPress = !this.lockPress;
    if (i.lockShift) this.shift = i.lockShift;
    if (i.tool) this.toolPick = i.tool;
    if (i.nextTool) this.toolNext = true;
  }

  private clearPresses(): void {
    for (const k of BUFFERED) this.pad.buffer[k] = 0;
    this.interact = 0; this.lockPress = false; this.shift = 0; this.toolPick = null; this.toolNext = false;
    Object.assign(this.pad.input, still());
  }

  step(dt: number, input: Input): void {
    if (this.mode === 'rest' || this.mode === 'won') return;
    this.latch(input);
    const time = Math.min(0.1, Math.max(0, dt || 0));
    if (time <= 0) return;
    const n = Math.ceil(time / STEP - 1e-6);
    const h = time / n;
    for (let k = 0; k < n; k++) {
      if (this.mode === 'play') this.tick(h);
      else if (this.mode === 'dead') this.sui.idle(h);
    }
  }

  private tick(h: number): void {
    const v = this.hero;
    this.prog.time += h;
    this.toolsAndLock(h);
    if (this.interact > 0 && this.use()) this.interact = 0;
    if ((this.mode as GameView['mode']) !== 'play') return;

    this.sui.update(h, this.pad);

    for (let i = 0; i < this.foes.length; i++) {
      const f = this.foes[i]!;
      if (f.awake || Math.hypot(f.pos.x - v.pos.x, f.pos.z - v.pos.z) < 60) f.step(h, this);
    }
    if (v.state !== 'dead') this.shots.update(h);
    this.bodies();
    this.settle();
    if (v.state === 'dead') { this.die(); return; }
    this.arenas();
    this.places(h);
    this.prompt = this.findPrompt();

    for (const k of BUFFERED) this.pad.buffer[k] = Math.max(0, this.pad.buffer[k] - h);
    this.interact = Math.max(0, this.interact - h);
  }

  private bodies(): void {
    const v = this.hero, p = v.pos;
    for (const f of this.foes) {
      if (!alive(f) || Math.abs(f.pos.y - p.y) > 1.6) continue;
      const dx = p.x - f.pos.x, dz = p.z - f.pos.z;
      const d = Math.hypot(dx, dz), min = f.radius + HERO.radius;
      if (d >= min) continue;
      const nx = d > 1e-4 ? dx / d : -Math.sin(v.yaw), nz = d > 1e-4 ? dz / d : -Math.cos(v.yaw);
      // Light foes give ground too.
      const share = f.light && !f.fatal ? 0.5 : 1;
      p.x += nx * (min - d) * share;
      p.z += nz * (min - d) * share;
      if (share < 1) {
        const x = f.pos.x - nx * (min - d) * 0.5, z = f.pos.z - nz * (min - d) * 0.5;
        this.level.resolve(x, z, f.radius, this.shut, f.pos);
      }
    }
    const x = p.x, z = p.z;
    const out = { x, z };
    this.level.resolve(x, z, HERO.radius, this.shut, out);
    p.x = out.x; p.z = out.z;
    p.y = this.level.height(p.x, p.z);
  }

  /** What the last step's kills and phase changes mean for the climb. */
  private settle(): void {
    if (this.boss !== null) {
      const f = this.foes.find((q) => q.id === this.boss);
      if (f && alive(f) && f.phase !== this.bossPhase) {
        this.bossPhase = f.phase;
        this.emit({ type: 'boss', foe: f.id, name: f.name, title: BOSS_TITLES[f.kind] ?? '', stage: 'shift' });
      }
    }
    for (const id of this.kills) {
      const e = this.owner.get(id);
      if (!e || this.foes.some((f) => this.owner.get(f.id) === e && alive(f))) continue;
      for (const g of this.level.gates) {
        if (g.encounter !== e.id) continue;
        if (g.kind === 'seal') this.prog.cleared.add(g.id);
        this.setGate(g.id, false);
      }
      if (!e.boss) continue;
      this.prog.cleared.add(e.id);
      const f = this.foes.find((q) => q.id === id)!;
      this.emit({ type: 'boss', foe: id, name: f.name, title: BOSS_TITLES[f.kind] ?? '', stage: 'beaten' });
      this.boss = null;
      // Whatever it called up goes with it.
      for (let i = this.foes.length - 1; i >= 0; i--) if (!this.owner.has(this.foes[i]!.id)) this.foes.splice(i, 1);
      this.shots.clear();
      const spirit = BOSS_SPIRITS[f.kind];
      if (spirit) {
        this.prog.spirit = spirit;
        if (!this.prog.spirits.includes(spirit)) this.prog.spirits.push(spirit);
        this.hero.spirit = spirit;
        this.hero.spiritCooldown = 0;
        this.emit({ type: 'spiritgained', spirit });
      }
      const tool = BOSS_TOOLS[f.kind];
      if (tool && !this.prog.tools.includes(tool)) {
        this.prog.tools.push(tool);
        this.hero.tool = tool;
        this.emit({ type: 'pickup', id: `tool-${tool}`, kind: 'tool', tool, ...TOOL_TEXT[tool] });
      }
    }
    this.kills.length = 0;
    this.hero.embers = this.prog.embers;
    for (let i = this.foes.length - 1; i >= 0; i--) {
      const f = this.foes[i]!;
      if (f.state === 'dead' && f.time > 4) this.foes.splice(i, 1);
    }
  }

  private die(): void {
    const v = this.hero;
    const lost = this.prog.embers;
    // Dying empty-handed leaves the old pile where it was.
    if (lost > 0) this.remains = { pos: this.reachable(v.pos), amount: lost };
    this.prog.embers = 0;
    v.embers = 0;
    this.prog.deaths++;
    this.mode = 'dead';
    this.prompt = null;
    this.setLock(null);
    this.emit({ type: 'death', at: { ...v.pos }, lost });
  }

  /** Where to leave the pile: fallen in an unbeaten arena, it waits outside the gate, not under the boss. */
  private reachable(at: Vec): Vec {
    for (const e of this.level.encounters) {
      const a = e.arena;
      if (!e.boss || !a || this.prog.cleared.has(e.id) || Math.hypot(at.x - a.x, at.z - a.z) > a.radius + 0.5) continue;
      const gate = this.level.gates.find((g) => g.encounter === e.id && g.kind === 'fog' && g.id.endsWith('-in'));
      if (!gate) break;
      const dx = gate.x - a.x, dz = gate.z - a.z, d = Math.hypot(dx, dz) || 1;
      const x = gate.x + (dx / d) * 1.6, z = gate.z + (dz / d) * 1.6;
      return { x, y: this.level.height(x, z), z };
    }
    return { ...at };
  }

  private arenas(): void {
    if (this.boss !== null) return;
    const p = this.hero.pos;
    for (const e of this.level.encounters) {
      const a = e.arena;
      if (!e.boss || !a || this.prog.cleared.has(e.id) || Math.hypot(p.x - a.x, p.z - a.z) > a.radius - 1.2) continue;
      const gates = this.level.gates.filter((g) => g.encounter === e.id && g.kind === 'fog');
      // Never drop a veil on top of her.
      if (gates.some((g) => Math.hypot(p.x - g.x, p.z - g.z) < 0.9)) continue;
      const mine = this.foes.filter((f) => this.owner.get(f.id) === e && alive(f));
      const chief = mine.find((f) => f.boss) ?? mine[0];
      if (!chief) continue;
      for (const g of gates) this.setGate(g.id, true);
      for (const f of mine) if (!f.awake) f.wake(this);
      this.boss = chief.id;
      this.bossPhase = chief.phase;
      this.emit({ type: 'boss', foe: chief.id, name: chief.name, title: BOSS_TITLES[chief.kind] ?? '', stage: 'enter' });
    }
  }

  /** Area names and footsteps. */
  private places(h: number): void {
    const v = this.hero;
    const area = this.level.area(v.pos.x, v.pos.z);
    if (area !== this.areaNow) {
      this.areaNow = area;
      this.emit({ type: 'area', area, name: AREA_NAMES[area] });
    }
    const speed = Math.hypot(v.vx, v.vz);
    if (speed > 0.8 && (v.state === 'move' || v.state === 'guard' || v.state === 'aim' || v.state === 'drink')) {
      this.stride += speed * h;
      if (this.stride >= (v.sprinting ? 1.6 : 1.1)) {
        this.stride = 0;
        this.emit({ type: 'step', at: { ...v.pos }, run: v.sprinting });
      }
    } else this.stride = 0.7;
  }

  // ------------------------------------------------------------ tools and the lock

  private setLock(id: number | null): void {
    if (this.hero.lock === id) return;
    this.hero.lock = id;
    this.lockHidden = 0;
    this.emit({ type: 'lock', foe: id });
  }

  private pickLock(yaw: number, cone: number, reach: number): Foe | null {
    const p = this.hero.pos;
    let best: Foe | null = null, score = Infinity;
    for (const f of this.foes) {
      if (!alive(f)) continue;
      const dx = f.pos.x - p.x, dz = f.pos.z - p.z, d = Math.hypot(dx, dz);
      const off = Math.abs(wrap(Math.atan2(dx, dz) - yaw));
      if (d > reach || (off > cone && d > LOCK.near) || this.level.blocked(p.x, p.z, f.pos.x, f.pos.z)) continue;
      const s = d + off * 10 + (off > cone ? 30 : 0) + (f.awake ? 0 : 4);
      if (s < score) { score = s; best = f; }
    }
    return best;
  }

  private toolsAndLock(h: number): void {
    const v = this.hero, p = v.pos;
    let tool = this.toolPick;
    if (this.toolNext) tool = v.tools[(v.tools.indexOf(v.tool) + 1) % v.tools.length]!;
    this.toolPick = null; this.toolNext = false;
    // Swapping mid-shot would fire the wrong thing.
    if (tool && tool !== v.tool && v.tools.includes(tool) && v.state !== 'shoot' && v.state !== 'aim') {
      v.tool = tool;
      this.emit({ type: 'tool', tool });
    }

    if (this.lockPress) {
      this.lockPress = false;
      if (v.lock !== null) this.setLock(null);
      else this.setLock(this.pickLock(this.pad.input.aimYaw, LOCK.cone, LOCK.pick)?.id ?? null);
    }
    const cur = v.lock === null ? null : this.foes.find((f) => f.id === v.lock) ?? null;
    if (v.lock !== null) {
      if (!cur || !alive(cur)) {
        let next: Foe | null = null, d = 18;
        for (const f of this.foes) {
          const e = Math.hypot(f.pos.x - p.x, f.pos.z - p.z);
          if (alive(f) && f.awake && e < d && !this.level.blocked(p.x, p.z, f.pos.x, f.pos.z)) { d = e; next = f; }
        }
        this.setLock(next?.id ?? null);
      } else {
        this.lockHidden = this.level.blocked(p.x, p.z, cur.pos.x, cur.pos.z) ? this.lockHidden + h : 0;
        if (Math.hypot(cur.pos.x - p.x, cur.pos.z - p.z) > LOCK.drop || this.lockHidden > LOCK.hidden) this.setLock(null);
      }
    }
    if (this.shift && v.lock !== null && cur) {
      const at = Math.atan2(cur.pos.x - p.x, cur.pos.z - p.z);
      // Yaw grows leftwards on screen, so "right" is the next smaller bearing; wraps round at the ends.
      let best: Foe | null = null, score = Infinity;
      for (const f of this.foes) {
        if (f === cur || !alive(f) || Math.hypot(f.pos.x - p.x, f.pos.z - p.z) > LOCK.pick || this.level.blocked(p.x, p.z, f.pos.x, f.pos.z)) continue;
        let turn = -wrap(Math.atan2(f.pos.x - p.x, f.pos.z - p.z) - at) * Math.sign(this.shift);
        if (turn < 0) turn += Math.PI * 2;
        if (turn < score) { score = turn; best = f; }
      }
      if (best) this.setLock(best.id);
    }
    this.shift = 0;
  }

  // ------------------------------------------------------------ prompts

  private near(x: number, z: number, reach: number): boolean {
    return Math.hypot(this.hero.pos.x - x, this.hero.pos.z - z) < reach;
  }

  private pickupHere(): PickupSpec | undefined {
    return this.level.pickups.find((k) => !this.prog.cleared.has(k.id) && this.near(k.x, k.z, 1.6));
  }

  private shrineHere(): ShrineSpec | undefined {
    const s = this.level.shrines.find((q) => this.near(q.x, q.z, 2.2));
    // No sitting down in the middle of a fight.
    if (!s || this.boss !== null || this.foes.some((f) => f.awake && alive(f) && this.near(f.pos.x, f.pos.z, 10))) return undefined;
    return s;
  }

  private bellHere(): boolean {
    return this.level.encounters.some((e) => this.prog.cleared.has(e.id) && e.foes.some((f) => f.kind === 'belleater'))
      && this.near(this.bellAt.x, this.bellAt.z, 3);
  }

  private findPrompt(): Prompt | null {
    const at = (kind: Prompt['kind'], label: string, x: number, y: number, z: number): Prompt => {
      const q = this.prompt;
      if (q && q.kind === kind && q.label === label) { q.at.x = x; q.at.y = y; q.at.z = z; return q; }
      return { kind, label, at: { x, y, z } };
    };
    const foe = this.sui.fatalTarget();
    if (foe && this.hero.state !== 'fatal') return at('fatal', 'Fatal blow', foe.pos.x, foe.pos.y + foe.height * 0.6, foe.pos.z);
    const r = this.remains;
    if (r && this.near(r.pos.x, r.pos.z, 1.6)) return at('recover', 'Recover embers', r.pos.x, r.pos.y + 0.6, r.pos.z);
    const k = this.pickupHere();
    if (k) return at('pickup', k.kind === 'tool' ? `Take the ${TOOL_TEXT[k.tool!].title.toLowerCase()}` : k.kind === 'note' ? 'Read' : 'Gather embers', k.x, this.level.height(k.x, k.z) + 0.6, k.z);
    const s = this.shrineHere();
    if (s) return at('rest', this.prog.litShrines.has(s.id) ? 'Rest at the shrine' : 'Light the shrine', s.x, this.level.height(s.x, s.z) + 1.2, s.z);
    if (this.bellHere()) return at('bell', 'Ring the bell', this.bellAt.x, this.level.height(this.bellAt.x, this.bellAt.z) + 1.5, this.bellAt.z);
    return null;
  }

  /** The interact button. True if it did something. */
  private use(): boolean {
    if (this.sui.startFatal()) return true;
    if (!this.sui.free()) return false;
    const v = this.hero;
    const r = this.remains;
    if (r && this.near(r.pos.x, r.pos.z, 1.6)) {
      this.prog.embers += r.amount;
      v.embers = this.prog.embers;
      this.remains = null;
      this.emit({ type: 'embers', amount: r.amount, recovered: true });
      return true;
    }
    const k = this.pickupHere();
    if (k) { this.take(k); return true; }
    const s = this.shrineHere();
    if (s) { this.rest(s); return true; }
    if (this.bellHere()) {
      this.mode = 'won';
      this.prompt = null;
      this.sui.enter('rest');
      this.emit({ type: 'won' });
      return true;
    }
    return false;
  }

  private take(k: PickupSpec): void {
    this.prog.cleared.add(k.id);
    let title = k.title ?? '', text = k.text ?? '';
    if (k.kind === 'tool' && k.tool) {
      if (!this.prog.tools.includes(k.tool)) this.prog.tools.push(k.tool);
      this.hero.tool = k.tool;
      title ||= TOOL_TEXT[k.tool].title;
      text ||= TOOL_TEXT[k.tool].text;
    } else if (k.kind === 'embers') {
      const amount = k.amount ?? 0;
      this.prog.embers += amount;
      this.hero.embers = this.prog.embers;
      title ||= 'Embers';
      text ||= `${amount} embers.`;
      this.emit({ type: 'embers', amount, recovered: false });
    }
    this.emit({ type: 'pickup', id: k.id, kind: k.kind, tool: k.tool, title, text });
  }

  private rest(s: ShrineSpec): void {
    const first = !this.prog.litShrines.has(s.id);
    this.prog.litShrines.add(s.id);
    this.prog.shrine = this.level.shrines.indexOf(s);
    const v = this.hero;
    this.setLock(null);
    this.sui.restore();
    this.resetWorld();
    v.vx = v.vz = 0;
    v.yaw = Math.atan2(s.x - v.pos.x, s.z - v.pos.z);
    this.sui.enter('rest');
    this.mode = 'rest';
    this.prompt = null;
    this.clearPresses();
    this.emit({ type: 'shrine', shrine: s.id, first });
  }
}
