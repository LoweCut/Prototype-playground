/** How enchantments show in the menus: a glow on the item's picture, and a named colour tag. */
import { enchantsOn, type Enchant } from '../sim/enchant';
import type { Item } from '../types';
import { span } from './dom';

const hex = (colour: number): string => `#${colour.toString(16).padStart(6, '0')}`;

/**
 * Wraps an item's picture so it glows with what's on it; a plain item's comes back untouched.
 * `flare` bursts once, for a temper just bought.
 */
export function glowing(item: Item, picture: HTMLImageElement, flare = false): HTMLElement {
  const on = enchantsOn(item);
  const first = on[0];
  if (!first) return picture;
  const box = span('glowing', picture);
  if (on.length > 1) box.classList.add('sootfall__glowing--mixed');
  if (flare) box.classList.add('sootfall__glowing--flare');
  // With two families the third ring repeats the second.
  [first, on[1] ?? first, on[2] ?? on[1] ?? first].forEach((e, i) => box.style.setProperty(`--e${i + 1}`, hex(e.colour)));
  // Six tiers in all is as bright as it gets.
  box.style.setProperty('--power', `${Math.min(1, on.reduce((sum, e) => sum + e.tier, 0) / 6)}`);
  return box;
}

/** A swatch and the family's name, so the colour never has to speak for itself. */
export function familyTag(family: Enchant): HTMLSpanElement {
  const tag = span('family', family.name);
  tag.style.setProperty('--e1', hex(family.colour));
  return tag;
}

/** Every family on an item, strongest first; nothing for a plain one. */
export function familyTags(item: Item): HTMLSpanElement[] {
  const on = enchantsOn(item);
  return on.length ? [span('families', ...on.map(familyTag))] : [];
}

/** The end of an accessible name: ", enchanted: Fire and Frost". */
export function enchantedText(item: Item): string {
  const names = enchantsOn(item).map((e) => e.name);
  const last = names.pop();
  if (!last) return '';
  return `, enchanted: ${names.length ? `${names.join(', ')} and ${last}` : last}`;
}
