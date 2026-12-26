/** Headless checks of the hero, combat and game flow. See run.mjs. */
import { createGame } from '../sim/game';
import { level as realLevel } from '../sim/level';
import type { Foe, World, HitOnFoe } from '../sim/ports';
import type { Game, GameEvent, Input, Level, SpawnSpec } from '../types';

let failed = 0, passed = 0;
const ok = (cond: unknown, name: string, extra = ''): void => {
  if (cond) passed++; else { failed++; console.log('FAIL', name, extra); }
};
const idle = (p: Partial<Input> = {}): Input => ({
  moveX: 0, moveZ: 0, sprintHeld: false, dodgePressed: false, lightPressed: false, heavyPressed: false, heavyHeld: false, guardPressed: false, guardHeld: false,
  shootPressed: false, shootHeld: false, tool: null, nextTool: false, lockPressed: false, lockShift: 0, gourdPressed: false, stillPressed: false, spiritPressed: false,
  interactPressed: false, aimYaw: 0, aimPitch: 0, ...p,
});
const F = 1 / 60;

// ---------------------------------------------------------------- fakes

class Dummy {
  id: number; kind: SpawnSpec['kind']; boss: boolean; name = 'Dummy';
  pos; yaw = Math.PI; vx = 0; vz = 0; radius = 0.4; height = 1.7;
  state: Foe['state'] = 'idle'; time = 0; length = Infinity; action = null;
  health = 1000; maxHealth = 1000; poise = 0; open = false; fatal = false; phase = 1; awake = false; worth = 50; light = true;
  hits: HitOnFoe[] = []; parries: number[] = []; pulled = 0; held = 0;
  constructor(id: number, spec: SpawnSpec) {
    this.id = id; this.kind = spec.kind; this.boss = spec.kind === 'general' || spec.kind === 'belleater';
    this.pos = { x: spec.x, y: 0, z: spec.z };
  }
  weak(out: { x: number; y: number; z: number }): number { out.x = this.pos.x; out.y = this.pos.y + 1.5; out.z = this.pos.z; return 0.22; }
  step(dt: number): void { this.time += dt; }
  hit(h: HitOnFoe, w: World): number {
    if (this.health <= 0) return 0;
    this.hits.push(h);
    const d = Math.min(this.health, h.damage);
    this.health -= d;
    w.emit({ type: 'hit', foe: this.id, kind: this.kind, at: h.at, dirX: h.dirX, dirZ: h.dirZ, damage: d, power: h.power, weak: h.weak, how: h.how });
    if (this.open && h.topples) { this.open = false; this.fatal = true; this.state = 'toppled'; }
    else if (!this.fatal) { this.poise = Math.min(1, this.poise + h.poise); if (this.poise >= 1) { this.open = true; this.state = 'reeling'; } }
    if (h.how === 'fatal') { this.fatal = false; this.poise = 0; this.state = 'move'; }
    if (this.health <= 0) { this.state = 'dead'; w.emit({ type: 'kill', foe: this.id, kind: this.kind, at: this.pos, dirX: h.dirX, dirZ: h.dirZ, embers: this.worth, boss: this.boss }); }
    return d;
  }
  parried(force: number): void { this.parries.push(force); this.poise = Math.min(1, this.poise + force); if (this.poise >= 1) this.open = true; }
  hold(s: number): void { this.held = s; }
  seize(): void {}
  pull(x: number, z: number): void { this.pulled++; this.pos.x = x; this.pos.z = z; }
  wake(): void { this.awake = true; }
}

