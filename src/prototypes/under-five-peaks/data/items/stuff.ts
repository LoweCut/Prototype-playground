/** Materials, blocks, walls, furniture and things you use up. */
import { T, W, type BlockItemId, type MaterialId, type ThingItemId, type ThingKind, type TileId, type UseId } from '../../ids';
import type { ItemKind, Rarity } from '../../types';
import { item, table } from './make';

const mat = (id: MaterialId, name: string, rarity: Rarity, value: number, text: string) => item(id, 'material', name, rarity, value, text);
export const MATERIALS = table([
  mat('wood', 'Wood', 0, 1, 'From trees. Most things start here.'),
  mat('fibre', 'Bamboo Fibre', 0, 1, 'From bamboo. For cloth, rope and hats.'),
  mat('oil', 'Lamp Oil', 0, 2, 'Frogs are full of it. For torches.'),
  mat('feather', 'Crow Feather', 0, 3, 'From crows. A bell wants some.'),
  mat('hide', 'Hide', 0, 3, 'From wolves, rats and bats. For straps and boots.'),
  mat('bones', 'Bones', 1, 4, 'From oxen, worms and old graves.'),
  mat('paper', 'Spirit Paper', 1, 5, 'From lantern ghosts and archers. For summonses.'),
  mat('bronzeore', 'Bronze Ore', 0, 2, 'Two make a bar at a kiln.'),
  mat('bronzebar', 'Bronze Bar', 1, 6, 'For the first real tools.'),
  mat('sunoreraw', 'Sun Ore', 1, 4, 'Two make a bar at a kiln.'),
  mat('sunbar', 'Sun-iron Bar', 2, 12, 'Never quite cools down.'),
  mat('silk', 'Silk', 2, 7, 'From spiders, moths, cocoons and webs.'),
  mat('chitin', 'Chitin', 2, 8, 'From mantises and spiders. Shell, politely.'),
  mat('jaderaw', 'Raw Jade', 2, 7, 'Two make a bar at a kiln.'),
  mat('jadebar', 'Jade Bar', 3, 22, 'Cold, and harder than it looks.'),
  mat('emberraw', 'Ember', 3, 11, 'Two make a bar at a kiln. Use tongs.'),
  mat('emberbar', 'Ember Bar', 4, 36, 'Still going.'),
]);

const block = (id: BlockItemId, name: string, tile: TileId, value = 0, text = 'A block. Build with it.') => item(id, 'block', name, 0, value, text, { tile });
const wall = (id: BlockItemId, name: string, w: number) => item(id, 'wall', name, 0, 0, 'A back wall. Rooms need them.', { wall: w });
export const BLOCKS = table([
  block('dirt', 'Earth', T.dirt), block('stone', 'Stone', T.stone, 0, 'A block. Twenty make a kiln.'), block('clay', 'Clay', T.clay, 0, 'A block. Fire it into bricks and tiles.'), block('sand', 'Sand', T.sand),
  block('loess', 'Loess', T.loess), block('snow', 'Snow', T.snow), block('silkstone', 'Silkstone', T.silkstone), block('basalt', 'Basalt', T.basalt), block('temple', 'Old Masonry', T.temple),
  block('ice', 'Ice', T.ice, 0, "A block. Slippery, as you'd think."), block('glowcap', 'Glowcap', T.glowcap, 1, 'A block that glows a little.'),
  block('planks', 'Planks', T.planks), block('bamboo', 'Bamboo Block', T.bamboo), block('brick', 'Brick', T.brick), block('rooftile', 'Roof Tile', T.rooftile, 0, 'A block. For the top.'),
  block('platform', 'Platform', T.platform, 0, 'Stand on it. Press down to drop through.'),
  wall('wall.planks', 'Plank Wall', W.planks), wall('wall.bamboo', 'Bamboo Wall', W.bamboo), wall('wall.brick', 'Brick Wall', W.brick),
]);

const thing = (id: ThingItemId, name: string, value: number, text: string, rarity: Rarity = 0) => item(id, 'thing', name, rarity, value, text, { thing: id as ThingKind, stack: id === 'torch' ? 999 : 99 });
export const THINGS = table([
  thing('torch', 'Torch', 1, 'Light. Leave a trail of them.'), thing('lantern', 'Paper Lantern', 5, 'Hangs from a ceiling. Softer than a torch.'), thing('brazier', 'Brazier', 12, 'A wide, warm light for the floor.'),
  thing('workbench', 'Workbench', 4, 'Stand near it to make more things.'), thing('kiln', 'Kiln', 10, 'Smelts ore, and fires clay.'), thing('anvil', 'Anvil', 25, 'For metal weapons, armour and picks.'),
  thing('loom', 'Loom', 20, 'For cloth, hide and silk.'), thing('still', 'Still', 25, 'For brews and better gourds.'),
  thing('table', 'Table', 4, 'A room needs one.'), thing('chair', 'Chair', 2, 'A room needs one.'), thing('bed', 'Bed', 10, 'Somewhere to have been.'), thing('door', 'Door', 3, 'Keeps out most of the night.'),
  thing('banner', 'Banner', 8, 'Hangs on a wall and says nothing.'), thing('statue', 'Stone Monkey', 3, "It isn't you. It's close."), thing('bell', 'Bell', 15, 'Rings if you hit it.'), thing('chest', 'Chest', 4, "Holds twenty things. Recipes can use what's inside."),
]);

const use = (id: UseId, kind: ItemKind, name: string, rarity: Rarity, value: number, text: string, lore: string, stack = 99) => item(id, kind, name, rarity, value, text, { lore, stack });
export const USES = table([
  use('peach', 'use', 'Peach of Long Life', 3, 40, '20 more health, for good.', 'It ripens once in three thousand years. This one was missed.'),
  use('persimmon', 'use', 'Persimmon', 0, 3, 'Heals 25.', 'Soft, sweet and slightly late.'),
  use('homeincense', 'use', 'Home Incense', 1, 10, 'Takes you back to the shrine. Never burns down.', "One stick, already lit. The smoke knows the way, and you're mostly smoke for a while.", 1),
  use('ironbrew', 'use', 'Iron Brew', 1, 12, '8 more defence for 4 minutes.', "Nails, boiled. She says it's the rust that does you good."),
  use('swiftbrew', 'use', 'Swift Brew', 1, 12, 'Move and strike 20% faster for 4 minutes.', "It was a horse's medicine. The horse is in the next province."),
  use('nightbrew', 'use', 'Night Brew', 1, 12, 'See in the dark for 4 minutes.', 'Bat, mostly. Try not to talk in a high voice.'),
  use('crackedbell', 'summon', 'Cracked Bell', 2, 10, 'Ring it at the shrine to wake Abbot Cinderpaw.', 'It was rung for supper, for prayer and for fire. On the last night it was all three. He still comes when it rings.', 9),
  use('courtsummons', 'summon', 'Court Summons', 3, 20, 'Read it in the Loess Court to call the Dune Magistrate.', 'Your name is already on it. The charge has been left blank, as a courtesy.', 9),
  use('bridallantern', 'summon', 'Bridal Lantern', 3, 30, 'Light it in the Silk Hollow for Madam Ninefold Loom.', 'Red, for a wedding. She has kept eight of them lit and there is one hook left.', 9),
  use('coldember', 'summon', 'Cold Ember', 4, 50, 'Drop it in the Kiln Heart to wake Old Kiln.', 'The only coal in the mountain that ever went out. He has been looking for whoever is responsible.', 9),
]);
