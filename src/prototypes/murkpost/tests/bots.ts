/**
 * Two players over many seeds. `lazy` never moves anything once it is packed and clicks at random;
 * `decent` reads intents and tries placements for everything it is offered.
 *   node src/prototypes/murkpost/tests/run.mjs bots [seeds] [lazy,decent] [verbose]
 * 40 seeds by default, to stay under a minute; pass 200 for steadier numbers.
 */
import { ITEMS } from '../data/items';
import { actValue, aurasOn, boardOf, capOf, costOf, def, hasDamage, maxHpOf, spotOk, useActs, type Board } from '../sim/effects';
import { createGame } from '../sim/game';
import { distances, reachable } from '../sim/map';
import { cellsOf, fits } from '../sim/shape';
import { PACK_H, PACK_W, WEAPONS, type Game, type Item, type ItemId, type Pack, type Room } from '../types';

type Who = 'lazy' | 'decent';
const args = (globalThis as unknown as { simArgs: string[] }).simArgs;
const seeds = Number(args[0] ?? 40);
const who = (args[1]?.split(',') ?? ['lazy', 'decent']) as Who[];

let dice = 1;
const roll = () => ((dice = (Math.imul(dice, 48271) >>> 0) % 2147483647 || 1) / 2147483647);

// ---------- How good is a pack? ----------
/** Rough worth of one ordinary turn with this pack, using the game's own effect rules. */
function worth(pack: Pack, floor: number): number {
  const b = boardOf(pack);
  const threat = 9 + floor * 4.5;
  let block = 0, damage = 0, extra = 0, energy = 3;
  const options: { cost: number; dmg: number; blk: number; cap: number }[] = [];
  for (const it of pack.items) {
    const d = def(it), auras = aurasOn(b, it);
    if (d.kind === 'curse') { extra -= 1; }
    for (const t of d.triggers ?? []) {
      if (!spotOk(b, it, t.when)) continue;
      const often = t.on === 'turn' ? 1 : t.on === 'battle' ? 0.25 : t.on === 'kill' ? 0.25 : 0.5;
      for (const a of t.acts) {
        const n = actValue(b, it, a, auras) * often;
        if (a.do === 'block') block += n;
        else if (a.do === 'hit') damage += n * (a.all ? 1.5 : 1);
        else if (a.do === 'energy') energy += n;
        else if (a.do === 'heal') extra += n * 0.7;
        else if (a.do === 'status') extra += n * (a.status === 'might' ? (t.on === 'turn' ? 8 : 12) : a.status === 'thorns' ? 4 : a.status === 'mend' ? 4 : a.to === 'foes' ? 5 : 3);
      }
    }
    const cost = costOf(b, it);
    if (cost === undefined) continue;
    let dmg = 0, blk = 0, gain = 0;
    const acts = useActs(b, it);
    if (d.needs === 'ammo' && acts.length === (d.use?.length ?? 0) && !acts.some((a, i) => a !== d.use![i])) continue;
    for (const a of acts) {
      const n = actValue(b, it, a, auras);
      if (a.do === 'hit') dmg += n * (a.times ?? 1) * (a.all ? 1.5 : 1);
      else if (a.do === 'block') blk += n;
      else if (a.do === 'energy') gain += n;
      else if (a.do === 'heal') extra += n * (it.charges ? 0.25 : 0.5);
      else if (a.do === 'status') dmg += n * (a.status === 'venom' ? 2 : a.status === 'stun' ? 8 : a.status === 'might' ? 5 : 2);
    }
    const lasting = it.charges && d.kind !== 'food' ? Math.min(1, it.charges / 10) : it.charges ? 0.3 : 1;
    if (gain) energy += gain * lasting;
    if (dmg || blk) options.push({ cost, dmg: dmg * lasting, blk: blk * lasting, cap: Math.min(capOf(b, it), 6) });
  }
  // Spend the energy on whatever is worth most at the margin.
  const value = (dm: number, bl: number) => dm + Math.min(bl, threat) * 1.15 + Math.max(0, bl - threat) * 0.1;
  const used = options.map(() => 0);
  let left = energy;
  for (;;) {
    let best = -1, rate = 0;
    options.forEach((o, i) => {
      if (used[i]! >= o.cap || o.cost > left + 1e-9) return;
      const r = (value(damage + o.dmg, block + o.blk) - value(damage, block)) / Math.max(0.25, o.cost);
      if (r > rate) { rate = r; best = i; }
    });
    if (best < 0) break;
    const o = options[best]!;
    used[best]!++; left -= o.cost; damage += o.dmg; block += o.blk;
  }
  return value(damage, block) + extra + maxHpOf(pack) * 0.35 + (hasDamage(b) ? 0 : -100);
}

