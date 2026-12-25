import { ArrowDownToLine, ArrowRight, ChevronDown, Flame, House, Lamp, LogOut, MessageCircle, Play, RotateCcw } from 'lucide';
import { el } from '../../../lib/dom';
import { setBusy } from '../../../lib/feedback';
import { icon, setIcon } from '../../../lib/icon';
import { libraryLink } from '../../../lib/library';
import type { DefId, GameEvent, GameView, ItemKind, Station, UpgradeId } from '../types';
import { Bag } from './bag';
import { button, clock, div, makeThumbs, num } from './dom';
import { biomeAt } from '../sim/biomes';
import { Hud } from './hud';
import { Shop } from './shop';

export interface Settings { sound: boolean; shake: boolean }

/** The way out of a beaten level: talked to like a station. */
export const WAY_OUT = { id: 'wayout', name: 'The drain', does: 'Go down' } as const;
type Near = Station | typeof WAY_OUT;

export interface UiHooks {
  /** Through the way out, ending the run. */ leave(): void;
  start(fresh: boolean): void; resume(): void; restart(): void; next(): void; quit(): void;
  equip(uid: number, slot?: 0 | 1 | 2): boolean; temper(uid: number, slot: number, option: number): boolean;
  salvage(uid: number): boolean; forge(kind: ItemKind, fine: boolean): boolean;
  buy(index: number): boolean; upgrade(id: UpgradeId): boolean;
  /** Into a dungeon from the hub. */ descend(depth: number): void; /** Back to the hub. */ home(): void;
  thumb(def: DefId): string;
  settings(s: Settings): void;
  menu(open: boolean): void;
}

export type UiMode = 'title' | 'play' | 'bag' | 'shop' | 'pause' | 'end';

const CONTROLS: Record<string, [string, string][]> = {
  mouse: [
    ['Move', 'WASD or arrows'], ['Attack', 'Left mouse or J'], ['Shoot', 'Right mouse or K'], ['Dodge', 'Space'],
    ['Flask', 'Q'], ['Keepsakes', '1, 2, 3'], ['Wear or talk', 'E'], ['Bag', 'I or Tab'], ['Pause', 'Esc or P'],
  ],
  touch: [
    ['Move', 'Drag on the left'], ['Attack', 'Hold Attack'], ['Shoot', 'Hold Shoot'], ['Dodge', 'Tap Dodge'],
    ['Heal', 'Tap Flask'], ['Wear a find', 'Tap “Wear it”'],
  ],
  pad: [
    ['Move', 'Left stick'], ['Attack', 'X'], ['Shoot', 'Right trigger'], ['Dodge', 'A'], ['Flask', 'B'],
    ['Keepsakes', 'LB, RB, LT'], ['Wear or talk', 'Y'], ['Bag', 'View'], ['Pause', 'Menu'],
  ],
};

/** Everything drawn over the game: title, HUD, bag, pause and end screens. */
export class Ui {
  readonly touch = div('touch');
  private readonly root = div('ui');
  private readonly hud: Hud;
  private readonly bag: Bag;
  private readonly shop: Shop;
  private readonly prompt: HTMLButtonElement;
  private near: Near | null = null;
  private readonly title = div('screen sootfall__title');
  private readonly pauseScreen = div('screen sootfall__pause-screen');
  private readonly end = div('screen sootfall__end');
  private state: UiMode = 'title';
  private view: GameView | null = null;

  constructor(
    stage: HTMLElement,
    private readonly hooks: UiHooks,
    private readonly settings: Settings,
    signal: AbortSignal,
  ) {
    const thumb = makeThumbs((def) => hooks.thumb(def));
    const equip = (uid: number, slot?: 0 | 1 | 2) => hooks.equip(uid, slot);
    this.hud = new Hud({ thumb, equip, bag: () => this.toggleBag(), pause: () => this.pause() });
    this.bag = new Bag({
      thumb, equip,
      temper: (u, s, o) => hooks.temper(u, s, o),
      salvage: (u) => hooks.salvage(u),
      close: () => this.play(),
    });
    this.shop = new Shop({
      thumb, equip,
      forge: (k, fine) => hooks.forge(k, fine),
      salvage: (u) => hooks.salvage(u),
      buy: (i) => hooks.buy(i),
      upgrade: (id) => hooks.upgrade(id),
      descend: (depth, pressed) => this.run(pressed, () => this.hooks.descend(depth)),
      close: () => this.play(),
    });
    this.prompt = button('', MessageCircle, 'btn--primary sootfall__prompt', () => this.talk());
    this.prompt.append(el('kbd', {}, 'E'));
    this.prompt.hidden = true;
    this.pauseScreen.setAttribute('role', 'dialog');
    this.pauseScreen.setAttribute('aria-label', 'Paused');

    this.root.append(this.touch, this.hud.root, this.title, this.pauseScreen, this.bag.root, this.shop.root, this.end);
    this.hud.root.append(this.prompt);
    stage.append(this.root);
    this.touch.dataset.kind = matchMedia('(pointer: coarse)').matches ? 'touch' : 'mouse';
    this.setMode('title');

    // Input owns the device kind; the help text and HUD layout follow it.
    const watch = new MutationObserver(() => this.applyKind());
    watch.observe(this.touch, { attributes: true, attributeFilter: ['data-kind'] });
    this.applyKind();
    signal.addEventListener('abort', () => {
      watch.disconnect();
      this.root.remove();
    }, { once: true });
  }

