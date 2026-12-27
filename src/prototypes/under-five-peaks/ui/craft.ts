/** Making things: what can be made now, then what's short and of what. */
import { Hammer, Pin, PinOff } from 'lucide';
import { el } from '../../../lib/dom';
import { icon, setIcon } from '../../../lib/icon';
import { BOSSES } from '../data/foes';
import { ITEMS } from '../data/items';
import type { ItemId, ThingKind } from '../ids';
import type { Recipe } from '../types';
import type { Page } from './bag';
import { button, div, replay, span, type Ports } from './dom';
import { describe } from './grid';
import { holdings } from './text';

type Group = 'all' | 'wear' | 'tools' | 'build' | 'other';
const GROUPS: [Group, string][] = [['all', 'All'], ['wear', 'Armour'], ['tools', 'Tools'], ['build', 'Building'], ['other', 'Supplies']];
const groupOf = (id: ItemId): Group => {
  const k = ITEMS[id].kind;
  return k === 'armour' ? 'wear' : k === 'weapon' || k === 'pick' || k === 'gourd' || k === 'curio' ? 'tools' : k === 'block' || k === 'wall' || k === 'thing' ? 'build' : 'other';
};
const STATION: Partial<Record<ThingKind, string>> = { workbench: 'a workbench', kiln: 'a kiln', anvil: 'an anvil', loom: 'a loom', still: 'a still' };
const same = (a: Recipe | null, b: Recipe): boolean => a !== null && a.out === b.out && a.station === b.station;

export class CraftPage implements Page {
  readonly root = div('page-craft');
  private readonly list = div('recipes');
  private readonly slip = div('detail ufp-paper');
  private group: Group = 'all';
  private picked: Recipe | null = null;
  private order: Recipe[] = [];
  private repeat = 0;
  private make: HTMLButtonElement | null = null;

  constructor(private readonly ports: Ports, private readonly pin: (r: Recipe) => void, private readonly pinned: () => Recipe | null, signal: AbortSignal) {
    const filter = el('fieldset', { className: 'ufp-filter' }, el('legend', { className: 'visually-hidden' }, 'Show'), ...GROUPS.map(([id, label]) => {
      const input = el('input', { type: 'radio', name: 'ufp-group', value: id, checked: id === 'all' });
      input.addEventListener('change', () => { this.group = id; this.order = []; ports.sound('tab'); this.refresh(); });
      return el('label', {}, input, el('span', {}, label));
    }));
    this.root.append(div('craft-list', filter, this.list), this.slip);
    const stop = () => { clearTimeout(this.repeat); this.repeat = 0; };
    for (const type of ['pointerup', 'pointercancel', 'blur'] as const) window.addEventListener(type, stop, { signal });
    signal.addEventListener('abort', stop, { once: true });
  }
  open(): void { this.order = []; this.refresh(); }
  close(): void { clearTimeout(this.repeat); }

  private missing(r: Recipe, have: Map<ItemId, number>): { id: ItemId; short: number }[] { return r.need.map((n) => ({ id: n.id, short: n.n - (have.get(n.id) ?? 0) })).filter((n) => n.short > 0); }

  refresh(): void {
    const state = this.ports.state(), have = holdings(state);
    const all = this.ports.game().recipes().filter(({ recipe }) => this.group === 'all' || groupOf(recipe.out) === this.group);
    const ready = all.filter((r) => r.can && r.near), away = all.filter((r) => r.can && !r.near), short = all.filter((r) => !r.can);
    // While the page is open the order holds still, so a list never jumps under the finger mid-craft.
    if (!this.order.length) this.order = [...ready, ...away, ...short].map((r) => r.recipe);
    const known = new Map(all.map((r) => [r.recipe, r])), rank = (r: Recipe) => { const i = this.order.indexOf(r); return i < 0 ? 999 : i; };
    if (!this.picked || !known.has(this.picked)) this.picked = this.order.find((r) => known.has(r)) ?? all[0]?.recipe ?? null;
    const row = ({ recipe, can, near }: (typeof all)[number]) => {
      const info = ITEMS[recipe.out], lacks = this.missing(recipe, have);
      const why = recipe.after && !state.beaten.includes(recipe.after) ? `After ${BOSSES[recipe.after].name}` : !can ? `Short ${lacks.map((l) => `${l.short} ${ITEMS[l.id].name.toLowerCase()}`).join(', ')}` : !near && recipe.station ? `Needs ${STATION[recipe.station] ?? recipe.station}` : null;
      const b = el('button', { type: 'button', className: `ufp-recipe${can && near ? '' : ' ufp-lacks'}` }, el('img', { src: this.ports.icon(recipe.out), alt: '' }),
        span('recipe-words', span('recipe-name', recipe.n > 1 ? `${info.name} ×${recipe.n}` : info.name), span('recipe-why', why ?? 'Ready')), ...(same(this.pinned(), recipe) ? [icon(Pin, 16)] : []));
      b.dataset.out = recipe.out;
      b.setAttribute('aria-pressed', String(recipe === this.picked));
      b.addEventListener('click', () => { this.picked = recipe; this.ports.sound('press'); this.refresh(); this.focusOn(recipe.out); if (matchMedia('(max-width: 760px)').matches) this.slip.scrollIntoView({ block: 'nearest' }); });
      return b;
    };
    const part = (title: string, rows: typeof all) => (rows.length ? [el('h2', { className: 'ufp-part' }, title, span('count', String(rows.length))), div('recipe-rows', ...rows.sort((a, b) => rank(a.recipe) - rank(b.recipe)).map(row))] : []);
    const top = this.list.scrollTop, focused = (document.activeElement as HTMLElement | null)?.dataset.out;
    this.list.replaceChildren(...part('Ready to make', ready), ...part('Wrong place', away), ...part('Short of something', short));
    if (!all.length) this.list.append(div('empty', 'Nothing here yet. Pick up anything new and what it makes turns up here.'));
    this.list.scrollTop = top;
    if (focused) this.focusOn(focused);
    this.detail(this.picked ? known.get(this.picked) ?? null : null, have);
  }
  private focusOn(out: string): void { this.list.querySelector<HTMLElement>(`[data-out="${out}"]`)?.focus({ preventScroll: true }); }

