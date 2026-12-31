/** The run: map, fights, the satchel, and everything that happens in between. */
import { FOES } from '../data/foes';
import { ITEMS, STARTING } from '../data/items';
import {
  PACK_H, PACK_W, WEAPONS,
  type Act, type EventChoice, type Foe, type FoeDef, type FoeId, type FoeMove, type Game, type GameEvent, type GameView,
  type Item, type ItemDef, type ItemId, type Kind, type Pack, type Phase, type Room, type Status, type Statuses, type Trigger,
} from '../types';
import { actValue, ammoFor, aurasOn, boardOf, capOf, costOf, def, hasDamage, linkedTo, maxHpOf, regionItems, spotOk, useActs, type Board } from './effects';
import { EVENTS, type Deeds } from './events';
import { PRICE, rollItem, rollOffer } from './loot';
import { makeFloor, reachable } from './map';
import { outfitOf, RANK } from './outfit';
import { int, pick, shuffle } from './rng';
import { canPackAll, fits } from './shape';

export const ENERGY = 3, BASE_HP = 40;
const FLAIL = 4, ENRAGE_AFTER = 14, MAX_FOES = 4, CURSE_TOLL = 6;
export const xpNeedAt = (level: number) => 5 + level * 2;

interface FoeState extends Foe { move: number; steady: boolean }
interface State {
  v: 1; seed: number; rng: number; uid: number;
  phase: Phase; floor: number; rooms: Room[]; room: number; used: number[];
  wound: number; baseMax: number; block: number; status: Statuses; energy: number; turn: number; uses: Record<number, number>;
  level: number; xp: number; stamps: number; growDue: number;
  pack: Pack; ground: Item[]; loot: number[]; limit: number | null;
  foes: FoeState[];
  shops: Record<number, { item: Item; price: number; sold: boolean }[]>;
  event: { index: number; result?: string } | null; seenEvents: number[];
  stats: { fights: number; dealt: number; taken: number; items: number };
  lastWeapon?: ItemId;
}

function fresh(seed: number): State {
  const s: State = {
    v: 1, seed, rng: seed | 0, uid: 1, phase: 'map', floor: 0, rooms: [], room: 0, used: [],
    wound: 0, baseMax: BASE_HP, block: 0, status: {}, energy: ENERGY, turn: 0, uses: {},
    level: 1, xp: 0, stamps: 10, growDue: 0,
    pack: { cells: Array.from({ length: PACK_W * PACK_H }, (_, i) => { const x = i % PACK_W, y = (i / PACK_W) | 0; return x >= 2 && x <= 4 && y >= 1 && y <= 3; }), items: [] },
    ground: [], loot: [], limit: null, foes: [], shops: {}, event: null, seenEvents: [],
    stats: { fights: 0, dealt: 0, taken: 0, items: 0 },
  };
  // Cap on top, knife down the left, button beside it.
  const at: [number, number][] = [[2, 2], [3, 2], [3, 1]];
  STARTING.forEach((id, i) => s.pack.items.push({ uid: s.uid++, id, turns: 0, charges: (ITEMS[id] as ItemDef).charges, x: at[i]![0], y: at[i]![1] }));
  s.rooms = makeFloor(s, 0);
  s.room = s.rooms.findIndex((r) => r.kind === 'start');
  return s;
}

