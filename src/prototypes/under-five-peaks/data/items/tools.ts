/** Picks, gourds and curios. */
import type { CurioId, GourdId, PickId } from '../../ids';
import type { Rarity, Stats } from '../../types';
import { item, table } from './make';

const pick = (tier: number, name: string, value: number, text: string, lore: string) => item(`pick${tier}` as PickId, 'pick', name, tier as Rarity, value, text, { tier, lore });
export const PICKS = table([
  pick(0, 'River Stone', 3, 'Hold it and strike to dig. Earth, stone and bronze.', 'A stone you woke up holding. It has an edge if you look for it.'),
  pick(1, 'Bronze Pick', 30, 'Digs sandstone, sun ore and old masonry.', 'Cast in the kiln out back. The first thing it broke was the mould.'),
  pick(2, 'Sun-iron Pick', 80, 'Digs jade and basalt.', 'It stays warm all night. Miners slept beside it and woke up in different places.'),
  pick(3, 'Jade Pick', 160, 'Digs ember.', 'Too fine for the work. It was meant to be buried with someone, and in a way it is.'),
  pick(4, 'Ember Pick', 300, 'Digs nearly anything, fast.', "The rock doesn't break so much as agree. Do not lean it against a door."),
]);

const gourd = (tier: number, name: string, sips: number, heal: number, value: number, lore: string) => item(`gourd${tier}` as GourdId, 'gourd', name, tier as Rarity, value, `${sips} sips. Each heals ${heal}.`, { sips, heal, lore });
export const GOURDS = table([
  gourd(0, 'Old Gourd', 3, 40, 3, 'Whatever is in it was in it when you found it. It tastes of a cupboard.'),
  gourd(1, 'Bronze-bound Gourd', 4, 60, 40, 'A band of bronze round the crack. It holds one more sip and one more regret.'),
  gourd(2, 'Sun-cured Gourd', 5, 85, 100, 'Left on a roof for a whole dry year. The roof is gone. The gourd is excellent.'),
  gourd(3, 'Bottomless Gourd', 6, 120, 220, 'It has a bottom. Someone climbed in to check, and he sends word now and then.'),
]);

const curio = (id: CurioId, name: string, rarity: Rarity, text: string, lore: string, stats?: Partial<Stats>) => item(id, 'curio', name, rarity, 30 + rarity * 25, text, { lore, stats });
export const CURIOS = table([
  curio('cloudpuff', 'Cloud in a Jar', 1, 'Jump once more in the air.', "Somebody's ride, once. It has got smaller. It still comes when it's stepped on."),
  curio('catseye', "Cat's Eye", 1, 'See further in the dark.', 'Glass, says the pedlar. It follows the mouse all the same.'),
  curio('windbell', 'Wind Bell', 2, 'Points to foes off screen. Stamina comes back 40% faster.', 'It hung where there was never any wind. It rang the night before they left.'),
  curio('sandvial', 'Vial of Soft Sand', 1, "Falling doesn't hurt.", 'One spoonful from a dune that nobody ever climbed down. They arrived.'),
  curio('tigersinew', 'Tiger Sinew', 2, 'Light strikes come 20% faster.', 'It twitches at dawn. The tiger lived a long life, all of it near this.'),
  curio('snuffbottle', 'Snuff Bottle', 2, 'Ore glints through the rock.', 'One pinch and you can smell bronze. Two, and you can smell what it cost.'),
  curio('ratpaw', "Rat's Paw", 1, 'Dig 25% faster.', 'Lucky, but only for digging. The rat has three more and would like a word.', { dig: 0.25 }),
  curio('lodestone', 'Lodestone', 2, 'Drops fly to you from much further off.', "It wants everything. It was a tax office's paperweight."),
  curio('burrsole', 'Burr Soles', 2, 'Cling to walls and climb them.', 'Ten thousand burrs, picked off one dog. The dog was glad of the help.'),
  curio('oldbeads', 'Old Beads', 2, 'Build focus 40% faster.', 'A hundred and seven of them. He knew which one was missing, and it kept him busy.', { focus: 0.4 }),
  curio('thornseed', 'Thorn Seed', 1, 'Whoever touches you gets hurt.', "Carry it in a pocket you don't use. It's only a matter of time and water."),
  curio('waxseal', 'Wax Seal', 3, 'Lava and fire hurt far less.', 'It closed a letter to the fire god. He read it through the envelope and was moved.'),
]);