interface Spot { x: number; y: number; turns: Item['turns']; v: number }
function bestSpot(pack: Pack, it: Item, floor: number): Spot | null {
  let best: Spot | null = null;
  const rest = pack.items.filter((i) => i !== it && i.uid !== it.uid);
  const seen = new Set<string>();
  for (const turns of [0, 1, 2, 3] as const) {
    const key = cellsOf(it.id, turns).map((c) => `${c.x}${c.y}`).join();
    if (seen.has(key)) continue;
    seen.add(key);
    for (let y = 0; y < PACK_H; y++) for (let x = 0; x < PACK_W; x++) {
      const at = { ...it, x, y, turns };
      if (!fits({ cells: pack.cells, items: rest }, at, x, y, turns)) continue;
      // A small pull towards the top-left keeps free space in one piece.
      const v = worth({ cells: pack.cells, items: [...rest, at] }, floor) - (x + y) * 0.01;
      if (!best || v > best.v) best = { x, y, turns, v };
    }
  }
  return best;
}

/** Pack a set of candidates from scratch, best first. Returns the packing and what was left out. */
function packAll(cells: boolean[], cands: Item[], floor: number, order: Item[], allowed: (i: Item, taken: Item[]) => boolean) {
  const pack: Pack = { cells, items: [] };
  const left = order.slice();
  for (const it of left.filter((i) => ITEMS[i.id].kind === 'curse')) {
    const s = bestSpot(pack, it, floor);
    if (s) pack.items.push({ ...it, x: s.x, y: s.y, turns: s.turns });
  }
  for (const it of left) {
    if (ITEMS[it.id].kind === 'curse' || !allowed(it, pack.items)) continue;
    const s = bestSpot(pack, it, floor);
    if (s && s.v > (pack.items.length ? worth(pack, floor) : -1e9) + 0.3) pack.items.push({ ...it, x: s.x, y: s.y, turns: s.turns });
  }
  const curses = cands.filter((i) => ITEMS[i.id].kind === 'curse');
  const complete = curses.every((c) => pack.items.some((i) => i.uid === c.uid));
  return { pack, v: worth(pack, floor) - (complete ? 0 : 30) };
}

/** Re-pack the satchel with everything on offer, keeping to the loot limit. */
function organise(g: Game, extraTries: number) {
  const v = g.view, floor = v.floor;
  const cands = [...v.pack.items, ...v.ground];
  const loot = new Set(v.ground.map((i) => i.uid));
  const limit = v.picks;
  const allowed = (it: Item, taken: Item[]) => !loot.has(it.uid) || limit === Infinity || taken.filter((t) => loot.has(t.uid)).length < limit;
  const now = { pack: { cells: v.pack.cells, items: v.pack.items.map((i) => ({ ...i })) } as Pack, v: worth(v.pack, floor) - (v.ground.some((i) => ITEMS[i.id].kind === 'curse') ? 30 : 0) };
  let best = now;
  const size = (i: Item) => cellsOf(i.id, 0).length;
  const solo = new Map(cands.map((i) => [i.uid, (bestSpot({ cells: v.pack.cells, items: [] }, i, floor)?.v ?? -99) / Math.sqrt(size(i))]));
  const orders: Item[][] = [
    cands.slice().sort((a, b) => solo.get(b.uid)! - solo.get(a.uid)!),
    [...v.pack.items, ...v.ground],
  ];
  for (let i = 0; i < extraTries; i++) orders.push(cands.map((c) => [solo.get(c.uid)! * (0.5 + roll()), c] as const).sort((a, b) => b[0] - a[0]).map((p) => p[1]));
  for (const order of orders) {
    const r = packAll(v.pack.cells, cands, floor, order, allowed);
    if (r.v > best.v + 0.5) best = r;
  }
  // Then nudge: move one thing at a time, or slip one more in.
  for (let pass = 0; pass < 2; pass++) {
    for (const c of cands) {
      const inside = best.pack.items.find((i) => i.uid === c.uid);
      if (!inside && !allowed(c, best.pack.items)) continue;
      const s = bestSpot(best.pack, inside ?? c, floor);
      if (!s || s.v <= best.v + 0.3) continue;
      const items = [...best.pack.items.filter((i) => i.uid !== c.uid), { ...(inside ?? c), x: s.x, y: s.y, turns: s.turns }];
      best = { pack: { cells: v.pack.cells, items }, v: s.v };
    }
  }
  if (best === now) return;
  for (const it of v.pack.items.slice()) g.lift(it.uid);
  // Loot goes last so the pick count is never exceeded.
  for (const it of best.pack.items) if (!g.place(it.uid, it.x, it.y, it.turns)) throw new Error(`bot could not place ${it.id}`);
}

