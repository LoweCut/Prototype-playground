import { ArrowDownToLine, Check, ChevronsUp, Coins, Flame, Shirt, Sparkles, Sword, Target, TriangleAlert, X } from 'lucide';
import { el } from '../../../lib/dom';
import { icon } from '../../../lib/icon';
import { forgePrice, meltValue, stallPrice, UPGRADES } from '../sim/economy';
import { biomeAt } from '../sim/biomes';
import { ITEMS } from '../sim/items';
import { findPower } from '../sim/progression';
import type { DefId, GameView, Item, ItemKind, Station, StationId, UpgradeId } from '../types';
import { button, byKind, div, itemName, KIND, num, RARITY, span } from './dom';
import { enchantedText, familyTags, glowing } from './enchant';

export interface ShopActions {
  thumb(def: DefId): HTMLImageElement;
  equip(uid: number): boolean;
  forge(kind: ItemKind, fine: boolean): boolean;
  salvage(uid: number): boolean;
  buy(index: number): boolean;
  upgrade(id: UpgradeId): boolean;
  /** Runs the slow level build with the pressed button shown busy. */ descend(depth: number, pressed: HTMLElement): void;
  close(): void;
}

const GREETING: Record<StationId, string> = {
  forge: 'Bring me cinders. I’ll bring you something with an edge, or at least a corner.',
  melt: 'Everything’s soup if you’re patient.',
  wick: 'Come and stand by me, dear. I’ll put a bit more wax on you.',
  stall: 'Fresh stock after every dungeon. Fresh to you, anyway.',
  plug: 'Cold air comes up through the holes. Something down there is boiling.',
};
const KINDS: [ItemKind, typeof Sword][] = [['melee', Sword], ['armour', Shirt], ['ranged', Target], ['keepsake', Sparkles]];
const points = (n: number) => `${n} temper ${n === 1 ? 'point' : 'points'}`;

/** What a melt pays, in words. */
export function meltText(item: Item): string {
  const { cinders, refund, bonus } = meltValue(item);
  const parts = [`${cinders} cinders`];
  if (refund + bonus) parts.push(points(refund + bonus));
  return parts.join(' and ');
}

/** Whether what you're wearing is up to a depth: behind what's found there, level with it, or past it. */
function readiness(power: number, depth: number): HTMLElement {
  const [state, mark, text] =
    power < findPower(depth, 0, 0) - 1.2 ? ['low', TriangleAlert, 'Your gear is well below this. Expect a hard fight.'] as const
    : power >= findPower(depth, 1, 0) ? ['over', ChevronsUp, 'Your gear outclasses this depth.'] as const
    : ['ready', Check, 'Your gear is ready for this.'] as const;
  return span(`ready sootfall__ready--${state}`, icon(mark, 16), text);
}

/** The panel for whichever hub station you're standing at. */
export class Shop {
  readonly root = div('bag');
  private readonly heading = el('h2');
  private readonly purse = span('bag-purse');
  private readonly message = span('bag-message');
  private readonly body = div('bag-scroll');
  private readonly closeButton: HTMLButtonElement;
  private view!: GameView;
  private station!: Station;
  /** The good item whose melt button needs a second press. */
  private arming: number | null = null;
  private made: Item | null = null;

  constructor(private readonly act: ShopActions) {
    this.closeButton = button('Close', X, '', () => act.close());
    this.message.setAttribute('role', 'status');
    this.root.setAttribute('role', 'dialog');
    this.root.append(
      div('bag-panel sootfall__shop', div('bag-head', this.heading, this.purse, this.closeButton), this.message, this.body),
    );
  }

  show(view: GameView, station: Station): void {
    this.view = view;
    this.station = station;
    this.arming = this.made = null;
    this.message.textContent = '';
    this.heading.textContent = station.name;
    this.root.setAttribute('aria-label', station.name);
    this.render();
    this.body.scrollTop = 0;
    (station.id === 'plug' ? this.body.querySelector('button') : this.closeButton)?.focus({ preventScroll: true });
  }