const flat = (over: Partial<Level> = {}): Level => ({
  start: { x: 0, z: 0, yaw: 0 }, shrines: [{ id: 0, name: 's', x: -10, z: 0, yaw: 0, area: 'grove' }], encounters: [], pickups: [], gates: [],
  height: () => 0, resolve: () => {}, blocked: () => false, clear: () => 1, area: () => 'grove', ...over,
});
const foesAt = (...z: number[]): Level['encounters'] => z.map((d, i) => ({ id: `e${i}`, area: 'grove', foes: [{ kind: 'howler', x: 0, z: d, yaw: Math.PI }] }));
function rig(level: Level = flat({ encounters: foesAt(2) }), save: Parameters<typeof createGame>[0] = {}) {
  const made: Dummy[] = [];
  const game = createGame({ ...save, parts: { level, createFoe: (id, spec) => { const d = new Dummy(id, spec); made.push(d); return d as unknown as Foe; }, bell: { x: 0, z: 40 } } });
  const events: GameEvent[] = [];
  const world = game as unknown as World;
  const run = (seconds: number, p: Partial<Input> = {}): void => {
    for (let t = 0; t < seconds - 1e-9; t += F) { game.step(F, idle(p)); events.push(...game.drain()); }
  };
  const press = (p: Partial<Input>): void => { game.step(F, idle(p)); events.push(...game.drain()); };
  const blow = (p: Partial<Parameters<World['strikeHero']>[0]> = {}) => {
    const r = world.strikeHero({ damage: 20, force: 0.4, fury: false, foe: made[0]?.id ?? null, dirX: 0, dirZ: -1, at: { x: 0, y: 1, z: 0 }, ...p });
    events.push(...game.drain());
    return r;
  };
  const count = (type: GameEvent['type']) => events.filter((e) => e.type === type).length;
  return { game, made, events, world, run, press, blow, count, hero: game.view.hero };
}

// ---------------------------------------------------------------- parry, guard, mash

/** Press guard, wait `frames` steps, land a blow. */
function parryAt(frames: number, fury = false) {
  const r = rig();
  r.press({ guardPressed: true, guardHeld: true });
  r.run(frames * F, { guardHeld: true });
  return { ...r, result: r.blow({ fury }) };
}
ok(parryAt(0).result === 'parry', 'parry on the same step');
ok(parryAt(10).result === 'parry', 'parry at 167 ms');
ok(parryAt(11).result === 'guard', 'guard at 183 ms');
ok(parryAt(13, true).result === 'parry', 'fury parry at 217 ms');
ok(parryAt(14, true).result === 'none', 'fury goes through guard at 233 ms');
{
  const r = parryAt(0);
  ok(r.hero.health === 100 && r.hero.stamina === 100 && r.hero.chain === 1, 'parry costs nothing', `${r.hero.health} ${r.hero.stamina}`);
  ok(r.count('parry') === 1 && r.game.view.parries === 1, 'parry event and count');
}
{ // tap guard still parries after release
  const r = rig();
  r.press({ guardPressed: true }); r.run(8 * F);
  ok(r.blow() === 'parry', 'tapped guard parries');
}
{ // mash penalty
  const r = rig();
  r.press({ guardPressed: true }); r.run(0.25);
  r.press({ guardPressed: true, guardHeld: true }); r.run(5 * F, { guardHeld: true });
  ok(r.blow() === 'guard', 'mashed press has a short window');
  const q = rig();
  q.press({ guardPressed: true }); q.run(0.25);
  q.press({ guardPressed: true, guardHeld: true }); q.run(3 * F, { guardHeld: true });
  ok(q.blow() === 'parry', 'mashed window is still 60 ms');
  const s = rig();
  s.press({ guardPressed: true }); s.run(0.5);
  s.press({ guardPressed: true }); s.run(8 * F);
  ok(s.blow() === 'parry', 'penalty ends after 0.4 s');
  const t = rig();
  t.press({ guardPressed: true }); t.blow(); t.run(0.2);
  t.press({ guardPressed: true }); t.run(9 * F);
  ok(t.blow() === 'parry' && t.hero.chain === 2, 'no penalty after a parry');
}
{ // raises on the same step, and from a light's wind-up
  const r = rig();
  r.press({ guardPressed: true, guardHeld: true });
  ok(r.hero.state === 'guard', 'guard same step');
  const q = rig();
  q.press({ lightPressed: true }); q.press({ guardPressed: true, guardHeld: true });
  ok(q.hero.state === 'guard', 'guard cancels light wind-up', q.hero.state);
}
{ // guard, regain, win it back
  const r = rig();
  r.press({ guardPressed: true, guardHeld: true }); r.run(0.3, { guardHeld: true });
  ok(r.blow() === 'guard', 'held guard blocks');
  ok(Math.abs(r.hero.health - 93) < 0.01 && Math.abs(r.hero.regain - 7) < 0.01, '35% through as regain', `${r.hero.health} ${r.hero.regain}`);
  ok(r.hero.stamina < 80, 'guard costs stamina');
  r.press({ lightPressed: true }); r.run(0.5);
  ok(r.hero.regain === 0 && r.hero.health === 100, 'staff hit wins regain back', `${r.hero.health} ${r.hero.regain}`);
  const q = rig();
  q.press({ guardPressed: true, guardHeld: true }); q.run(0.3, { guardHeld: true }); q.blow(); q.run(6.2);
  ok(q.hero.regain === 0, 'regain fades after 6 s');
}
{ // guard break
  const r = rig();
  r.press({ guardPressed: true, guardHeld: true }); r.run(0.3, { guardHeld: true });
  for (let i = 0; i < 6 && r.hero.state !== 'broken'; i++) { r.blow({ damage: 30 }); r.run(0.1, { guardHeld: true }); }
  ok(r.hero.state === 'broken' && r.count('guardbreak') === 1, 'guard breaks without stamina', r.hero.state);
}
{ // fury versus guard and dodge; dodge i-frames and perfect dodge
  const r = rig();
  r.press({ dodgePressed: true }); r.run(5 * F);
  ok(r.blow() === 'missed' && r.hero.health === 100, 'i-frames slip a blow');
  ok(r.count('perfectdodge') === 1 && r.hero.focus === 1, 'perfect dodge gives focus');
  const q = rig();
  q.press({ dodgePressed: true }); q.run(5 * F);
  ok(q.blow({ fury: true }) === 'none' && q.hero.health === 80, 'fury catches a dodge');
  const s = rig();
  s.press({ dodgePressed: true }); s.run(20 * F);
  ok(s.blow() === 'none', 'i-frames end');
  const d = rig(flat());
  const z0 = d.hero.pos.z;
  d.press({ dodgePressed: true, moveZ: 1 }); d.run(0.42, { moveZ: 0 });
  ok(d.hero.pos.z - z0 > 2.6 && d.hero.pos.z - z0 < 4.2, 'dodge distance', (d.hero.pos.z - z0).toFixed(2));
}

