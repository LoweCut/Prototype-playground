/** Every id in the game. Shared by the simulation, the models, the icons, the sounds and the UI. Append only. */

// ---------------------------------------------------------------- tiles (stored in a Uint8Array)
export const T = {
  air: 0, dirt: 1, grass: 2, snow: 3, stone: 4, clay: 5, sand: 6, loess: 7, sandstone: 8, silkstone: 9,
  /** Not solid: slows whoever is in it. */
  web: 10,
  basalt: 11,
  /** Old temple masonry, found in ruins. */
  temple: 12,
  bronze: 13, sunore: 14, jade: 15, ember: 16,
  planks: 17, bamboo: 18, brick: 19, rooftile: 20,
  /** One-way: stand on it, drop through it with down. */
  platform: 21,
  ice: 22, bone: 23,
  /** Glowing fungus-crusted rock. */
  glowcap: 24,
  bedrock: 25,
} as const;
export type TileName = keyof typeof T;
export type TileId = (typeof T)[TileName];

/** Background walls (Uint8Array). Natural walls don't count for housing; built ones do. */
export const W = { none: 0, dirt: 1, stone: 2, loess: 3, silk: 4, basalt: 5, temple: 6, planks: 7, bamboo: 8, brick: 9 } as const;
export type WallName = keyof typeof W;

export const LIQUID = { none: 0, water: 1, lava: 2 } as const;

// ---------------------------------------------------------------- things: placed objects bigger or stranger than a tile
export type ThingKind =
  | 'tree' | 'bamboo' | 'deadtree' | 'pot' | 'chest' | 'peach'        // natural. peach = life crystal: a peach of longevity on a stone
  | 'torch' | 'lantern' | 'brazier'                                   // light
  | 'workbench' | 'kiln' | 'anvil' | 'loom' | 'still'                 // stations
  | 'table' | 'chair' | 'bed' | 'door' | 'banner' | 'statue' | 'bell' // furniture
  | 'shrine'                                                          // home: respawn point and summoning place; one, indestructible
  | 'altar'                                                           // ruined altars in the depths: each holds a power scroll
  | 'cocoon' | 'geode';                                               // breakables: silk hollow, kiln heart

// ---------------------------------------------------------------- gear
export type SetId =
  | 'rainkeeper' | 'porter' | 'bellman' | 'magpie'
  | 'dunewalker' | 'tombox' | 'loesslion' | 'magistrate'
  | 'mantis' | 'moth' | 'hundredrung'
  | 'paperflags' | 'glazeguard' | 'emberheir';
export type Part = 'head' | 'body' | 'legs';
export type ArmourId = `${SetId}.${Part}`;

export type WeaponId =
  | 'laundrypole' | 'greennode' | 'almsrattle' | 'frogtongue'
  | 'jawbone' | 'sandglass' | 'crescent' | 'whistlereed'
  | 'silkspindle' | 'mantishook' | 'lotuslantern' | 'centipede'
  | 'kilnpoker' | 'dragonspine' | 'thunderhead' | 'thepin';

export type PickId = 'pick0' | 'pick1' | 'pick2' | 'pick3' | 'pick4';
export type GourdId = 'gourd0' | 'gourd1' | 'gourd2' | 'gourd3';
export type CurioId =
  | 'cloudpuff'   // a second jump
  | 'catseye'     // see further in the dark
  | 'windbell'    // warns of what's off screen; dodge recharges faster
  | 'sandvial'    // no fall damage
  | 'tigersinew'  // light strikes faster
  | 'snuffbottle' // ore glints through rock
  | 'ratpaw'      // digs faster
  | 'lodestone'   // drops fly to you from far
  | 'burrsole'    // cling to and climb walls
  | 'oldbeads'    // focus builds faster
  | 'thornseed'   // hurts whoever touches you
  | 'waxseal';    // lava and fire hurt far less

export type MaterialId =
  | 'wood' | 'fibre' | 'oil' | 'feather' | 'hide' | 'bones' | 'paper'
  | 'bronzeore' | 'bronzebar' | 'sunoreraw' | 'sunbar' | 'silk' | 'chitin' | 'jaderaw' | 'jadebar' | 'emberraw' | 'emberbar';
