/** Assertions for statuses, placement rules, the run's plumbing and saving. See run.mjs. */
import { FOES } from '../data/foes';
import { ITEM_IDS, ITEMS } from '../data/items';
import { boardOf, aurasOn, costOf, capOf, perBonus, spotOk, def, linkedTo, hasDamage } from '../sim/effects';
import { EVENTS } from '../sim/events';
import { createGame } from '../sim/game';
import { distances, makeFloor, reachable } from '../sim/map';
import { outfitOf } from '../sim/outfit';
import { canPackAll, cellsOf, sizeOf } from '../sim/shape';
import { describe } from '../sim/words';
import { PACK_W, type FoeId, type Game, type Item, type ItemId, type Pack } from '../types';

let failed = 0, passed = 0;
const ok = (cond: unknown, name: string, extra: unknown = ''): void => {
  if (cond) passed++; else { failed++; console.log('FAIL', name, extra); }
};

let uid = 100;
const item = (id: ItemId, x: number, y: number, turns: Item['turns'] = 0): Item => ({ uid: uid++, id, x, y, turns, charges: (ITEMS[id] as { charges?: number }).charges });
const allCells = () => Array.from({ length: 35 }, () => true);
const pack = (...items: Item[]): Pack => ({ cells: allCells(), items });

/** A game rewritten through its save: the given pack, and one fight against the given foes. */
function rig(items: Item[], foes: FoeId[] = ['snow-louse'], change: (s: any) => void = () => {}): Game {
  const s = JSON.parse(createGame({ seed: 5 }).save());
  s.pack = { cells: allCells(), items };
  s.phase = 'battle'; s.turn = 1; s.energy = 3; s.uid = 1000;
  s.room = s.rooms.findIndex((r: any) => r.kind === 'fight');
  s.foes = foes.map((id, i) => ({ uid: 900 + i, id, hp: 60, maxHp: 60, block: 0, status: {}, intent: (FOES[id].moves as any)[0], move: 0, steady: false }));
  change(s);
  return createGame({ saved: JSON.stringify(s) });
}
const foe = (g: Game, i = 0) => g.view.foes[i]!;

// ---------- shapes ----------
ok(sizeOf('letter-knife', 0).h === 2 && sizeOf('letter-knife', 1).w === 2, 'rotation swaps size');
for (const id of ITEM_IDS) for (let t = 0; t < 4; t++) {
  const c = cellsOf(id, t);
  ok(c.length === cellsOf(id, 0).length && Math.min(...c.map((p) => p.x)) === 0 && Math.min(...c.map((p) => p.y)) === 0, 'normalised', id);
}
ok(cellsOf('jaw-cleaver', 1).map((c) => `${c.x}${c.y}`).join() === '00,10,11', 'clockwise turn', cellsOf('jaw-cleaver', 1));
ok(canPackAll(allCells(), ['cupboard-door', 'long-signal', 'wet-mailbag']), 'packable');
ok(!canPackAll(Array.from({ length: 35 }, (_, i) => i < 3), ['wet-mailbag']), 'unpackable');

// ---------- placement effects ----------
{
  const knife = item('letter-knife', 2, 1), mitts = item('wool-mitts', 3, 1);
  let b = boardOf(pack(knife, mitts));
  ok(aurasOn(b, knife).hit === 2, 'adjacent aura');
  ok(linkedTo(b, knife).includes(mitts.uid) && linkedTo(b, mitts).includes(knife.uid), 'linked');
  const last = item('last-word', 0, 0), k2 = item('letter-knife', 0, 3);
  b = boardOf(pack(last, k2));
  ok(perBonus(b, last, def(last).use![0]!.per) === 4, 'per column');
  const pipe = item('long-signal', 1, 4);
  b = boardOf(pack(pipe, item('coat-button', 1, 2)));
  ok(perBonus(b, pipe, (def(pipe).use![0] as any).per) === 15, 'above counts empty cells in its columns', perBonus(b, pipe, (def(pipe).use![0] as any).per));
  const cap = item('postcap', 3, 0), low = item('postcap', 3, 2);
  b = boardOf(pack(cap, low));
  ok(spotOk(b, cap, 'top') && !spotOk(b, low, 'top') && spotOk(b, low, 'alone'), 'top and alone');
  b = boardOf({ cells: Array.from({ length: 35 }, (_, i) => { const x = i % PACK_W, y = (i / 7) | 0; return x >= 2 && x <= 4 && y >= 1 && y <= 3; }), items: [item('postcap', 2, 3)] });
  ok(spotOk(b, b.pack.items[0]!, 'side') && spotOk(b, b.pack.items[0]!, 'bottom'), 'spots follow unlocked cells');
  const hammer = item('stamp-hammer', 0, 0), s1 = item('sorters-hands', 2, 0), s2 = item('sorters-hands', 0, 1);
  b = boardOf(pack(hammer, s1, s2));
  ok(costOf(b, hammer) === 0 && capOf(b, hammer) === 1, 'cost floors at 0 and free is once a turn');
  ok(!hasDamage(boardOf(pack(item('coat-button', 0, 0)))) && hasDamage(boardOf(pack(knife))), 'hasDamage');
}