// ---------------------------------------------------------------- movement, staff

{
  const r = rig(flat());
  r.press({ moveZ: 1 });
  ok(r.hero.vz > 0.5, 'moves on the first step');
  r.run(1, { moveZ: 1 });
  ok(Math.abs(r.hero.vz - 3.6) < 0.05, 'walk speed', String(r.hero.vz));
  r.run(1, { moveZ: 1, sprintHeld: true });
  ok(Math.abs(r.hero.vz - 6) < 0.1 && r.hero.sprinting, 'sprint speed');
  r.run(1, { moveZ: 1, guardHeld: true });
  ok(Math.abs(r.hero.vz - 1.9) < 0.05, 'guard walk');
}
{
  const r = rig();
  r.press({ lightPressed: true });
  let t = F;
  while (!r.made[0]!.hits.length && t < 1) { r.run(F); t += F; }
  ok(t <= 0.12 + F + 1e-6, 'light lands within wind-up', String(t));
  ok(r.hero.action?.move === 'light1' && r.hero.action.phase === 'active', 'action view filled');
  for (let i = 0; i < 40; i++) { r.press({ lightPressed: true }); r.run(0.1); }
  const hits = r.made[0]!.hits.slice(0, 4).map((h) => h.damage);
  ok(hits.join() === '13,13,16,26', 'four-hit string', hits.join());
}
{ // buffering, and nothing lost in hit-stop
  const r = rig();
  r.game.step(0, idle({ lightPressed: true }));
  for (let i = 0; i < 30; i++) r.game.step(0, idle());
  r.run(F);
  ok(r.hero.state === 'light', 'press during step(0) is kept');
  r.run(0.1); r.press({ dodgePressed: true }); r.run(0.12);
  ok(r.hero.state === 'dodge', 'dodge buffered into recovery', r.hero.state);
}
{ // charged heavy spends focus; rise mid-string
  const r = rig();
  r.press({ heavyPressed: true, heavyHeld: true }); r.run(0.02, { heavyHeld: false }); r.run(0.6);
  ok(r.made[0]!.hits[0]?.damage === 26 && !r.made[0]!.hits[0]!.topples, 'tap heavy 26', String(r.made[0]!.hits[0]?.damage));
  const q = rig();
  q.hero.focus = 2.5;
  q.press({ heavyPressed: true, heavyHeld: true }); q.run(0.9, { heavyHeld: true });
  ok(q.count('chargeready') === 1 && q.hero.action?.charge === 1, 'charge ready');
  q.run(0.6);
  ok(q.made[0]!.hits[0]?.damage === 46 + 52 && q.made[0]!.hits[0]!.topples, 'charged heavy 46+26/point', String(q.made[0]!.hits[0]?.damage));
  ok(Math.abs(q.hero.focus - 0.5) < 0.01, 'whole points spent', String(q.hero.focus));
  const s = rig();
  s.hero.focus = 1.2;
  s.press({ lightPressed: true }); s.run(0.2); s.press({ heavyPressed: true }); s.run(0.3);
  ok(s.made[0]!.hits.some((h) => h.damage === 41) && s.hero.focus < 1, 'rise finisher');
}

