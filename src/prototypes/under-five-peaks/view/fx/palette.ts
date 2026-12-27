/** Colours of everything that flies off everything. Three tones each: main, light, dark. */
import { T, type FoeKind, type ThingKind, type TileId } from '../../ids';
import { rgb, type RGB } from '../kit';

export type Tones = readonly [RGB, RGB, RGB];
const tones = (a: string, b: string, c: string): Tones => [rgb(a), rgb(b), rgb(c)];

export const TILE_COLOR: Record<TileId, Tones> = {
  [T.air]: tones('#8a8378', '#a8a196', '#5e584f'), [T.dirt]: tones('#6b5341', '#8a6c52', '#46362a'), [T.grass]: tones('#5d6b46', '#7d8a55', '#5e4a3a'), [T.snow]: tones('#c3cbd4', '#e2e7ea', '#8794a8'),
  [T.stone]: tones('#75746f', '#97958d', '#4c4c4c'), [T.clay]: tones('#8d5a43', '#ad7557', '#5f3a2d'), [T.sand]: tones('#b89a66', '#d6bd88', '#87693f'), [T.loess]: tones('#a37c4a', '#c39c64', '#6d4e2d'), [T.sandstone]: tones('#a8875a', '#cbaa78', '#6e5236'),
  [T.silkstone]: tones('#5d4a66', '#83708c', '#3a2c42'), [T.web]: tones('#c4bcc8', '#e6e0e6', '#8a7f92'), [T.basalt]: tones('#403d46', '#605c68', '#26242b'), [T.temple]: tones('#7e4a3e', '#a7705a', '#4a2c28'),
  [T.bronze]: tones('#a8703c', '#e0a45e', '#5e584f'), [T.sunore]: tones('#d29a3a', '#ffd778', '#7b5a33'), [T.jade]: tones('#4f9a80', '#9fe0be', '#3a2c42'), [T.ember]: tones('#d9592c', '#ffb052', '#2c2a30'),
  [T.planks]: tones('#8a6242', '#ab8058', '#5a3d29'), [T.bamboo]: tones('#8f9a5c', '#b9c07c', '#5d6b3c'), [T.brick]: tones('#8d4a3a', '#b06a50', '#552c25'), [T.rooftile]: tones('#46606a', '#6a8690', '#2b3c44'), [T.platform]: tones('#8a6242', '#ab8058', '#5a3d29'),
  [T.ice]: tones('#8fb6c8', '#d2ecf2', '#5d8298'), [T.bone]: tones('#cfc0a0', '#ece2c8', '#93836a'), [T.glowcap]: tones('#5fae94', '#b4f0cc', '#3a4440'), [T.bedrock]: tones('#35343a', '#57555c', '#1f1e23'),
};
export const tileTones = (t: number): Tones => TILE_COLOR[t as TileId] ?? TILE_COLOR[T.stone];
/** Tiles whose chips shine a little in the dark. */
export const TILE_GLOW: Partial<Record<number, number>> = { [T.sunore]: 0.45, [T.jade]: 0.45, [T.ember]: 0.85, [T.glowcap]: 0.7, [T.bronze]: 0.25 };
export const WALL_COLOR: readonly Tones[] = [T.air, T.dirt, T.stone, T.loess, T.silkstone, T.basalt, T.temple, T.planks, T.bamboo, T.brick].map((t) => TILE_COLOR[t]);

