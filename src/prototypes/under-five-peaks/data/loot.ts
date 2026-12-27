/** Who drops what. Every foe: something common and useful, and a favourite piece of gear when gear comes up. */
import type { BiomeId, BossId, CurioId, ItemId, SetId, SmallFoe, WeaponId } from '../ids';

type Line = [id: ItemId, chance: number, min: number, max: number];
export interface FoeLoot { tier: 1 | 2 | 3 | 4; common: Line[]; /** more likely than the rest when gear drops */ likes: ItemId[] }
const three = (s: SetId): ItemId[] => [`${s}.head`, `${s}.body`, `${s}.legs`];
export const FOE_LOOT: Record<SmallFoe, FoeLoot> = {
  frog: { tier: 1, common: [['oil', 0.75, 1, 3], ['persimmon', 0.06, 1, 1]], likes: ['frogtongue', ...three('rainkeeper')] },
  rat: { tier: 1, common: [['hide', 0.45, 1, 1], ['torch', 0.2, 1, 3], ['bronzeore', 0.2, 1, 3]], likes: ['ratpaw', 'thornseed', ...three('porter')] },
  crow: { tier: 1, common: [['feather', 0.9, 1, 3], ['persimmon', 0.06, 1, 1]], likes: three('magpie') },
  wolf: { tier: 1, common: [['hide', 0.5, 1, 2], ['persimmon', 0.1, 1, 1]], likes: ['tigersinew', ...three('bellman')] },
  lantern: { tier: 1, common: [['paper', 0.45, 1, 2], ['oil', 0.35, 1, 2]], likes: ['catseye', 'windbell'] },
  bat: { tier: 1, common: [['hide', 0.35, 1, 1], ['oil', 0.2, 1, 1]], likes: ['catseye', 'sandvial'] },
  archer: { tier: 2, common: [['paper', 0.42, 1, 2], ['sunoreraw', 0.25, 1, 3]], likes: ['whistlereed', ...three('magistrate'), ...three('dunewalker')] },
  worm: { tier: 2, common: [['bones', 0.5, 1, 2], ['clay', 0.4, 3, 6]], likes: ['sandvial', 'sandglass'] },
  ox: { tier: 2, common: [['bones', 0.5, 2, 4], ['hide', 0.5, 2, 3]], likes: ['jawbone', ...three('tombox')] },
  spider: { tier: 3, common: [['silk', 0.5, 1, 2], ['chitin', 0.35, 1, 1]], likes: ['burrsole', 'silkspindle'] },
  moth: { tier: 3, common: [['silk', 0.45, 1, 3]], likes: ['lotuslantern', ...three('moth')] },
  mantis: { tier: 3, common: [['chitin', 0.5, 1, 3]], likes: ['mantishook', ...three('mantis')] },
  imp: { tier: 4, common: [['emberraw', 0.4, 1, 2], ['oil', 0.3, 1, 3]], likes: ['waxseal', 'kilnpoker', ...three('paperflags')] },
  golem: { tier: 4, common: [['clay', 0.5, 5, 10], ['emberraw', 0.45, 1, 3]], likes: ['thunderhead', ...three('emberheir'), ...three('glazeguard')] },
  spiderling: { tier: 3, common: [['silk', 0.2, 1, 1]], likes: [] },
};

/** Gear by tier. `found` can only be had this way; `made` turns up now and then too. */
export const GEAR: Record<1 | 2 | 3 | 4, { found: ItemId[]; made: ItemId[]; curios: CurioId[] }> = {
  1: { found: ['frogtongue', ...three('rainkeeper'), ...three('magpie')], made: ['greennode', 'almsrattle', ...three('porter'), ...three('bellman')], curios: ['catseye', 'thornseed', 'sandvial', 'ratpaw', 'oldbeads', 'tigersinew', 'lodestone'] },
  2: { found: ['sandglass', 'whistlereed', ...three('magistrate')], made: ['jawbone', 'crescent', ...three('dunewalker'), ...three('tombox'), ...three('loesslion')], curios: ['windbell', 'snuffbottle', 'burrsole'] },
  3: { found: ['mantishook', 'lotuslantern', ...three('moth')], made: ['silkspindle', 'centipede', ...three('mantis'), ...three('hundredrung')], curios: ['waxseal'] },
  4: { found: ['thunderhead', ...three('paperflags'), ...three('emberheir')], made: ['kilnpoker', 'dragonspine', ...three('glazeguard')], curios: [] },
};