// ---------------------------------------------------------------- arm tools

const far = (z = 8) => rig(flat({ encounters: foesAt(z) }));
{
  const r = far();
  r.press({ shootPressed: true });
  let t = F;
  while (!r.count('shoot') && t < 1) { r.run(F); t += F; }
  ok(t <= 0.1, 'tap shot leaves fast', String(t));
  r.run(0.5);
  ok(r.made[0]!.hits.length === 3 && r.made[0]!.hits.every((h) => h.damage === 11 || Math.abs(h.damage - 19.8) < 0.01) && r.hero.qi === 5, 'three needles for 1 qi', `${r.made[0]!.hits.length} ${r.hero.qi}`);
}
{ // free aim at the head
  const r = far();
  // Pivot is 0.6 m right of her (-x at yaw 0) and 1.55 up; the head is at (0, 1.5, 8).
  const aim = { aimYaw: Math.atan2(0.6, 8), aimPitch: Math.atan2(-0.05, Math.hypot(0.6, 8)) };
  r.press({ shootPressed: true, shootHeld: true, ...aim }); r.run(0.3, { shootHeld: true, ...aim });
  ok(r.hero.state === 'aim' && r.hero.aiming, 'held shot aims');
  r.press(aim); r.run(0.5, aim);
  ok(r.made[0]!.hits.some((h) => h.weak && Math.abs(h.damage - 19.8) < 0.01), 'aimed needle finds the weak point', r.made[0]!.hits.map((h) => `${h.weak}:${h.damage}`).join());
}
{ // empty needles; lance; thread
  const r = far();
  r.hero.qi = 0;
  r.press({ shootPressed: true }); r.run(0.6);
  ok(r.made[0]!.hits.length === 1 && r.made[0]!.hits[0]!.damage === 1 && r.hero.stamina > 65, 'empty needle still answers');
  const save = { version: 1 as const, shrine: -1, litShrines: [], sparks: [], embers: 0, tools: ['needles', 'lance', 'thread'] as ('needles' | 'lance' | 'thread')[], spirit: null, cleared: [], deaths: 0, time: 0 };
  const q = rig(flat({ encounters: foesAt(8) }), { save });
  q.press({ tool: 'lance' });
  q.made[0]!.open = true;
  q.press({ shootPressed: true, shootHeld: true }); q.run(0.8, { shootHeld: true });
  ok(q.count('chargeready') === 1, 'lance charges');
  q.run(0.7);
  ok(q.count('blast') === 1 && q.made[0]!.fatal && q.made[0]!.hits[0]!.damage === 95 && q.hero.qi === 4, 'charged shell topples from afar', `${q.made[0]!.hits[0]?.damage} ${q.hero.qi}`);
  const t = rig(flat({ encounters: foesAt(10) }), { save });
  t.press({ tool: 'thread' }); t.press({ shootPressed: true }); t.run(0.6);
  ok(t.made[0]!.pulled === 1 && t.made[0]!.pos.z < 3, 'thread drags the light', String(t.made[0]!.pos.z));
  const u = rig(flat({ encounters: foesAt(10) }), { save });
  u.made[0]!.light = false;
  u.press({ tool: 'thread' }); u.press({ shootPressed: true }); u.run(1.2);
  ok(u.hero.pos.z > 7.5 && u.made[0]!.hits.length >= 2, 'thread flies her to the heavy and strikes', `${u.hero.pos.z.toFixed(1)} ${u.made[0]!.hits.length}`);
}
{ // returned shot
  const r = far();
  r.world.shoot({ kind: 'bead', foe: r.made[0]!.id, from: { x: 0, y: 1, z: 6 }, vel: { x: 0, y: 0, z: -9 }, radius: 0.22, damage: 11, force: 0.3 });
  let parried = false;
  for (let i = 0; i < 120 && !parried; i++) {
    const s = r.game.view.shots[0];
    const press = s && s.pos.z < 1.6;
    r.press(press && r.hero.state !== 'guard' ? { guardPressed: true, guardHeld: true } : {});
    parried = r.count('parry') > 0;
  }
  r.run(1);
  const h = r.made[0]!.hits[0];
  ok(parried && h?.how === 'returned' && h.poise === 0.45 && h.damage > 25, 'parried shot goes home', `${parried} ${h?.how} ${h?.damage}`);
}

