/** Murkpost's interface: everything on top of the 3D scene. */
import { Ban, BugPlay, Coins, Crosshair, Heart, Lightbulb, Menu, Shield, ShieldPlus, Sparkles, Stamp, Swords, X, Zap } from 'lucide';
import { el } from '../../../lib/dom';
import { icon } from '../../../lib/icon';
import { FOES } from '../data/foes';
import { ITEMS } from '../data/items';
import { describe } from '../sim/words';
import type { Foe, Game, GameView, ItemId, Statuses, Status } from '../types';
import { button, DISTRICTS, itemArt, KIND_NAME, roomy, roomyQuery, setText, STATUS_NAME, type Ctx, type Hooks, type Icons, type SoundName } from './common';
import { MapView } from './map';
import { PackView } from './pack';
import { Overlay, Rooms, type Settings } from './screens';

export type { Hooks, Icons, SoundName, Settings };
export type FloatKind = 'hit' | 'crit' | 'block' | 'heal' | 'venom' | 'status';

const HINT_KEY = 'murkpost:hints';
const HINTS = {
  use: 'Tap the knife to hit.',
  block: 'Tap the button to block. It soaks hits until your next turn.',
  place: 'Drag it in. Where it sits matters.',
} as const;
type Hint = keyof typeof HINTS;

/** A foe's intent as a number to show and a sentence to read. */
function intent(f: Foe): { icon: typeof Swords; n: string; words: string } {
  if (f.status.stun) return { icon: Ban, n: 'Stun', words: 'Stunned: skips this turn.' };
  const parts: string[] = [];
  let ic: typeof Swords = Sparkles, n = '', attacks = false;
  const might = f.status.might ?? 0, chill = f.status.chill ?? 0;
  for (const a of f.intent.acts) {
    if (a.do === 'attack') {
      const each = Math.max(0, a.n + might - chill);
      attacks = true;
      ic = Swords;
      n = a.times && a.times > 1 ? `${each}×${a.times}` : String(each);
      parts.push(`hits you for ${each}${a.times && a.times > 1 ? `, ${a.times} times` : ''}`);
    } else if (a.do === 'block' || a.do === 'heal') {
      if (!attacks && !n) { ic = a.do === 'block' ? Shield : Heart; n = String(a.n); }
      parts.push(`${a.do}s ${a.n}`);
    } else if (a.do === 'status') {
      if (a.to === 'blot' && !n) ic = BugPlay;
      parts.push(a.to === 'blot' ? `gives you ${a.n} ${a.status}` : `gains ${a.n} ${a.status}`);
    } else if (a.do === 'summon') parts.push('calls for help');
    else parts.push('slips a curse into your satchel');
  }
  return { icon: ic, n: n || (ic === BugPlay ? 'Hex' : 'Trick'), words: `${f.intent.name}: ${parts.join(', ')}.` };
}

export class Interface {
  private ui = el('div', { className: 'mp-ui' });
  private scene = el('div', { className: 'mp-scene' });
  private dock = el('div', { className: 'mp-dock' });
  private hud = el('div', { className: 'mp-hud' });
  private hp = el('div', { className: 'mp-hp' });
  private hpFill = el('i');
  private hpText = el('span');
  private chips = el('div', { className: 'mp-chips' });
  private where = el('p', { className: 'mp-where' });
  private tags = el('div', { className: 'mp-tags' });
  private heroTag = el('div', { className: 'mp-herotag', hidden: true });
  private fx = el('div', { className: 'mp-fx' });
  private card = el('aside', { className: 'mp-card', hidden: true });
  private hintEl = el('p', { className: 'mp-hint', hidden: true });
  private toastEl = el('p', { className: 'mp-toast' });
  private bannerEl = el('p', { className: 'mp-banner' });
  private foeEls = new Map<number, { root: HTMLButtonElement; place?: { x: number; headY: number } }>();
  private pack: PackView;
  private map: MapView;
  private rooms: Rooms;
  private overlay: Overlay;
  private view: GameView | null = null;
  private targetUid: number | null = null;
  private locked = false;
  private queued: ((g: Game) => unknown) | null = null;
  private pinned = false;
  private cardUid: number | null = null;
  private timers = { toast: 0, banner: 0 };
  private layoutFrame = 0;
  private done: Set<Hint>;
  private ctx: Ctx;

