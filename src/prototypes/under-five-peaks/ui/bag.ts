/** The bag: tabs along the top, one page at a time. This file holds the shell and the first page. */
import { ArrowDownWideNarrow, Backpack, Hammer, HandGrab, House, Map as MapIcon, Shirt, Sparkles, Trash2, Undo2, X, type IconNode } from 'lucide';
import { el } from '../../../lib/dom';
import { icon } from '../../../lib/icon';
import { ITEMS, SETS } from '../data/items';
import type { ItemId, Part, SetId } from '../ids';
import type { Recipe, Stack } from '../types';
import { CraftPage } from './craft';
import { button, div, setText, span, type Ports } from './dom';
import { trap } from './focus';
import { Cell, describe, dragging } from './grid';
import { MapPage } from './map';
import { LooksPage, PowersPage, RoomPage } from './pages';
import { isBetter, isGear, PART_NAME } from './text';

export type Tab = 'bag' | 'craft' | 'looks' | 'powers' | 'room' | 'map';
/** A page builds its DOM once and redraws from the state when asked. */
export interface Page { readonly root: HTMLElement; refresh(): void; open?(): void; close?(): void }

const TABS: [Tab, string, IconNode][] = [['bag', 'Bag', Backpack], ['craft', 'Craft', Hammer], ['looks', 'Looks', Shirt], ['powers', 'Powers', Sparkles], ['room', 'Room', House], ['map', 'Map', MapIcon]];

export class Bag {
  readonly root = div('panel');
  tab: Tab = 'bag';
  private readonly tabs = new Map<Tab, HTMLButtonElement>();
  private readonly pages: Record<Tab, Page>;
  private readonly will = span('will-n');

  constructor(private readonly ports: Ports, close: () => void, pin: (r: Recipe) => void, pinned: () => Recipe | null, signal: AbortSignal) {
    this.pages = {
      bag: new BagPage(ports, signal), craft: new CraftPage(ports, pin, pinned, signal), looks: new LooksPage(ports), powers: new PowersPage(ports), room: new RoomPage(ports), map: new MapPage(ports, signal),
    };
    const strip = div('tabs');
    strip.setAttribute('role', 'tablist'); strip.setAttribute('aria-label', 'Bag pages');
    for (const [id, label, node] of TABS) {
      const b = el('button', { type: 'button', className: 'ufp-tab', id: `ufp-tab-${id}` }, icon(node, 18), span('', label));
      b.setAttribute('role', 'tab'); b.setAttribute('aria-controls', `ufp-page-${id}`);
      b.addEventListener('click', () => { if (this.tab !== id) ports.sound('tab'); this.open(id); });
      const page = this.pages[id].root;
      page.id = `ufp-page-${id}`; page.classList.add('ufp-page'); page.setAttribute('role', 'tabpanel'); page.setAttribute('aria-labelledby', b.id);
      this.tabs.set(id, b); strip.append(b);
    }
    const shut = el('button', { type: 'button', className: 'ufp-shut' }, icon(X, 20));
    shut.setAttribute('aria-label', 'Close'); shut.addEventListener('click', close);
    this.root.setAttribute('role', 'dialog'); this.root.setAttribute('aria-modal', 'true'); this.root.setAttribute('aria-label', 'Bag');
    this.root.append(div('panel-top', strip, div('panel-end', div('will', span('will-name', 'Will'), this.will), shut)), div('pages', ...Object.values(this.pages).map((p) => p.root)));
    this.root.addEventListener('keydown', (e) => trap(this.root, e));
    this.root.hidden = true;
  }
  open(tab: Tab = this.tab): void {
    const fresh = this.root.hidden || this.tab !== tab;
    if (!this.root.hidden && this.tab !== tab) this.pages[this.tab].close?.();
    this.tab = tab; this.root.hidden = false;
    for (const [id, b] of this.tabs) { b.setAttribute('aria-selected', String(id === tab)); this.pages[id].root.hidden = id !== tab; }
    this.refresh();
    if (fresh) { this.pages[tab].open?.(); this.tabs.get(tab)!.focus({ preventScroll: true }); this.tabs.get(tab)!.scrollIntoView({ block: 'nearest', inline: 'nearest' }); }
  }
  step(by: number): void { const i = TABS.findIndex(([t]) => t === this.tab); this.ports.sound('tab'); this.open(TABS[(i + by + TABS.length) % TABS.length]![0]); }
  close(): void { if (this.root.hidden) return; this.pages[this.tab].close?.(); this.root.hidden = true; }
  refresh(): void {
    if (this.root.hidden) return;
    setText(this.will, String(Math.floor(this.ports.state().hero.will)));
    this.pages[this.tab].refresh();
  }
}