// ---------- Fighting ----------
function incoming(g: Game): number {
  let n = 0;
  for (const f of g.view.foes) {
    if (f.status.stun) continue;
    for (const a of f.intent.acts) if (a.do === 'attack') n += Math.max(0, a.n + (f.status.might ?? 0) - (f.status.chill ?? 0)) * (a.times ?? 1);
  }
  return n + (g.view.status.venom ?? 0);
}

function fightDecent(g: Game) {
  for (let guard = 0; guard < 40 && g.view.phase === 'battle'; guard++) {
    const v = g.view, b: Board = boardOf(v.pack);
    const need = Math.max(0, incoming(g) - v.block);
    const foes = v.foes.slice().sort((x, y) => x.hp + x.block - (y.hp + y.block));
    let best: { uid: number; foe: number; r: number } | null = null;
    for (const it of v.pack.items) {
      const p = g.preview(it.uid);
      if (!p.usable) continue;
      const acts = useActs(b, it), auras = aurasOn(b, it);
      let score = 0, target = foes[0]!;
      for (const a of acts) {
        const n = actValue(b, it, a, auras);
        if (a.do === 'hit') {
          const each = Math.max(0, n + (v.status.might ?? 0) - (v.status.chill ?? 0));
          const dealt = (f: (typeof foes)[number]) => Math.min(f.hp, Math.max(0, each * (a.times ?? 1) - (a.pierce ? 0 : f.block)));
          if (a.all) for (const f of foes) score += dealt(f) + (dealt(f) >= f.hp ? 8 : 0);
          else {
            target = foes.find((f) => dealt(f) >= f.hp) ?? foes[0]!;
            score += dealt(target) + (dealt(target) >= target.hp ? 8 : 0);
          }
        } else if (a.do === 'block') score += Math.min(n, need) * 1.25 + Math.max(0, n - need) * 0.02;
        else if (a.do === 'heal') score += Math.min(n, v.maxHp - v.hp) * 0.9;
        else if (a.do === 'energy') score += n * 7;
        else if (a.do === 'status') score += a.status === 'venom' ? n * 2 : a.status === 'stun' ? 12 : a.status === 'might' ? n * 6 : a.status === 'chill' ? (need > 0 ? n * 3 : 0.5) : n * 2;
      }
      // Keep food for when it matters.
      if (def(it).kind === 'food' && acts.some((a) => a.do === 'heal') && v.maxHp - v.hp < 7) continue;
      const r = score / Math.max(0.3, p.cost ?? 1);
      if (r > 0.2 && (!best || r > best.r)) best = { uid: it.uid, foe: target.uid, r };
    }
    if (!best) break;
    g.use(best.uid, best.foe);
  }
  g.endTurn();
}

function fightLazy(g: Game) {
  for (let guard = 0; guard < 40 && g.view.phase === 'battle'; guard++) {
    const usable = g.view.pack.items.filter((i) => g.preview(i.uid).usable);
    if (!usable.length) break;
    const foes = g.view.foes;
    g.use(usable[Math.floor(roll() * usable.length)]!.uid, foes[Math.floor(roll() * foes.length)]?.uid);
  }
  g.endTurn();
}

// ---------- The rest of the run ----------
/** The next room: everything optional first, resting when hurt, then the way down. */
function route(g: Game, decent: boolean, visited: Set<string>): number {
  const v = g.view, rooms = v.rooms, open = [...reachable(rooms, v.room)];
  const d = distances(rooms, v.room);
  const hurt = v.hp < v.maxHp * (decent ? 0.6 : 0.5);
  const tag = (r: Room) => `${v.floor}:${r.id}`;
  const want = (r: Room): number => {
    if (r.kind === 'chest' && !r.done) return 100;
    if (r.kind === 'event' && !r.done) return 90;
    if (r.kind === 'rest' && !visited.has(tag(r))) return hurt ? 95 : 1;
    if (r.kind === 'shop' && !visited.has(tag(r))) return v.stamps >= 20 ? 70 : 3;
    if (r.kind === 'fight' && !r.done) return 60;
    if (r.kind === 'elite' && !r.done) return decent && v.hp < v.maxHp * 0.55 ? 2 : 50;
    if (r.kind === 'stairs' || r.kind === 'boss') return 10;
    return -1;
  };
  return open.map((id) => rooms[id]!).filter((r) => want(r) >= 0).sort((a, b) => want(b) - want(a) || d[a.id]! - d[b.id]!)[0]?.id ?? open[0]!;
}

