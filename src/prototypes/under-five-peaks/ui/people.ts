/** Panels opened by the world: a chest, and somebody to talk to. */
import { ArrowDownToLine, Backpack, Coins, Hammer, Shirt, X } from 'lucide';
import { el } from '../../../lib/dom';
import { icon } from '../../../lib/icon';
import { ITEMS } from '../data/items';
import type { NpcId, Part } from '../ids';
import type { ShopLine, Stack } from '../types';
import { button, div, seal, setText, span, type Ports } from './dom';
import { trap } from './focus';
import { Cell, describe, dragging } from './grid';
import { isBetter, itemName, PART_NAME, PARTS, PEOPLE } from './text';

function shell(root: HTMLElement, title: HTMLElement, close: () => void, ...extra: Node[]): HTMLElement {
  const shut = el('button', { type: 'button', className: 'ufp-shut' }, icon(X, 20));
  shut.setAttribute('aria-label', 'Close'); shut.addEventListener('click', close);
  root.setAttribute('role', 'dialog'); root.setAttribute('aria-modal', 'true');
  root.addEventListener('keydown', (e) => trap(root, e));
  root.hidden = true;
  return div('panel-top', title, div('panel-end', ...extra, shut));
}

export class ChestPanel {
  readonly root = div('panel small');
  private readonly theirs: Cell[] = [];
  private readonly mine: Cell[] = [];
  private readonly chest = div('cells');
  private readonly all: HTMLButtonElement;
  constructor(private readonly ports: Ports, close: () => void, signal: AbortSignal) {
    this.all = button('Take all', ArrowDownToLine, 'primary', () => { this.did(ports.game().chestTakeAll()); });
    const title = el('h2', { className: 'ufp-panel-title' }, 'Chest');
    const bag = div('cells');
    for (let i = 0; i < 40; i++) { const c = new Cell(ports, `s${i}`, 'Empty', i < 8 ? String(i + 1) : ''); c.root.addEventListener('click', () => { if (c.stack) this.did(ports.game().chestPut(i)); }); this.mine.push(c); bag.append(c.root); }
    this.root.append(shell(this.root, title, close, this.all), div('swap', div('store', div('head', el('h2', {}, 'In the chest'), span('hint', 'Tap to take')), this.chest), div('store', div('head', el('h2', {}, 'In the bag'), span('hint', 'Tap to put away')), bag)));
    this.root.setAttribute('aria-label', 'Chest');
    dragging(this.root, (k) => { const s = (k[0] === 'c' ? this.theirs : this.mine)[Number(k.slice(1))]?.stack; return s ? ports.icon(s.id) : null; }, (from, to) => {
      if (!to) return;
      const i = Number(from.slice(1));
      if (from[0] === to[0]) { if (from[0] === 's') this.did(ports.game().move(i, Number(to.slice(1)))); } else this.did(from[0] === 'c' ? ports.game().chestTake(i) : ports.game().chestPut(i));
    }, signal);
  }
  private did(ok: boolean): void { this.ports.sound(ok ? 'move' : 'deny'); if (ok) this.ports.changed(); this.refresh(); }
  open(): void { this.root.hidden = false; this.refresh(); (this.all.disabled ? this.root.querySelector<HTMLElement>('.ufp-shut') : this.all)?.focus(); }
  refresh(): void {
    const loot = this.ports.game().chest()?.loot ?? [], { bag } = this.ports.state(), size = Math.max(8, loot.length);
    while (this.theirs.length < size) { const i = this.theirs.length, c = new Cell(this.ports, `c${i}`, 'Empty'); c.root.addEventListener('click', () => { if (c.stack) this.did(this.ports.game().chestTake(i)); }); this.theirs.push(c); this.chest.append(c.root); }
    this.theirs.forEach((c, i) => { const s = loot[i] ?? null; c.root.hidden = i >= size; c.set(s, s !== null && isBetter(bag, s)); });
    this.mine.forEach((c, i) => c.set(bag.slots[i] ?? null));
    this.all.disabled = !loot.some(Boolean);
  }
}

