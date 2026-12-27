/**
 * What can be made, where, and after whom. Half the sets are made and half are only found.
 * Prices: a piece of armour is about 5 bars and some of whoever was in the way; a weapon or pick about 6 bars.
 */
import type { BossId, ItemId, ThingKind } from '../ids';
import type { Recipe } from '../types';

type Need = Partial<Record<ItemId, number>>;
const make = (out: ItemId, need: Need, station: ThingKind | null = null, n = 1, after?: BossId): Recipe =>
  ({ out, n, need: Object.entries(need).map(([id, count]) => ({ id: id as ItemId, n: count! })), station, ...(after && { after }) });

export const RECIPES: Recipe[] = [
  // ---------------------------------------------------------------- by hand
  make('workbench', { wood: 8 }),
  make('torch', { wood: 1, oil: 1 }, null, 4),
  make('planks', { wood: 1 }, null, 3), make('platform', { wood: 1 }, null, 4), make('wall.planks', { wood: 1 }, null, 6),
  make('wall.bamboo', { bamboo: 1 }, null, 4),
  make('wood', { bamboo: 3 }),
  // ---------------------------------------------------------------- workbench
  make('chest', { wood: 8 }, 'workbench'), make('table', { wood: 6 }, 'workbench'), make('chair', { wood: 3 }, 'workbench'), make('door', { wood: 5 }, 'workbench'),
  make('kiln', { stone: 20, wood: 4 }, 'workbench'),
  make('loom', { wood: 10, fibre: 10 }, 'workbench'), make('bed', { wood: 10, fibre: 8 }, 'workbench'),
  make('lantern', { bamboo: 2, fibre: 2, oil: 2 }, 'workbench'),
  make('anvil', { bronzebar: 5 }, 'workbench'),
  make('laundrypole', { wood: 6 }, 'workbench'), make('greennode', { bamboo: 15, fibre: 8, oil: 3 }, 'workbench'),
  make('statue', { stone: 25 }, 'workbench'),
  // ---------------------------------------------------------------- kiln
  make('bronzebar', { bronzeore: 2 }, 'kiln'), make('sunbar', { sunoreraw: 2 }, 'kiln'), make('jadebar', { jaderaw: 2 }, 'kiln'), make('emberbar', { emberraw: 2 }, 'kiln'),
  make('brick', { clay: 1 }, 'kiln', 2), make('rooftile', { clay: 1 }, 'kiln', 2), make('wall.brick', { brick: 1 }, 'workbench', 4),
  // ---------------------------------------------------------------- picks: each boss lets you make the next
  make('pick1', { bronzebar: 6, wood: 4 }, 'anvil'),
  make('pick2', { sunbar: 6, hide: 3 }, 'anvil', 1, 'cinderpaw'),
  make('pick3', { jadebar: 6, bones: 4 }, 'anvil', 1, 'magistrate'),
  make('pick4', { emberbar: 6, silk: 5 }, 'anvil', 1, 'loom'),
  // ---------------------------------------------------------------- tier 1
  make('porter.head', { fibre: 8, hide: 1 }, 'loom'), make('porter.body', { fibre: 10, wood: 8, hide: 3 }, 'loom'), make('porter.legs', { fibre: 8, hide: 2 }, 'loom'),
  make('bellman.head', { bronzebar: 4, feather: 1 }, 'anvil'), make('bellman.body', { bronzebar: 6, hide: 2 }, 'anvil'), make('bellman.legs', { bronzebar: 5, hide: 1 }, 'anvil'),
  make('almsrattle', { bronzebar: 6, wood: 4 }, 'anvil'),
  make('crackedbell', { bronzebar: 4, feather: 2, oil: 3 }, 'anvil'),
  // ---------------------------------------------------------------- tier 2
  make('dunewalker.head', { fibre: 8, sunbar: 3, oil: 2 }, 'loom'), make('dunewalker.body', { fibre: 12, sunbar: 4, hide: 3 }, 'loom'), make('dunewalker.legs', { fibre: 10, sunbar: 3, hide: 3 }, 'loom'),
  make('tombox.head', { sunbar: 4, bones: 6 }, 'anvil'), make('tombox.body', { sunbar: 6, bones: 8 }, 'anvil'), make('tombox.legs', { sunbar: 5, bones: 6 }, 'anvil'),
  make('loesslion.head', { sunbar: 4, hide: 6 }, 'loom'), make('loesslion.body', { sunbar: 5, hide: 7 }, 'loom'), make('loesslion.legs', { sunbar: 4, hide: 5 }, 'loom'),
  make('jawbone', { sunbar: 5, bones: 10 }, 'anvil'), make('crescent', { sunbar: 7, wood: 6 }, 'anvil'),
  make('courtsummons', { paper: 4, sunbar: 4, bones: 3 }, 'workbench'),
  // ---------------------------------------------------------------- tier 3
  make('mantis.head', { jadebar: 4, chitin: 5 }, 'anvil'), make('mantis.body', { jadebar: 6, chitin: 7 }, 'anvil'), make('mantis.legs', { jadebar: 5, chitin: 5 }, 'anvil'),
  make('hundredrung.head', { jadebar: 4, chitin: 4, bones: 4 }, 'anvil'), make('hundredrung.body', { jadebar: 6, chitin: 6, bones: 6 }, 'anvil'), make('hundredrung.legs', { jadebar: 5, chitin: 4, bones: 4 }, 'anvil'),
  make('silkspindle', { jadebar: 6, silk: 12 }, 'loom'), make('centipede', { jadebar: 6, chitin: 10 }, 'anvil'),
  make('bridallantern', { silk: 8, paper: 3, jadebar: 3 }, 'loom'),
  // ---------------------------------------------------------------- tier 4
  make('glazeguard.head', { emberbar: 4, clay: 15 }, 'anvil'), make('glazeguard.body', { emberbar: 6, clay: 25 }, 'anvil'), make('glazeguard.legs', { emberbar: 5, clay: 20, rooftile: 10 }, 'anvil'),
  make('kilnpoker', { emberbar: 7, jadebar: 3 }, 'anvil'), make('dragonspine', { emberbar: 7, bones: 14 }, 'anvil'),
  // it was the laundry pole all along
  make('thepin', { laundrypole: 1, bronzebar: 9, sunbar: 9, jadebar: 9, emberbar: 9 }, 'anvil', 1, 'loom'),
  make('coldember', { emberbar: 4, silk: 4, bones: 4 }, 'anvil', 1, 'loom'),
  // ---------------------------------------------------------------- gourds and brews
  make('still', { bronzebar: 4, clay: 10, wood: 4 }, 'workbench'),
  make('gourd1', { bronzebar: 3, fibre: 6, oil: 3 }, 'workbench'), make('gourd2', { sunbar: 5, hide: 4, persimmon: 3 }, 'still'), make('gourd3', { jadebar: 5, silk: 6, persimmon: 5 }, 'still'),
  make('ironbrew', { persimmon: 1, bronzeore: 2, oil: 1 }, 'still', 2), make('swiftbrew', { persimmon: 1, feather: 2, oil: 1 }, 'still', 2), make('nightbrew', { persimmon: 1, glowcap: 2, oil: 1 }, 'still', 2),
  // ---------------------------------------------------------------- comforts and curios
  make('brazier', { bronzebar: 2, oil: 3 }, 'anvil'), make('bell', { bronzebar: 6 }, 'anvil'), make('banner', { fibre: 6, wood: 2 }, 'loom'),
  make('ratpaw', { hide: 8, bones: 3, bronzebar: 3 }, 'loom'), make('sandvial', { sand: 40, feather: 4, oil: 4 }, 'still'), make('waxseal', { oil: 12, silk: 6, sunbar: 4 }, 'still'),
];