// ---------- outfit ----------
{
  const o = outfitOf(pack(item('postcap', 0, 0), item('storm-vane', 1, 0), item('letter-knife', 2, 0), item('last-word', 3, 0), item('milk-tooth', 4, 0)));
  ok(o.helm === 'storm-vane' && o.weapon === 'last-word' && o.slung[0] === 'letter-knife' && o.trinkets[0] === 'milk-tooth', 'outfit by rarity', o);
  ok(outfitOf(pack(item('letter-knife', 0, 0), item('last-word', 1, 0)), 'letter-knife').weapon === 'letter-knife', 'last used weapon held');
  const a = item('postcap', 4, 0), b = item('acorn-cup', 0, 0);
  ok(outfitOf(pack(a, b)).helm === 'acorn-cup', 'ties to top-left');
}

// ---------- fighting and statuses ----------
{
  const g = rig([item('letter-knife', 2, 1), item('coat-button', 3, 1)]);
  const [knife, button] = g.view.pack.items;
  ok(g.use(knife!.uid) && foe(g).hp === 53 && g.view.energy === 2, 'hit');
  ok(g.use(button!.uid) && g.view.block === 6, 'block');
  const hp = g.view.hp;
  g.endTurn();
  ok(g.view.hp === hp && g.view.block === 0 && g.view.energy === 3 && g.view.turn === 2, 'block soaks, goes at your turn');
  ok(g.drain().some((e) => e.t === 'foe-move'), 'events');
}
{
  const g = rig([item('letter-knife', 2, 1)], ['snow-louse'], (s) => { s.status = { venom: 3, mend: 2, might: 2, chill: 1 }; s.wound = 10; s.block = 5; s.foes[0].intent = { name: 'x', acts: [] }; });
  g.use(g.view.pack.items[0]!.uid);
  ok(foe(g).hp === 52, 'might adds, chill takes away', foe(g).hp);
  g.endTurn();
  ok(g.view.status.venom === 2 && g.view.status.mend === 1 && !g.view.status.chill && g.view.hp === 40 - 10 - 3 + 2, 'venom ignores block, mend heals, chill fades', [g.view.hp, g.view.status]);
}
{
  const g = rig([item('letter-knife', 2, 1)], ['snow-louse'], (s) => { s.status = { thorns: 3 }; s.foes[0].status = { venom: 4, stun: 1 }; });
  g.endTurn();
  ok(foe(g).hp === 56 && foe(g).status.venom === 3 && !foe(g).status.stun && g.view.hp === 40, 'foe venom and stun', [foe(g).hp, foe(g).status]);
  g.endTurn();
  ok(g.view.hp <= 40, 'runs on');
}
{
  const g = rig([item('letter-knife', 2, 1)], ['snow-louse'], (s) => { s.status = { thorns: 3 }; s.foes[0].intent = { name: 'x', acts: [{ do: 'attack', n: 2, times: 2 }] }; });
  g.endTurn();
  ok(foe(g).hp === 54 && g.view.hp === 36, 'thorns per hit taken', foe(g).hp);
}
{
  const g = rig([item('pocket-anvil', 0, 0)], ['furnace-matron'], (s) => { s.foes[0].hp = s.foes[0].maxHp = 500; });
  const a = g.view.pack.items[0]!.uid;
  g.use(a);
  ok(foe(g).status.stun === 1, 'stun applied');
  g.endTurn();
  g.use(a);
  ok(!foe(g).status.stun, 'no back-to-back stun', foe(g).status);
}
{
  const bow = item('coat-hanger-bow', 0, 0), arrows = item('frost-arrows', 1, 0);
  const g = rig([bow, arrows]);
  g.use(bow.uid);
  ok(foe(g).hp === 52 && foe(g).status.chill === 2 && g.view.pack.items[1]!.charges === 9, 'bow spends ammo and adds its acts', foe(g));
  const g2 = rig([item('coat-hanger-bow', 0, 0)]);
  ok(!g2.use(g2.view.pack.items[0]!.uid) && g2.drain().some((e) => e.t === 'refused'), 'bow without ammo refused');
}
{
  const bun = item('currant-bun', 0, 0);
  const g = rig([bun, item('letter-knife', 2, 0)], ['snow-louse'], (s) => { s.wound = 20; });
  g.use(bun.uid); g.use(bun.uid);
  ok(g.view.pack.items.length === 1 && g.view.hp === 36 && g.drain().some((e) => e.t === 'spent'), 'charges spend the item');
}
{
  const g = rig([item('coat-button', 0, 0)]);
  const hp = foe(g).hp;
  g.endTurn();
  ok(foe(g).hp === hp - 4, 'flail with no weapon');
}
{
  const g = rig([item('stamp-hammer', 0, 0)], ['snow-louse'], (s) => { s.foes[0].hp = 5; });
  g.use(g.view.pack.items[0]!.uid);
  ok(g.view.phase === 'loot' && g.view.ground.length === 3 && g.view.picks === 2 && g.view.stats.fights === 1, 'win gives loot');
  const places = () => {
    let n = 0;
    for (const it of g.view.ground.slice()) for (let y = 0; y < 5; y++) for (let x = 0; x < 7; x++) if (g.view.ground.includes(it) && g.place(it.uid, x, y, 0)) n++;
    return n;
  };
  ok(places() === 2 && g.view.picks === 0, 'only two picks', g.view.picks);
  const taken = g.view.pack.items[g.view.pack.items.length - 1]!;
  g.lift(taken.uid);
  ok(g.view.picks === 1, 'lifting returns the pick');
  g.lift(g.view.pack.items[0]!.uid);
  ok(g.view.picks === 1, 'own items do not count');
  ok(g.leave() && g.view.ground.length === 0, 'leaving drops the ground');
}
{
  const g = rig([item('stamp-hammer', 0, 0)], ['pigeonhole-widow'], (s) => { s.foes[0].intent = { name: 'x', acts: [{ do: 'curse', item: 'lump-of-soot' }] }; });
  g.endTurn();
  ok(g.view.pack.items.some((i) => i.id === 'lump-of-soot'), 'curse packs itself');
  const g2 = rig([item('stamp-hammer', 0, 0)], ['snow-louse'], (s) => { s.foes[0].hp = 1; });
  g2.use(g2.view.pack.items[0]!.uid);
  const s = JSON.parse(g2.save());
  s.ground.push(item('lump-of-soot', 0, 0));
  const g3 = createGame({ saved: JSON.stringify(s) });
  ok(!g3.leave() && g3.drain().some((e) => e.t === 'refused'), 'loose curse blocks leaving');
  const curse = g3.view.ground.find((i) => i.id === 'lump-of-soot')!;
  ok(g3.place(curse.uid, 5, 4, 0) && g3.leave(), 'packed curse lets you go');
  s.pack.cells = s.pack.cells.map((_: boolean, i: number) => i < 2 || i === 7 || i === 8);
  s.pack.items = [item('pot-lid', 0, 0)];
  s.ground = [item('wet-mailbag', 0, 0)];
  s.wound = 0;
  const g4 = createGame({ saved: JSON.stringify(s) });
  ok(g4.leave() && g4.view.hp === g4.view.maxHp - 6, 'a full satchel pays the toll instead');
  s.ground = [item('wet-mailbag', 0, 0), item('wet-mailbag', 0, 0)];
  const g5 = createGame({ saved: JSON.stringify(s) });
  ok(g5.leave(), 'two that cannot fit');
  s.pack.items = [item('coat-button', 0, 0)];
  s.ground = [item('dead-chain', 0, 0)];
  const g6 = createGame({ saved: JSON.stringify(s) });
  ok(!g6.leave(), 'refused while there is room');
}
{
  // Growing: cells must touch the pack.
  const g = rig([item('stamp-hammer', 0, 0)], ['snow-louse'], (s) => { s.foes[0].hp = 1; s.xp = 6; s.pack.cells = s.pack.cells.map((_: boolean, i: number) => i < 2 || i === 7 || i === 8); });
  g.use(g.view.pack.items[0]!.uid);
  ok(g.view.level === 2 && g.view.maxHp === 43 && g.leave() && g.view.phase === 'grow' && g.view.growCells >= 3, 'level up grows');
  ok(!g.canUnlock(34) && !g.canUnlock(0) && g.canUnlock(2) && g.canUnlock(14), 'cells must touch');
  for (let c = 0; c < 35 && g.view.phase === 'grow'; c++) g.unlock(c);
  ok(g.view.phase === 'map', 'back to the map');
}
{
  const g = rig([item('stamp-hammer', 0, 0)], ['the-return-address'], (s) => { s.floor = 5; s.foes[0].hp = 1; s.rooms[s.room].kind = 'boss'; });
  g.use(g.view.pack.items[0]!.uid);
  ok(g.view.phase === 'won', 'final boss wins');
  const g2 = rig([item('stamp-hammer', 0, 0)], ['plough-beetle'], (s) => { s.floor = 1; s.wound = 30; s.foes[0].hp = 1; s.rooms[s.room].kind = 'boss'; });
  g2.use(g2.view.pack.items[0]!.uid);
  ok(g2.view.hp > 25, 'boss heals');
  g2.leave();
  for (let c = 0; c < 35 && g2.view.phase === 'grow'; c++) g2.unlock(c);
  ok(g2.view.floor === 2 && g2.view.district === 1 && g2.view.phase === 'map', 'next district', g2.view.floor);
  const g3 = rig([item('coat-button', 0, 0)], ['snow-louse'], (s) => { s.wound = 39; s.foes[0].intent = { name: 'x', acts: [{ do: 'attack', n: 9 }] }; });
  g3.endTurn();
  ok(g3.view.phase === 'dead' && g3.view.hp === 0, 'death');
}