type Side = 'buy' | 'sell' | 'forge';
export class TalkPanel {
  readonly root = div('panel small talk');
  npc: NpcId | null = null;
  private side: Side = 'buy';
  private readonly name = el('h2', { className: 'ufp-panel-title' });
  private readonly will = span('will-n');
  private readonly words = el('p', { className: 'ufp-words ufp-paper' });
  private readonly body = div('talk-body');
  private lines: ShopLine[] | null = null;
  private forge = false;
  private looks = false;
  private picked = -1;
  constructor(private readonly ports: Ports, close: () => void, private readonly openLooks: () => void) {
    this.root.append(shell(this.root, div('talk-name', seal(), this.name), close, div('will', span('will-name', 'Will'), this.will)), this.words, this.body);
    this.words.setAttribute('role', 'status');
  }
  open(npc: NpcId): void {
    const said = this.ports.game().talk(npc), who = this.ports.state().npcs.find((n) => n.id === npc);
    this.npc = npc; this.lines = said.shop; this.forge = said.reforge; this.looks = said.looks;
    this.side = said.shop ? 'buy' : 'forge'; this.picked = -1;
    setText(this.name, who?.name ?? PEOPLE[npc]); this.root.setAttribute('aria-label', who?.name ?? PEOPLE[npc]);
    setText(this.words, said.text);
    this.ports.say(npc, said.text);
    this.root.hidden = false;
    this.refresh();
    (this.body.querySelector<HTMLElement>('button:not(:disabled), input') ?? this.root.querySelector<HTMLElement>('.ufp-shut'))?.focus();
  }
  private did(ok: boolean): void { this.ports.sound(ok ? 'coin' : 'deny'); if (ok) this.ports.changed(); this.refresh(); }
  refresh(): void {
    const npc = this.npc;
    if (!npc) return;
    const state = this.ports.state(), game = this.ports.game(), will = Math.floor(state.hero.will), focus = (document.activeElement as HTMLElement | null)?.dataset.at;
    setText(this.will, String(will));
    const sides: [Side, string][] = [...(this.lines ? [['buy', 'Buy'], ['sell', 'Sell']] as [Side, string][] : []), ...(this.forge ? [['forge', 'Re-forge']] as [Side, string][] : [])];
    const kids: HTMLElement[] = [];
    if (sides.length > 1) kids.push(el('fieldset', { className: 'ufp-filter' }, el('legend', { className: 'visually-hidden' }, 'What for'), ...sides.map(([id, label]) => {
      const input = el('input', { type: 'radio', name: 'ufp-side', checked: this.side === id });
      input.dataset.at = `side-${id}`;
      input.addEventListener('change', () => { this.side = id; this.picked = -1; this.ports.sound('tab'); this.refresh(); });
      return el('label', {}, input, el('span', {}, label));
    })));
    if (this.looks) kids.push(div('talk-looks', button('Try things on', Shirt, 'primary', this.openLooks)));
    if (this.side === 'buy' && this.lines) kids.push(this.lines.length ? div('goods', ...this.lines.map((l, i) => {
      const info = ITEMS[l.id], b = button(String(l.price), Coins, l.price <= will ? 'primary price' : 'price', () => this.did(game.buy(npc, i)));
      b.dataset.at = `buy-${i}`; b.setAttribute('aria-label', `Buy ${info.name} for ${l.price} will`);
      b.disabled = l.price > will;
      return div('good', el('img', { src: this.ports.icon(l.id), alt: '' }), div('power-words', span('power-name', l.n > 1 ? `${info.name} ×${l.n}` : info.name), span('power-text', info.text)), b);
    })) : div('empty', 'Sold out. That was quick.'));
    if (this.side === 'sell' && this.lines) {
      const cells = state.bag.slots.map((s, i) => { const c = new Cell(this.ports, `s${i}`, 'Empty'); c.set(s); c.root.dataset.at = `sell-${i}`; c.root.setAttribute('aria-pressed', String(i === this.picked)); c.root.addEventListener('click', () => { this.picked = i; this.ports.sound('press'); this.refresh(); }); return c.root; });
      const s = state.bag.slots[this.picked] ?? null, sell = button('Sell', Coins, 'primary', () => this.did(game.sell(this.picked)));
      sell.dataset.at = 'sell';
      kids.push(div('sell', div('cells', ...cells), div(s ? 'detail ufp-paper' : 'detail ufp-paper blank', ...(s ? describe(this.ports, state, s, false, sell) : [el('p', { className: 'ufp-does' }, 'Pick something to part with.')]))));
    }
    if (this.side === 'forge' && this.forge) {
      const rows: [Part | 'weapon', string, Stack | null][] = [['weapon', 'Weapon', state.bag.weapon], ...PARTS.map((p): [Part, string, Stack | null] => [p, PART_NAME[p], state.bag.armour[p]])];
      kids.push(el('p', { className: 'ufp-hint' }, 'Hammers a new word onto it. The word might be worse.'), div('goods', ...rows.map(([part, label, s]) => {
        const cost = s ? game.reforgeCost(part) : 0, b = button(s ? String(cost) : '', Hammer, s && cost <= will ? 'primary price' : 'price', () => this.did(game.reforge(part)));
        b.dataset.at = `forge-${part}`; b.disabled = !s || cost > will; b.setAttribute('aria-label', `Re-forge ${label.toLowerCase()} for ${cost} will`);
        return div('good', s ? el('img', { src: this.ports.icon(s.id), alt: '' }) : span('no-pic', icon(Backpack, 20)), div('power-words', span('power-name', s ? itemName(s) : `${label}: nothing on`), ...(s ? [span('power-text', describe(this.ports, state, s, true).find((e) => e.className === 'ufp-mod')?.textContent ?? 'No word on it yet.')] : [])), b);
      })));
    }
    const top = this.body.scrollTop;
    this.body.replaceChildren(...kids);
    this.body.scrollTop = top;
    if (focus) this.body.querySelector<HTMLElement>(`[data-at="${focus}"]`)?.focus({ preventScroll: true });
  }
}
