import type { IconNode } from 'lucide';
import { el } from '../../../lib/dom';
import { icon } from '../../../lib/icon';
import { ITEMS } from '../sim/items';
import type { DefId, Item, ItemKind, Rarity } from '../types';

/** A button that reuses the shell's `.btn` states; the game only re-colours its tokens. */
export function button(label: string, node: IconNode | null, variant = '', onClick?: () => void): HTMLButtonElement {
  const b = el('button', { type: 'button', className: `btn sootfall__btn ${variant}`.trim() });
  if (node) b.append(icon(node));
  b.append(el('span', {}, label));
  if (onClick) b.addEventListener('click', onClick);
  return b;
}

export const div = (name: string, ...children: (Node | string)[]): HTMLDivElement =>
  el('div', { className: `sootfall__${name}` }, ...children);
export const span = (name: string, ...children: (Node | string)[]): HTMLSpanElement =>
  el('span', { className: `sootfall__${name}` }, ...children);

/** Item power is fractional; show one decimal at most, without float noise. */
export const num = (n: number): string => `${Math.round(n * 10) / 10}`;
/** `a - b` as it will be shown, so anything that would print as nothing counts as the same. */
export const gap = (a: number, b: number): number => Math.round((a - b) * 10) / 10;

export const RARITY: Record<Rarity, string> = { common: 'Common', rare: 'Rare', unique: 'Unique' };
export const KIND: Record<ItemKind, string> = { melee: 'Weapon', armour: 'Outfit', ranged: 'Thrower', keepsake: 'Keepsake' };

export const itemName = (item: Item): string => ITEMS[item.def].name;

/** Pictures of items, cached because the bag asks often and the hook renders 3D. */
export function makeThumbs(draw: (def: DefId) => string): (def: DefId) => HTMLImageElement {
  const cache = new Map<DefId, string>();
  return (def) => {
    let url = cache.get(def);
    if (url === undefined) {
      url = draw(def);
      cache.set(def, url);
    }
    return el('img', { className: 'sootfall__thumb', src: url, alt: '', draggable: false });
  };
}

export const clock = (seconds: number): string =>
  `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, '0')}`;
