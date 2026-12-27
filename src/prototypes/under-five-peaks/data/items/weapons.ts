/** Sixteen weapons. Each tier has a quick one, a long one, a heavy one and an odd one, so no two feel alike. */
import type { WeaponId } from '../../ids';
import type { Rarity, StrikeEffect } from '../../types';
import { item, table } from './make';

const VALUE = [0, 30, 80, 170, 320];
const weapon = (id: WeaponId, name: string, tier: 0 | 1 | 2 | 3 | 4, [damage, reach, rate, knock]: [number, number, number, number], effect: StrikeEffect, text: string, lore: string) =>
  item(id, 'weapon', name, tier as Rarity, VALUE[tier] || 4, text, { lore, weapon: { damage, reach, rate, knock, effect } });

export const WEAPONS = table([
  weapon('laundrypole', 'Laundry Pole', 0, [9, 3, 2.8, 7], 'none', 'A long, honest stick.',
    'Sixty years of wet robes hung from this. It has bent once, and it was asked to. Nobody remembers what it held up before.'),
  // tier 1: about 31 damage a second
  weapon('greennode', 'Green Node', 1, [11, 3.4, 2.8, 8], 'vault', 'Still springy. Pillar vaults go higher.',
    'Cut from a living culm, and nobody has told it. It puts out a leaf each spring. The last owner sneezed, and is still coming down.'),
  weapon('almsrattle', 'Alms Rattle', 1, [15, 2.7, 2.1, 11], 'lure', 'Rings on every hit. Drops come to you from further away.',
    'Six rings, so the ants could hear him coming and move aside. The monks used it to ask for rice. They asked twice.'),
  weapon('frogtongue', "Frog's Tongue", 1, [10, 4.4, 2.6, 5], 'pull', 'A whip. Pulls whatever it hits towards you.',
    'It was still trying to eat when it was taken. Keep it dry. Keep it away from the lamp.'),
  // tier 2: about 55
  weapon('jawbone', 'Borrowed Jawbone', 2, [31, 2.9, 1.8, 15], 'quarry', 'Hits large foes harder, and cracks the rock behind them.',
    'The ox was told it was a loan. The teeth are worn on one side only. He is still looking for the other half.'),
  weapon('sandglass', 'Court Sandglass', 2, [19, 3, 2.9, 8], 'slowfifth', 'Every fifth hit slows a foe for a while.',
    'It timed the speeches of the accused. The neck was pinched by hand, a little more each year. The last one got as far as his name.'),
  weapon('crescent', "Gravedigger's Crescent", 2, [25, 3.5, 2.2, 12], 'digs', 'A moon-shaped spade. Its swings cut through soft ground.',
    'One end buries travellers and the other end is for wolves. The monk who carried it did both jobs in one evening. He was paid for neither.'),
  weapon('whistlereed', 'Whistling Reed', 2, [15, 2.8, 3.5, 5], 'windcutter', 'The last blow of a combo sends out a blade of wind.',
    'It plays one note, and dogs dislike it. The wheat for a mile around leans the same way. So does the farmer.'),
  // tier 3: about 95
  weapon('silkspindle', "Widow's Spindle", 3, [30, 3.7, 3.1, 6], 'tether', 'Ties foes together. What hurts one hurts the other.',
    "Nine husbands' worth of thread, wound tight. She never cut it. She said they would only wander."),
  weapon('mantishook', 'Mantis Hook', 3, [23, 2.6, 4.2, 4], 'backstab', 'Very quick. Far worse from behind.',
    'It folds like hands at prayer. The prayer is short. It is said on your behalf.'),
  weapon('lotuslantern', 'Lotus Lantern', 3, [40, 3.1, 2.3, 10], 'bloom', 'Heavies leave a flower of light that hurts foes and mends you.',
    'Lit for the drowned so they could find the bank. Some did. The oil has never been changed.'),
  weapon('centipede', 'Hundred Elbows', 3, [34, 4.8, 2.6, 7], 'bend', 'A long chain of joints that reaches round corners.',
    "Every joint is somebody's good knee. It is oiled on the first of the month. On the second it asks for more."),
  // tier 4: about 155
  weapon('kilnpoker', 'Kiln Poker', 4, [50, 3.4, 2.9, 8], 'burn', 'Red-hot. Burns foes, and smelts the ore it breaks.',
    'It has stirred one fire for five hundred years. It was only put down once. That was the south village.'),
  weapon('dragonspine', "Dragon's Spine", 4, [84, 3.9, 1.7, 16], 'erupt', 'Heavies break the ground in a line in front of you.',
    'Forty-one bones, threaded in the wrong order. The dragon has asked for them back politely. It has not asked twice yet.'),
  weapon('thunderhead', 'Thunderhead', 4, [70, 2.8, 2.1, 18], 'thunder', 'A storm on a stick. Calls lightning down on foes nearby.',
    'The drum-maker used the skin of a rain cloud. It has not stopped. His neighbours moved to a valley, then to another valley.'),
  weapon('thepin', 'The Pin', 4, [62, 3.6, 2.7, 13], 'grow', 'Grows longer as your focus builds.',
    'It held the sea floor flat, and after that it held up washing. It gets longer if you mean it. It always knew whose it was.'),
]);