  private render(): void {
    const { hero } = this.view;
    const focused = (document.activeElement as HTMLElement | null)?.dataset.key;
    const top = this.body.scrollTop;
    this.purse.replaceChildren(
      span('stat', icon(Coins, 16), `${hero.cinders} cinders`),
      // Temper points only come from melting; nothing else here deals in them.
      ...(this.station.id === 'melt' ? [span('stat', icon(Sparkles, 16), points(hero.points))] : []),
    );
    const sections: Record<StationId, () => HTMLElement[]> = {
      forge: () => this.forge(), melt: () => this.melt(), wick: () => this.wick(), stall: () => this.stall(), plug: () => this.plug(),
    };
    this.body.replaceChildren(el('p', { className: 'sootfall__greeting' }, GREETING[this.station.id]), ...sections[this.station.id]());
    this.body.scrollTop = top;
    if (focused) (this.body.querySelector<HTMLElement>(`[data-key="${focused}"]:not(:disabled)`) ?? this.closeButton).focus({ preventScroll: true });
  }

  private say(text: string): void {
    this.message.textContent = text;
    this.render();
  }

  /** A button that spends cinders: shows the price, and what you're short by. */
  private spend(key: string, label: string, price: number, run: () => void): HTMLButtonElement {
    const short = price - this.view.hero.cinders;
    const b = button(label, Coins, '', run);
    b.dataset.key = key;
    b.disabled = short > 0;
    b.append(span('price', short > 0 ? `${price}, need ${short} more` : `${price}`));
    return b;
  }

  private row(item: Item, note: string, ...actions: HTMLElement[]): HTMLElement {
    return div(
      `ware sootfall__rarity--${item.rarity}`,
      glowing(item, this.act.thumb(item.def)),
      div(
        'ware-text',
        span('tag', `${RARITY[item.rarity]} ${KIND[item.kind].toLowerCase()} · Power ${num(item.power)}`),
        el('strong', {}, itemName(item)),
        ...familyTags(item),
        span('note', note),
      ),
      div('ware-actions', ...actions),
    );
  }

  private wearButton(item: Item): HTMLButtonElement {
    const b = button('Wear', Shirt, 'btn--primary', () => {
      this.made = null;
      this.say(this.act.equip(item.uid) ? `Wearing the ${itemName(item)}` : 'Couldn’t wear that. It’s in your bag.');
    });
    b.dataset.key = 'made';
    return b;
  }

  /** The newest item, found by what wasn't in the bag before `run`. */
  private gain(run: () => boolean): Item | null {
    const before = new Set(this.view.bag.map((i) => i.uid));
    return run() ? this.view.bag.find((i) => !before.has(i.uid)) ?? null : null;
  }

  private forge(): HTMLElement[] {
    const out: HTMLElement[] = [];
    if (this.made) out.push(el('h3', {}, 'Just made'), this.row(this.made, ITEMS[this.made.def].trait, this.wearButton(this.made)));
    for (const fine of [false, true]) {
      const price = forgePrice(this.view.threat, fine);
      out.push(
        el('h3', {}, fine ? 'Fine work' : 'Plain work'),
        el('p', {}, fine ? 'Always rare or unique.' : 'Whatever the tin gives. Usually common.'),
        div('forge-buttons', ...KINDS.map(([kind, node]) => {
          const b = this.spend(`forge-${kind}-${fine}`, KIND[kind], price, () => {
            this.made = this.gain(() => this.act.forge(kind, fine));
            this.say(this.made ? `Forged: ${itemName(this.made)}` : 'The forge stayed cold.');
            this.body.scrollTop = 0;
          });
          b.querySelector('svg.icon')?.replaceWith(icon(node));
          return b;
        })),
      );
    }
    return out;
  }

