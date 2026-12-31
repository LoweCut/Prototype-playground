/** Title, pause, shop, rest, event and the two endings. */
import { BedDouble, Coffee, Dumbbell, Eraser, Play, RotateCcw, ShoppingBag, Stamp, TrainFront, Vibrate, Volume2 } from 'lucide';
import { el } from '../../../lib/dom';
import { icon } from '../../../lib/icon';
import { libraryLink } from '../../../lib/library';
import { ITEMS } from '../data/items';
import type { GameView, ItemId } from '../types';
import { button, DISTRICTS, folder, itemArt, roomy, setText, type Ctx, type Hooks } from './common';

export interface Settings { sound: boolean; shake: boolean }

const sheet = (className: string, title: string) => {
  const body = el('div', { className: 'mp-sheet__body' });
  const head = el('h2', { className: 'mp-sheet__title' }, title);
  const header = el('header', { className: 'mp-sheet__head' }, head);
  const root = el('section', { className: `mp-sheet mp-room ${className}` }, header, body);
  return { root, body, head, header };
};

/** Shop, rest and event: sheets over the scene, so the satchel stays in reach. */
export class Rooms {
  readonly shop = sheet('mp-shop', 'Lost property counter');
  readonly rest = sheet('mp-rest', 'Waiting room stove');
  readonly event = sheet('mp-event', '');
  private stamps = el('p', { className: 'mp-sheet__meta' });
  private shopList = el('ul', { className: 'mp-shop__list' });
  private rested: string | null = null;
  private restBtns: HTMLButtonElement[] = [];
  private restNote = el('p', { className: 'mp-sheet__meta' });
  private eventKey = '';
  private visit = '';
  private folds: ReturnType<typeof folder>[];

  constructor(private ctx: Ctx, private inspect: (id: ItemId) => void) {
    this.shop.body.append(this.stamps, this.shopList, el('p', { className: 'mp-sheet__meta' }, 'To sell, tap something in your satchel.'));
    this.folds = ([[this.shop, 'Shop'], [this.rest, 'Stove'], [this.event, 'Story']] as const).map(([s, label]) => {
      const fold = folder(s.root, s.body, label, ctx.sound);
      s.header.append(fold.button);
      return fold;
    });
    const choices = [
      ['tea', 'Drink tea', 'Heal some health', Coffee],
      ['clean', 'Mend the satchel', 'Lift one curse', Eraser],
      ['train', 'Tip the porter', 'Raise max health', Dumbbell],
    ] as const;
    for (const [choice, label, detail, node] of choices) {
      const b = button(label, node, () => {
        this.ctx.sound('tap');
        this.ctx.run((g) => {
          if (!g.rest(choice)) return this.ctx.toast('Nothing to do there.');
          this.rested = `${g.view.seed}:${g.view.floor}:${g.view.room}`;
        });
      }, 'mp-choice');
      b.append(el('small', {}, detail));
      this.restBtns.push(b);
    }
    this.rest.body.append(el('p', {}, 'Warm your drips. Pick one.'), ...this.restBtns, this.restNote);
  }

  sync(v: GameView): void {
    // Each visit starts with the sheet open.
    const visit = `${v.phase}:${v.seed}:${v.floor}:${v.room}`;
    if (visit !== this.visit) for (const f of this.folds) f.set(true);
    this.visit = visit;
    this.shop.root.hidden = v.phase !== 'shop';
    this.rest.root.hidden = v.phase !== 'rest';
    this.event.root.hidden = v.phase !== 'event';
    if (v.phase === 'shop') this.syncShop(v);
    if (v.phase === 'rest') {
      const used = this.rested === `${v.seed}:${v.floor}:${v.room}`;
      for (const b of this.restBtns) b.disabled = used;
      setText(this.restNote, used ? 'Rested. Leave when you are ready.' : `Health ${v.hp} of ${v.maxHp}.`);
    }
    if (v.phase === 'event' && v.event) this.syncEvent(v);
    else this.eventKey = '';
  }