  constructor(root: HTMLElement, private game: () => Game, private hooks: Hooks, icons: Icons, signal: AbortSignal) {
    const ctx: Ctx = this.ctx = {
      game, view: () => this.view, icons, signal,
      run: (fn) => {
        if (this.locked) this.queued = fn;
        else this.hooks.act(fn);
      },
      sound: (name) => this.hooks.sound(name),
      toast: (text) => this.toast(text),
    };
    // Pictures are drawn at a size, so redraw them when the window crosses the line.
    roomyQuery.addEventListener('change', () => { if (this.view && !this.locked) this.sync(this.view); }, { signal });
    let saved: unknown;
    try { saved = JSON.parse(localStorage.getItem(HINT_KEY) ?? '[]'); } catch { saved = []; }
    this.done = new Set(Array.isArray(saved) ? (saved as Hint[]) : []);

    this.pack = new PackView({
      ...ctx,
      inspect: (uid, pinned) => this.inspect(uid, pinned),
      target: () => this.target(),
      did: (what) => this.did(what),
      locked: () => this.locked,
    });
    this.map = new MapView(ctx);
    this.rooms = new Rooms(ctx, (id) => this.showCard(id, null, true));
    this.overlay = new Overlay(ctx, hooks);

    const menu = button('Menu', Menu, () => { this.ctx.sound('open'); this.pause(); }, 'mp-menu');
    this.hp.append(this.hpFill, icon(Heart, 14), this.hpText);
    this.hp.setAttribute('role', 'meter');
    this.hp.setAttribute('aria-label', 'Health');
    this.hud.append(el('div', { className: 'mp-hud__row' }, this.hp, menu), this.chips, this.where);
    this.toastEl.setAttribute('role', 'status');
    this.bannerEl.setAttribute('role', 'status');
    this.hintEl.setAttribute('role', 'status');
    this.tags.setAttribute('role', 'group');
    this.tags.setAttribute('aria-label', 'Foes');

    this.scene.append(this.tags, this.heroTag, this.map.root, this.rooms.shop.root, this.rooms.rest.root, this.rooms.event.root,
      el('div', { className: 'mp-lower' }, this.hintEl, this.card), this.bannerEl, this.toastEl, this.hud);
    this.dock.append(this.pack.root);
    this.map.show(false);
    this.rooms.shop.root.hidden = this.rooms.rest.root.hidden = this.rooms.event.root.hidden = true;
    this.hud.hidden = true;
    this.dock.classList.add('mp-dock--empty');
    this.ui.append(this.scene, this.dock, this.fx, this.overlay.root);
    root.append(this.ui);

    window.addEventListener('keydown', (e) => this.key(e), { signal });
    window.addEventListener('resize', () => this.layoutSoon(), { signal });
    signal.addEventListener('abort', () => this.dispose(), { once: true });
  }

