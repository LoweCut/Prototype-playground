/**
 * One pinned goal at a time. A goal counts as done whenever its test is true, however you got there, so nothing breaks
 * when things are done out of order: the pin simply skips to the first one that isn't.
 */
import type { BossId, ItemId, ThingKind } from '../ids';
import type { Goal, State, Vec } from '../types';
import { WORLD } from '../data/tune';
import { count, PARTS } from './bag';

interface Aim {
  id: string; title: string; hint: string; need: number;
  have: (s: State) => number;
  at?: (s: State) => Vec | null;
  /** Only worth pinning while this holds. */ when?: (s: State) => boolean;
}
const has = (id: ItemId) => (s: State): number => (s.bag.seen.has(id) ? 1 : 0);
/** Counts what you hold until you've made what it's for. */
const gather = (id: ItemId, need: number, until: ItemId) => (s: State): number => (s.bag.seen.has(until) ? need : count(s, id));
const beaten = (b: BossId) => (s: State): number => (s.beaten.includes(b) ? 1 : 0);
/** Peaches raise maxHealth itself, so what isn't from gear is what they've added. */
const peaches = (s: State): number => (s.hero.maxHealth - s.hero.stats.maxHealth > 100 ? 1 : 0);
const reached = (y: number) => (s: State): number => (s.hero.y < y ? 1 : 0);
const mark = (...names: string[]) => (s: State): Vec | null => { for (const n of names) { const m = s.world.marks[n]; if (m) return m; } return null; };
const home = (s: State): Vec => s.world.marks.shrine ?? s.world.spawn;
const down = (y: number) => (s: State): Vec | null => (s.hero.y > y ? { x: s.hero.x, y: y - 2 } : null);
const nearest = (kind: ThingKind, ok: (t: { loot?: unknown; power?: unknown; x: number; y: number }) => boolean = () => true) => (s: State): Vec | null => {
  let best: Vec | null = null, d = Infinity;
  for (const t of s.world.things.values()) if (t.kind === kind && ok(t)) { const e = Math.hypot(t.x - s.hero.x, t.y - s.hero.y); if (e < d) { d = e; best = { x: t.x + t.w / 2, y: t.y + t.h / 2 }; } }
  return best;
};
const frog = (s: State): Vec | null => {
  for (const d of s.drops) if (d.stack?.id === 'rainkeeper.head') return d;
  let best: Vec | null = null, r = 40;
  for (const f of s.foes) if (f.kind === 'frog' && Math.abs(f.x - s.hero.x) < r) { r = Math.abs(f.x - s.hero.x); best = f; }
  return best;
};

