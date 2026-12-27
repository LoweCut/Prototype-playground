/** Every creature's numbers. Tuned against items: a light hit lands for about 9 / 12 / 21 / 35 / 56 by tier, and half of `defence` comes off it. */
import type { BiomeId, BossId, FoeKind, SmallFoe } from '../ids';

export interface FoeInfo {
  name: string;
  /** What the big one is called. */ elite: string;
  health: number; damage: number; defence: number;
  w: number; h: number;
  /** How much knockback gets through, 0-1. */ knock: number;
  /** Tiles per second when it means it. */ speed: number;
  /** How far off it notices you. */ sight: number;
  /** 0: any blow interrupts it. 1: only heavies. 2: only enough damage to stagger it. */ weight: 0 | 1 | 2;
  /** Suggested will dropped. */ will: number;
  fireproof?: boolean;
}

export const FOES: Record<FoeKind, FoeInfo> = {
  frog: { name: 'Lamp Frog', elite: 'Grandfather Puddle', health: 21, damage: 15, defence: 0, w: 1.3, h: 1.1, knock: 1, speed: 6, sight: 11, weight: 0, will: 3 },
  rat: { name: 'Toll Rat', elite: 'Aunt Exact Change', health: 24, damage: 19, defence: 2, w: 0.9, h: 1.7, knock: 0.9, speed: 5.2, sight: 13, weight: 0, will: 5 },
  crow: { name: 'Begging Crow', elite: 'The Ninth Crow', health: 20, damage: 17, defence: 0, w: 1.1, h: 1.4, knock: 1, speed: 7, sight: 14, weight: 0, will: 4 },
  wolf: { name: 'Night Watchman', elite: 'Captain Never Relieved', health: 34, damage: 24, defence: 3, w: 1.1, h: 2.1, knock: 0.8, speed: 8.4, sight: 16, weight: 0, will: 8 },
  lantern: { name: 'Unlit Guest', elite: 'The Guest of Honour', health: 27, damage: 20, defence: 0, w: 1.1, h: 1.5, knock: 0.8, speed: 2.8, sight: 17, weight: 0, will: 6, fireproof: true },
  bat: { name: 'Eave Bat', elite: 'Old Upside Down', health: 20, damage: 17, defence: 0, w: 1, h: 0.8, knock: 1, speed: 7.5, sight: 10, weight: 0, will: 4 },
  archer: { name: 'Court Archer', elite: 'Bowman of Record', health: 46, damage: 33, defence: 5, w: 0.9, h: 1.7, knock: 0.9, speed: 4.6, sight: 17, weight: 0, will: 10 },
  worm: { name: 'Clay Worm', elite: 'The Long Tenant', health: 80, damage: 35, defence: 4, w: 1.3, h: 1.3, knock: 0.35, speed: 7, sight: 16, weight: 1, will: 13 },
  ox: { name: 'Tomb Ox', elite: 'Pallbearer General', health: 128, damage: 44, defence: 8, w: 1.9, h: 3, knock: 0.14, speed: 2.8, sight: 12, weight: 2, will: 22 },
  spider: { name: 'Seam Spider', elite: 'The Head Seamstress', health: 84, damage: 42, defence: 8, w: 1.6, h: 1.1, knock: 0.7, speed: 6, sight: 13, weight: 1, will: 17 },
  moth: { name: 'Wardrobe Moth', elite: 'What Ate the Trousseau', health: 62, damage: 36, defence: 4, w: 1.4, h: 1.2, knock: 0.9, speed: 4.6, sight: 14, weight: 0, will: 15 },
  mantis: { name: 'Hired Blade', elite: 'Two Appointments', health: 128, damage: 45, defence: 12, w: 1.1, h: 2.6, knock: 0.45, speed: 5, sight: 13, weight: 1, will: 24 },
  imp: { name: 'Stoker Imp', elite: 'Foreman of Nothing', health: 128, damage: 55, defence: 14, w: 0.8, h: 1.4, knock: 0.9, speed: 5, sight: 15, weight: 0, will: 26, fireproof: true },
  golem: { name: 'Glazed Guard', elite: 'Exhibit One', health: 310, damage: 68, defence: 24, w: 1.8, h: 2.9, knock: 0.08, speed: 2.7, sight: 9, weight: 2, will: 40, fireproof: true },
  spiderling: { name: 'Loose Thread', elite: 'The Eldest Thread', health: 24, damage: 24, defence: 0, w: 0.7, h: 0.5, knock: 1, speed: 7.5, sight: 12, weight: 0, will: 3 },

  cinderpaw: { name: 'Abbot Cinderpaw', elite: '', health: 2100, damage: 20, defence: 4, w: 4.4, h: 6, knock: 0, speed: 6, sight: 60, weight: 2, will: 150, fireproof: true },
  magistrate: { name: 'The Dune Magistrate', elite: '', health: 3500, damage: 30, defence: 8, w: 2.4, h: 6.6, knock: 0, speed: 6, sight: 60, weight: 2, will: 260 },
  loom: { name: 'Madam Ninefold Loom', elite: '', health: 8500, damage: 42, defence: 12, w: 3.8, h: 4.4, knock: 0, speed: 7, sight: 60, weight: 2, will: 420 },
  oldkiln: { name: 'Old Kiln, the Unfired King', elite: '', health: 10500, damage: 54, defence: 16, w: 5.6, h: 7.4, knock: 0, speed: 4, sight: 60, weight: 2, will: 800, fireproof: true },
};

