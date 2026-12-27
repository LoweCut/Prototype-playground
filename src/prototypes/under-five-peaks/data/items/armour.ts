/** Forty-two pieces of armour. Defence by set: about 6, 13, 21, 30. The heavy sets give more of it, the light ones other things. */
import type { ArmourId, Part, SetId } from '../../ids';
import type { ItemInfo, Rarity, Stats } from '../../types';
import { item, table } from './make';
import { SETS } from './sets';

type Piece = [name: string, stats: Partial<Stats>, lore: string];
const VALUE = [0, 25, 60, 120, 220];
const PARTS: Part[] = ['head', 'body', 'legs'];
const pct = (v: number) => `${Math.round(v * 100)}%`;

/** "4 defence, 6% faster". Also used for modifiers. */
export function statText(s: Partial<Stats>): string {
  const out: string[] = [];
  const less = (v: number, more: string, fewer: string) => out.push(`${pct(Math.abs(v))} ${v > 0 ? more : fewer}`);
  if (s.defence) out.push(`${s.defence} defence`);
  if (s.maxHealth) out.push(`${s.maxHealth} health`);
  if (s.damage) less(s.damage, 'more damage', 'less damage');
  if (s.crit) less(s.crit, 'more criticals', 'fewer criticals');
  if (s.speed) less(s.speed, 'faster', 'slower');
  if (s.dig) less(s.dig, 'faster digging', 'slower digging');
  if (s.focus) less(s.focus, 'more focus', 'less focus');
  if (s.luck) less(s.luck, 'more luck', 'less luck');
  if (s.regen) out.push(`mends ${s.regen} health a second`);
  return out.join(', ');
}

const wear = (set: SetId, ...pieces: [Piece, Piece, Piece]): ItemInfo[] => pieces.map(([name, stats, lore], i) => {
  const part = PARTS[i]!, tier = SETS[set].tier;
  return item(`${set}.${part}` as ArmourId, 'armour', name, tier as Rarity, VALUE[tier]!, `${statText(stats)}.`, { set, part, stats, lore });
});