type Worn = Part | 'weapon' | 'gourd' | 'curio0' | 'curio1' | 'curio2' | 'curio3';
const WORN_NAME: Record<Worn, string> = { ...PART_NAME, weapon: 'Weapon', gourd: 'Gourd', curio0: 'Curio', curio1: 'Curio', curio2: 'Curio', curio3: 'Curio' };

/** Gear that goes on the hero. A pick is gear too, but it's held: it belongs on the belt. */
const isWorn = (id: ItemId): boolean => isGear(id) && ITEMS[id].kind !== 'pick';

class BagPage implements Page {
  readonly root = div('page-bag');
  private readonly cells: Cell[] = [];
  private readonly worn = new Map<Worn, Cell>();
  private readonly count = span('count');
  private readonly slip = div('detail ufp-paper');
  private readonly sums = el('dl', { className: 'ufp-sums' });
  private readonly sets = div('sets');
  private picked: string | null = null;
  private readonly host = div('doll');

  constructor(private readonly ports: Ports, signal: AbortSignal) {
    const grid = div('cells');
    for (let i = 0; i < 40; i++) {
      const c = new Cell(ports, `s${i}`, i < 8 ? `Belt ${i + 1}, empty` : 'Empty', i < 8 ? String(i + 1) : '');
      if (i < 8) c.root.classList.add('ufp-belted');
      c.root.addEventListener('click', (e) => { if (e.shiftKey || e.detail === 2) this.quick(i); else this.pick(c.key); });
      this.cells.push(c); grid.append(c.root);
    }
    const place = (w: Worn) => {
      const c = new Cell(ports, `e${w}`, `${WORN_NAME[w]}: nothing on`);
      c.root.addEventListener('click', (e) => { if (e.detail === 2 || e.shiftKey) this.off(w); else this.pick(c.key); });
      this.worn.set(w, c);
      return div('wear', c.root, span('wear-name', WORN_NAME[w]));
    };
    const sort = button('Sort', ArrowDownWideNarrow, '', () => { ports.game().sort(); ports.sound('move'); this.refresh(); });
    let turnAt = 0;
    this.host.addEventListener('pointerdown', (e) => { turnAt = e.clientX; this.host.setPointerCapture(e.pointerId); });
    this.host.addEventListener('pointermove', (e) => { if (e.buttons) { ports.doll.turn((e.clientX - turnAt) * 0.012); turnAt = e.clientX; } });
    this.root.append(
      div('store', div('head', el('h2', {}, 'In the bag'), this.count, sort), grid),
      div('person', div('figure', div('wears', place('head'), place('body'), place('legs')), this.host, div('wears', place('weapon'), place('gourd'))),
        div('curios', place('curio0'), place('curio1'), place('curio2'), place('curio3')), this.sums, this.sets),
      this.slip,
    );
    dragging(this.root, (k) => { const s = this.at(k); return s ? ports.icon(s.id) : null; }, (from, to) => this.drop(from, to), signal);
  }
  private at(k: string): Stack | null {
    const { bag } = this.ports.state(), w = k.slice(1);
    if (k[0] === 's') return bag.slots[Number(w)] ?? null;
    if (w === 'weapon' || w === 'gourd') return bag[w];
    if (w.startsWith('curio')) return bag.curios[Number(w[5])] ?? null;
    return bag.armour[w as Part];
  }
  private pick(k: string): void { this.picked = this.picked === k ? null : k; this.ports.sound('press'); this.refresh(); }
  private did(ok: boolean, sound: 'move' | 'press' = 'move'): void { if (ok) { this.ports.sound(sound); this.ports.changed(); } this.refresh(); }
  /** Double click or shift-click: do the obvious thing. */
  private quick(i: number): void {
    const s = this.at(`s${i}`);
    if (!s) return;
    if (isWorn(s.id)) this.wear(i); else this.belt(i);
  }
  private wear(i: number): void { this.picked = null; this.did(this.ports.game().equip(i), 'press'); }
  private off(w: Worn): void { if (w !== 'weapon' && w !== 'gourd') { this.picked = null; this.did(this.ports.game().unequip(w)); } }
  /** To the first free place on the belt, or off it. */
  private belt(i: number): void {
    const { slots } = this.ports.state().bag, free = (a: number, b: number) => { for (let k = a; k < b; k++) if (!slots[k]) return k; return -1; };
    const to = i < 8 ? free(8, 40) : free(0, 8);
    if (to < 0) { this.ports.note(i < 8 ? 'No room in the bag.' : 'The belt is full. Drag it onto something to swap.'); this.ports.sound('deny'); return; }
    this.picked = `s${to}`;
    this.did(this.ports.game().move(i, to));
  }
  private toss(i: number): void { this.picked = null; this.did(this.ports.game().toss(i)); }
  private drop(from: string, to: string | null): void {
    const game = this.ports.game(), f = Number(from.slice(1));
    this.picked = null;
    if (from[0] === 's') {
      if (to === null) return this.toss(f);
      if (to[0] === 's') return this.did(game.move(f, Number(to.slice(1))));
      return this.wear(f);
    }
    if (to?.[0] === 's') this.off(from.slice(1) as Worn);
  }
  open(): void { this.host.append(this.ports.doll.canvas); this.ports.doll.show(this.ports.state().hero.look); }
  close(): void { this.ports.doll.show(null); this.picked = null; }