// ---------------------------------------------------------------- break, fatal, still, spirit, gourd

{
  const r = rig();
  const f = r.made[0]!;
  for (let i = 0; i < 6; i++) { r.press({ guardPressed: true }); r.blow(); f.parried(0.2); r.run(0.05); }
  ok(f.open, 'poise fills');
  r.hero.focus = 0;
  r.run(0.2);
  r.press({ heavyPressed: true, heavyHeld: true }); r.run(0.85, { heavyHeld: true }); r.run(0.6);
  ok(f.fatal && r.game.view.prompt?.kind === 'fatal', 'topple offers the fatal blow', String(r.game.view.prompt?.kind));
  const before = f.health;
  r.press({ interactPressed: true });
  ok(r.hero.state === 'fatal' && r.hero.invulnerable && r.blow() === 'missed', 'fatal is safe');
  r.run(1.7);
  ok(before - f.health === 220 && r.events.filter((e) => e.type === 'fatal').length === 2 && (r.hero.state as string) === 'move', 'fatal lands', String(before - f.health));
}
{
  const r = rig();
  r.made[0]!.awake = true;
  r.press({ stillPressed: true }); r.run(0.5);
  ok(r.made[0]!.held === 3 && r.count('still') === 1 && r.hero.stillCooldown > 31, 'hold still');
  r.press({ guardPressed: true }); r.blow();
  ok(r.hero.stillCooldown < 30, 'parry hurries it back');
  const q = rig(flat({ encounters: foesAt(3) }), { save: { version: 1, shrine: -1, litShrines: [], sparks: [], embers: 0, tools: ['needles'], spirit: 'general', cleared: [], deaths: 0, time: 0 } });
  q.press({ spiritPressed: true }); q.run(1);
  ok(q.made[0]!.hits.filter((h) => h.how === 'spirit').length === 3, 'general spirit slashes thrice');
}
{
  const r = rig();
  r.hero.health = 30;
  r.press({ gourdPressed: true }); r.run(1.1);
  ok(r.hero.health === 75 && r.hero.gourd === 2 && r.count('drink') === 1, 'sip heals 45%', String(r.hero.health));
  r.press({ gourdPressed: true }); r.run(0.2); r.blow(); r.run(1);
  ok(r.hero.gourd === 2 && r.hero.health === 55, 'knocked out of a sip');
  r.hero.gourd = 0;
  for (let i = 0; i < 14; i++) { r.press({ guardPressed: true }); r.blow(); r.run(0.05); }
  ok((r.hero.gourd as number) === 1, '14 parries rebuild a sip', String(r.hero.gourd));
}

