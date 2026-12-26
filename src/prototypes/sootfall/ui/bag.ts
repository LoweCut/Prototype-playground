import { ArrowDown, ArrowUp, Check, ChevronUp, Coins, Flame, Minus, Shirt, Sparkles, X } from 'lucide';
import { el } from '../../../lib/dom';
import { icon } from '../../../lib/icon';
import { meltValue } from '../sim/economy';
import { enchantOf } from '../sim/enchant';
import { itemMods, ITEMS, modLines, TEMPERS } from '../sim/items';
import { powerScale, shownPower } from '../sim/progression';
import type { DefId, GameView, Item, Mods } from '../types';
import { meltText } from './shop';
import { button, byKind, div, gap, itemName, KIND, num, RARITY, span, statText, whole } from './dom';
import { enchantedText, familyTag, familyTags, glowing } from './enchant';

/** An item's mods, with the one flat amount among them (dodge damage) as strong as the item makes it. */
function scaledMods(item: Item): Mods {
  const mods = itemMods(item);
  return { ...mods, dodgeBlast: (mods.dodgeBlast ?? 0) * powerScale(item.power) };
}

export interface BagActions {
  thumb(def: DefId): HTMLImageElement;
  equip(uid: number, slot?: 0 | 1 | 2): boolean;
  temper(uid: number, slot: number, option: number): boolean;
  salvage(uid: number): boolean;
  close(): void;
}

const keyed = <T extends HTMLElement>(node: T, key: string): T => {
  node.dataset.key = key;
  return node;
};

/** The bag: what's worn, what's carried, and everything you can do to one item. */
export class Bag {
  readonly root = div('bag');
  private readonly purse = span('bag-purse');
  private readonly worn = div('worn');
  private readonly carried = div('carried');
  private readonly detail = div('detail');
  private readonly scroll = div('bag-scroll');
  private readonly message = span('bag-message');
  private readonly closeButton: HTMLButtonElement;
  private view: GameView | null = null;
  private selected: number | null = null;
  /** Narrow screens show the detail as a sheet, only once something is picked. */
  private open = false;
  private arming = false;
  /** The item just tempered, whose glow flares on the next render. */
  private flare: number | null = null;

  constructor(private readonly act: BagActions) {
    this.closeButton = button('Close', X, '', () => act.close());
    this.message.setAttribute('role', 'status');
    this.detail.setAttribute('role', 'region');
    this.detail.setAttribute('aria-label', 'Chosen item');
    this.scroll.append(el('h3', {}, 'Worn'), this.worn, el('h3', {}, 'In the bag'), this.carried,
      el('p', { className: 'sootfall__note' }, 'Cinders are spent at the Pilot Light, between dungeons.'));
    this.root.append(
      div('bag-panel', div('bag-head', el('h2', {}, 'Bag'), this.purse, this.closeButton), this.message, this.scroll, this.detail),
    );
    this.root.setAttribute('role', 'dialog');
    this.root.setAttribute('aria-label', 'Bag');
  }

  show(view: GameView): void {
    this.view = view;
    this.open = false;
    this.arming = false;
    this.message.textContent = '';
    this.selected = byKind(view.bag).flatMap((g) => g.items).find((i) => i.fresh)?.uid ?? view.loadout.melee.uid;
    this.render();
    this.scroll.scrollTop = this.detail.scrollTop = 0;
    this.closeButton.focus({ preventScroll: true });
  }

  /** Escape closes the narrow-screen sheet before it closes the bag. */
  back(): boolean {
    if (!this.open || getComputedStyle(this.detail).position !== 'absolute') return false;
    this.shut();
    return true;
  }

  private shut(): void {
    this.open = false;
    this.render();
    this.root.querySelector<HTMLElement>(`[data-key="item${this.selected}"]`)?.focus({ preventScroll: true });
  }

  private all(): { item: Item; worn: boolean }[] {
    const { loadout, bag } = this.view!;
    const worn = [loadout.melee, loadout.armour, loadout.ranged, ...loadout.keepsakes].filter((i): i is Item => !!i);
    return [...worn.map((item) => ({ item, worn: true })), ...bag.filter((i) => !worn.includes(i)).map((item) => ({ item, worn: false }))];
  }