const wood = tones('#8a6242', '#ab8058', '#5a3d29'), iron = tones('#6e6a68', '#9a948c', '#3c3a3e'), cloth = tones('#b5382e', '#d9a441', '#6e2420'), clay = TILE_COLOR[T.clay];
export const THING_COLOR: Record<ThingKind, Tones> = {
  tree: wood, bamboo: TILE_COLOR[T.bamboo], deadtree: tones('#8c8174', '#b0a494', '#5c5248'), pot: tones('#9a6a4c', '#c99870', '#5f3a2d'), chest: wood, peach: tones('#e0907e', '#f7c9a4', '#8f5a4c'),
  torch: wood, lantern: cloth, brazier: iron, workbench: wood, kiln: clay, anvil: iron, loom: wood, still: tones('#a8703c', '#d99a5a', '#5e3f26'), table: wood, chair: wood, bed: cloth, door: wood, banner: cloth,
  statue: TILE_COLOR[T.stone], bell: tones('#7d7440', '#b5a35c', '#3f7d6e'), shrine: wood, altar: TILE_COLOR[T.temple], cocoon: tones('#cfc6d2', '#f0eaf0', '#8a7f92'), geode: TILE_COLOR[T.ember],
};
export const LEAF: Tones = tones('#a8653a', '#c98a48', '#6d7a44'), BAMBOO_LEAF: Tones = tones('#7d8a55', '#a9b26c', '#5d6b46'), SNOW: Tones = TILE_COLOR[T.snow];

/** What comes out of each creature when it's struck. Nobody bleeds. */
export const FOE_COLOR: Record<FoeKind, Tones> = {
  frog: tones('#c9a13c', '#f2d56a', '#5f6b3a'), rat: tones('#8a7460', '#b49a80', '#4d4038'), crow: tones('#34333d', '#5d5c6c', '#1c1b22'), wolf: tones('#6a7078', '#a0a6ac', '#3b4048'), lantern: tones('#d8694a', '#ffd08a', '#6e2420'),
  bat: tones('#5b4a5c', '#8a7488', '#2f2632'), archer: tones('#a07c50', '#d0ac78', '#5a4430'), worm: tones('#c49a66', '#e6c894', '#7a5a38'), ox: tones('#cfc0a0', '#ece2c8', '#6b4a38'), spider: tones('#6d5a78', '#a894b0', '#352a3c'),
  moth: tones('#c8b48a', '#efe2ba', '#7a6a58'), mantis: tones('#7f9a58', '#b6cc80', '#46583a'), imp: tones('#d9592c', '#ffb052', '#3a2826'), golem: tones('#4f8a86', '#a4d8c4', '#7a4c3a'), spiderling: tones('#6d5a78', '#a894b0', '#352a3c'),
  cinderpaw: tones('#7a6a60', '#ff9a4a', '#3a3230'), magistrate: tones('#a37c4a', '#d9a441', '#5a4430'), loom: tones('#cfc6d2', '#fff4e0', '#4a3a50'), oldkiln: tones('#d9592c', '#ffd070', '#2c2a30'),
};

export const C = {
  white: rgb('#fffaf0'), cream: rgb('#ffe9b8'), gold: rgb('#f0bd4c'), gilt: rgb('#d9a441'), bronze: rgb('#8f6430'), lamp: rgb('#ffc46b'), ember: rgb('#ff8a3c'), flame: rgb('#ff6a2a'), coal: rgb('#5a2420'), red: rgb('#e0463a'), vermilion: rgb('#b5382e'), wine: rgb('#5c1a1c'), ink: rgb('#17141c'),
  dust: rgb('#a89c88'), dustDark: rgb('#7a7064'), ash: rgb('#5c5650'), smoke: rgb('#46434a'), sand: rgb('#d6b478'), sandDark: rgb('#a37c4a'), bone: rgb('#ece2c8'), silk: rgb('#f2ecf2'), violet: rgb('#a98fc0'), plum: rgb('#5d4a66'),
  jade: rgb('#7fd8b4'), verdigris: rgb('#3f9a84'), leaf: rgb('#a9c46c'), petal: rgb('#f0a0a8'), rose: rgb('#d8627c'), moon: rgb('#cfe0f0'), volt: rgb('#bfe6ff'), cloud: rgb('#e6eaee'), cloudDark: rgb('#9aa8b8'), heal: rgb('#ffb08c'), fur: rgb('#c89a5c'), wind: rgb('#d8ecd8'),
};
/** Rarity beams and glints: plain, fine, rare, storied, of the peak. */
export const RARITY: readonly RGB[] = [rgb('#d8d0c0'), rgb('#8fc48a'), rgb('#7fc4e0'), rgb('#d08ae0'), rgb('#ffc04a')];