/** The one thing worth opening a chest for, best first come. No repeats until a list runs dry. */
export const CHEST_FINDS: Record<1 | 2 | 3 | 4, ItemId[]> = {
  1: ['lodestone', 'catseye', 'oldbeads', 'tigersinew', 'thornseed', 'sandvial', 'frogtongue', 'magpie.head', 'magpie.body', 'magpie.legs', 'rainkeeper.body', 'rainkeeper.legs'],
  2: ['burrsole', 'snuffbottle', 'windbell', 'sandglass', 'whistlereed', 'magistrate.head', 'magistrate.legs'],
  3: ['mantishook', 'lotuslantern', 'waxseal', 'moth.head', 'moth.body', 'moth.legs'],
  4: ['thunderhead', 'emberheir.head', 'emberheir.body', 'paperflags.head', 'paperflags.body', 'emberheir.legs', 'paperflags.legs'],
};
export const CHEST_EXTRA: Record<1 | 2 | 3 | 4, Line[]> = {
  1: [['torch', 0.8, 6, 12], ['persimmon', 0.6, 1, 3], ['bronzebar', 0.6, 2, 5], ['oil', 0.4, 2, 5], ['ironbrew', 0.25, 1, 2], ['swiftbrew', 0.25, 1, 2], ['nightbrew', 0.25, 1, 2]],
  2: [['torch', 0.7, 8, 14], ['persimmon', 0.7, 2, 4], ['sunbar', 0.7, 2, 5], ['bones', 0.4, 3, 6], ['ironbrew', 0.4, 1, 2], ['swiftbrew', 0.3, 1, 2], ['nightbrew', 0.3, 1, 2]],
  3: [['torch', 0.6, 10, 16], ['persimmon', 0.8, 2, 4], ['jadebar', 0.7, 2, 4], ['silk', 0.5, 4, 8], ['ironbrew', 0.5, 1, 3], ['nightbrew', 0.5, 1, 2]],
  4: [['persimmon', 0.9, 3, 6], ['emberbar', 0.7, 2, 4], ['jadebar', 0.4, 2, 4], ['ironbrew', 0.6, 1, 3], ['swiftbrew', 0.5, 1, 3]],
};
export const TIER_OF: Record<BiomeId, 1 | 2 | 3 | 4> = { grove: 1, snow: 1, dunes: 1, roots: 1, loess: 2, silk: 3, kiln: 4 };

/** Bosses: the weapon they always leave the first time, then this many pieces from the lists. */
export const BOSS_LOOT: Record<BossId, { tier: 1 | 2 | 3 | 4; weapon: WeaponId; gear: ItemId[]; pieces: number; stuff: [ItemId, number][] }> = {
  cinderpaw: { tier: 1, weapon: 'whistlereed', gear: [...three('bellman'), ...three('magpie'), ...three('rainkeeper')], pieces: 2, stuff: [['peach', 1], ['sunoreraw', 8], ['hide', 4], ['persimmon', 3]] },
  magistrate: { tier: 2, weapon: 'sandglass', gear: three('magistrate'), pieces: 2, stuff: [['peach', 1], ['jaderaw', 6], ['bones', 4], ['persimmon', 3]] },
  loom: { tier: 3, weapon: 'lotuslantern', gear: three('moth'), pieces: 2, stuff: [['peach', 1], ['silk', 12], ['emberraw', 6], ['persimmon', 4]] },
  oldkiln: { tier: 4, weapon: 'thunderhead', gear: [...three('emberheir'), ...three('paperflags')], pieces: 3, stuff: [['peach', 2], ['emberbar', 9]] },
};