export type BlockItemId =
  | 'dirt' | 'stone' | 'clay' | 'sand' | 'loess' | 'snow' | 'silkstone' | 'basalt' | 'temple' | 'ice' | 'glowcap'
  | 'planks' | 'bamboo' | 'brick' | 'rooftile' | 'platform'
  | 'wall.planks' | 'wall.bamboo' | 'wall.brick';
export type ThingItemId =
  | 'torch' | 'lantern' | 'brazier' | 'workbench' | 'kiln' | 'anvil' | 'loom' | 'still' | 'table' | 'chair' | 'bed' | 'door' | 'banner' | 'statue' | 'bell' | 'chest';
export type UseId =
  | 'peach'       // eaten: +20 max health for good
  | 'persimmon'   // small heal, no sickness
  | 'homeincense' // carries you to the shrine; never used up
  | 'ironbrew' | 'swiftbrew' | 'nightbrew'   // timed: defence, speed, sight
  | 'crackedbell' | 'courtsummons' | 'bridallantern' | 'coldember'; // wake the four bosses, in order

export type ItemId = ArmourId | WeaponId | PickId | GourdId | CurioId | MaterialId | BlockItemId | ThingItemId | UseId;

/** Prefix on weapons and armour, like a Terraria modifier. */
export type ModId = 'keen' | 'heavy' | 'swift' | 'lucky' | 'sturdy' | 'hungry' | 'patient' | 'gilded';

// ---------------------------------------------------------------- powers, relics
export type PowerId =
  | 'bind'       // freeze what's near the pointer in a ring of gold; frozen foes can be stood on
  | 'cloudstep'  // blink, leaving a decoy; the next hit is critical
  | 'firering'   // a lasting ring: light, healing, small foes shy from it
  | 'hairs'      // three hair clones that fight and dig
  | 'boulder';   // become a stone that rolls, crushes and digs
export type RelicId =
  | 'bellheart' | 'bellears' | 'belltongue'       // Cinderpaw
  | 'sandseal' | 'sandhat' | 'sandgavel'          // Magistrate
  | 'loomeye' | 'loomthread' | 'loomwing'         // Madam Ninefold
  | 'kilncore' | 'kilnglaze' | 'kilntear';        // Old Kiln

// ---------------------------------------------------------------- creatures
export type SmallFoe =
  | 'frog'     // hopper. Surface by day. The slime of this world: drops lamp oil
  | 'rat'      // walker: bandit with a cleaver, surface and roots
  | 'crow'     // flyer: a monk of a crow, dives; surface by day, snow
  | 'wolf'     // walker, fast, leaps: a night guard with a sabre
  | 'lantern'  // floats through walls slowly, casts embers: a paper-lantern ghost, night
  | 'bat'      // cave flyer, erratic
  | 'archer'   // rat with a bow: keeps its distance, shows an aim line. Loess
  | 'worm'     // burrows through ground, in segments. Loess
  | 'ox'       // tomb ox with a skull and a club: brute, slow, overhead slam. Loess
  | 'spider'   // climbs walls and ceilings, drops, spits web. Silk
  | 'moth'     // flyer, sheds slowing dust. Silk
  | 'mantis'   // duelist: guards, then double-slashes. Silk
  | 'imp'      // kiln imp: caster, throws lobbed coals, blinks. Kiln
  | 'golem'    // glazed clay guardian: brute, armoured until cracked by a heavy. Kiln
  | 'spiderling';
export type BossId = 'cinderpaw' | 'magistrate' | 'loom' | 'oldkiln';
export type FoeKind = SmallFoe | BossId;

export type NpcId =
  | 'keeper'  // old tortoise who minds the shrine and mistakes you for the last monkey. There from the start: the guide
  | 'pedlar'  // fox with a mountain of a pack: sells basics, buys junk
  | 'smith'   // sow with forearms: re-forges modifiers
  | 'brewer'  // macaque granny: gourds and brews
  | 'tailor'; // ghost of an opera singer: the looks slots, banners, dyes nothing but opinions

export type BiomeId = 'grove' | 'snow' | 'dunes' | 'roots' | 'loess' | 'silk' | 'kiln';