  private syncShop(v: GameView): void {
    const have = `You have ${v.stamps} stamps`;
    if (this.stamps.textContent !== have) this.stamps.replaceChildren(icon(Stamp, 16), have);
    // Pixels for an item's longer side, or 0 for the compact rows.
    const big = !roomy() ? 0 : innerWidth >= 1600 ? 168 : 112;
    const key = v.shop.map((s) => `${s.item.uid},${s.sold},${s.price},${s.price > v.stamps}`).join() + big;
    if (this.shopList.dataset.key === key) return;
    this.shopList.dataset.key = key;
    this.shopList.replaceChildren(...v.shop.map((s, i) => {
      const def = ITEMS[s.item.id];
      const look = el('button', { type: 'button', className: 'mp-ware' }, itemArt(this.ctx.icons, s.item.id, 0, big ? Math.floor(Math.min(big * 0.75, big / Math.max(def.shape.length, def.shape[0]!.length))) : 18), el('span', {}, def.name));
      look.setAttribute('aria-label', `About ${def.name}`);
      look.addEventListener('click', () => this.inspect(s.item.id));
      const buy = button(s.sold ? 'Sold' : `Buy: ${s.price}`, s.sold ? null : ShoppingBag, () => {
        if (s.price > (this.ctx.view()?.stamps ?? 0)) {
          this.ctx.sound('deny');
          return this.ctx.toast('Not enough stamps.');
        }
        this.ctx.sound('tap');
        this.ctx.run((g) => {
          if (g.buy(i)) this.ctx.toast(`${def.name} is on the ground. Drag it in.`);
        });
      }, 'mp-buy');
      buy.disabled = s.sold;
      buy.classList.toggle('mp-buy--dear', !s.sold && s.price > v.stamps);
      return el('li', {}, look, buy);
    }));
  }

  private syncEvent(v: GameView): void {
    const e = v.event!;
    const key = JSON.stringify(e);
    if (key === this.eventKey) return;
    this.eventKey = key;
    setText(this.event.head, e.title);
    const nodes: Node[] = [el('p', {}, e.text)];
    if (e.result) nodes.push(el('p', { className: 'mp-event__result' }, e.result));
    else nodes.push(...e.choices.map((c, i) => {
      const b = button(c.label, null, () => {
        this.ctx.sound('tap');
        this.ctx.run((g) => g.choose(i));
      }, 'mp-choice');
      b.append(el('small', {}, c.detail + (c.enabled ? '' : ' (not possible now)')));
      b.disabled = !c.enabled;
      return b;
    }));
    this.event.body.replaceChildren(...nodes);
  }
}

/** A full-screen paper form over everything: title, pause, endings. */
export class Overlay {
  readonly root = el('div', { className: 'mp-overlay', hidden: true });
  kind: 'title' | 'pause' | 'end' | null = null;
  private back: HTMLElement | null = null;
  private settings: Settings = { sound: true, shake: true };