export const ARMOUR = table([
  // ---------------------------------------------------------------- tier 1
  ...wear('rainkeeper',
    ["Rainkeeper's Cone", { defence: 1, regen: 0.4 }, 'Wide enough for one and a half people. The half was always left out in it. She has not come to ask for the hat.'],
    ["Rainkeeper's Straw", { defence: 3, regen: 0.4 }, 'Rice straw, tied by someone in a hurry. It keeps out rain, wind and conversation. Something small lives in the left shoulder.'],
    ["Rainkeeper's Sandals", { defence: 1, speed: 0.05 }, 'One pair lasts a season. He walked them round the same field for eleven years. The field is a lake now.']),
  ...wear('porter',
    ["Porter's Knot", { defence: 1, dig: 0.08 }, 'A cloth tied at the side so the load can sit on the other. It smells of tea bricks. Each knot is a debt.'],
    ["Porter's Frame", { defence: 3, maxHealth: 10 }, 'Wicker and rope, rated for one adult pig. He carried a bride over seven passes in it. He was asked to carry her back.'],
    ["Porter's Rolled Trousers", { defence: 2, speed: 0.04 }, 'Rolled to the knee for the river. There were nineteen rivers. After the sixth he stopped unrolling them.']),
  ...wear('bellman',
    ['Bell Helm', { defence: 3 }, 'A small bell, worn the wrong way up. Every blow is noon. He answers questions a little late.'],
    ['Belly Bronze', { defence: 4, damage: 0.03 }, 'Beaten out of a cracked gong and still faintly in tune. The dent was there when he got it. The one inside was not.'],
    ["Bellman's Skirt", { defence: 2 }, 'Flared plates that ring on stairs. The monastery always knew where he was. That was the idea.']),
  ...wear('magpie',
    ["Magpie's Hood", { defence: 1, luck: 0.12 }, 'Beaked, and it looks at coins on its own. A widow sewed it for her daughter. The daughter sold the buttons.'],
    ["Magpie's Capelet", { defence: 2, crit: 0.03 }, 'Three hundred feathers, each from a different bird. None of them were asked. The tail still points at the nearest window.'],
    ["Magpie's Wraps", { defence: 1, speed: 0.06 }, 'Bandages, but nobody is hurt. They are for quiet. The bell on the ankle is for apology.']),
  // ---------------------------------------------------------------- tier 2
  ...wear('dunewalker',
    ["Dunewalker's Goggles", { defence: 3, crit: 0.04 }, 'Bottle glass and a long scarf. The view is mostly brown. He drew his own footprints on the inside, in case.'],
    ["Dunewalker's Poncho", { defence: 5, speed: 0.04 }, 'It covers the shoulder the wind comes from. The other shoulder is a paler man. They got on well enough.'],
    ["Dunewalker's Baggies", { defence: 3, speed: 0.08 }, 'Cut wide so the sand has somewhere to go. He emptied them each night. By spring he had a hill.']),
  ...wear('tombox',
    ['Tomb Ox Skull', { defence: 5, maxHealth: 10 }, 'The horns were measured for the door of the tomb. The door was measured wrong. He has been standing here since.'],
    ['Tomb Ox Ribs', { defence: 7, maxHealth: 10 }, "Someone else's ribs, worn outside your own. It is one more chance than most get. They creak when it's about to rain."],
    ['Tomb Ox Tassets', { defence: 5 }, 'Split down the front for kneeling. The ox never knelt. That was what the grave was about.']),
  ...wear('loesslion',
    ["Loess Lion's Mane", { defence: 4, damage: 0.06 }, 'Two hundred curls, set by hand on festival eve. Two men used to work the lion. The front one kept the head.'],
    ["Loess Lion's Paws", { defence: 6, damage: 0.06 }, 'A fur collar with a paw on each shoulder. They pat you when you do well. They have not patted anyone in years.'],
    ["Loess Lion's Boots", { defence: 4, maxHealth: 10 }, 'Shaggy to the knee and warm in all weathers. They know one dance. It is best not to stand still in them.']),
  ...wear('magistrate',
    ["Magistrate's Hat", { defence: 3, focus: 0.15 }, 'The wings are a yard each, so no one can whisper to him. Doors were widened for it. Prisoners were not consulted.'],
    ["Magistrate's Shame", { defence: 5, focus: 0.1, damage: 0.04 }, 'The badge on the front was unpicked and sewn back on. It is now a slightly different bird. Everyone at court agreed it always had been.'],
    ["Magistrate's Platforms", { defence: 4 }, 'Four fingers of white sole keep the court off the ground. He never touched the earth he sat in judgement on. It is waiting for him.']),
  // ---------------------------------------------------------------- tier 3
  ...wear('mantis',
    ["Regent's Eyes", { defence: 5, crit: 0.08 }, 'They see behind you, and they are polite about it. The mantis ruled for one summer. She ate the minutes of every meeting.'],
    ["Regent's Shell", { defence: 8, damage: 0.06 }, 'Green plates with folded blades at the shoulder. It was made for a slimmer neck. That neck belonged to her husband.'],
    ["Regent's Shins", { defence: 6, speed: 0.08 }, 'They bend the wrong way when no one is watching. The spurs are for standing very still. People mistake it for patience.']),
  ...wear('moth',
    ["Lamp Moth's Plumes", { defence: 4, focus: 0.15 }, 'Two feathered horns that lean towards any light. She followed a lamp down here from the village. It was being carried by a spider.'],
    ["Lamp Moth's Wings", { defence: 7, regen: 0.6 }, 'Soft, grey and always shedding. The dust gets into the soup. The eyes on the back are painted, and they were painted shut.'],
    ["Lamp Moth's Fluff", { defence: 5, speed: 0.1 }, 'Warm leggings that make no sound at all. A child was meant to grow into them. She grew the other way.']),
  ...wear('hundredrung',
    ['Hundred Rung Mask', { defence: 7, crit: 0.05 }, "The jaws are ornamental until they aren't. He climbed out of the well a rung at a time. He counted wrong and kept going."],
    ['Hundred Rung Coat', { defence: 10, maxHealth: 15 }, 'Forty plates and eighty small legs, which are still. Do not tickle it. The tailor lost a thimble in there, and later the finger.'],
    ['Hundred Rung Greaves', { defence: 8, speed: 0.04 }, 'Plated down to the claw. The left boot walks slightly ahead. It knows where the well is.']),
  // ---------------------------------------------------------------- tier 4
  ...wear('paperflags',
    ["Paper General's Crown", { defence: 7, crit: 0.06 }, 'Forty pom-poms on springs, so the back row can see him being angry. The gold is paper. So was the war.'],
    ["Paper General's Flags", { defence: 11, damage: 0.1 }, 'Four flags on the back, one for each army. The armies are painted on the scenery. He has lost to them every night.'],
    ["Paper General's Apron", { defence: 8, speed: 0.08 }, "It kicks out beautifully on a turn. Under it are the trousers of a man who sold noodles. The show closed. He didn't."]),
  ...wear('glazeguard',
    ['Kiln-pot Helm', { defence: 11, maxHealth: 15 }, 'Fired with the lid on. The emperor ordered eight thousand and paid for six. The rest were told to stand guard until he settled up.'],
    ['Drip-glaze Shoulders', { defence: 14, maxHealth: 15 }, 'The glaze ran and set before it reached the ground. Three colours, one of them a mistake. He was proudest of the mistake.'],
    ['Tile Skirt', { defence: 11 }, 'Roof tiles, taken from a roof. The family underneath noticed when it rained. It sheds water perfectly.']),
  ...wear('emberheir',
    ["Ember Heir's Crown", { defence: 8, focus: 0.2 }, 'One flame has stood up straight for five hundred years. The other points are cold. He says they are only resting.'],
    ["Ember Heir's Half-cloak", { defence: 12, damage: 0.12 }, 'The other half was the inheritance. His brother wore it into the kiln to be sure. It was cut very fairly.'],
    ["Ember Heir's Greaves", { defence: 9, speed: 0.08 }, 'Gold, clawed, and still a little soft at the toes. He left footprints across the palace. They have built a railing round each one.']),
]);