export const BOSSES: Record<BossId, { name: string; title: string }> = {
  cinderpaw: { name: 'Abbot Cinderpaw', title: 'Keeper of the Burnt Temple' },
  magistrate: { name: 'The Dune Magistrate', title: 'Court Is in Session' },
  loom: { name: 'Madam Ninefold Loom', title: 'Seamstress to the Dead' },
  oldkiln: { name: 'Old Kiln, the Unfired King', title: 'Last of the Furnace' },
};

export const ELITE = { size: 1.35, health: 3, damage: 1.3, knock: 0.5, chance: 0.06 };

/** Who turns up where, by weight. Surface biomes split day and night. `from`: not before this day. */
export interface Haunt { kind: SmallFoe; weight: number; from?: number; /** Come as a pack of. */ pack?: number; /** No more than this many at once: those who fight from afar. */ most?: number }
export type HauntKey = `${'grove' | 'snow' | 'dunes'}.${'day' | 'night'}` | Exclude<BiomeId, 'grove' | 'snow' | 'dunes'> | 'red';
export const HAUNTS: Record<HauntKey, Haunt[]> = {
  'grove.day': [{ kind: 'frog', weight: 7 }, { kind: 'crow', weight: 2 }, { kind: 'rat', weight: 1.5 }],
  'grove.night': [{ kind: 'rat', weight: 5 }, { kind: 'lantern', weight: 3, most: 2 }, { kind: 'frog', weight: 1.5 }, { kind: 'wolf', weight: 2.5, from: 2 }],
  'snow.day': [{ kind: 'crow', weight: 5 }, { kind: 'frog', weight: 3 }, { kind: 'wolf', weight: 1, from: 2 }],
  'snow.night': [{ kind: 'wolf', weight: 5 }, { kind: 'lantern', weight: 3, most: 2 }, { kind: 'crow', weight: 1.5 }],
  'dunes.day': [{ kind: 'rat', weight: 4 }, { kind: 'crow', weight: 3 }, { kind: 'frog', weight: 1.5 }],
  'dunes.night': [{ kind: 'rat', weight: 4 }, { kind: 'wolf', weight: 3 }, { kind: 'lantern', weight: 2, most: 2 }],
  roots: [{ kind: 'bat', weight: 4 }, { kind: 'rat', weight: 4 }, { kind: 'frog', weight: 2 }],
  loess: [{ kind: 'archer', weight: 4, most: 2 }, { kind: 'worm', weight: 2.5 }, { kind: 'ox', weight: 2 }, { kind: 'rat', weight: 1.5 }, { kind: 'bat', weight: 1.5 }],
  silk: [{ kind: 'spider', weight: 4 }, { kind: 'moth', weight: 3, most: 2 }, { kind: 'mantis', weight: 2.5 }, { kind: 'spiderling', weight: 1.5, pack: 4 }],
  kiln: [{ kind: 'imp', weight: 4.5, most: 3 }, { kind: 'golem', weight: 2.5 }, { kind: 'lantern', weight: 1.5, most: 2 }, { kind: 'worm', weight: 1 }],
  red: [{ kind: 'rat', weight: 4 }, { kind: 'wolf', weight: 4 }, { kind: 'lantern', weight: 2, most: 2 }, { kind: 'crow', weight: 2 }],
};