  private render(): void {
    const { loadout, hero } = this.view!;
    const focused = (document.activeElement as HTMLElement | null)?.dataset.key;

    this.purse.replaceChildren(
      span('stat', icon(Sparkles, 16), `${hero.points} temper ${hero.points === 1 ? 'point' : 'points'}`),
      span('stat', icon(Coins, 16), `${hero.cinders} cinders`),
    );

    const places: [string, Item | null][] = [
      ['Weapon', loadout.melee],
      ['Outfit', loadout.armour],
      ['Thrower', loadout.ranged],
      ...loadout.keepsakes.map((k, i): [string, Item | null] => [`Keepsake ${i + 1}`, k]),
    ];
    this.worn.replaceChildren(
      ...places.map(([label, item]) =>
        item ? this.tile(item, label) : div('tile sootfall__tile--empty', span('tile-label', label), 'Empty'),
      ),
    );

    const carried = this.all().filter((e) => !e.worn);
    this.carried.replaceChildren(
      ...(carried.length
        ? byKind(carried.map((e) => e.item)).flatMap(({ label, items }) => [
            el('h4', {}, label),
            div('grid', ...items.map((item) => this.tile(item))),
          ])
        : [div('empty', 'Nothing spare yet. Break pots, open chests and fight whatever’s in the way.')]),
    );

    this.renderDetail();
    this.flare = null;
    this.root.classList.toggle('sootfall__bag--sheet', this.open);
    if (focused) this.root.querySelector<HTMLElement>(`[data-key="${focused}"]`)?.focus({ preventScroll: true });
  }

  private tile(item: Item, place?: string): HTMLButtonElement {
    const b = el('button', { type: 'button', className: `sootfall__tile sootfall__rarity--${item.rarity}` });
    b.append(
      ...(place ? [span('tile-label', place)] : []),
      span('tile-picture', this.picture(item), span('tile-power', num(item.power))),
      span('tile-name', itemName(item)),
      ...(item.fresh && !place ? [span('new', 'New')] : []),
    );
    b.setAttribute('aria-label', `${place ? `${place}: ` : ''}${itemName(item)}, ${RARITY[item.rarity]}, power ${num(item.power)}${enchantedText(item)}`);
    b.setAttribute('aria-pressed', `${item.uid === this.selected}`);
    b.addEventListener('click', () => {
      this.selected = item.uid;
      item.fresh = false;
      this.open = true;
      this.arming = false;
      this.message.textContent = '';
      this.render();
      this.detail.scrollTop = 0;
    });
    return keyed(b, `item${item.uid}`);
  }

  private picture(item: Item): HTMLElement {
    return glowing(item, this.act.thumb(item.def), this.flare === item.uid);
  }

  private renderDetail(): void {
    const all = this.all();
    const found = all.find((e) => e.item.uid === this.selected) ?? all[0];
    if (!found) return;
    const { item, worn } = found;
    const view = this.view!;
    const def = ITEMS[item.def];
    const stat = statText(item);

    const head = div(
      `detail-head sootfall__rarity--${item.rarity}`,
      span('portrait', this.picture(item)),
      div(
        'detail-title',
        span(`tag sootfall__rarity--${item.rarity}`, `${RARITY[item.rarity]} ${KIND[item.kind].toLowerCase()}`),
        el('h3', {}, def.name),
        span('power', `Power ${num(item.power)}`),
        ...familyTags(item),
      ),
      keyed(button('Back', X, 'sootfall__sheet-close', () => this.shut()), 'sheet-close'),
    );

    const lines = modLines(scaledMods(item));
    if (def.kind === 'keepsake') {
      lines.push(`Recovers in ${def.cooldown} seconds`);
      if (def.glow) lines.push(`Costs ${def.glow} glow`);
    }

    const body: Node[] = [...(stat ? [el('strong', {}, stat)] : []), el('p', { className: 'sootfall__blurb' }, def.blurb), el('p', { className: 'sootfall__trait' }, def.trait)];
    if (!worn) body.push(this.compare(item));
    if (lines.length) body.push(el('ul', { className: 'sootfall__mods' }, ...lines.map((l) => el('li', {}, l))));
    body.push(...item.slots.map((_, i) => this.slot(item, i)));

    const actions = div('actions');
    if (worn) actions.append(span('worn-note', icon(Check, 16), 'You’re wearing this'));
    else {
      if (item.kind === 'keepsake') {
        for (const i of [0, 1, 2] as const) {
          const held = view.loadout.keepsakes[i];
          const b = keyed(button(`Wear in slot ${i + 1}`, null, i === 0 ? 'btn--primary' : '', () => this.wear(item, i)), `wear${i}`);
          b.title = held ? `Replaces ${itemName(held)}` : 'Empty slot';
          actions.append(b);
        }
      } else actions.append(keyed(button('Wear', Shirt, 'btn--primary', () => this.wear(item)), 'wear'));
      const { refund, bonus } = meltValue(item);
      const why = [refund ? `${refund} you spent on it` : '', bonus ? `${bonus} for quality` : ''].filter(Boolean).join(', ');
      actions.append(
        keyed(button(this.arming ? 'Press again to melt' : 'Melt down', Flame, '', () => this.melt(item)), 'melt'),
        span('note', `Melting pays ${meltText(item)}${why ? ` (${why})` : ''}. It can’t be undone.`),
      );
    }

    this.detail.replaceChildren(head, div('detail-body', ...body), actions);
  }

