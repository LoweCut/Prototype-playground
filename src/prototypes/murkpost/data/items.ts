/** Everything that can go in the satchel. Numbers are tuned by tests/bots.ts. */
import type { Act, ItemDef, Per, Status } from '../types';

const hit = (n: number, more: Partial<Extract<Act, { do: 'hit' }>> = {}): Act => ({ do: 'hit', n, ...more });
const block = (n: number, per?: Per): Act => ({ do: 'block', n, per });
const heal = (n: number): Act => ({ do: 'heal', n });
const energy = (n: number): Act => ({ do: 'energy', n });
const foe = (status: Status, n: number): Act => ({ do: 'status', to: 'foe', status, n });
const foes = (status: Status, n: number): Act => ({ do: 'status', to: 'foes', status, n });
const self = (status: Status, n: number): Act => ({ do: 'status', to: 'self', status, n });
const look = (form: ItemDef['look']['form'], main: number, accent: number) => ({ form, main, accent });

const list = [
  // ---- Blades: cheap, quick
  { id: 'letter-knife', name: 'Letter Knife', flavour: 'Opens anything addressed to you.', kind: 'blade', rarity: 'common', shape: ['X', 'X'], cost: 1, use: [hit(7)], look: look('letter-knife', 0xb9b6a6, 0x8a4b32) },
  { id: 'jaw-cleaver', name: 'Jaw Cleaver', flavour: 'Its owner bit first.', kind: 'blade', rarity: 'common', shape: ['XX', 'X.'], cost: 1, use: [hit(9)], look: look('jaw-cleaver', 0x7b4a2c, 0xd9c79a) },
  { id: 'wing-saw', name: 'Wing Saw', flavour: 'Hums when it is hungry.', kind: 'blade', rarity: 'uncommon', shape: ['X', 'X', 'X'], cost: 1, use: [hit(3, { times: 3 })], look: look('wing-saw', 0x9cc2b4, 0x4a5a50) },
  { id: 'long-icicle', name: 'Long Icicle', flavour: 'Best served quickly.', kind: 'blade', rarity: 'common', shape: ['X', 'X'], cost: 1, use: [hit(5), foe('chill', 2)], look: look('icicle', 0xbfe0ea, 0x5f8794) },
  { id: 'stove-tongs', name: 'Stove Tongs', flavour: 'Still warm. Always still warm.', kind: 'blade', rarity: 'uncommon', shape: ['XX'], cost: 1, use: [hit(6, { per: { where: 'adjacent', kind: ['lamp'], add: 4 } })], look: look('tongs', 0x4c4644, 0xe0762c) },
  { id: 'red-quill', name: 'Red Quill', flavour: 'Marks things as wrong.', kind: 'blade', rarity: 'uncommon', shape: ['X', 'X'], cost: 1, use: [hit(3), foe('venom', 4)], look: look('quill', 0xb03a35, 0x2a2024) },
  { id: 'paper-cutter', name: 'Guillotine Arm', flavour: 'From the bindery. It misses the bindery.', kind: 'blade', rarity: 'rare', shape: ['X', 'X', 'X'], cost: 2, use: [hit(20, { pierce: true })], look: look('letter-knife', 0xdedbd0, 0x2f5a52) },
  { id: 'last-word', name: 'The Last Word', flavour: 'Nobody has ever replied.', kind: 'blade', rarity: 'fabled', shape: ['X', 'X', 'X'], cost: 1, use: [hit(8, { per: { where: 'column', kind: ['blade', 'trinket'], add: 4 } })], look: look('quill', 0xf0b04a, 0x1c1a26) },
  // ---- Heavy: dear, big
  { id: 'stamp-hammer', name: 'Stamp Hammer', flavour: 'APPROVED.', kind: 'heavy', rarity: 'common', shape: ['XX', '.X'], cost: 2, use: [hit(20)], look: look('stamp-hammer', 0x7a5230, 0xa5312b) },
  { id: 'shell-maul', name: 'Shell Maul', flavour: 'The snail moved out years ago.', kind: 'heavy', rarity: 'uncommon', shape: ['XX', 'XX'], cost: 2, use: [hit(14), block(8)], look: look('shell-maul', 0xc49a6c, 0x6b4a36) },
  { id: 'bell-clapper', name: 'Bell Clapper', flavour: 'The bell is somewhere, waiting.', kind: 'heavy', rarity: 'uncommon', shape: ['X', 'X', 'X'], cost: 2, use: [hit(9, { all: true })], look: look('bell-clapper', 0x9a7a35, 0x5b4a2a) },
  { id: 'pocket-anvil', name: 'Pocket Anvil', flavour: 'A very large pocket.', kind: 'heavy', rarity: 'rare', shape: ['XXX', '.X.'], cost: 3, use: [hit(34), foe('stun', 1)], look: look('anvil', 0x3e4448, 0x8b9599) },
  { id: 'closing-time', name: 'Closing Time', flavour: 'The counter came down once, and that was that.', kind: 'heavy', rarity: 'fabled', shape: ['XX', 'XX'], cost: 2, use: [hit(12, { all: true, per: { where: 'pack', kind: 'empty', add: 1 } })], look: look('stamp-hammer', 0x25303a, 0xf0a63c) },
  // ---- Reach: care about rows and edges
  { id: 'signal-lance', name: 'Signal Lance', flavour: 'Red means stop. It is quite red.', kind: 'reach', rarity: 'common', shape: ['XXX'], cost: 1, use: [hit(9)], look: look('signal-lance', 0x6e5b48, 0xc8402f) },
  { id: 'boathook', name: 'Boathook', flavour: 'For fetching things that did not want fetching.', kind: 'reach', rarity: 'common', shape: ['X', 'X', 'X'], cost: 1, use: [hit(5), block(4)], look: look('boathook', 0x7d6a4f, 0x8fa0a0) },
  { id: 'spiked-umbrella', name: 'Spiked Umbrella', flavour: 'It never rains down here. Be ready.', kind: 'reach', rarity: 'uncommon', shape: ['X', 'X', 'X'], cost: 1, use: [hit(6), block(6)], look: look('umbrella', 0x2f4f4a, 0xd0a04a) },
  { id: 'centipede-whip', name: 'Hundred-Leg Whip', flavour: 'It has stopped walking. Mostly.', kind: 'reach', rarity: 'uncommon', shape: ['XX.', '.XX'], cost: 1, use: [hit(5, { all: true })], look: look('whip', 0x9b4a28, 0xe0b060) },
  { id: 'long-signal', name: 'Terminus Pole', flavour: 'Everything ends somewhere.', kind: 'reach', rarity: 'rare', shape: ['XXXX'], cost: 2, use: [hit(12, { all: true, per: { where: 'above', kind: 'empty', add: 1 } }), foes('chill', 1)], look: look('signal-lance', 0x2f3a40, 0xf2b84b) },
  // ---- Bows and what they throw
  { id: 'coat-hanger-bow', name: 'Hanger Bow', flavour: 'Strung with somebody’s good thread.', kind: 'bow', rarity: 'common', shape: ['X', 'X'], cost: 1, needs: 'ammo', use: [hit(6)], look: look('bow', 0x9aa0a0, 0xd8c9a0) },
  { id: 'parcel-crossbow', name: 'Parcel Crossbow', flavour: 'Express delivery.', kind: 'bow', rarity: 'uncommon', shape: ['XX', 'X.'], cost: 1, needs: 'ammo', use: [hit(11)], look: look('crossbow', 0x7a5636, 0x394246) },
  { id: 'reed-pipe', name: 'Reed Blowpipe', flavour: 'Also plays one note.', kind: 'bow', rarity: 'uncommon', shape: ['XX'], cost: 0, perTurn: 2, needs: 'ammo', use: [hit(2)], look: look('blowpipe', 0x8d9a55, 0x4a4a2a) },
  { id: 'pin-arrows', name: 'Bundle of Skewers', flavour: 'Formerly lunch equipment.', kind: 'ammo', rarity: 'common', shape: ['X'], charges: 14, use: [hit(2)], look: look('arrows', 0xc9b48a, 0x9b3b32) },
  { id: 'frost-arrows', name: 'Frosted Skewers', flavour: 'Keep in a cold pocket.', kind: 'ammo', rarity: 'uncommon', shape: ['X'], charges: 10, use: [hit(2), foe('chill', 2)], look: look('arrows', 0xa9d5e0, 0x4f7a8a) },
  { id: 'mildew-darts', name: 'Mildew Darts', flavour: 'Do not lick the pointed end.', kind: 'ammo', rarity: 'uncommon', shape: ['X'], charges: 12, use: [foe('venom', 3)], look: look('darts', 0x87a04a, 0x4b5a32) },
  // ---- Shields
  { id: 'coat-button', name: 'Coat Button', flavour: 'Off a very big coat.', kind: 'shield', rarity: 'common', shape: ['X'], cost: 1, use: [block(6)], look: look('button', 0x3f6a63, 0xd8c79c) },
  { id: 'pot-lid', name: 'Pot Lid', flavour: 'Smells of onions and safety.', kind: 'shield', rarity: 'common', shape: ['XX', 'XX'], cost: 1, use: [block(11)], look: look('pot-lid', 0x8f9694, 0x3a3f42) },
  { id: 'lily-pad', name: 'Dried Lily Pad', flavour: 'Remembers floating.', kind: 'shield', rarity: 'uncommon', shape: ['XX'], cost: 1, use: [block(6), self('mend', 2)], look: look('lilypad', 0x5e7d3e, 0xe2a7a0) },
  { id: 'cupboard-door', name: 'Cupboard Door', flavour: 'Behind it: you.', kind: 'shield', rarity: 'uncommon', shape: ['XX', 'XX', 'XX'], cost: 2, use: [block(18, { where: 'adjacent', kind: ['armour', 'boots', 'gloves', 'helm'], add: 3 })], look: look('door', 0x6d5a42, 0xc79a3e) },
  { id: 'hand-mirror', name: 'Hand Mirror', flavour: 'It shows them something worse.', kind: 'shield', rarity: 'rare', shape: ['X', 'X'], cost: 1, use: [block(8), self('thorns', 3)], look: look('mirror', 0xb9d3d6, 0xc08a3a) },
  { id: 'counter-hatch', name: 'Counter Hatch', flavour: 'CLOSED, in nine languages.', kind: 'shield', rarity: 'fabled', shape: ['XXX', 'XXX'], cost: 2, use: [block(14, { where: 'adjacent', add: 3 })], triggers: [{ on: 'turn', acts: [block(4)] }], look: look('door', 0x25433f, 0xf0b04a) },
  // ---- Helms: like the top
  { id: 'postcap', name: 'Courier’s Cap', flavour: 'Two sizes too official.', kind: 'helm', rarity: 'common', shape: ['X'], triggers: [{ on: 'turn', when: 'top', acts: [block(3)] }], look: look('postcap', 0x2f4a5a, 0xd9a441) },
  { id: 'acorn-cup', name: 'Acorn Cup', flavour: 'A tree wore it first.', kind: 'helm', rarity: 'common', shape: ['XX'], triggers: [{ on: 'battle', acts: [block(10)] }], look: look('acorn', 0x7d5630, 0xa88452) },
  { id: 'cookpot', name: 'Cookpot', flavour: 'Soup is a state of mind.', kind: 'helm', rarity: 'uncommon', shape: ['XX'], triggers: [{ on: 'turn', when: 'top', acts: [block(1, { where: 'below', add: 1 })] }], look: look('cookpot', 0x474c4f, 0xc2703a) },
  { id: 'snail-dome', name: 'Snail Dome', flavour: 'Cosy, spiral, faintly damp.', kind: 'helm', rarity: 'uncommon', shape: ['XX', 'X.'], maxHp: 6, triggers: [{ on: 'turn', acts: [block(2)] }], look: look('snail-dome', 0xb98a78, 0x6f4c46) },
  { id: 'moss-tuft', name: 'Moss Tuft', flavour: 'It waves when nobody looks.', kind: 'helm', rarity: 'common', shape: ['X'], triggers: [{ on: 'battle', acts: [self('mend', 2)] }], look: look('moss-tuft', 0x6f8f46, 0xd7c66a) },
  { id: 'bottle-helm', name: 'Bottle Helm', flavour: 'The world looks green and far away.', kind: 'helm', rarity: 'uncommon', shape: ['X', 'X'], auras: [{ to: 'adjacent', kind: ['food'], cost: -1 }], triggers: [{ on: 'turn', acts: [block(2)] }], look: look('bottle', 0x5e9a7a, 0xb58a52) },
  { id: 'gramophone', name: 'Gramophone Horn', flavour: 'Plays the sea.', kind: 'helm', rarity: 'rare', shape: ['XX', 'XX'], triggers: [{ on: 'turn', when: 'top', acts: [self('might', 1)] }], look: look('gramophone', 0xb5863a, 0x4a2f28) },
  { id: 'kiln-visor', name: 'Kiln Visor', flavour: 'One slot. Orange light.', kind: 'helm', rarity: 'rare', shape: ['XX'], triggers: [{ on: 'hurt', acts: [self('might', 1)] }], look: look('kiln-visor', 0x5a3a30, 0xff8a2c) },
  { id: 'storm-vane', name: 'Storm Vane', flavour: 'Points at trouble. You go there.', kind: 'helm', rarity: 'fabled', shape: ['X', 'X'], triggers: [{ on: 'turn', when: 'top', acts: [energy(1)] }], look: look('weathervane', 0x3c5550, 0xf0b84a) },
  // ---- Armour: big and passive
  { id: 'string-vest', name: 'String Vest', flavour: 'Mostly holes, honestly.', kind: 'armour', rarity: 'common', shape: ['XX'], maxHp: 5, triggers: [{ on: 'turn', acts: [block(2)] }], look: look('string-vest', 0xc7b083, 0x8f3d34) },
  { id: 'patch-quilt', name: 'Patch Quilt', flavour: 'Every patch is from a different winter.', kind: 'armour', rarity: 'common', shape: ['XX', 'XX'], maxHp: 8, triggers: [{ on: 'turn', acts: [block(3)] }], look: look('quilt', 0x8a5a4a, 0x4f7a72) },
  { id: 'bark-coat', name: 'Bark Coat', flavour: 'Splinters outward.', kind: 'armour', rarity: 'uncommon', shape: ['XX', 'XX'], triggers: [{ on: 'battle', acts: [self('thorns', 3)] }, { on: 'turn', acts: [block(3)] }], look: look('bark', 0x5b4632, 0x7f9a55) },
  { id: 'scute-mail', name: 'Scute Mail', flavour: 'Shed, washed, sewn, worn.', kind: 'armour', rarity: 'uncommon', shape: ['XX', 'XX', 'XX'], triggers: [{ on: 'turn', acts: [block(4, { where: 'adjacent', kind: ['helm', 'gloves', 'boots', 'shield'], add: 1 })] }], look: look('scutes', 0x4d5f3f, 0xb98a3c) },
  { id: 'bell-coat', name: 'Coat of Small Bells', flavour: 'Stealth is for other people.', kind: 'armour', rarity: 'rare', shape: ['XX', 'XX'], triggers: [{ on: 'turn', acts: [block(3), foes('chill', 1)] }], look: look('bell-coat', 0x4a3a4a, 0xd2a43e) },
  { id: 'ledger-mail', name: 'Ledger Mail', flavour: 'Every page is a debt repaid.', kind: 'armour', rarity: 'rare', shape: ['XX', 'XX'], triggers: [{ on: 'turn', acts: [block(1, { where: 'pack', kind: ['trinket'], add: 2 })] }], look: look('ledger-mail', 0xd3c6a2, 0x5a3b2a) },
  { id: 'walking-stove', name: 'Walking Stove', flavour: 'A small, angry, portable summer.', kind: 'armour', rarity: 'fabled', shape: ['XX', 'XX', 'XX'], maxHp: 12, triggers: [{ on: 'turn', acts: [block(5), hit(4, { all: true })] }], look: look('stove', 0x35393c, 0xff7a24) },
  // ---- Cloaks: like the sides
  { id: 'envelope-cape', name: 'Envelope Cape', flavour: 'Return to sender.', kind: 'cloak', rarity: 'common', shape: ['X', 'X'], triggers: [{ on: 'turn', when: 'side', acts: [block(4)] }], look: look('envelope', 0xd8c8a0, 0xa53a30) },
  { id: 'leaf-cape', name: 'Autumn Leaf', flavour: 'The last one, probably.', kind: 'cloak', rarity: 'common', shape: ['X', 'X'], triggers: [{ on: 'kill', acts: [heal(3)] }], look: look('leaf', 0xb5622c, 0x6d3820) },
  { id: 'web-shawl', name: 'Web Shawl', flavour: 'The spider said you could keep it.', kind: 'cloak', rarity: 'uncommon', shape: ['X', 'X', 'X'], triggers: [{ on: 'battle', acts: [foes('chill', 3)] }], look: look('web', 0xcfd4d2, 0x707a80) },
  { id: 'oilskin', name: 'Oilskin', flavour: 'Yellow, so they can find you.', kind: 'cloak', rarity: 'uncommon', shape: ['XX', 'X.'], triggers: [{ on: 'turn', when: 'side', acts: [block(6)] }], look: look('oilskin', 0xd2a32f, 0x4b5a5f) },
  { id: 'moth-fur', name: 'Moth-Fur Mantle', flavour: 'Leans gently toward lamps.', kind: 'cloak', rarity: 'rare', shape: ['X', 'X', 'X'], auras: [{ to: 'adjacent', kind: ['lamp'], cost: -1 }], triggers: [{ on: 'turn', acts: [self('mend', 1), block(2)] }], look: look('moth-fur', 0xb7a489, 0x7a4f38) },
  // ---- Gloves: help the weapon beside them
  { id: 'wool-mitts', name: 'Wool Mitts', flavour: 'On a string, so you cannot lose them.', kind: 'gloves', rarity: 'common', shape: ['X'], auras: [{ to: 'adjacent', kind: ['blade', 'heavy', 'reach', 'bow'], hit: 2 }], look: look('mitts', 0xa5433a, 0xe0d2b0) },
  { id: 'crab-pincers', name: 'Pincer Grips', flavour: 'Firm handshake.', kind: 'gloves', rarity: 'uncommon', shape: ['XX'], auras: [{ to: 'row', kind: ['blade', 'heavy', 'reach'], hit: 2 }], look: look('pincers', 0xb0522f, 0x5a2a20) },
  { id: 'tin-gauntlets', name: 'Tin Gauntlets', flavour: 'Sardine grade.', kind: 'gloves', rarity: 'uncommon', shape: ['X', 'X'], auras: [{ to: 'adjacent', kind: ['shield'], block: 4 }], look: look('tin', 0x9aa4a6, 0x3d6a88) },
  { id: 'sorters-hands', name: 'Sorter’s Hands', flavour: 'Ten thousand letters an hour, once.', kind: 'gloves', rarity: 'rare', shape: ['X'], auras: [{ to: 'adjacent', kind: ['heavy'], cost: -1 }], look: look('mitts', 0x26313a, 0xf0b04a) },
  // ---- Boots: like the bottom
  { id: 'wooden-clogs', name: 'Wooden Clogs', flavour: 'Announce you nicely.', kind: 'boots', rarity: 'common', shape: ['X'], auras: [{ to: 'above', kind: ['shield'], block: 2, when: 'bottom' }], look: look('clogs', 0xa8773f, 0x6b2f28) },
  { id: 'bone-skates', name: 'Bone Skates', flavour: 'For when the floor gives up.', kind: 'boots', rarity: 'uncommon', shape: ['XX'], auras: [{ to: 'above', kind: ['blade'], hit: 2, when: 'bottom' }], look: look('skates', 0xd8d2bd, 0x51626a) },
  { id: 'spring-heels', name: 'Spring Heels', flavour: 'From a mattress of quality.', kind: 'boots', rarity: 'rare', shape: ['X'], triggers: [{ on: 'battle', when: 'bottom', acts: [energy(2)] }], look: look('springs', 0x8f9a9c, 0xc04a34) },
  { id: 'bog-waders', name: 'Bog Waders', flavour: 'The bog kept the other pair.', kind: 'boots', rarity: 'uncommon', shape: ['X', 'X'], maxHp: 5, triggers: [{ on: 'turn', when: 'bottom', acts: [block(4)] }], look: look('waders', 0x4a5a3a, 0x9c8a4a) },
  // ---- Trinkets: single cells, big opinions
  { id: 'desk-bell', name: 'Desk Bell', flavour: 'Ring for assistance. You are the assistance.', kind: 'trinket', rarity: 'common', shape: ['X'], cost: 0, perTurn: 1, use: [foe('chill', 1)], look: look('bell', 0xd2a43e, 0x3a3f42) },
  { id: 'skeleton-key', name: 'Left-Luggage Key', flavour: 'Locker 9. There is no locker 9.', kind: 'trinket', rarity: 'uncommon', shape: ['X'], triggers: [{ on: 'neighbour-used', acts: [block(1)] }], look: look('key', 0x9a7a4a, 0xc2b58a) },
  { id: 'jar-of-hum', name: 'Jar of Hum', flavour: 'Held to the ear, it is Tuesday.', kind: 'trinket', rarity: 'uncommon', shape: ['X', 'X'], cost: 0, perTurn: 1, use: [energy(1)], charges: 12, look: look('jar', 0x86b6a8, 0xf0c05a) },
  { id: 'loaded-dice', name: 'Loaded Die', flavour: 'Six sixes.', kind: 'trinket', rarity: 'uncommon', shape: ['X'], auras: [{ to: 'column', kind: ['blade', 'heavy', 'reach', 'bow'], hit: 2 }], look: look('dice', 0xe2dcc8, 0x9b2f2a) },
  { id: 'milk-tooth', name: 'Milk Tooth', flavour: 'Something will want this back.', kind: 'trinket', rarity: 'common', shape: ['X'], auras: [{ to: 'adjacent', kind: ['blade'], hit: 2 }], look: look('tooth', 0xe8e0cc, 0xb5534a) },
  { id: 'lost-compass', name: 'Lost Compass', flavour: 'Points at the last thing it loved.', kind: 'trinket', rarity: 'rare', shape: ['X'], triggers: [{ on: 'turn', when: 'alone', acts: [energy(1)] }], look: look('compass', 0xb58a3e, 0xd0463a) },
  { id: 'thread-spool', name: 'Spool of Red Thread', flavour: 'One end is tied to you.', kind: 'trinket', rarity: 'common', shape: ['X'], triggers: [{ on: 'kill', acts: [heal(4)] }], look: look('spool', 0xb23a34, 0xb58e5a) },
  { id: 'guards-whistle', name: 'Guard’s Whistle', flavour: 'All aboard, all of you, now.', kind: 'trinket', rarity: 'uncommon', shape: ['X'], cost: 1, perTurn: 1, use: [self('might', 1)], look: look('whistle', 0xa5aeb0, 0x2f4a5a) },
  { id: 'flat-coin', name: 'Railway Coin', flavour: 'The train won.', kind: 'trinket', rarity: 'common', shape: ['X'], auras: [{ to: 'adjacent', kind: ['shield'], block: 3 }], look: look('coin', 0xb0703a, 0x7a4a28) },
  { id: 'grey-feather', name: 'Grey Feather', flavour: 'Nothing down here has feathers.', kind: 'trinket', rarity: 'rare', shape: ['X', 'X'], auras: [{ to: 'adjacent', kind: ['reach', 'bow'], cost: -1 }], look: look('feather', 0x9aa0a8, 0xd8dcdc) },
  { id: 'first-stamp', name: 'The First Stamp', flavour: 'Worth more than the mountain.', kind: 'trinket', rarity: 'fabled', shape: ['X'], auras: [{ to: 'adjacent', hit: 2, block: 2 }], look: look('stamp', 0xc8463a, 0xf2e2b4) },
  // ---- Lamps
  { id: 'grub-lamp', name: 'Grub Lamp', flavour: 'It is asleep. It is always asleep.', kind: 'lamp', rarity: 'common', shape: ['X'], auras: [{ to: 'adjacent', kind: ['blade', 'reach'], hit: 1 }], triggers: [{ on: 'turn', acts: [block(1)] }], look: look('grub-lamp', 0x4a4036, 0xf5c85a) },
  { id: 'storm-lamp', name: 'Storm Lamp', flavour: 'Tested in storms. It failed kindly.', kind: 'lamp', rarity: 'uncommon', shape: ['X', 'X'], cost: 1, use: [hit(6, { all: true })], look: look('hurricane', 0x7a3630, 0xffb648) },
  { id: 'long-match', name: 'Long Match', flavour: 'One strike. Make it count.', kind: 'lamp', rarity: 'common', shape: ['X', 'X'], cost: 0, charges: 3, perTurn: 1, use: [hit(9)], look: look('match', 0xb89464, 0xff6a2a) },
  { id: 'wax-saint', name: 'Wax Watchman', flavour: 'Shorter every year, still on duty.', kind: 'lamp', rarity: 'rare', shape: ['X', 'X'], auras: [{ to: 'row', hit: 2, block: 2 }], look: look('candle-jar', 0xe4d3a8, 0xffa63c) },
  // ---- Food: gone when eaten
  { id: 'currant-bun', name: 'Currant Bun', flavour: 'Some of those are currants.', kind: 'food', rarity: 'common', shape: ['X'], cost: 1, charges: 2, use: [heal(8)], look: look('bun', 0xc08a4a, 0x4a2a24) },
  { id: 'flask-of-tea', name: 'Flask of Black Tea', flavour: 'Stewed since the avalanche.', kind: 'food', rarity: 'common', shape: ['X', 'X'], cost: 0, charges: 2, perTurn: 1, use: [energy(2)], look: look('tea', 0x3f6a5a, 0xc7752e) },
  { id: 'snowberry', name: 'Snowberry', flavour: 'Sour enough to wake the dead line.', kind: 'food', rarity: 'uncommon', shape: ['X'], cost: 0, charges: 1, use: [heal(6), self('might', 2)], look: look('berry', 0xe6ebee, 0x9b3444) },
  // ---- Curses: must be packed
  { id: 'lump-of-soot', name: 'Lump of Soot', flavour: 'Gets on everything.', kind: 'curse', rarity: 'common', shape: ['X'], auras: [{ to: 'adjacent', hit: -2, block: -2 }], look: look('soot-lump', 0x1f1c20, 0x4a434a) },
  { id: 'dead-chain', name: 'Length of Chain', flavour: 'Attached to nothing, heavily.', kind: 'curse', rarity: 'common', shape: ['XX'], look: look('chain', 0x5a5450, 0x8a4a30) },
  { id: 'wet-mailbag', name: 'Wet Mailbag', flavour: 'All of it was urgent.', kind: 'curse', rarity: 'uncommon', shape: ['XX', 'XX'], triggers: [{ on: 'battle', acts: [self('chill', 2)] }], look: look('wet-sack', 0x4a5148, 0x7a7a5a) },
] as const satisfies readonly ItemDef[];

export type ItemId = (typeof list)[number]['id'];
export const ITEMS = Object.fromEntries(list.map((d) => [d.id, d])) as unknown as Record<ItemId, ItemDef>;
export const ITEM_IDS = list.map((d) => d.id) as readonly ItemId[];
export const STARTING: readonly ItemId[] = ['letter-knife', 'coat-button', 'postcap'];
