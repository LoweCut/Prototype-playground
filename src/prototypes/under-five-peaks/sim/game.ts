/** The whole simulation on one table: who moves when, the clock, dying and coming back, and the calls the interface makes. */
import { BIOME_NAME, DAY } from '../data/tune';
import type { ThingKind } from '../ids';
import type { Game, Input, State } from '../types';
import * as bag from './bag';
import { stepBossRules } from './bosses';
import { stepCombat, stepDoubles } from './combat';
import { stepFoes } from './foes';
import { stepGoals } from './goals';
import { newHero, respawn, stepHero } from './hero';
import { checkRoom } from './housing';
import { stepLiquid } from './liquid';
import { stepDrops } from './loot';
import { deny } from './mind';
import { regrow } from './regrow';
import { pack, unpack } from './save';
import { stepShots } from './shots';
import { stepSpawner } from './spawner';
import { buy, reforge, reforgeCost, sell, stepTown, talk } from './town';
import { generate } from './worldgen';

const STEP = 1 / 60, REVIVE = 3;
/** Events nobody drained (a hidden tab, a headless run) stop piling up here. */
const MOST_EVENTS = 4000;

/** Mulberry32: small, quick and the same everywhere. */
function dice(seed: number): () => number {
  let a = seed >>> 0;
  return () => { a = (a + 0x6d2b79f5) >>> 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
function begin(seed: number): State {
  let nextId = 1;
  const world = generate(seed, () => nextId++), hero = newHero();
  hero.x = world.spawn.x; hero.y = world.spawn.y; hero.fallFrom = hero.y;
  const s: State = {
    seed, time: 0, clock: 0.06, day: 1, night: false, redMoon: false, world, hero, bag: bag.newBag(),
    foes: [], npcs: [], doubles: [], shots: [], zones: [], drops: [], biome: 'grove', boss: null, beaten: [], goal: null, goalsDone: [], prompt: null, offer: null,
    mode: 'play', modeTime: 0, tally: { kills: 0, deaths: 0, dug: 0, placed: 0, crafted: 0, chests: 0 }, pity: 0, kills: {}, seen: new Uint8Array(world.tiles.length), events: [], nextId, random: dice(seed ^ 0x5bd1e995),
  };
  bag.refresh(s);
  hero.sips = hero.maxSips;
  return s;
}

const STILL: Input = { moveX: 0, moveY: 0, jumpPressed: false, jumpHeld: false, dodgePressed: false, strikePressed: false, strikeHeld: false, heavyPressed: false, heavyHeld: false, digHeld: false, wall: false, aimX: 0, aimY: 0, precise: false, hotbar: null, sipPressed: false, power: null, interactPressed: false };

export function createGame(save?: string | null, seed = Math.floor(Math.random() * 1e9)): Game {
  const s = (save ? unpack(save) : null) ?? begin(seed);
  /** Presses are true for one inner step only, however long the frame was. */
  const inner: Input = { ...STILL };
  let spare = 0, look = 0, biomeFor = 0;
  s.biome = s.world.biome(s.hero.x, s.hero.y);

  function clock(dt: number): void {
    s.clock += dt / DAY.length;
    if (s.clock >= 1) { s.clock -= 1; s.day++; s.night = s.redMoon = false; s.events.push({ type: 'dawn' }); regrow(s); }
    if (!s.night && s.clock >= DAY.dayPart) {
      s.night = true; s.redMoon = s.day >= DAY.redMoonNight && (s.day - DAY.redMoonNight) % 4 === 0;
      s.events.push({ type: 'dusk', red: s.redMoon });
    }
  }
  function whereabouts(dt: number): void {
    const h = s.hero, here = s.world.biome(h.x, h.y);
    // half a second on the far side of a line before it counts, or the name flickers
    biomeFor = here === s.biome ? 0 : biomeFor + dt;
    if (biomeFor > 0.5) { s.biome = here; biomeFor = 0; s.events.push({ type: 'biome', biome: here, name: BIOME_NAME[here] }); }
    if ((look -= dt) > 0) return;
    look = 0.2;
    chart(s);
  }
  function tick(input: Input): void {
    const dt = STEP, from = s.events.length;
    s.time += dt; s.modeTime += dt;
    clock(dt);
    for (const t of s.world.things.values()) t.hit += dt;
    stepHero(s, s.mode === 'won' ? STILL : input, dt);
    stepDoubles(s, dt);
    stepFoes(s, dt);
    stepShots(s, dt);
    stepCombat(s, dt, from);
    stepSpawner(s, dt);
    stepBossRules(s, dt);
    stepDrops(s, dt);
    stepLiquid(s, dt);
    stepTown(s, dt);
    stepGoals(s, dt);
    whereabouts(dt);
    for (let i = from; i < s.events.length; i++) if (s.events[i]!.type === 'won') { s.mode = 'won'; s.modeTime = 0; }
    if (s.mode === 'dead' && s.modeTime >= REVIVE) respawn(s);
    if (s.events.length > MOST_EVENTS) s.events.splice(0, s.events.length - MOST_EVENTS);
  }

  return {
    state: s,
    step(dt, input) {
      spare += Math.min(0.1, Math.max(0, dt));
      const { ...now } = input;
      for (const p of PRESSES) now[p] ||= inner[p];      // a press on a frame too short to hold a step waits for the next
      now.hotbar ??= inner.hotbar; now.power ??= inner.power;
      Object.assign(inner, now);
      while (spare >= STEP - 1e-6) {
        spare -= STEP;
        tick(inner);
        for (const p of PRESSES) inner[p] = false;
        inner.hotbar = null; inner.power = null;
      }
    },
    drain() { const out = s.events; s.events = []; return out; },
    move: (a, b) => bag.move(s, a, b), equip: (slot) => bag.equip(s, slot), unequip: (part) => bag.unequip(s, part), setLook: (part, id) => bag.setLook(s, part, id),
    toss: (slot) => bag.toss(s, slot), sort: () => bag.sort(s), recipes: () => bag.recipes(s), craft: (r) => bag.craft(s, r),
    setPower: (slot, power) => bag.setPower(s, slot, power), takeRelic: (id) => bag.takeRelic(s, id),
    chest: () => bag.chest(s), chestTake: (i) => bag.chestTake(s, i), chestPut: (slot) => bag.chestPut(s, slot), chestTakeAll: () => bag.chestTakeAll(s), closeChest: () => bag.closeChest(s),
    talk: (npc) => talk(s, npc), buy: (npc, i) => buy(s, npc, i), sell: (slot) => sell(s, slot), reforge: (part) => reforge(s, part), reforgeCost: (part) => reforgeCost(s, part),
    house() { const r = checkRoom(s.world, s.hero.x, s.hero.y + 0.5); return { ok: r.ok, lines: r.lines }; },
    /** From death: now rather than in a moment. From the ending: carry on playing. */
    revive() { if (s.mode === 'dead') respawn(s); else if (s.mode === 'won') { s.mode = 'play'; s.modeTime = 0; } else deny(s, "You aren't dead"); },
    save: () => pack(s),
  };
}

const PRESSES = ['jumpPressed', 'dodgePressed', 'strikePressed', 'heavyPressed', 'sipPressed', 'interactPressed'] as const;
const LAMPS: Partial<Record<ThingKind, number>> = { torch: 9, lantern: 10, brazier: 11, shrine: 12, altar: 8 };
/** What the hero has seen, for the map: what's near, what a lamp shows on screen, and the open ground by day. */
function chart(s: State): void {
  const w = s.world, h = s.hero, cx = Math.floor(h.x), cy = Math.floor(h.y + 1.2), night = !!h.buffs.night || bag.hasCurio(s, 'catseye');
  const disc = (x0: number, y0: number, r: number): void => {
    for (let y = Math.max(0, y0 - r, cy - 11); y <= Math.min(w.h - 1, y0 + r, cy + 11); y++) for (let x = Math.max(0, x0 - r, cx - 18); x <= Math.min(w.w - 1, x0 + r, cx + 18); x++) if ((x - x0) ** 2 + (y - y0) ** 2 <= r * r) s.seen[y * w.w + x] = 255;
  };
  disc(cx, cy, night ? 11 : 7);
  let last = 0;
  for (let y = cy - 11; y <= cy + 11; y++) for (let x = cx - 18; x <= cx + 18; x++) {
    const t = w.thing(x, y), r = t && t.id !== last ? LAMPS[t.kind] : undefined;
    if (t && r) { last = t.id; disc(x, y, r); }
  }
  for (let x = Math.max(0, cx - 18); x <= Math.min(w.w - 1, cx + 18); x++) {
    const top = w.surface[x]!;
    for (let y = Math.max(top - 3, cy - 11); y <= Math.min(w.h - 1, cy + 11); y++) if (y >= 0) s.seen[y * w.w + x] = 255;
  }
}