  private compare(item: Item): HTMLElement {
    const { loadout } = this.view!;
    const worn = item.kind === 'keepsake' ? null : loadout[item.kind];
    if (!worn) return el('p', {}, 'Keepsakes are chosen for what they do more than for power.');
    const diff = gap(item.power, worn.power);
    const p = el('p', { className: `sootfall__compare sootfall__compare--${diff > 0 ? 'up' : diff < 0 ? 'down' : 'same'}` });
    const sign = diff > 0 ? '+' : '-';
    const percent = whole(Math.abs(diff / shownPower(worn.power)) * 100);
    const theirs = statText(worn);
    p.append(
      icon(diff > 0 ? ArrowUp : diff < 0 ? ArrowDown : Minus, 16),
      span('compare-text',
        diff === 0 ? `Same power as your ${itemName(worn)}` : `${sign}${whole(Math.abs(diff))} power (${sign}${percent}%) against your ${itemName(worn)}`,
        ...(theirs ? [span('compare-theirs', `Yours: power ${num(worn.power)}, ${theirs.toLowerCase()}`)] : []),
      ),
    );
    return p;
  }

  private slot(item: Item, index: number): HTMLElement {
    const slot = item.slots[index]!;
    const { points } = this.view!.hero;
    const box = el('fieldset', { className: 'sootfall__temper' });
    const fill = (id: string, tier: number) => {
      const { text, values, tiers } = TEMPERS[id]!;
      const blast = tiers[tier as 0 | 1 | 2].dodgeBlast;
      return text.replace('{n}', blast ? whole(blast * powerScale(item.power)) : values[tier]!);
    };
    const cost = (n: number) => `${n} ${n === 1 ? 'point' : 'points'}`;

    const choice = (option: number, label: string, name: string, text: string, price: number, up = false) => {
      const b = keyed(el('button', { type: 'button', className: 'btn sootfall__btn sootfall__choice' }), `temper${index}-${option}`);
      b.append(
        el('strong', {}, ...(up ? [icon(ChevronUp, 16)] : []), label),
        span('choice-text', text),
        span('choice-cost', price > points ? `Needs ${cost(price)}` : cost(price)),
        ...(up ? [] : [familyTag(enchantOf(slot.options[option]!))]),
      );
      b.disabled = price > points;
      b.addEventListener('click', () => {
        const ok = this.act.temper(item.uid, index, option);
        if (ok) this.flare = item.uid;
        this.message.textContent = ok ? `Tempered: ${name}` : 'That temper didn’t take. Check your points.';
        this.render();
      });
      return b;
    };

    if (!slot.chosen) {
      box.append(el('legend', {}, `Temper ${index + 1}: pick one`));
      slot.options.forEach((id, i) => {
        const def = TEMPERS[id]!;
        box.append(choice(i, def.name, def.name, fill(id, 0), def.cost[0]));
      });
      return box;
    }
    const def = TEMPERS[slot.chosen]!;
    const pips = span('tiers', ...[0, 1, 2].map((i) => span(i < slot.tier ? 'pip sootfall__pip--on' : 'pip')));
    pips.setAttribute('aria-label', `Tier ${slot.tier} of 3`);
    pips.setAttribute('role', 'img');
    box.append(el('legend', {}, `${def.name} `, pips, familyTag(enchantOf(slot.chosen))), el('p', {}, fill(slot.chosen, Math.max(0, slot.tier - 1))));
    if (slot.tier < 3) {
      const next = slot.tier as 0 | 1 | 2; // index of the tier being bought
      box.append(choice(slot.options.indexOf(slot.chosen), 'Upgrade', def.name, fill(slot.chosen, next), def.cost[next]!, true));
    } else box.append(span('note', 'Fully tempered'));
    return box;
  }

  private wear(item: Item, slot?: 0 | 1 | 2): void {
    const ok = this.act.equip(item.uid, slot);
    this.message.textContent = ok ? `Wearing the ${itemName(item)}` : 'Couldn’t wear that.';
    this.render();
    this.root.querySelector<HTMLElement>(`[data-key="item${item.uid}"]`)?.focus({ preventScroll: true });
  }

  private melt(item: Item): void {
    // Throwing away something good takes a second press; there's no undo.
    if (item.rarity !== 'common' && !this.arming) {
      this.arming = true;
      this.render();
      return;
    }
    const name = itemName(item);
    const paid = meltText(item);
    const ok = this.act.salvage(item.uid);
    this.message.textContent = ok ? `Melted the ${name} for ${paid}` : 'That wouldn’t melt.';
    this.arming = false;
    if (ok) {
      this.selected = this.view!.loadout.melee.uid;
      this.open = false;
    }
    this.render();
    if (ok) this.closeButton.focus({ preventScroll: true });
  }
}