// ---------------------------------------------------------------- lock

{
  const r = rig(flat({ encounters: foesAt(5, 9) }));
  r.press({ lockPressed: true });
  ok(r.hero.lock === r.made[0]!.id, 'locks the near one');
  r.made[1]!.awake = true;
  r.made[0]!.hit({ damage: 2000, poise: 0, dirX: 0, dirZ: 1, at: r.made[0]!.pos, power: 1, how: 'light', weak: false, topples: false }, r.world);
  r.run(0.1);
  ok(r.hero.lock === r.made[1]!.id, 'moves on after a kill');
  r.made[1]!.pos.z = 40; r.run(0.1);
  ok(r.hero.lock === null, 'drops when far');
}

// ---------------------------------------------------------------- death, embers, shrine, boss, save

{
  const level = flat({
    encounters: [...foesAt(2), { id: 'boss', area: 'grove', boss: true, arena: { x: 0, z: 30, radius: 10 }, foes: [{ kind: 'general', x: 0, z: 34, yaw: 0 }] }],
    gates: [{ id: 'boss-in', x: 0, z: 20, yaw: 0, width: 4, encounter: 'boss', kind: 'fog' }],
    pickups: [{ id: 'p1', kind: 'tool', tool: 'lance', x: 8, z: 0 }],
  });
  const r = rig(level, { save: { version: 1, shrine: -1, litShrines: [], sparks: [], embers: 500, tools: ['needles'], spirit: null, cleared: [], deaths: 0, time: 0 } });
  r.hero.pos.x = -9;
  r.run(F);
  ok(r.game.view.prompt?.kind === 'rest', 'shrine prompt', String(r.game.view.prompt?.kind));
  r.press({ interactPressed: true });
  ok(r.game.view.mode === 'rest' && r.game.view.litShrines.has(0), 'rest');
  ok(!r.game.kindle('vigour') === false && r.hero.maxHealth === 125 && r.hero.health === 125 && r.hero.embers === 420, 'kindle a spark', `${r.hero.maxHealth} ${r.hero.embers}`);
  ok(r.game.sparks().length === 12 && r.game.sparks()[1]!.cost === 125, 'prices rise');
  r.game.leaveShrine();
  r.hero.pos.x = 8; r.run(F); r.press({ interactPressed: true });
  ok(r.hero.tool === 'lance' && r.hero.tools.includes('lance') && r.game.view.taken.has('p1'), 'pickup');
  // into the arena
  r.hero.pos.x = 0; r.hero.pos.z = 24; r.run(F);
  ok(r.game.view.shut.has('boss-in') && r.game.view.boss !== null && r.events.some((e) => e.type === 'boss' && e.stage === 'enter'), 'fog shuts, boss enters');
  r.blow({ damage: 999 });
  r.run(0.1);
  ok(r.game.view.mode === 'dead' && r.game.view.remains?.amount === 420 && r.hero.embers === 0 && r.game.view.deaths === 1, 'death drops embers', `${r.game.view.mode} ${r.game.view.remains?.amount}`);
  ok(r.game.save().embers === 420, 'save keeps dropped embers');
  r.game.revive(); r.run(F);
  ok(r.game.view.mode === 'play' && r.hero.health === 125 && !r.game.view.shut.has('boss-in') && r.game.view.boss === null, 'revive resets the boss');
  r.hero.pos.x = 0; r.hero.pos.z = 18.4; r.run(F); r.press({ interactPressed: true });
  ok(r.hero.embers === 420 && r.game.view.remains === null, 'embers recovered');
  r.hero.pos.z = 24; r.run(F);
  const boss = r.game.view.foes.find((f) => f.boss)! as unknown as Dummy;
  boss.hit({ damage: 5000, poise: 0, dirX: 0, dirZ: 1, at: boss.pos, power: 1, how: 'light', weak: false, topples: false }, r.world);
  r.run(0.1);
  ok(r.events.some((e) => e.type === 'boss' && e.stage === 'beaten') && !r.game.view.shut.has('boss-in') && r.hero.spirit === 'general' && r.hero.embers === 470, 'boss beaten', `${r.hero.spirit} ${r.hero.embers}`);
  const save = r.game.save();
  const again = rig(level, { save: JSON.parse(JSON.stringify(save)) });
  ok(JSON.stringify(again.game.save()) === JSON.stringify(save), 'save round-trip');
  ok(!again.game.view.foes.some((f) => f.boss) && again.hero.maxHealth === 125 && again.hero.spirit === 'general', 'load honours it');
}
{ // the bell
  const level = flat({ encounters: [{ id: 'belleater', area: 'lake', boss: true, arena: { x: 0, z: 40, radius: 12 }, foes: [{ kind: 'belleater', x: 0, z: 44, yaw: 0 }] }] });
  const r = rig(level);
  r.hero.pos.z = 40; r.run(F);
  r.made[0]!.hit({ damage: 5000, poise: 0, dirX: 0, dirZ: 1, at: r.made[0]!.pos, power: 1, how: 'light', weak: false, topples: false }, r.world);
  r.run(0.1);
  ok(r.game.view.prompt?.kind === 'bell', 'bell prompt');
  r.press({ interactPressed: true });
  ok(r.game.view.mode === 'won' && r.count('won') === 1, 'won');
}