  get mode(): UiMode {
    return this.state;
  }

  private applyKind(): void {
    this.root.dataset.kind = this.touch.dataset.kind ?? 'mouse';
    for (const list of this.root.querySelectorAll('.sootfall__controls')) list.replaceWith(this.controls());
  }

  private controls(): HTMLElement {
    const rows = CONTROLS[this.touch.dataset.kind ?? 'mouse'] ?? CONTROLS.mouse!;
    return el('dl', { className: 'sootfall__controls' }, ...rows.map(([a, b]) => el('div', {}, el('dt', {}, a), el('dd', {}, b))));
  }

  private setMode(mode: UiMode): void {
    this.state = mode;
    this.root.dataset.mode = mode;
    this.touch.dataset.mode = mode;
    this.title.hidden = mode !== 'title';
    this.pauseScreen.hidden = mode !== 'pause';
    this.bag.root.hidden = mode !== 'bag';
    this.shop.root.hidden = mode !== 'shop';
    this.end.hidden = mode !== 'end';
    this.hud.root.hidden = mode === 'title' || mode === 'end';
    this.hud.root.inert = mode !== 'play';
  }

  /** Busy first, then the slow work, so the press shows before level building blocks the frame. */
  private run(control: HTMLElement, work: () => void): void {
    setBusy(control, true);
    requestAnimationFrame(() => setTimeout(() => {
      work();
      setBusy(control, false);
    }, 0));
  }

  showTitle(info: { hasSave: boolean; threat: number; bestTime: number | null }): void {
    const start = (fresh: boolean) => (event: Event) => {
      this.hud.reset();
      this.run(event.currentTarget as HTMLElement, () => this.hooks.start(fresh));
    };
    const actions = div('actions');
    const first = button(info.hasSave ? 'Continue' : 'Light the wick', info.hasSave ? Play : Flame, 'btn--primary');
    first.addEventListener('click', start(!info.hasSave));
    actions.append(first);
    if (info.hasSave) {
      const fresh = button('Start over', RotateCcw);
      fresh.addEventListener('click', start(true));
      actions.append(fresh);
    }
    actions.append(libraryLink('sootfall__btn'));
    const best = info.bestTime === null ? [] : [el('p', { className: 'sootfall__best' }, `Best descent ${clock(info.bestTime)}`)];
    this.title.replaceChildren(
      div(
        'label sootfall__title-card',
        div(
          'title-main',
          el('p', { className: 'sootfall__kicker' }, 'Lamplighters’ supply co.'),
          el('h2', {}, 'Sootfall'),
          el('p', { className: 'sootfall__pitch' }, 'You are a wisp of smoke. Relight a buried town and wear whatever junk it throws at you.'),
          actions,
          ...best,
        ),
        this.help(),
      ),
    );
    this.setMode('title');
    this.title.scrollTop = 0;
    first.focus({ preventScroll: true });
  }

  /** Open where there's room for it, folded away where it would hide the scene. */
  private help(): HTMLElement {
    const summary = el('summary', {}, 'Controls', icon(ChevronDown));
    const open = this.root.clientWidth > 620 && this.root.clientHeight > 560;
    return el('details', { open }, summary, this.controls());
  }

  /** Into the game, or back to it from a menu. */
  play(): void {
    const wasMenu = this.state === 'bag' || this.state === 'pause' || this.state === 'shop';
    if (this.state === 'title' || this.state === 'end') this.hud.reset();
    this.setMode('play');
    // A focused, now-hidden button would swallow Space.
    if (document.activeElement instanceof HTMLElement && this.root.contains(document.activeElement)) document.activeElement.blur();
    if (wasMenu) this.hooks.menu(false);
  }

  pause(): void {
    if (this.state !== 'play') return;
    this.renderPause();
    this.setMode('pause');
    this.hooks.menu(true);
    this.pauseScreen.scrollTop = 0;
    this.pauseScreen.querySelector('button')?.focus({ preventScroll: true });
  }

