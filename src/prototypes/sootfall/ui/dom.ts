import type { IconNode } from 'lucide';
import { el } from '../../../lib/dom';
import { icon } from '../../../lib/icon';
import { ITEMS } from '../sim/items';
import { BASE_HP, powerScale, shownPower } from '../sim/progression';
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

/** A number that's already in shown terms (a stat, or a difference in power). */
export const whole = (n: number): string => Math.round(n).toLocaleString('en-GB');
/** An item's stored power, as players see it. Never pass it a difference: that's `gap` with `whole`. */
export const num = (power: number): string => whole(shownPower(power));
/** How far power `a` is above power `b`, in shown terms, so equal-looking ones count as the same. */
export const gap = (a: number, b: number): number => shownPower(a) - shownPower(b);

/** What an item really gives at its power, before tempers and upgrades; keepsakes have no such number. */
export function statText(item: Item): string | null {
  const def = ITEMS[item.def];
  const scale = powerScale(item.power);
  if (def.kind === 'melee') return `Hits for ${whole(def.damage * scale)}`;
  if (def.kind === 'ranged') {
    const hit = whole(def.damage * scale);
    return def.count > 1 ? `${def.count} shots, each hits for ${hit}` : `Shots hit for ${hit}`;
  }
  return def.kind === 'armour' ? `${whole((BASE_HP + def.hp) * scale)} health` : null;
}

export const RARITY: Record<Rarity, string> = { common: 'Common', rare: 'Rare', unique: 'Unique' };
export const KIND: Record<ItemKind, string> = { melee: 'Weapon', armour: 'Outfit', ranged: 'Thrower', keepsake: 'Keepsake' };

const KIND_GROUPS: [ItemKind, string][] = [['melee', 'Weapons'], ['armour', 'Outfits'], ['ranged', 'Throwers'], ['keepsake', 'Keepsakes']];
const GRADE: Record<Rarity, number> = { common: 0, rare: 1, unique: 2 };

/** Items under a heading for each kind there are any of, strongest first; the finer one wins a tie. */
export function byKind(items: Item[]): { label: string; items: Item[] }[] {
  return KIND_GROUPS.map(([kind, label]) => ({
    label,
    items: items.filter((i) => i.kind === kind).sort((a, b) => gap(b.power, a.power) || GRADE[b.rarity] - GRADE[a.rarity]),
  })).filter((g) => g.items.length);
}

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
