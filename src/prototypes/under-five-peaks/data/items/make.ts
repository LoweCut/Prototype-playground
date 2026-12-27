/** Small builders so the item tables stay readable. */
import type { ItemId } from '../../ids';
import type { ItemInfo, ItemKind, Rarity } from '../../types';

export type Table = Partial<Record<ItemId, ItemInfo>>;
export function item(id: ItemId, kind: ItemKind, name: string, rarity: Rarity, value: number, text: string, more: Partial<ItemInfo> = {}): ItemInfo {
  const single = kind === 'weapon' || kind === 'pick' || kind === 'armour' || kind === 'curio' || kind === 'gourd';
  return { id, kind, name, rarity, value, text, stack: single ? 1 : 999, ...more };
}
export const table = (list: ItemInfo[]): Table => Object.fromEntries(list.map(i => [i.id, i])) as Table;