function packLazy(g: Game) {
  const v = g.view;
  const curses = v.ground.filter((i) => ITEMS[i.id].kind === 'curse');
  const others = v.ground.filter((i) => ITEMS[i.id].kind !== 'curse').map((i) => [roll(), i] as const).sort((a, b) => a[0] - b[0]).map((p) => p[1]);
  for (const it of [...curses, ...others]) {
    outer: for (let y = 0; y < PACK_H; y++) for (let x = 0; x < PACK_W; x++) for (const t of [0, 1] as const) if (g.place(it.uid, x, y, t)) break outer;
  }
}

/** Only a loose curse can hold us: drop things until every curse is in. */
function makeRoom(g: Game) {
  const curse = () => g.view.ground.find((i) => ITEMS[i.id].kind === 'curse');
  for (let guard = 0; guard < 40; guard++) {
    const it = curse();
    if (!it) return;
    let placed = false;
    for (let y = 0; y < PACK_H && !placed; y++) for (let x = 0; x < PACK_W && !placed; x++) for (const t of [0, 1] as const) if (!placed) placed = g.place(it.uid, x, y, t);
    if (placed) continue;
    const drop = g.view.pack.items.filter((i) => ITEMS[i.id].kind !== 'curse').pop();
    if (!drop) return;
    g.lift(drop.uid);
  }
}

interface Result { won: boolean; floor: number; turns: { kind: string; n: number; floor: number }[]; items: ItemId[]; hp: number; cells: number; diedTo: string; stuck: boolean; maxUses: number }

function play(seed: number, me: Who): Result {
  dice = seed * 977 + 13;
  const g = createGame({ seed: seed * 7919 + 1 });
  const decent = me === 'decent';
  const visited = new Set<string>(), turns: Result['turns'] = [];
  let kind = '', lastTurn = 0, floorAt = 0, diedTo = '', stuck = false, maxUses = 0, uses = 0;
  let steps = 0;
  for (; steps < 5000; steps++) {
    const v = g.view;
    for (const e of g.drain()) {
      if (e.t === 'turn' && e.who === 'blot') uses = 0;
      if (e.t === 'use') maxUses = Math.max(maxUses, ++uses);
    }
    if (v.phase !== 'battle' && kind) { turns.push({ kind, n: lastTurn, floor: floorAt }); kind = ''; }
    if (v.phase === 'won' || v.phase === 'dead') break;
    if (v.phase === 'battle') {
      kind = v.rooms[v.room]!.kind; floorAt = v.floor;
      diedTo = `${v.floor} ${v.foes.map((f) => f.id).join('+')}`;
      if (decent) fightDecent(g); else fightLazy(g);
      lastTurn = g.view.turn;
    } else if (v.phase === 'map') {
      const to = route(g, decent, visited);
      visited.add(`${v.floor}:${to}`);
      if (!g.move(to)) { stuck = true; if (args[2]) console.log('stuck: move', seed, v.phase, g.drain(), v.ground.map((i) => i.id)); break; }
    } else if (v.phase === 'grow') {
      const open = Array.from({ length: 35 }, (_, i) => i).filter((i) => g.canUnlock(i));
      // Decent grows a compact block; lazy wherever.
      const near = (i: number) => Math.abs((i % 7) - 3) + Math.abs(((i / 7) | 0) - 2) * 1.1;
      g.unlock(decent ? open.sort((a, b) => near(a) - near(b))[0]! : open[Math.floor(roll() * open.length)]!);
      if (g.view.phase !== 'grow' && decent) organise(g, 4);
    } else if (v.phase === 'loot') {
      if (decent) organise(g, 4); else packLazy(g);
      if (!g.leave()) {
        makeRoom(g);
        g.leave();
      }
    } else if (v.phase === 'shop') {
      if (decent) {
        for (let bought = 0; bought < 3; bought++) {
          let best = -1, gain = 3;
          v.shop.forEach((o, i) => {
            if (o.sold || o.price > v.stamps) return;
            const s = bestSpot(v.pack, o.item, v.floor);
            const g2 = s ? s.v - worth(v.pack, v.floor) : 0;
            if (g2 > gain) { gain = g2; best = i; }
          });
          if (best < 0) break;
          g.buy(best);
          organise(g, 3);
        }
      }
      g.leave();
    } else if (v.phase === 'rest') {
      const cursed = v.pack.items.some((i) => ITEMS[i.id].kind === 'curse');
      g.rest(decent && v.hp > v.maxHp * 0.7 ? (cursed ? 'clean' : 'train') : 'tea');
      g.leave();
    } else if (v.phase === 'event') {
      const choices = v.event!.choices;
      if (v.event!.result === undefined) {
        const ok = choices.map((c, i) => [c, i] as const).filter(([c]) => c.enabled && (!decent || !/curse|Lose your humblest packed weapon|Max health -/.test(c.detail) && !(/Lose \d+ health/.test(c.detail) && v.hp < v.maxHp * 0.6)));
        g.choose(decent ? ok[0]?.[1] ?? choices.length - 1 : ok[Math.floor(roll() * ok.length)]![1]);
      }
      if (decent) organise(g, 3); else packLazy(g);
      if (!g.leave()) { makeRoom(g); g.leave(); }
    }
  }
  const v = g.view;
  if (steps >= 5000 && args[2]) console.log('stuck: steps', seed, v.phase, v.turn, v.ground.map((i) => i.id), v.foes.map((f) => [f.id, f.hp, f.status]), v.pack.items.map((i) => i.id));
  return { won: v.phase === 'won', floor: v.floor, turns, items: v.pack.items.map((i) => i.id), hp: v.hp, cells: v.pack.cells.filter(Boolean).length, diedTo, stuck: stuck || steps >= 5000, maxUses };
}