  private melt(): HTMLElement[] {
    const { bag } = this.view;
    const rules = el('p', { className: 'sootfall__note' }, 'Stronger gear pays more cinders. Every temper point you put in comes back, and rare or unique weapons, throwers and outfits give extra.');
    if (!bag.length) return [rules, div('empty', 'Nothing spare to melt. What you’re wearing is safe.')];
    const out: HTMLElement[] = [rules];
    const plain = bag.filter((i) => i.rarity === 'common');
    if (plain.length > 1) {
      const total = plain.reduce((sum, i) => { const v = meltValue(i); return [sum[0]! + v.cinders, sum[1]! + v.refund]; }, [0, 0]);
      const all = button(`Melt all ${plain.length} common finds`, Flame, 'btn--primary', () => {
        for (const item of plain) this.act.salvage(item.uid);
        this.say(`Melted ${plain.length} finds for ${total[0]} cinders${total[1] ? ` and ${points(total[1])}` : ''}`);
      });
      all.append(span('price', `+${total[0]}`));
      all.dataset.key = 'melt-all';
      out.push(all);
    }
    const ware = (item: Item) => {
      const armed = this.arming === item.uid;
      const b = button(armed ? 'Press again' : 'Melt', Flame, '', () => {
        // Good finds take a second press; there's no undo.
        if (item.rarity !== 'common' && !armed) {
          this.arming = item.uid;
          return this.render();
        }
        this.arming = null;
        const paid = meltText(item);
        this.say(this.act.salvage(item.uid) ? `Melted the ${itemName(item)} for ${paid}` : 'That wouldn’t melt.');
      });
      b.dataset.key = `melt-${item.uid}`;
      b.setAttribute('aria-label', `${armed ? 'Press again to melt' : 'Melt'} ${itemName(item)}${enchantedText(item)}`);
      return this.row(item, `Pays ${meltText(item)}`, b);
    };
    for (const { label, items } of byKind(bag)) out.push(el('h3', {}, label), ...items.map(ware));
    return out;
  }

  private wick(): HTMLElement[] {
    return UPGRADES.map((u) => {
      const level = this.view.upgrades[u.id];
      const price = u.costs[level];
      const pips = span('tiers', ...u.costs.map((_, i) => span(i < level ? 'pip sootfall__pip--on' : 'pip')));
      pips.setAttribute('role', 'img');
      pips.setAttribute('aria-label', `Level ${level} of ${u.costs.length}`);
      return div(
        'ware',
        div('ware-text', el('strong', {}, u.name), span('note', u.text), pips),
        div('ware-actions', price === undefined ? span('note', 'All bought') : this.spend(`up-${u.id}`, 'Buy', price, () =>
          this.say(this.act.upgrade(u.id) ? `${u.name}: ${u.text.toLowerCase()}` : 'Not enough cinders.'))),
      );
    });
  }

  private stall(): HTMLElement[] {
    const out: HTMLElement[] = [];
    if (this.made) out.push(el('h3', {}, 'Just bought'), this.row(this.made, 'In your bag', this.wearButton(this.made)), el('h3', {}, 'On the stall'));
    this.view.stock.forEach((item, i) => {
      if (!item) return out.push(div('ware sootfall__ware--sold', 'Sold'));
      return out.push(this.row(item, ITEMS[item.def].trait, this.spend(`buy-${i}`, 'Buy', stallPrice(item), () => {
        this.made = this.gain(() => this.act.buy(i));
        this.say(this.made ? `Bought the ${itemName(this.made)}` : 'Not enough cinders.');
        this.body.scrollTop = 0;
      })));
    });
    return out;
  }

  private plug(): HTMLElement[] {
    const deepest = this.view.threat;
    const go = (depth: number) => {
      const { name, mood } = biomeAt(depth);
      const b = button('Go down', ArrowDownToLine, depth === deepest ? 'btn--primary' : '');
      b.setAttribute('aria-label', `Go down to depth ${depth}, ${name}`);
      b.addEventListener('click', () => this.act.descend(depth, b));
      const text = div(
        'ware-text',
        span('tag', depth === deepest ? `Depth ${depth} · Your deepest` : `Depth ${depth}`),
        el('strong', {}, name),
        span('note', mood),
        span('power', `Finds around power ${num(findPower(depth, 0, 0))} to ${num(findPower(depth, 1, 0))}`),
        readiness(this.view.power, depth),
      );
      return div('ware', text, div('ware-actions', b));
    };
    // The last few are enough; nobody goes back further for loot.
    const depths = Array.from({ length: Math.min(6, deepest) }, (_, i) => deepest - i);
    return [
      el('p', {}, 'Each depth down has much tougher bugs and much stronger gear. Beat your deepest to open the next.'),
      el('p', { className: 'sootfall__power' }, `Your gear power: ${num(this.view.power)}`),
      ...depths.map(go),
    ];
  }
}