  private renderPause(): void {
    const toggle = (label: string, key: keyof Settings) => {
      const input = el('input', { type: 'checkbox', checked: this.settings[key] });
      input.setAttribute('role', 'switch');
      input.addEventListener('change', () => {
        this.settings[key] = input.checked;
        this.hooks.settings({ ...this.settings });
      });
      return el('label', { className: 'sootfall__switch' }, el('span', {}, label), input);
    };
    const resume = button('Resume', Play, 'btn--primary', () => {
      this.play();
      this.hooks.resume();
    });
    let armed = false;
    const restart = button('Restart', RotateCcw, '', () => {
      if (!armed) {
        armed = true;
        restart.querySelector('span')!.textContent = 'Press again to restart';
        return;
      }
      this.hud.reset();
      this.run(restart, () => this.hooks.restart());
    });
    const leave = button('Back to the Pilot Light', House, '', () => this.run(leave, () => this.hooks.home()));
    const inHub = !!this.view?.level.stations;
    const quit = button('Quit to title', LogOut, '', () => this.run(quit, () => this.hooks.quit()));
    this.pauseScreen.replaceChildren(
      div(
        'label sootfall__pause-card',
        el('h2', {}, 'Paused'),
        div('actions', resume, ...(inHub ? [] : [leave, restart]), quit, libraryLink('sootfall__btn')),
        div('switches', toggle('Sound', 'sound'), toggle('Screen shake', 'shake')),
        el('h3', {}, 'Controls'),
        this.controls(),
      ),
    );
  }

  toggleBag(): void {
    if (this.state === 'bag' || this.state === 'shop') {
      this.play();
      return;
    }
    if (this.state !== 'play' || !this.view) return;
    this.hud.hideCard();
    this.setMode('bag');
    this.hooks.menu(true);
    this.bag.show(this.view);
  }

  /** Back out one level: the item sheet, then the bag or pause menu. False if nothing was open. */
  closeMenus(): boolean {
    if (this.state !== 'bag' && this.state !== 'pause' && this.state !== 'shop') return false;
    if (this.state === 'bag' && this.bag.back()) return true;
    this.play();
    return true;
  }

  /** Which hub station, or way out, the hero is standing by. */
  approach(station: Near | null): void {
    if (station === this.near) return;
    this.near = station;
    this.prompt.hidden = !station;
    if (!station) return;
    this.prompt.querySelector('span')!.textContent = `${station.does}`;
    setIcon(this.prompt, station.id === 'wayout' || station.id === 'plug' ? ArrowDownToLine : MessageCircle);
    this.prompt.setAttribute('aria-label', `${station.name}: ${station.does}`);
  }

  private talk(): boolean {
    if (this.state !== 'play' || !this.near || !this.view) return false;
    if (this.near.id === 'wayout') {
      this.hooks.leave();
      return true;
    }
    this.hud.hideCard();
    this.setMode('shop');
    this.hooks.menu(true);
    this.shop.show(this.view, this.near);
    return true;
  }

  /** Put on the item on the pickup card if one is showing, or else talk to whoever is here. */
  wear(): boolean {
    return this.state === 'play' && (this.hud.wear() || this.talk());
  }

  update(view: GameView, dt: number): void {
    this.view = view;
    if (this.state === 'play') this.hud.update(view, dt, this.touch);
  }

  events(events: GameEvent[], view: GameView): void {
    this.view = view;
    this.hud.events(events, view, this.touch);
  }

  showEnd(won: boolean, view: GameView, stats: { time: number }): void {
    const again = button(won ? 'Go deeper' : 'Try again', won ? ArrowRight : RotateCcw);
    again.addEventListener('click', () => {
      this.hud.reset();
      this.run(again, () => (won ? this.hooks.next() : this.hooks.restart()));
    });
    const home = button('To the Pilot Light', House, 'btn--primary', () => this.run(home, () => this.hooks.home()));
    const rows: [string, string][] = [
      ['Time', clock(stats.time)], ['Bugs seen off', `${view.kills}`], ['Level', `${view.hero.level}`],
      ['Gear power', num(view.power)], ['Depth', `${view.threat}`], ['Cinders', `${view.hero.cinders}`],
    ];
    this.end.replaceChildren(
      div(
        'label sootfall__end-card',
        icon(won ? Lamp : Flame, 24),
        el('h2', {}, won ? 'The lamps hold' : 'Snuffed out'),
        el('p', {}, won ? `${view.level.name} is warm again. Below it lies ${biomeAt(view.threat + 1).name}.` : 'The ash settles. You keep everything you found.'),
        el('dl', { className: 'sootfall__stats' }, ...rows.map(([a, b]) => el('div', {}, el('dt', {}, a), el('dd', {}, b)))),
        div('actions', home, again, libraryLink('sootfall__btn')),
      ),
    );
    this.setMode('end');
    this.end.scrollTop = 0;
    home.focus({ preventScroll: true });
  }
}