  private key(e: KeyboardEvent): void {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.key === 'Escape') {
      e.preventDefault();
      if (this.overlay.kind === 'pause') this.overlay.close();
      else if (this.overlay.kind) return;
      else if (this.pack.escape()) return;
      else if (!this.card.hidden) this.inspect(null);
      else if (this.view) this.pause();
      return;
    }
    if (this.overlay.kind) return;
    if (e.key === 'r' || e.key === 'R') this.pack.rotate();
    if ((e.key === 'e' || e.key === 'E') && this.view?.phase === 'battle' && !e.repeat) this.ctx.run((g) => g.endTurn());
  }

  // ---------- Sync ----------

  sync(view: GameView): void {
    // The view may be one live object, so compare with what was drawn last.
    const was = this.ui.dataset.phase;
    this.view = view;
    const over = view.phase === 'dead' || view.phase === 'won';
    this.hud.hidden = false;
    this.dock.classList.remove('mp-dock--empty');
    this.ui.dataset.phase = view.phase;
    if (!over && this.overlay.kind === 'end') this.overlay.close();
    if (was !== view.phase) {
      this.pack.select(null, false);
      this.inspect(null);
      this.targetUid = null;
    }
    this.syncHud(view);
    this.syncFoes(view);
    this.map.show(view.phase === 'map');
    this.rooms.sync(view);
    this.pack.sync(view);
    if (view.phase === 'map') this.map.sync(view);
    if (this.cardUid !== null && !this.card.hidden) {
      const uid = this.cardUid;
      if (view.pack.items.some((i) => i.uid === uid) || view.ground.some((i) => i.uid === uid)) this.inspect(uid, this.pinned);
      else this.inspect(null);
    }
    this.syncHint(view);
    if (over) this.overlay.ending(view);
  }

  /** Mid-sequence: only the numbers that a blow changes. `sync` follows when it's over. */
  live(v: GameView): void {
    this.view = v;
    this.syncHud(v);
    this.syncFoes(v);
  }

  private syncHud(v: GameView): void {
    this.hpFill.style.transform = `scaleX(${Math.max(0, v.hp / v.maxHp)})`;
    setText(this.hpText, `${v.hp} / ${v.maxHp}`);
    this.hp.setAttribute('aria-valuemin', '0');
    this.hp.setAttribute('aria-valuemax', String(v.maxHp));
    this.hp.setAttribute('aria-valuenow', String(v.hp));
    setText(this.where, `${DISTRICTS[v.district]}, floor ${v.floor + 1} of 6`);
    const chip = (cls: string, node: typeof Zap, text: string) => el('span', { className: `mp-chip ${cls}` }, icon(node, 14), text);
    const list: HTMLElement[] = [];
    if (v.phase === 'battle') {
      list.push(chip('mp-chip--energy', Zap, `${v.energy}/${v.maxEnergy} energy`));
      if (v.block > 0) list.push(chip('mp-chip--block', ShieldPlus, `${v.block} block`));
      list.push(...this.statusChips(v.status));
    } else list.push(chip('', Stamp, `Level ${v.level}, ${v.xp}/${v.xpNeed} xp`));
    list.push(chip('mp-chip--stamps', Coins, `${v.stamps} stamps`));
    const key = list.map((n) => n.textContent).join('|');
    if (this.chips.dataset.key !== key) {
      this.chips.dataset.key = key;
      this.chips.replaceChildren(...list);
    }
    this.heroTag.hidden = v.phase !== 'battle' || v.block <= 0;
    if (!this.heroTag.hidden) this.heroTag.replaceChildren(icon(Shield, 14), String(v.block));
  }

  private statusChips(s: Statuses): HTMLElement[] {
    return (Object.entries(s) as [Status, number][]).filter(([, n]) => n > 0)
      .map(([k, n]) => el('span', { className: `mp-chip mp-chip--${k}` }, `${STATUS_NAME[k]} ${n}`));
  }

  // ---------- Foes ----------

  private target(): number | undefined {
    const alive = this.view?.foes.filter((f) => f.hp > 0) ?? [];
    return (alive.find((f) => f.uid === this.targetUid) ?? alive[0])?.uid;
  }

  private syncFoes(v: GameView): void {
    const alive = v.phase === 'battle' ? v.foes.filter((f) => f.hp > 0) : [];
    for (const [uid, t] of this.foeEls) if (!alive.some((f) => f.uid === uid)) {
      t.root.remove();
      this.foeEls.delete(uid);
    }
    const target = this.target();
    for (const f of alive) {
      let t = this.foeEls.get(f.uid);
      if (!t) {
        const root = el('button', { type: 'button', className: 'mp-foe mp-foe--unplaced' });
        const uid = f.uid;
        root.addEventListener('click', () => {
          this.targetUid = uid;
          const open = root.getAttribute('aria-expanded') !== 'true';
          for (const o of this.foeEls.values()) o.root.setAttribute('aria-expanded', 'false');
          root.setAttribute('aria-expanded', String(open));
          this.ctx.sound('tap');
          if (this.view) this.syncFoes(this.view);
        });
        root.setAttribute('aria-expanded', 'false');
        t = { root };
        this.foeEls.set(f.uid, t);
        this.tags.append(root);
      }
      const it = intent(f);
      const isTarget = alive.length > 1 && f.uid === target;
      const key = JSON.stringify([f.hp, f.maxHp, f.block, f.status, it.n, it.words, isTarget]);
      if (t.root.dataset.key !== key) {
        t.root.dataset.key = key;
        const name = FOES[f.id].name;
        const fill = el('i');
        fill.style.transform = `scaleX(${f.hp / f.maxHp})`;
        const extras = this.statusChips(f.status);
        if (f.block > 0) extras.unshift(el('span', { className: 'mp-chip mp-chip--block' }, icon(Shield, 12), String(f.block)));
        t.root.replaceChildren(
          el('span', { className: 'mp-foe__intent' }, icon(it.icon, 16), it.n),
          el('span', { className: 'mp-foe__name' }, name),
          el('span', { className: 'mp-foe__bar' }, fill, el('b', {}, `${f.hp}/${f.maxHp}`)),
          el('span', { className: 'mp-foe__extras' }, ...extras),
          el('span', { className: 'mp-foe__words' }, it.words),
          ...(isTarget ? [el('span', { className: 'mp-foe__target' }, icon(Crosshair, 12), 'Target')] : []));
        t.root.setAttribute('aria-label', `${name}, ${f.hp} of ${f.maxHp} health${f.block ? `, ${f.block} block` : ''}. ${it.words}${isTarget ? ' Current target.' : ''}`);
      }
      t.root.classList.toggle('mp-foe--target', isTarget);
      if (alive.length > 1) t.root.setAttribute('aria-pressed', String(isTarget));
      else t.root.removeAttribute('aria-pressed');
    }
    this.layoutSoon();
  }

  /** x and headY are measured from the root's top-left. */
  placeFoe(uid: number, x: number, _y: number, headY: number): void {
    const t = this.foeEls.get(uid);
    if (!t) return;
    const p = t.place;
    if (p && Math.abs(p.x - x) < 1 && Math.abs(p.headY - headY) < 1) return;
    t.place = { x, headY };
    this.layoutSoon();
  }

  private layoutSoon(): void {
    this.layoutFrame ||= requestAnimationFrame(() => {
      this.layoutFrame = 0;
      this.layoutTags();
    });
  }

  /** Sit each tag over its foe, then push neighbours apart so none overlap or leave the scene. */
  private layoutTags(): void {
    const box = this.scene.getBoundingClientRect(), o = this.ui.getBoundingClientRect();
    const dx = box.left - o.left, dy = box.top - o.top;
    const top = this.hud.getBoundingClientRect().bottom - box.top + 2;
    const list = [...this.foeEls.values()].filter((t) => t.place).map((t) => ({
      node: t.root, w: t.root.offsetWidth, h: t.root.offsetHeight, x: t.place!.x - dx - t.root.offsetWidth / 2, y: t.place!.headY - dy,
    })).sort((a, b) => a.x - b.x);
    let edge = 4;
    for (const t of list) { t.x = Math.max(edge, t.x); edge = t.x + t.w + 4; }
    edge = box.width - 4;
    for (let i = list.length - 1; i >= 0; i--) { const t = list[i]!; t.x = Math.max(4, Math.min(edge - t.w, t.x)); edge = t.x - 4; }
    for (const t of list) {
      t.node.classList.remove('mp-foe--unplaced');
      t.node.style.transform = `translate(${Math.round(t.x)}px, ${Math.round(Math.max(top, Math.min(box.height - t.h - 4, t.y - t.h - 6)))}px)`;
    }
  }

  placeHero(x: number, y: number): void {
    const box = this.scene.getBoundingClientRect(), o = this.ui.getBoundingClientRect();
    const left = x - (box.left - o.left), top = Math.min(y - (box.top - o.top), box.height - 28);
    this.heroTag.style.transform = `translate(${left}px, ${top}px) translateX(-50%)`;
  }

  // ---------- Card ----------

  private inspect(uid: number | null, pinned = false): void {
    if (uid === null) {
      this.pinned = false;
      this.cardUid = null;
      this.card.hidden = true;
      return;
    }
    // A passing hover never replaces a card that was asked for.
    if (this.pinned && !pinned) return;
    const it = this.view?.pack.items.find((i) => i.uid === uid) ?? this.view?.ground.find((i) => i.uid === uid);
    if (!it) return;
    this.pinned = pinned;
    this.cardUid = uid;
    this.showCard(it.id, uid, pinned);
  }

  private showCard(id: ItemId, uid: number | null, pinned: boolean): void {
    const def = ITEMS[id];
    const v = this.view!;
    if (uid === null) { this.pinned = pinned; this.cardUid = null; }
    const inPack = uid !== null && v.pack.items.some((i) => i.uid === uid);
    const links = uid !== null && inPack ? this.game().linked(uid).filter((u) => u !== uid) : [];
    const names = links.map((u) => v.pack.items.find((i) => i.uid === u)).filter((i) => !!i).map((i) => ITEMS[i.id].name);
    const why = uid !== null && v.phase === 'battle' ? this.game().preview(uid) : null;
    const canSell = v.phase === 'shop' && uid !== null && inPack;
    const key = JSON.stringify([id, uid, names, why, canSell, pinned]);
    this.card.hidden = false;
    if (this.card.dataset.key === key) return;
    this.card.dataset.key = key;
    this.card.dataset.kind = def.kind;
    const facts = [KIND_NAME[def.kind], def.rarity, def.cost !== undefined ? `${why?.cost ?? def.cost} energy` : 'passive'];
    const close = button('Close', X, () => { this.ctx.sound('tap'); this.pack.select(null); this.inspect(null); }, 'mp-card__close');
    close.setAttribute('aria-label', 'Close');
    close.querySelector('span')!.remove();
    const body = el('div', { className: 'mp-card__body' },
      el('ul', { className: 'mp-card__rules' }, ...describe(id).map((line) => el('li', {}, line))));
    if (names.length) body.append(el('p', { className: 'mp-card__links' }, `Linked with ${names.join(', ')}.`));
    if (why && !why.usable && why.why) body.append(el('p', { className: 'mp-card__why' }, icon(Ban, 14), why.why));
    body.append(el('p', { className: 'mp-card__flavour' }, def.flavour));
    if (canSell) body.append(button('Sell', Coins, () => {
      this.ctx.sound('tap');
      this.ctx.run((g) => g.sell(uid));
    }, 'mp-buy'));
    this.card.replaceChildren(
      el('header', {}, itemArt(this.ctx.icons, id, 0, roomy() ? 26 : 14),
        el('div', {}, el('h3', {}, def.name), el('p', { className: `mp-card__facts mp-rarity--${def.rarity}` }, facts.join(' · '))),
        ...(pinned ? [close] : [])),
      body);
    this.card.setAttribute('aria-label', def.name);
  }

  // ---------- Hints ----------

  private did(what: Hint): void {
    if (this.done.has(what)) return;
    this.done.add(what);
    localStorage.setItem(HINT_KEY, JSON.stringify([...this.done]));
    this.hintEl.hidden = true;
  }

  private syncHint(v: GameView): void {
    let hint: Hint | null = null;
    if (v.floor === 0) {
      if (v.phase === 'battle') hint = !this.done.has('use') ? 'use' : !this.done.has('block') ? 'block' : null;
      else if (v.phase === 'loot' && v.ground.length && !this.done.has('place')) hint = 'place';
    }
    this.hintEl.hidden = !hint;
    if (hint && this.hintEl.dataset.hint !== hint) {
      this.hintEl.dataset.hint = hint;
      this.hintEl.replaceChildren(icon(Lightbulb, 16), HINTS[hint]);
    }
  }

  // ---------- Called by the integrator ----------

  setLocked(on: boolean): void {
    this.locked = on;
    this.ui.classList.toggle('mp-ui--locked', on);
    if (!on && this.queued) {
      const fn = this.queued;
      this.queued = null;
      queueMicrotask(() => this.ctx.run(fn));
    }
  }

  /** The part of the screen the dock leaves free, in viewport coordinates. */
  sceneRect(): DOMRect {
    return this.scene.getBoundingClientRect();
  }

  title(hasSave: boolean, settings?: Partial<Settings>): void {
    this.queued = null;
    this.overlay.title(hasSave, settings);
  }

  pause(): void {
    this.pack.cancelDrag();
    this.overlay.pause();
  }

  floatNumber(x: number, y: number, text: string, kind: FloatKind): void {
    const n = el('span', { className: `mp-num mp-num--${kind}` }, text);
    n.style.left = `${x}px`;
    n.style.top = `${y}px`;
    this.fx.append(n);
    n.addEventListener('animationend', () => n.remove(), { once: true });
  }

  pulseItem(uid: number): void {
    this.pack.pulse(uid);
  }

  private flash(which: 'toast' | 'banner', node: HTMLElement, text: string, ms: number): void {
    node.textContent = text;
    node.classList.add('mp-on');
    clearTimeout(this.timers[which]);
    this.timers[which] = window.setTimeout(() => node.classList.remove('mp-on'), ms);
  }
  toast(text: string): void {
    this.flash('toast', this.toastEl, text, 1900);
  }
  banner(text: string): void {
    this.flash('banner', this.bannerEl, text, 1200);
  }

  dispose(): void {
    clearTimeout(this.timers.toast);
    clearTimeout(this.timers.banner);
    cancelAnimationFrame(this.layoutFrame);
    this.pack.cancelDrag();
    this.ui.remove();
  }
}
