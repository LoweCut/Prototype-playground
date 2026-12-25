import type { ItemDef, ItemId, Rarity } from '../types';

/** The freight. Effects live in sim/items.ts; keep the numbers here and there the same. */
const list: ItemDef[] = [
  { id: 'rivets', name: 'Box of Rivets', rarity: 'common', text: '+15 hull.', more: '+15 hull', to: 'A shipyard, Lower Vey', note: 'Yard closed. Nobody told the rivets.' },
  { id: 'matches', name: 'Damp Matches', rarity: 'common', text: '10% chance to set what you hit on fire.', more: '+10% chance', to: 'M. Osk, Lighthouse 4', note: 'Declared dry.' },
  { id: 'propwax', name: 'Prop Wax', rarity: 'common', text: '+7% speed.', more: '+7% speed', to: 'Regatta Committee', note: 'The regatta was in spring.' },
  { id: 'chum', name: 'Chum Tin', rarity: 'common', text: 'Reel in 12% faster.', more: '+12% reeling', to: 'Do not open indoors', note: 'Opened indoors.' },
  { id: 'cork', name: 'Cork Saint', rarity: 'common', text: '11% chance to block a hit.', more: 'more, never quite certain', to: 'Chapel of the Low Tide', note: 'He floats. That is the miracle.' },
  { id: 'gaff', name: 'Bent Gaff', rarity: 'common', text: '+20% damage to anything within 10 m.', more: '+20% damage', to: 'Returned by customer', note: 'Reason: “bent”.' },
  { id: 'thermos', name: 'Cocoa Thermos', rarity: 'common', text: 'Dread builds 10% slower.', more: '10% slower again', to: 'Papa, night shift', note: 'Still warm. It has been nine years.' },
  { id: 'trigger', name: 'Loose Trigger', rarity: 'common', text: 'The deck gun fires 12% faster.', more: '+12% fire rate', to: 'Recall Department', note: 'Goes off in the post.' },
  { id: 'receipt', name: 'Long Receipt', rarity: 'common', text: 'Fish sell for 10% more.', more: '+10% price', to: 'Accounts', note: 'It is one fish. It is four metres long.' },
  { id: 'optics', name: 'Cracked Optics', rarity: 'common', text: '8% chance to hit for double.', more: '+8% chance', to: 'Dr. Ilse Marrow, optician', note: 'Cracked in a way that helps.' },
  { id: 'eel', name: 'Eel Battery', rarity: 'uncommon', text: '20% chance to arc lightning to 3 nearby enemies.', more: '+1 enemy', to: 'Hobby shop, Pell Street', note: 'Contains: battery (1), eel (1).' },
  { id: 'gull', name: 'Gull Contract', rarity: 'uncommon', text: 'Kills have a 25% chance to drop extra scrip.', more: '+15% chance', to: 'The Gulls', note: 'Signed with a foot.' },
  { id: 'anchor', name: 'Second Anchor', rarity: 'uncommon', text: '+30% damage while you hold still.', more: '+30% damage', to: 'Someone who lost the first', note: 'Heavy. Handle never.' },
  { id: 'organ', name: 'Bilge Organ', rarity: 'uncommon', text: 'Below half hull, mend 2 hull a second.', more: '+2 a second', to: 'St. Brine’s Hospital', note: 'Unclear which kind of organ.' },
  { id: 'bell', name: 'Undertow Bell', rarity: 'uncommon', text: 'Starting a boost shoves and hurts everything close.', more: 'wider and harder', to: 'Harbour School', note: 'For the end of the day.' },
  { id: 'kelp', name: 'Kelp Splice', rarity: 'uncommon', text: 'Hits slow enemies for 1.5 s.', more: '+1 s', to: 'Rope Museum', note: 'It has grown since posting.' },
  { id: 'flares', name: 'Stray Flares', rarity: 'uncommon', text: '10% chance to launch a homing flare for triple damage.', more: '+100% damage', to: 'A birthday', note: 'Yours, if the date is right.' },
  { id: 'flatpack', name: 'Flat-pack Hold', rarity: 'uncommon', text: 'Adds 3 cells to the hold.', more: '+3 cells', to: 'Flat 9, Tallow House', note: 'One screw missing. One screw too many.' },
  { id: 'tooth', name: 'Lighthouse Tooth', rarity: 'rare', text: 'Double hits also fire a beam through everything.', more: '+100% beam damage', to: 'Lighthouse 4, attn. M. Osk', note: 'It fell out on its own.' },
  { id: 'letter', name: 'Unsent Letter', rarity: 'rare', text: 'When you sink, don’t. Used up.', more: 'one more time', to: 'You', note: 'Read it later.' },
  { id: 'glove', name: 'Second Mate’s Glove', rarity: 'rare', text: '+1 ability charge.', more: '+1 charge', to: 'Second Mate, Hauler Ansel', note: 'Something is still wearing it.' },
  { id: 'whalefall', name: 'Whalefall Seed', rarity: 'rare', text: 'Kills leave a bloom that mends your hull.', more: 'stronger blooms', to: 'Botanical Gardens', note: 'Water weekly. With whales.' },
  { id: 'clock', name: 'Slack-Water Clock', rarity: 'rare', text: 'The danger rises 12% slower.', more: '12% slower again', to: 'Tide Office', note: 'Right twice a day, wrong in between.' },
  { id: 'glass', name: 'Glass Keel', rarity: 'cursed', text: 'Double damage. Half hull.', more: 'double and halve again', to: 'Exhibit 12', note: 'Please do not sail on the exhibits.' },
  { id: 'metronome', name: 'Drowned Metronome', rarity: 'cursed', text: 'Ability recharges twice as fast, and fires by itself.', more: 'twice as fast again', to: 'Miss Aude, piano', note: 'It keeps your time now.' },
  { id: 'hungry', name: 'Hungry Hold', rarity: 'cursed', text: '+3% damage per empty cell. Eats a fish every 45 s.', more: '+3% per cell', to: 'No address given', note: 'Do not put your arm in to check.' },
  { id: 'moon', name: 'Borrowed Moon', rarity: 'cursed', text: 'See everything on the chart. Dread builds 25% faster.', more: '+10% damage, +25% dread', to: 'Please return', note: 'Due back before the tide notices.' },
];

export const ITEMS = Object.fromEntries(list.map((i) => [i.id, i])) as Record<ItemId, ItemDef>;
export const ITEM_LIST: readonly ItemDef[] = list;
export const RARITY_NAME: Record<Rarity, string> = { common: 'Standard', uncommon: 'Priority', rare: 'Registered', cursed: 'Undeliverable' };
/** For labels and glows. Always shown with the name, never alone. */
export const RARITY_COLOR: Record<Rarity, string> = { common: '#f3ead2', uncommon: '#8fd67a', rare: '#ff7a59', cursed: '#9db4ff' };