// ---------------------------------------------------------------- the real climb

const finite = (o: unknown): boolean => {
  if (typeof o === 'number') return !Number.isNaN(o);
  if (o && typeof o === 'object') return Object.entries(o).every(([k, v]) => k === 'level' || finite(v));
  return true;
};

{ // ten minutes of mashing
  const game: Game = createGame({ seed: 7 });
  let seed = 99;
  const rnd = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
  let held = idle(), bad = 0;
  const kinds = new Set<string>();
  for (let i = 0; i < 36000; i++) {
    if (i % 20 === 0) held = idle({ moveX: rnd() * 2 - 1, moveZ: rnd() * 1.6 - 0.4, sprintHeld: rnd() < 0.3, guardHeld: rnd() < 0.2, heavyHeld: rnd() < 0.2, shootHeld: rnd() < 0.2, aimYaw: rnd() * 6, aimPitch: rnd() - 0.5 });
    const i2 = { ...held };
    for (const k of ['dodgePressed', 'lightPressed', 'heavyPressed', 'guardPressed', 'shootPressed', 'lockPressed', 'gourdPressed', 'stillPressed', 'spiritPressed', 'interactPressed', 'nextTool'] as const) i2[k] = rnd() < 0.03;
    if (rnd() < 0.01) i2.lockShift = rnd() < 0.5 ? -1 : 1;
    game.step(i % 50 === 0 ? 0.1 : i % 17 === 0 ? 0 : F, i2);
    for (const e of game.drain()) kinds.add(e.type);
    if (game.view.mode === 'dead') game.revive();
    if (game.view.mode === 'rest') game.leaveShrine();
    // Visit every encounter in turn.
    if (i % 1500 === 750) {
      const e = realLevel.encounters[Math.floor(i / 1500) % realLevel.encounters.length]!;
      const f = e.foes[0]!;
      game.view.hero.pos.x = f.x + 1; game.view.hero.pos.z = f.z - 3;
    }
    if (i % 60 === 0 && !(finite(game.view.hero) && finite(game.view.foes) && finite(game.view.shots) && finite(game.view.hazards))) bad++;
  }
  ok(bad === 0, 'no NaN over 10 minutes of random input', String(bad));
  console.log('fuzz events:', [...kinds].sort().join(' '), '| deaths', game.view.deaths);
}

// ---------------------------------------------------------------- fixed bugs