export const GOALS: Aim[] = [
  { id: 'dig', title: 'Break something', hint: 'Take the pick from your belt and dig the ground, or the hill. Everything comes apart.', need: 6, have: s => s.tally.dug },
  { id: 'frog', title: "Take the frog's hat", hint: 'One of the lamp frogs near the shrine is wearing it. Hold strike.', need: 1, have: has('rainkeeper.head'), at: frog },
  { id: 'wood', title: 'Fell trees for wood', hint: 'Dig at the foot of a tree. Bamboo works too, for other things.', need: 12, have: gather('wood', 12, 'workbench'), at: nearest('tree') },
  { id: 'bench', title: 'Make a workbench', hint: 'Open your bag, make it from 8 wood, then put it down near the shrine.', need: 1, have: s => (s.bag.seen.has('workbench') && count(s, 'workbench') === 0 ? 1 : 0) },
  { id: 'cave', title: 'Go into the cave', hint: "There's a mouth in the hill near home. Leave torches behind you.", need: 1, have: s => (s.biome === 'roots' || s.bag.seen.has('bronzeore') || s.beaten.length ? 1 : 0), at: mark('cave', 'cavemouth', 'mouth') },
  { id: 'chest', title: 'Open a chest', hint: "The nearest is just inside the cave. You'll want what's in it.", need: 1, have: s => s.tally.chests, at: nearest('chest', t => !t.loot) },
  { id: 'ore', title: 'Dig bronze ore', hint: 'Orange specks in the rock, not far down.', need: 10, have: gather('bronzeore', 10, 'bronzebar') },
  { id: 'kiln', title: 'Smelt a bronze bar', hint: 'Make a kiln at the bench: 20 stone, 4 wood. Stand by it. Two ore make a bar.', need: 1, have: has('bronzebar') },
  { id: 'pedlar', title: 'See the night out', hint: 'They come after dark. If the hut is still standing at dawn, someone will want it.', need: 1, have: s => (s.npcs.some(n => n.id === 'pedlar') ? 1 : 0), at: home, when: s => s.night && s.day <= 1 },
  { id: 'pick1', title: 'Make a bronze pick', hint: 'An anvil takes 5 bars, at the bench. The pick takes 6 more, and wood.', need: 1, have: has('pick1') },
  { id: 'wear', title: 'Wear three pieces', hint: 'Head, body, legs. Two that match do something. Three do more.', need: 3, have: s => PARTS.filter(p => s.bag.armour[p]).length },
  { id: 'peach', title: 'Eat a peach of long life', hint: 'They grow on stones, deep in the Roots. Each is 20 health for good.', need: 1, have: peaches, at: nearest('peach') },
  { id: 'bell', title: 'Cast a cracked bell', hint: 'At an anvil: 4 bronze bars, 2 crow feathers, 3 oil.', need: 1, have: s => has('crackedbell')(s) || beaten('cinderpaw')(s) },
  { id: 'cinderpaw', title: 'Wake Abbot Cinderpaw', hint: 'Use the bell at the shrine. If he wins, you get the bell back.', need: 1, have: beaten('cinderpaw'), at: s => mark('cinderpaw')(s) ?? home(s) },
  { id: 'room2', title: 'Build a second room', hint: 'Walls, back wall, door, light, table and chair. A smith is looking for one.', need: 1, have: s => (s.npcs.some(n => n.id === 'smith') ? 1 : 0), at: home, when: s => s.bag.seen.has('bronzebar') && s.hero.y > WORLD.surface - 20 },
  { id: 'loess', title: 'Go down to the Loess Court', hint: 'Dig until the ground turns yellow. Bring torches and persimmons.', need: 1, have: s => reached(WORLD.loess)(s) || has('sunbar')(s), at: down(WORLD.loess) },
  { id: 'pick2', title: 'Make a sun-iron pick', hint: '6 sun-iron bars and 3 hide, at an anvil. The ore glitters in the yellow rock.', need: 1, have: has('pick2') },
  { id: 'altar', title: 'Find an old altar', hint: "Something of yours was left on it. It's a power.", need: 1, have: s => s.hero.known.length, at: nearest('altar', t => !!t.power) },
  { id: 'summons', title: 'Write a court summons', hint: 'At the bench: 4 spirit paper, 4 sun-iron bars, 3 bones.', need: 1, have: s => has('courtsummons')(s) || beaten('magistrate')(s) },
  { id: 'magistrate', title: 'Beat the Dune Magistrate', hint: "Read the summons in the Loess Court, where there's room to move.", need: 1, have: beaten('magistrate'), at: s => mark('magistrate')(s) ?? down(WORLD.loess)(s) },
  { id: 'silk', title: 'Go down to the Silk Hollow', hint: "Under the court. It's very dark, and things live on the ceiling.", need: 1, have: s => reached(WORLD.silk)(s) || has('jadebar')(s), at: down(WORLD.silk) },
  { id: 'pick3', title: 'Make a jade pick', hint: '6 jade bars and 4 bones, at an anvil. The sun-iron pick digs jade.', need: 1, have: has('pick3') },
  { id: 'bridal', title: 'Make a bridal lantern', hint: 'At a loom: 8 silk, 3 spirit paper, 3 jade bars.', need: 1, have: s => has('bridallantern')(s) || beaten('loom')(s) },
  { id: 'loom', title: 'Beat Madam Ninefold Loom', hint: 'Light the lantern in the Silk Hollow. Dodge as the threads go tight.', need: 1, have: beaten('loom'), at: s => mark('loom')(s) ?? down(WORLD.silk)(s) },
  { id: 'kilnheart', title: 'Go down to the Kiln Heart', hint: 'The jade pick gets through basalt. Mind the lava.', need: 1, have: s => reached(WORLD.kiln)(s) || has('emberbar')(s), at: down(WORLD.kiln) },
  { id: 'pick4', title: 'Make an ember pick', hint: '6 ember bars and 5 silk, at an anvil.', need: 1, have: has('pick4') },
  { id: 'coldember', title: 'Put out an ember', hint: 'At an anvil: 4 ember bars, 4 silk, 4 bones.', need: 1, have: s => has('coldember')(s) || beaten('oldkiln')(s) },
  { id: 'oldkiln', title: 'Beat Old Kiln', hint: 'Drop the cold ember in the Kiln Heart. Heavies crack his skin.', need: 1, have: beaten('oldkiln'), at: s => mark('oldkiln')(s) ?? down(WORLD.kiln)(s) },
  { id: 'free', title: 'Stay as long as you like', hint: "The way out is open. There's a pin you haven't made, if you still have that laundry pole.", need: 1, have: () => 0 },
];
/** Seconds to the next look. Four times a second is plenty. */
const clocks = new WeakMap<State, number>();

export function stepGoals(s: State, dt: number): void {
  const wait = (clocks.get(s) ?? 0) - dt;
  if (wait > 0) { clocks.set(s, wait); return; }
  clocks.set(s, 0.25);
  let next: Aim | null = null;
  for (const g of GOALS) {
    if (s.goalsDone.includes(g.id)) continue;
    if (g.have(s) >= g.need) {
      s.goalsDone.push(g.id);
      // Only the pinned one gets a fanfare. The others were done in passing.
      if (s.goal?.id === g.id) s.events.push({ type: 'goal', id: g.id, title: g.title, done: true });
    } else if (!next && (!g.when || g.when(s))) next = g;
  }
  if (!next) { s.goal = null; return; }
  const at = next.at?.(s) ?? null, have = Math.min(next.need, next.have(s));
  if (s.goal?.id !== next.id) {
    s.goal = { id: next.id, title: next.title, hint: next.hint, have, need: next.need, at: at && { x: at.x, y: at.y } } satisfies Goal;
    s.events.push({ type: 'goal', id: next.id, title: next.title, done: false });
  } else { s.goal.have = have; s.goal.at = at && { x: at.x, y: at.y }; }
}