  private detail(r: { recipe: Recipe; can: boolean; near: boolean } | null, have: Map<ItemId, number>): void {
    this.slip.classList.toggle('ufp-blank', !r);
    if (!r) { this.make = null; this.slip.replaceChildren(el('p', { className: 'ufp-does' }, 'Dig, chop, hit. Then come back.')); return; }
    const { recipe, can, near } = r, state = this.ports.state(), ok = can && near, was = this.make, kept = was !== null && was.dataset.out === recipe.out;
    // The same button survives a redraw, so holding it keeps making.
    const make = kept ? was : button('', Hammer, 'primary make');
    if (!kept) {
      make.dataset.out = recipe.out;
      make.addEventListener('pointerdown', (e) => { if (e.button === 0) this.hold(recipe, 420); });
      make.addEventListener('click', (e) => { if (e.detail === 0) this.craft(recipe); });
      this.make = make;
    }
    make.disabled = !ok;
    (make.lastElementChild as HTMLElement).textContent = ok ? 'Make (hold for more)' : 'Make';
    const isPinned = same(this.pinned(), recipe), pin = button(isPinned ? 'Unpin' : 'Pin', Pin, '', () => { this.pin(recipe); this.ports.sound(isPinned ? 'off' : 'on'); this.refresh(); });
    if (isPinned) setIcon(pin, PinOff);
    const boss = recipe.after && !state.beaten.includes(recipe.after) ? BOSSES[recipe.after].name : null;
    const needs = div('needs', ...recipe.need.map((n) => {
      const got = have.get(n.id) ?? 0;
      return div(got >= n.n ? 'need-row ok' : 'need-row', el('img', { src: this.ports.icon(n.id), alt: '' }), span('need-name', ITEMS[n.id].name), span('need-n', `${Math.min(got, 999)}/${n.n}`));
    }), ...(recipe.station ? [div(near || boss ? 'need-row ok' : 'need-row', this.ports.icon(recipe.station as ItemId) ? el('img', { src: this.ports.icon(recipe.station as ItemId), alt: '' }) : null, span('need-name', `Close to ${STATION[recipe.station] ?? recipe.station}`), span('need-n', near ? 'Here' : boss ? '' : 'Not here'))] : []),
    ...(boss ? [div('need-row', span('need-name', `${boss} has to go first`))] : []));
    const parts = describe(this.ports, state, { id: recipe.out, n: recipe.n }, false);
    const old = this.slip.firstElementChild;
    if (kept && old) {
      // Replace round the held button without taking it out of the page.
      const bar = make.parentElement!;
      bar.lastElementChild!.replaceWith(pin);
      [...this.slip.children].forEach((c) => { if (c !== bar) c.remove(); });
      bar.before(parts[0]!, needs); bar.after(...parts.slice(1));
    } else this.slip.replaceChildren(parts[0]!, needs, div('actions', make, pin), ...parts.slice(1));
  }
  private craft(recipe: Recipe): boolean {
    const ok = this.ports.game().craft(recipe);
    if (ok) { this.ports.changed(); if (this.make) replay(this.make, 'ufp-made'); } else this.ports.sound('deny');
    this.refresh();
    return ok;
  }
  private hold(recipe: Recipe, wait: number): void {
    clearTimeout(this.repeat);
    if (this.craft(recipe)) this.repeat = window.setTimeout(() => this.hold(recipe, Math.max(70, wait * 0.62)), wait);
  }
}