{ // a boss can't be worn down from outside its arena
  const g = createGame({ seed: 3 });
  const w = g as unknown as World;
  const boss = g.view.foes.find((f) => f.kind === 'general')! as unknown as Foe;
  const a = realLevel.encounters.find((e) => e.id === 'general')!.arena!;
  const hit = () => boss.hit({ damage: 50, poise: 0.5, dirX: 0, dirZ: 1, at: boss.pos, power: 1, how: 'needle', weak: false, topples: false }, w);
  g.view.hero.pos.x = a.x; g.view.hero.pos.z = a.z - a.radius - 4;
  ok(hit() === 0 && boss.health === boss.maxHealth && boss.poise === 0, 'no damage through the veil');
  g.view.hero.pos.z = a.z - a.radius + 2;
  ok(hit() === 50, 'damage inside');
}
{ // embers dropped in an arena wait outside its gate
  const g = createGame({ seed: 3, save: { version: 1, shrine: -1, litShrines: [], sparks: [], embers: 300, tools: ['needles'], spirit: null, cleared: [], deaths: 0, time: 0 } });
  const a = realLevel.encounters.find((e) => e.id === 'abbot')!.arena!;
  g.view.hero.pos.x = a.x; g.view.hero.pos.z = a.z;
  g.step(F, idle());
  (g as unknown as World).strikeHero({ damage: 999, force: 1, fury: false, foe: null, dirX: 0, dirZ: -1, at: { x: a.x, y: 1, z: a.z } });
  g.step(F, idle());
  const p = g.view.remains!.pos;
  ok(g.view.mode === 'dead' && Math.hypot(p.x - a.x, p.z - a.z) > a.radius + 1, 'remains outside the arena', `${Math.hypot(p.x - a.x, p.z - a.z)}`);
  g.revive();
  g.view.hero.pos.x = p.x; g.view.hero.pos.z = p.z; g.step(F, idle()); g.step(F, idle({ interactPressed: true }));
  ok(g.view.hero.embers === 300 && g.view.boss === null, 'and recoverable without the fight', String(g.view.hero.embers));
}
{ // walls stop Hold Still, the spirit and shots
  const save = { version: 1 as const, shrine: -1, litShrines: [], sparks: [], embers: 0, tools: ['needles' as const], spirit: 'general' as const, cleared: [], deaths: 0, time: 0 };
  const r = rig(flat({ encounters: foesAt(3), blocked: () => true }), { save });
  r.made[0]!.awake = true;
  r.press({ stillPressed: true }); r.run(0.5); r.press({ spiritPressed: true }); r.run(1); r.press({ shootPressed: true }); r.run(0.5);
  ok(r.made[0]!.held === 0 && r.made[0]!.hits.length === 0, 'nothing goes through a wall', `${r.made[0]!.held} ${r.made[0]!.hits.length}`);
}
{ // the boss's ground and shots go with it, and the parry count is saved
  const level = flat({ encounters: [{ id: 'boss', area: 'grove', boss: true, arena: { x: 0, z: 30, radius: 10 }, foes: [{ kind: 'general', x: 0, z: 34, yaw: 0 }] }] });
  const r = rig(level);
  r.hero.pos.z = 24; r.run(F);
  r.press({ guardPressed: true }); r.blow();
  r.world.hazard({ kind: 'fire', at: { x: 0, y: 0, z: 24 }, radius: 3, warn: 0.5, life: 3, damage: 50, foe: r.made[0]!.id });
  r.made[0]!.hit({ damage: 5000, poise: 0, dirX: 0, dirZ: 1, at: r.made[0]!.pos, power: 1, how: 'light', weak: false, topples: false }, r.world);
  r.run(2);
  ok(r.game.view.hazards.length === 0 && r.hero.health === 100, 'no dying to a dead boss');
  const again = rig(level, { save: JSON.parse(JSON.stringify(r.game.save())) });
  ok(again.game.view.parries === 1, 'parries survive a reload', String(again.game.view.parries));
}

{ // a perfect dodge loads the arm close in, not from across the room
  const near = rig(); near.hero.qi = 2; near.press({ dodgePressed: true }); near.run(5 * F); near.blow();
  const off = rig(flat({ encounters: foesAt(12) })); off.hero.qi = 2; off.press({ dodgePressed: true }); off.run(5 * F); off.blow();
  ok(near.hero.qi === 3 && off.hero.qi === 2, 'dodge qi only close in', `${near.hero.qi} ${off.hero.qi}`);
}

console.log(`\n${passed} passed, ${failed} failed`);
if (failed) throw new Error(`${failed} checks failed`);