/** A saved run, or null if anything about it looks wrong. */
function restore(text: string): State | null {
  try {
    const s = JSON.parse(text) as State;
    const num = (n: unknown) => typeof n === 'number' && Number.isFinite(n);
    const item = (i: Item) => Object.hasOwn(ITEMS, i.id) && num(i.uid) && num(i.x) && num(i.y) && [0, 1, 2, 3].includes(i.turns);
    const phases: Phase[] = ['map', 'battle', 'loot', 'shop', 'rest', 'event', 'grow', 'dead', 'won'];
    const ok = s.v === 1 && phases.includes(s.phase)
      && [s.seed, s.rng, s.uid, s.floor, s.room, s.wound, s.baseMax, s.block, s.energy, s.turn, s.level, s.xp, s.stamps, s.growDue].every(num)
      && s.floor >= 0 && s.floor <= 5 && s.level >= 1 && s.xp >= 0
      && Array.isArray(s.rooms) && s.rooms.every((r, i) => r.id === i && num(r.x) && num(r.y) && typeof r.kind === 'string' && Array.isArray(r.links) && r.links.every((l) => !!s.rooms[l]))
      && !!s.rooms[s.room]
      && Array.isArray(s.pack.cells) && s.pack.cells.length === PACK_W * PACK_H && s.pack.items.every(item) && s.ground.every(item)
      && Array.isArray(s.loot) && Array.isArray(s.used) && Array.isArray(s.seenEvents) && (s.limit === null || num(s.limit))
      && s.foes.every((f) => Object.hasOwn(FOES, f.id) && num(f.hp) && num(f.uid) && num(f.block) && num(f.move) && Array.isArray(f.intent.acts))
      && Object.values(s.shops).every((l) => l.every((o) => item(o.item) && num(o.price)))
      && (s.event === null || !!EVENTS[s.event.index])
      && !!s.status && !!s.uses && num(s.stats.fights);
    return ok ? s : null;
  } catch {
    return null;
  }
}