// ---------- events ----------
EVENTS.forEach((e, i) => e.choices.forEach((_, c) => {
  const g = rig([item('letter-knife', 0, 0), item('milk-tooth', 1, 0), item('lump-of-soot', 3, 0)], [], (s) => { s.phase = 'event'; s.event = { index: i }; s.stamps = 50; s.foes = []; });
  ok(g.choose(c) && !!g.view.event?.result && g.leave(), `event ${e.title} choice ${c}`);
}));
ok(EVENTS.length === 10, 'ten events');

// ---------- words ----------
for (const id of ITEM_IDS) ok(describe(id).length && describe(id).every((l) => !/undefined|NaN/.test(l)), 'words', id);

// ---------- maps ----------
for (let seed = 0; seed < 300; seed++) {
  for (let floor = 0; floor < 6; floor++) {
    const rooms = makeFloor({ rng: seed * 7 + floor }, floor);
    const start = rooms.find((r) => r.kind === 'start')!;
    const n = (k: string) => rooms.filter((r) => r.kind === k).length;
    ok(distances(rooms, start.id).every((d) => d < 99), 'connected', [seed, floor]);
    ok(rooms.length >= 9 && rooms.length <= 11 && n('fight') === 4 && n('elite') === (floor ? 1 : 0) && n('chest') >= 1 && n('chest') <= 2 && n('shop') === 1 && n('rest') === 1 && n('event') === 1 && n(floor % 2 ? 'boss' : 'stairs') === 1, 'rooms', [seed, floor, rooms.length]);
    ok(rooms.every((r) => r.x >= 0 && r.x < 5 && r.y >= 0 && r.y < 4 && r.links.every((l) => Math.abs(rooms[l]!.x - r.x) + Math.abs(rooms[l]!.y - r.y) === 1)), 'orthogonal');
    if (floor === 0) {
      ok(start.links.length === 1 && rooms[start.links[0]!]!.kind === 'fight' && rooms[start.links[0]!]!.links.some((l) => rooms[l]!.kind === 'chest'), 'opening', seed);
      ok(reachable(rooms, start.id).size === 1, 'one way in');
    }
  }
}

// ---------- saving ----------
{
  const g = createGame({ seed: 77 });
  g.move(g.view.rooms[g.view.room]!.links[0]!);
  const text = g.save(), h = createGame({ saved: text });
  ok(h.save() === text && h.view.phase === 'battle', 'round trip mid-fight');
  for (const x of [g, h]) { x.use(x.view.pack.items.find((i) => i.id === 'letter-knife')!.uid); x.endTurn(); }
  ok(g.save() === h.save(), 'same future');
  for (const bad of ['', 'nonsense', '{}', 'null', '[1]', text.slice(0, 200), text.replace('"letter-knife"', '"nope"'), text.replace('"pack"', '"pak"')]) {
    const f = createGame({ seed: 3, saved: bad });
    ok(f.view.phase === 'map' && f.view.pack.items.length === 3 && f.view.hp === 40, 'corrupt save starts fresh', bad.slice(0, 30));
  }
}

console.log(`${passed} passed, ${failed} failed`);
const proc = (globalThis as unknown as { process: { exitCode?: number } }).process;
if (failed) proc.exitCode = 1;