  refresh(): void {
    const { bag, hero } = this.ports.state();
    this.cells.forEach((c, i) => { const s = bag.slots[i] ?? null; c.set(s, s !== null && isBetter(bag, s)); });
    for (const [w, c] of this.worn) {
      c.set(this.at(`e${w}`));
      if (w.startsWith('curio')) (c.root.parentElement as HTMLElement).hidden = Number(w[5]) >= bag.curios.length;
    }
    setText(this.count, `${bag.slots.filter(Boolean).length} of 40`);
    if (this.host.contains(this.ports.doll.canvas)) this.ports.doll.show(hero.look);
    const pct = (n: number) => `${n >= 0 ? '+' : ''}${Math.round(n * 100)}%`, s = hero.stats;
    const sums: [string, string][] = [['Health', String(Math.round(hero.maxHealth))], ['Defence', String(Math.round(s.defence))], ['Damage', pct(s.damage)], ['Critical', `${Math.round(s.crit * 100)}%`], ['Speed', pct(s.speed)], ['Digging', pct(s.dig)]];
    this.sums.replaceChildren(...sums.map(([a, b]) => el('div', {}, el('dt', {}, a), el('dd', {}, b))));
    const sets = (Object.entries(hero.sets) as [SetId, number][]).filter(([, n]) => n > 0);
    this.sets.replaceChildren(...sets.map(([id, n]) => div('set dark', span('set-name', `${SETS[id].name} ${n}/3`), span(n >= 2 ? 'set-line on' : 'set-line', `2: ${SETS[id].two}`), span(n >= 3 ? 'set-line on' : 'set-line', `3: ${SETS[id].three}`))));
    this.detail();
  }
  private detail(): void {
    const k = this.picked, stack = k ? this.at(k) : null, state = this.ports.state();
    for (const c of [...this.cells, ...this.worn.values()]) c.root.setAttribute('aria-pressed', String(stack !== null && c.key === k));
    this.slip.classList.toggle('ufp-blank', !stack);
    if (!stack || !k) {
      this.slip.replaceChildren(el('p', { className: 'ufp-does' }, 'Pick something to read its label.'), el('p', { className: 'ufp-against' }, this.ports.device() === 'touch' ? 'Hold and drag to move things. Tap one to wear or toss it.' : 'Drag to move, drop outside the bag to toss, double-click to wear.'));
      return;
    }
    const i = Number(k.slice(1)), w = k.slice(1) as Worn, own = k[0] === 'e', info = ITEMS[stack.id];
    const actions = own
      ? [w === 'weapon' || w === 'gourd' ? null : button('Take off', Undo2, '', () => this.off(w))]
      : [
        isWorn(stack.id) ? button(info.kind === 'armour' || info.kind === 'curio' ? 'Wear' : 'Use', Shirt, 'primary', () => this.wear(i)) : null,
        info.kind === 'material' || isWorn(stack.id) ? null : button(i < 8 ? 'Take off belt' : 'Put on belt', HandGrab, i < 8 ? '' : 'primary', () => this.belt(i)),
        button('Toss', Trash2, '', () => this.toss(i)),
      ];
    this.slip.replaceChildren(...describe(this.ports, state, stack, own, ...actions));
  }
}