export function createGame(opts: { seed?: number; saved?: string } = {}): Game {
  const s: State = (opts.saved !== undefined && restore(opts.saved)) || fresh(opts.seed ?? (Math.random() * 2 ** 31) | 0);
  let events: GameEvent[] = [];
  const emit = (e: GameEvent) => { events.push(e); };
  const refuse = (why: string): false => { emit({ t: 'refused', why }); return false; };

  // ---------- Derived ----------
  const maxHp = () => s.baseMax + maxHpOf(s.pack);
  // Health is kept as damage taken, so lifting and repacking a vest can't heal you.
  const hp = () => (s.phase === 'dead' ? 0 : Math.max(s.phase === 'battle' ? 0 : 1, maxHp() - s.wound));
  const district = () => (s.floor >> 1) as 0 | 1 | 2;
  const setPhase = (p: Phase) => { s.phase = p; emit({ t: 'phase', phase: p }); };
  const living = () => s.foes.filter((f) => f.hp > 0);
  const picks = () => (s.limit === null ? Infinity : Math.max(0, s.limit - s.pack.items.filter((i) => s.loot.includes(i.uid)).length));
  const newItem = (id: ItemId): Item => ({ uid: s.uid++, id, turns: 0, charges: (ITEMS[id] as ItemDef).charges, x: 0, y: 0 });
  const outfit = () => outfitOf(s.pack, s.lastWeapon);
  /** Runs a change to the pack and says so if Blot now looks different. */
  const dressing = (change: () => void) => {
    const before = JSON.stringify(outfit());
    change();
    if (JSON.stringify(outfit()) !== before) emit({ t: 'outfit' });
  };
  const unpack = (it: Item) => dressing(() => {
    s.pack.items = s.pack.items.filter((i) => i !== it);
    s.ground = s.ground.filter((i) => i !== it);
  });

  // ---------- Health and harm ----------
  function healBlot(n: number) {
    const have = hp(), got = Math.max(0, Math.min(n, maxHp() - have));
    s.wound = maxHp() - have - got;
    emit({ t: 'heal', target: -1, n: got, hp: hp(), block: s.block });
  }
  /** Damage to Blot after block (unless it ignores block). Returns health lost. */
  function harmBlot(n: number, from: 'item' | 'venom' | 'thorns', ignoreBlock = false): number {
    const blocked = ignoreBlock ? 0 : Math.min(s.block, n);
    s.block -= blocked;
    const dealt = Math.min(hp(), n - blocked);
    s.wound += dealt;
    s.stats.taken += dealt;
    emit({ t: 'hit', target: -1, dealt, blocked, hp: hp(), block: s.block, from });
    if (hp() <= 0 && s.phase === 'battle') { emit({ t: 'die', target: -1 }); setPhase('dead'); }
    return dealt;
  }
  function harmFoe(f: FoeState, n: number, from: 'item' | 'venom' | 'thorns', ignoreBlock = false) {
    if (f.hp <= 0) return;
    const blocked = ignoreBlock ? 0 : Math.min(f.block, n);
    f.block -= blocked;
    const dealt = Math.min(f.hp, n - blocked);
    f.hp -= dealt;
    s.stats.dealt += dealt;
    emit({ t: 'hit', target: f.uid, dealt, blocked, hp: f.hp, block: f.block, from });
    if (f.hp <= 0) {
      emit({ t: 'die', target: f.uid });
      fire('kill');
    }
  }
  function addStatus(holder: Statuses, target: number, status: Status, n: number) {
    holder[status] = Math.max(0, (holder[status] ?? 0) + n);
    emit({ t: 'status', target, status, n, total: holder[status]! });
  }
  const fade = (holder: Statuses, status: Status) => {
    if (holder[status]) { holder[status]!--; if (!holder[status]) delete holder[status]; }
  };

  // ---------- Items in a fight ----------
  /** One act of an item. `foe` is the aimed target, if any. */
  function act(b: Board, it: Item, a: Act, foe?: FoeState) {
    const n = actValue(b, it, a);
    const aimed = () => (foe && foe.hp > 0 ? [foe] : living().slice(0, 1));
    if (a.do === 'hit') {
      for (let k = 0; k < (a.times ?? 1); k++) {
        for (const t of a.all ? living() : aimed()) {
          if (s.phase !== 'battle') return;
          const thorns = t.status.thorns ?? 0;
          harmFoe(t, Math.max(0, n + (s.status.might ?? 0) - (s.status.chill ?? 0)), 'item', a.pierce);
          if (thorns && s.phase === 'battle') harmBlot(thorns, 'thorns');
        }
      }
    } else if (a.do === 'block') {
      s.block += n;
      emit({ t: 'block', target: -1, n, hp: hp(), block: s.block });
    } else if (a.do === 'heal') healBlot(n);
    else if (a.do === 'energy') { s.energy += n; emit({ t: 'energy', n, energy: s.energy }); }
    else if (a.do !== 'status') return;
    else if (a.to === 'self') addStatus(s.status, -1, a.status, n);
    else for (const t of a.to === 'foes' ? living() : aimed()) {
      // A foe shrugging off a stun can't be stunned again until it has had a turn.
      if (a.status === 'stun' && (t.steady || t.status.stun)) continue;
      addStatus(t.status, t.uid, a.status, n);
    }
  }

  function fire(on: Trigger['on'], used?: Item) {
    if (s.phase !== 'battle') return;
    const b = boardOf(s.pack);
    const near = used ? regionItems(b, used, 'adjacent') : null;
    for (const it of s.pack.items.slice().sort((a, c) => a.y - c.y || a.x - c.x)) {
      for (const t of def(it).triggers ?? []) {
        if (t.on !== on || (near && !near.includes(it)) || !spotOk(b, it, t.when) || s.phase !== 'battle') continue;
        if (!living().length && t.acts.every((a) => a.do === 'hit')) continue;
        emit({ t: 'trigger', uid: it.uid, id: it.id });
        for (const a of t.acts) act(b, it, a);
      }
    }
  }

  function spend(it: Item) {
    if (it.charges === undefined) return;
    it.charges--;
    if (it.charges <= 0) {
      emit({ t: 'spent', uid: it.uid, id: it.id });
      const have = hp();
      unpack(it);
      if (have > 0) s.wound = Math.min(s.wound, maxHp() - 1);
    }
  }

  // ---------- Turns ----------
  function startTurn() {
    s.turn++;
    s.uses = {};
    emit({ t: 'turn', who: 'blot', turn: s.turn });
    s.block = 0;
    if (s.status.venom) { harmBlot(s.status.venom, 'venom', true); fade(s.status, 'venom'); }
    if (s.phase !== 'battle') return;
    if (s.status.mend) { healBlot(s.status.mend); fade(s.status, 'mend'); }
    s.energy = ENERGY;
    emit({ t: 'energy', n: ENERGY, energy: s.energy });
    if (s.turn === 1) fire('battle');
    fire('turn');
    checkWon();
    if (s.phase === 'battle' && s.status.stun) { fade(s.status, 'stun'); endTurn(); }
  }

  function endTurn() {
    if (s.phase !== 'battle') return;
    const first = living()[0];
    if (first && !hasDamage(boardOf(s.pack))) harmFoe(first, Math.max(0, FLAIL + (s.status.might ?? 0) - (s.status.chill ?? 0)), 'item');
    if (checkWon() || s.phase !== 'battle') return;
    fade(s.status, 'chill');
    emit({ t: 'turn', who: 'foes', turn: s.turn });
    const actors = living();
    for (const f of actors) f.block = 0;
    for (const f of actors) {
      if (s.phase !== 'battle') return;
      if (f.hp <= 0) continue;
      if (f.status.venom) { harmFoe(f, f.status.venom, 'venom', true); fade(f.status, 'venom'); }
      if (f.hp <= 0) continue;
      if (f.status.mend) {
        const n = Math.min(f.status.mend, f.maxHp - f.hp);
        f.hp += n; emit({ t: 'heal', target: f.uid, n, hp: f.hp, block: f.block }); fade(f.status, 'mend');
      }
      if (f.status.stun) {
        fade(f.status, 'stun');
        f.steady = true;
        emit({ t: 'foe-move', uid: f.uid, name: f.intent.name, kind: 'stunned' });
      } else {
        f.steady = false;
        foeActs(f, f.intent);
        fade(f.status, 'chill');
        if (f.hp > 0) nextIntent(f);
      }
      // Long fights turn ugly, so nothing can be stalled for ever.
      if (s.turn >= ENRAGE_AFTER && f.hp > 0 && s.phase === 'battle') addStatus(f.status, f.uid, 'might', 2);
    }
    if (checkWon()) return;
    if (s.phase === 'battle') startTurn();
  }

  function foeActs(f: FoeState, move: FoeMove) {
    const kind = move.acts.some((a) => a.do === 'attack') ? 'attack' : move.acts.every((a) => a.do === 'block') ? 'guard' : 'spell';
    emit({ t: 'foe-move', uid: f.uid, name: move.name, kind });
    for (const a of move.acts) {
      if (s.phase !== 'battle' || f.hp <= 0) return;
      if (a.do === 'attack') {
        for (let k = 0; k < (a.times ?? 1) && s.phase === 'battle' && f.hp > 0; k++) {
          const thorns = s.status.thorns ?? 0;
          const dealt = harmBlot(Math.max(0, a.n + (f.status.might ?? 0) - (f.status.chill ?? 0)), 'item');
          if (s.phase !== 'battle') return;
          if (thorns) harmFoe(f, thorns, 'thorns');
          if (dealt > 0) fire('hurt');
        }
      } else if (a.do === 'block' || a.do === 'heal') {
        for (const t of a.all ? living() : [f]) {
          if (a.do === 'block') { t.block += a.n; emit({ t: 'block', target: t.uid, n: a.n, hp: t.hp, block: t.block }); }
          else { const n = Math.min(a.n, t.maxHp - t.hp); t.hp += n; emit({ t: 'heal', target: t.uid, n, hp: t.hp, block: t.block }); }
        }
      } else if (a.do === 'status') {
        if (a.to === 'blot') addStatus(s.status, -1, a.status, a.n);
        else for (const t of a.to === 'all' ? living() : [f]) addStatus(t.status, t.uid, a.status, a.n);
      } else if (a.do === 'summon') {
        if (living().length >= MAX_FOES) continue;
        const t = makeFoe(a.foe as FoeId);
        s.foes.push(t);
        emit({ t: 'summon', uid: t.uid, id: t.id });
      } else if (a.do === 'curse') addCurse(a.item as ItemId);
    }
  }

  /** A curse wriggles into a free spot, or waits on the ground. */
  function addCurse(id: ItemId) {
    const it = newItem(id);
    emit({ t: 'curse', uid: it.uid, id });
    const spots: { x: number; y: number; turns: Item['turns'] }[] = [];
    for (let y = 0; y < PACK_H; y++) for (let x = 0; x < PACK_W; x++) for (const turns of [0, 1] as const) if (fits(s.pack, it, x, y, turns)) spots.push({ x, y, turns });
    if (spots.length) dressing(() => { Object.assign(it, pick(s, spots)); s.pack.items.push(it); });
    else s.ground.push(it);
  }

  // ---------- Foes ----------
  function nextIntent(f: FoeState) {
    const d: FoeDef = FOES[f.id];
    const open = (m: FoeMove) => m.below === undefined || f.hp <= f.maxHp * m.below;
    if (d.order === 'random') f.intent = pick(s, d.moves.filter(open))!;
    else {
      do f.move = (f.move + 1) % d.moves.length; while (!open(d.moves[f.move]!));
      f.intent = d.moves[f.move]!;
    }
  }
  function makeFoe(id: FoeId): FoeState {
    const d: FoeDef = FOES[id];
    const h = int(s, d.hp[0], d.hp[1]);
    const f: FoeState = { uid: s.uid++, id, hp: h, maxHp: h, block: 0, status: {}, intent: d.moves[0]!, move: -1, steady: false };
    nextIntent(f);
    return f;
  }
  function encounter(kind: 'fight' | 'elite' | 'boss', room: Room): FoeId[] {
    const all = Object.values(FOES) as FoeDef[];
    const here = (rank: FoeDef['rank']) => all.filter((d) => d.district === district() && d.rank === rank).map((d) => d.id as FoeId);
    if (kind !== 'fight') return [here(kind)[0]!];
    const small = here('small'), normal = here('normal');
    // The very first fight of a run is the gentlest thing on the line.
    if (s.floor === 0 && room.links.some((l) => s.rooms[l]!.kind === 'start')) return ['snow-louse'];
    const one = () => [pick(s, normal)];
    const pair = () => [pick(s, small), pick(s, small)];
    const mixed = () => [pick(s, normal), pick(s, small)];
    const three = () => [...pair(), pick(s, small)];
    const two = () => shuffle(s, normal.slice()).slice(0, 2);
    const groups = [[one, pair], [one, pair, mixed], [mixed, pair, one], [mixed, three, two], [mixed, three, one], [mixed, three, two]][s.floor]!;
    return pick(s, groups)();
  }

  function startBattle(kind: 'fight' | 'elite' | 'boss', room: Room) {
    s.block = 0; s.status = {}; s.turn = 0;
    s.foes = encounter(kind, room).map(makeFoe);
    setPhase('battle');
    for (const f of s.foes) emit({ t: 'summon', uid: f.uid, id: f.id });
    startTurn();
  }

  function checkWon(): boolean {
    if (s.phase !== 'battle' || living().length) return false;
    const room = s.rooms[s.room]!, kind = room.kind;
    room.done = true;
    s.stats.fights++;
    s.block = 0; s.status = {}; s.uses = {}; s.energy = ENERGY;
    if (kind === 'boss' && s.floor === 5) { setPhase('won'); return true; }
    const xp = kind === 'boss' ? 6 : kind === 'elite' ? 4 : 2;
    s.xp += xp;
    emit({ t: 'xp', n: xp });
    gain(kind === 'boss' ? 30 : kind === 'elite' ? 18 : int(s, 5, 9));
    while (s.xp >= xpNeedAt(s.level)) {
      s.xp -= xpNeedAt(s.level);
      s.level++;
      s.baseMax += 3;
      s.growDue += int(s, 3, 4);
      emit({ t: 'level', level: s.level });
    }
    if (kind === 'boss') healBlot(Math.round(maxHp() * 0.4));
    const big = kind !== 'fight';
    offer(big ? 4 : 3, big ? 2 : 0, 2);
    setPhase('loot');
    return true;
  }

  function gain(n: number) { s.stamps += n; emit({ t: 'stamps', n }); }

  function offer(n: number, luck: number, limit: number) {
    const ids = rollOffer(s, s.floor, s.pack, n, luck, hasDamage(boardOf(s.pack)));
    for (const id of ids) { const it = newItem(id); s.ground.push(it); s.loot.push(it.uid); }
    s.limit = limit;
  }

  // ---------- Curses and leaving ----------
  const isCurse = (i: Item) => def(i).kind === 'curse';
  /** False (with a reason) while a curse is loose and could be packed. Charges the toll if it can't. */
  function settleCurses(): boolean {
    const loose = s.ground.filter(isCurse);
    if (!loose.length) return true;
    if (canPackAll(s.pack.cells, [...s.pack.items, ...loose].map((i) => i.id))) {
      return refuse(`The ${def(loose[0]!).name} won’t be left behind. Make room and pack it.`);
    }
    s.ground = s.ground.filter((i) => !isCurse(i));
    const have = hp(), dealt = Math.min(CURSE_TOLL, have - 1);
    s.wound = maxHp() - have + dealt;
    emit({ t: 'hit', target: -1, dealt, blocked: 0, hp: hp(), block: 0, from: 'item' });
    return true;
  }
  function clearGround() {
    s.stats.items += s.pack.items.filter((i) => s.loot.includes(i.uid)).length;
    s.ground = []; s.loot = []; s.limit = null;
  }

  function nextFloor() {
    s.floor++;
    s.rooms = makeFloor(s, s.floor);
    s.room = s.rooms.findIndex((r) => r.kind === 'start');
    s.used = []; s.shops = {};
    emit({ t: 'floor', floor: s.floor });
  }
  /** After loot and growing: a beaten boss means the next district. */
  function onward() {
    if (s.rooms[s.room]!.kind === 'boss' && s.rooms[s.room]!.done) nextFloor();
    setPhase('map');
  }
  function canUnlockCell(c: number): boolean {
    if (!Number.isInteger(c) || c < 0 || c >= PACK_W * PACK_H || s.pack.cells[c]) return false;
    const x = c % PACK_W, y = (c / PACK_W) | 0;
    return !!((x > 0 && s.pack.cells[c - 1]) || (x < PACK_W - 1 && s.pack.cells[c + 1]) || (y > 0 && s.pack.cells[c - PACK_W]) || (y < PACK_H - 1 && s.pack.cells[c + PACK_W]));
  }
  const canGrow = () => s.pack.cells.some((_, i) => canUnlockCell(i));

  // ---------- Shop, events ----------
  function stockShop(room: number) {
    const ids = rollOffer(s, s.floor, s.pack, 5, 1, hasDamage(boardOf(s.pack)));
    s.shops[room] = ids.map((id) => ({ item: newItem(id), price: PRICE[(ITEMS[id] as ItemDef).rarity] + int(s, -2, 3), sold: false }));
  }
  const held = (kinds: readonly Kind[]) => s.pack.items.filter((i) => kinds.includes(def(i).kind));
  const deeds: Deeds = {
    get hp() { return hp(); }, get maxHp() { return maxHp(); }, get stamps() { return s.stamps; },
    hurt(n) {
      const have = hp(), dealt = Math.min(n, have - 1);
      s.wound = maxHp() - have + dealt;
      emit({ t: 'hit', target: -1, dealt, blocked: 0, hp: hp(), block: 0, from: 'item' });
    },
    heal: healBlot,
    pay(n) { gain(-n); },
    gain,
    grow(n) { s.baseMax += n; s.wound = Math.max(0, Math.min(s.wound, maxHp() - 1)); },
    give(o) {
      const it = newItem(o.id ?? rollItem(s, s.floor, s.pack, o));
      s.ground.push(it);
      return def(it).name;
    },
    curse: addCurse,
    has: (k) => held(k).length > 0,
    take(kinds) {
      const it = held(kinds).sort((a, b) => RANK[def(a).rarity] - RANK[def(b).rarity] || a.uid - b.uid)[0];
      if (!it) return undefined;
      unpack(it);
      s.wound = Math.min(s.wound, maxHp() - 1);
      return def(it);
    },
  };
  function eventView(): GameView['event'] {
    if (!s.event) return null;
    const e = EVENTS[s.event.index]!, result = s.event.result;
    const choices: EventChoice[] = e.choices.map((c) => ({ label: c.label, detail: c.detail, enabled: result === undefined && (c.can?.(deeds) ?? true) }));
    return { title: e.title, text: e.text, choices, result };
  }

  function enter(room: Room) {
    s.room = room.id;
    room.seen = true;
    for (const l of room.links) s.rooms[l]!.seen = true;
    emit({ t: 'moved', room: room.id });
    const k = room.kind;
    if ((k === 'fight' || k === 'elite' || k === 'boss') && !room.done) startBattle(k, room);
    else if (k === 'chest' && !room.done) {
      room.done = true;
      gain(int(s, 6, 10));
      offer(3, 1, 1);
      setPhase('loot');
    } else if (k === 'shop') {
      room.done = true;
      if (!s.shops[room.id]) stockShop(room.id);
      setPhase('shop');
    } else if (k === 'rest') {
      room.done = true;
      if (!s.used.includes(room.id)) setPhase('rest');
    } else if (k === 'event' && !room.done) {
      room.done = true;
      let left = EVENTS.map((_, i) => i).filter((i) => !s.seenEvents.includes(i));
      if (!left.length) { s.seenEvents = []; left = EVENTS.map((_, i) => i); }
      const index = pick(s, left);
      s.seenEvents.push(index);
      s.event = { index };
      setPhase('event');
    } else if (k === 'stairs') {
      room.done = true;
      nextFloor();
    }
  }

  const movable = () => s.phase !== 'battle' && s.phase !== 'dead' && s.phase !== 'won';
  const find = (uid: number) => s.pack.items.find((i) => i.uid === uid) ?? s.ground.find((i) => i.uid === uid);

  const view: GameView = {
    get phase() { return s.phase; }, get seed() { return s.seed; }, get floor() { return s.floor; }, get district() { return district(); },
    get rooms() { return s.rooms; }, get room() { return s.room; },
    get hp() { return hp(); }, get maxHp() { return maxHp(); }, get block() { return s.block; }, get status() { return s.status; },
    get energy() { return s.energy; }, get maxEnergy() { return ENERGY; }, get turn() { return s.turn; },
    get level() { return s.level; }, get xp() { return s.xp; }, get xpNeed() { return xpNeedAt(s.level); }, get stamps() { return s.stamps; },
    get pack() { return s.pack; }, get ground() { return s.ground; }, get picks() { return picks(); },
    get foes() { return living(); }, get growCells() { return s.phase === 'grow' ? s.growDue : 0; },
    get shop() { return s.phase === 'shop' ? s.shops[s.room] ?? [] : []; },
    get event() { return s.phase === 'event' ? eventView() : null; },
    get stats() { return s.stats; }, get outfit() { return outfit(); },
  };

  return {
    view,
    drain() { const out = events; events = []; return out; },

    move(id) {
      const room = s.rooms[id];
      if (s.phase !== 'map' || !room || id === s.room || !reachable(s.rooms, s.room).has(id)) return false;
      if (!settleCurses()) return false;
      clearGround();
      enter(room);
      return true;
    },

    use(uid, foe) {
      if (s.phase !== 'battle') return false;
      const it = s.pack.items.find((i) => i.uid === uid);
      if (!it) return false;
      const b = boardOf(s.pack), d = def(it), cost = costOf(b, it);
      if (cost === undefined) return false;
      if (cost > s.energy) return refuse('Not enough energy.');
      if ((s.uses[uid] ?? 0) >= capOf(b, it)) return refuse('Already used this turn.');
      const ammo = ammoFor(b, it);
      if (d.needs === 'ammo' && !ammo) return refuse('It needs ammo packed beside it.');
      const target = s.foes.find((f) => f.uid === foe && f.hp > 0) ?? living()[0];
      const acts = useActs(b, it);
      if (WEAPONS.includes(d.kind) && s.lastWeapon !== it.id) dressing(() => { s.lastWeapon = it.id; });
      emit({ t: 'use', uid, id: it.id });
      s.uses[uid] = (s.uses[uid] ?? 0) + 1;
      s.energy -= cost;
      if (cost) emit({ t: 'energy', n: -cost, energy: s.energy });
      for (const a of acts) if (s.phase === 'battle') act(b, it, a, target);
      if (ammo) spend(ammo);
      if (s.phase === 'battle') fire('neighbour-used', it);
      spend(it);
      checkWon();
      return true;
    },

    endTurn,

    canPlace(uid, x, y, turns) {
      const it = find(uid);
      if (!it || !movable()) return false;
      if (s.loot.includes(uid) && !s.pack.items.includes(it) && picks() <= 0) return false;
      return fits(s.pack, it, x, y, turns);
    },
    place(uid, x, y, turns) {
      if (!this.canPlace(uid, x, y, turns)) return false;
      const it = find(uid)!;
      dressing(() => {
        if (!s.pack.items.includes(it)) { s.ground = s.ground.filter((g) => g !== it); s.pack.items.push(it); }
        Object.assign(it, { x, y, turns });
      });
      return true;
    },
    lift(uid) {
      const it = s.pack.items.find((i) => i.uid === uid);
      if (!it || !movable()) return false;
      dressing(() => { s.pack.items = s.pack.items.filter((i) => i !== it); s.ground.push(it); });
      return true;
    },

    canUnlock: (cell) => s.phase === 'grow' && s.growDue > 0 && canUnlockCell(cell),
    unlock(cell) {
      if (!this.canUnlock(cell)) return false;
      dressing(() => { s.pack.cells[cell] = true; });
      s.growDue--;
      if (!s.growDue || !canGrow()) { s.growDue = 0; onward(); }
      return true;
    },

    buy(index) {
      if (s.phase !== 'shop') return false;
      const o = s.shops[s.room]?.[index];
      if (!o || o.sold) return false;
      if (s.stamps < o.price) return refuse('Not enough stamps.');
      o.sold = true;
      s.ground.push({ ...o.item });
      gain(-o.price);
      emit({ t: 'bought' });
      return true;
    },
    sell(uid) {
      const it = find(uid);
      if (s.phase !== 'shop' || !it) return false;
      if (isCurse(it)) return refuse('Nobody will buy that.');
      unpack(it);
      s.wound = Math.min(s.wound, maxHp() - 1);
      gain(Math.round(PRICE[def(it).rarity] * 0.4));
      return true;
    },

    rest(choice) {
      if (s.phase !== 'rest') return false;
      if (s.used.includes(s.room)) return refuse('You have already rested here. Time to move on.');
      if (choice === 'tea') healBlot(Math.round(maxHp() * 0.35));
      else if (choice === 'train') { s.baseMax += 4; healBlot(4); }
      else {
        const curse = s.ground.find(isCurse) ?? s.pack.items.find(isCurse);
        if (!curse) return refuse('There is nothing to mend.');
        unpack(curse);
      }
      s.used.push(s.room);
      return true;
    },

    choose(index) {
      if (s.phase !== 'event' || !s.event || s.event.result !== undefined) return false;
      const c = EVENTS[s.event.index]!.choices[index];
      if (!c || !(c.can?.(deeds) ?? true)) return false;
      s.event.result = c.run(deeds);
      return true;
    },

    leave() {
      if (s.phase !== 'loot' && s.phase !== 'shop' && s.phase !== 'rest' && s.phase !== 'event') return false;
      if (s.phase === 'event' && s.event?.result === undefined) return refuse('They are still waiting for an answer.');
      if (!settleCurses()) return false;
      clearGround();
      s.event = null;
      if (s.growDue && canGrow()) setPhase('grow');
      else { s.growDue = 0; onward(); }
      return true;
    },

    preview(uid) {
      const it = find(uid) ?? s.shops[s.room]?.find((o) => o.item.uid === uid)?.item;
      if (!it) return { usable: false, aims: false };
      const packed = s.pack.items.includes(it);
      const b = boardOf(s.pack), d = def(it), auras = aurasOn(b, it);
      const cost = costOf(b, it);
      const acts = d.cost !== undefined || d.kind === 'ammo' ? useActs(b, it) : (d.triggers ?? []).flatMap((t) => t.acts);
      const fight = s.phase === 'battle' ? (s.status.might ?? 0) - (s.status.chill ?? 0) : 0;
      const out: ReturnType<Game['preview']> = { cost, usable: false, aims: d.cost !== undefined && acts.some((a) => (a.do === 'hit' && !a.all) || (a.do === 'status' && a.to === 'foe')) };
      for (const a of acts) {
        if (a.do === 'hit' && out.hit === undefined) { out.hit = Math.max(0, actValue(b, it, a, auras) + fight); out.times = a.times ?? 1; }
        if (a.do === 'block') out.block = (out.block ?? 0) + actValue(b, it, a, auras);
      }
      if (!packed) out.why = 'Not packed.';
      else if (cost === undefined) out.why = d.kind === 'ammo' ? 'Feeds a bow beside it.' : 'Works just by being packed.';
      else if (d.needs === 'ammo' && !ammoFor(b, it)) out.why = 'Needs ammo beside it.';
      else if (s.phase !== 'battle') out.why = 'Only in a fight.';
      else if ((s.uses[uid] ?? 0) >= capOf(b, it)) out.why = 'Used this turn.';
      else if (cost > s.energy) out.why = 'Not enough energy.';
      else out.usable = true;
      return out;
    },

    linked(uid) {
      const it = s.pack.items.find((i) => i.uid === uid);
      return it ? linkedTo(boardOf(s.pack), it) : [];
    },

    save: () => JSON.stringify(s),
  };
}