  constructor(private ctx: Ctx, private hooks: Hooks) {
    this.root.setAttribute('role', 'dialog');
    this.root.setAttribute('aria-modal', 'true');
    this.root.addEventListener('keydown', (e) => {
      if (e.key !== 'Tab') return;
      const list = [...this.root.querySelectorAll<HTMLElement>('button:not(:disabled), a[href]')];
      const first = list[0], last = list.at(-1);
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last?.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first?.focus(); }
    });
  }

  private open(kind: 'title' | 'pause' | 'end', name: string, ...nodes: Node[]): void {
    if (!this.kind) this.back = document.activeElement as HTMLElement | null;
    this.kind = kind;
    this.root.dataset.kind = kind;
    this.root.setAttribute('aria-label', name);
    this.root.replaceChildren(el('div', { className: 'mp-form' }, ...nodes));
    this.root.hidden = false;
    this.root.scrollTop = 0;
    for (const sib of this.root.parentElement?.children ?? []) if (sib !== this.root) (sib as HTMLElement).inert = true;
    this.root.querySelector<HTMLElement>('.mp-btn--go')?.focus({ preventScroll: true });
  }

  close(): void {
    if (!this.kind) return;
    this.kind = null;
    this.root.hidden = true;
    for (const sib of this.root.parentElement?.children ?? []) (sib as HTMLElement).inert = false;
    this.back?.focus?.({ preventScroll: true });
  }

  private go(fresh: boolean): void {
    this.ctx.sound('tap');
    this.close();
    this.hooks.start(fresh);
  }

  title(hasSave: boolean, settings?: Partial<Settings>): void {
    Object.assign(this.settings, settings);
    const start = button(hasSave ? 'New run' : 'Start', hasSave ? RotateCcw : Play, () => this.go(true), hasSave ? '' : 'mp-btn--go');
    const cont = hasSave ? [button('Continue', Play, () => this.go(false), 'mp-btn--go')] : [];
    const how = el('ol', { className: 'mp-how' },
      el('li', {}, 'Pack your satchel. Where things sit changes what they do.'),
      el('li', {}, 'In a fight, tap an item to use it, then end your turn.'),
      el('li', {}, 'Watch what foes plan, and carry the letter to the end of the line.'));
    this.open('title', 'Murkpost',
      el('p', { className: 'mp-form__stamp' }, icon(TrainFront, 16), 'Undermountain Postal Railway'),
      el('h1', { className: 'mp-logo' }, 'Murkpost'),
      el('p', { className: 'mp-form__lead' }, 'You are a spill of ink with one last letter to carry down a buried line.'),
      how, ...cont, start, libraryLink('mp-btn'));
  }

  pause(): void {
    const toggle = (name: keyof Settings, label: string, node: typeof Volume2) => {
      const b = button(label, node, () => {
        this.settings[name] = !this.settings[name];
        paint();
        this.hooks.setting(name, this.settings[name]);
        this.ctx.sound('tap');
      }, 'mp-toggle');
      const state = el('small');
      state.setAttribute('aria-hidden', 'true');
      b.append(state);
      const paint = () => {
        b.setAttribute('aria-pressed', String(this.settings[name]));
        state.textContent = this.settings[name] ? 'On' : 'Off';
      };
      paint();
      return b;
    };
    this.open('pause', 'Paused',
      el('h2', { className: 'mp-form__title' }, 'Paused'),
      button('Resume', Play, () => { this.ctx.sound('tap'); this.close(); }, 'mp-btn--go'),
      toggle('sound', 'Sound', Volume2),
      toggle('shake', 'Screen shake', Vibrate),
      button('Restart run', RotateCcw, () => this.go(true)),
      libraryLink('mp-btn'));
  }

  ending(v: GameView): void {
    if (this.kind === 'end') return;
    const won = v.phase === 'won';
    const stats = el('dl', { className: 'mp-stats' });
    for (const [k, n] of [['Fights', v.stats.fights], ['Damage dealt', v.stats.dealt], ['Damage taken', v.stats.taken], ['Items gathered', v.stats.items]] as const)
      stats.append(el('div', {}, el('dt', {}, k), el('dd', {}, String(n))));
    const o = v.outfit;
    const worn = [o.helm, o.armour, o.cloak, o.gloves, o.boots, o.shield, o.lamp, o.weapon, ...o.slung, ...o.trinkets].filter((x): x is ItemId => !!x);
    const gear = el('ul', { className: 'mp-gear' }, ...worn.map((id) => el('li', {}, itemArt(this.ctx.icons, id, 0, roomy() ? 24 : 14), el('span', {}, ITEMS[id].name))));
    this.open('end', won ? 'Delivered' : 'Run over',
      el('p', { className: 'mp-form__stamp' }, icon(won ? Stamp : BedDouble, 16), won ? 'Delivered' : 'Return to sender'),
      el('h2', { className: 'mp-form__title' }, won ? 'The letter arrived' : 'Blot ran dry'),
      el('p', { className: 'mp-form__lead' }, won ? 'Somebody at the end of the line has been waiting a long time.' : `Spilled on floor ${v.floor + 1}, in the ${DISTRICTS[v.district]}.`),
      stats,
      ...(won && worn.length ? [el('h3', {}, 'Worn on arrival'), gear] : []),
      button(won ? 'Carry another' : 'Try again', RotateCcw, () => this.go(true), 'mp-btn--go'),
      libraryLink('mp-btn'));
  }
}