const pct = (n: number, of: number) => `${((100 * n) / Math.max(1, of)).toFixed(1)}%`;
const mean = (a: number[]) => (a.reduce((x, y) => x + y, 0) / Math.max(1, a.length)).toFixed(1);
for (const me of who) {
  const all = Array.from({ length: seeds }, (_, i) => play(i + 1, me));
  const wins = all.filter((r) => r.won);
  console.log(`\n== ${me}: ${seeds} seeds ==`);
  console.log(`wins ${pct(wins.length, seeds)} | reach district 2 ${pct(all.filter((r) => r.floor >= 2).length, seeds)} | district 3 ${pct(all.filter((r) => r.floor >= 4).length, seeds)} | stuck ${all.filter((r) => r.stuck).length}`);
  console.log('ended on floor', [0, 1, 2, 3, 4, 5].map((f) => all.filter((r) => !r.won && r.floor === f).length).join(' '));
  const fights = all.flatMap((r) => r.turns);
  for (const k of ['fight', 'elite', 'boss']) console.log(`  ${k} turns: ${mean(fights.filter((f) => f.kind === k).map((f) => f.n))}  by floor ${[0, 1, 2, 3, 4, 5].map((fl) => mean(fights.filter((f) => f.kind === k && f.floor === fl).map((f) => f.n))).join(' ')}`);
  console.log(`  most uses in one turn ${Math.max(...all.map((r) => r.maxUses))} | cells at end of wins ${mean(wins.map((r) => r.cells))}`);
  const deaths = new Map<string, number>();
  for (const r of all) if (!r.won) deaths.set(r.diedTo, (deaths.get(r.diedTo) ?? 0) + 1);
  console.log('  deadliest', [...deaths].sort((a, b) => b[1] - a[1]).slice(0, 7).map(([k, n]) => `${k} x${n}`).join(', '));
  const share = (key: (id: ItemId) => string) => {
    const m = new Map<string, number>();
    for (const r of wins) for (const k of new Set(r.items.map(key))) m.set(k, (m.get(k) ?? 0) + 1);
    return [...m].sort((a, b) => b[1] - a[1]).slice(0, 8).map(([k, n]) => `${k} ${pct(n, wins.length)}`).join(', ');
  };
  if (wins.length) {
    console.log('  in wins, items:', share((id) => id));
    console.log('  in wins, weapon kinds:', share((id) => (WEAPONS.includes(ITEMS[id].kind) ? ITEMS[id].kind : '-')));
  }
}
