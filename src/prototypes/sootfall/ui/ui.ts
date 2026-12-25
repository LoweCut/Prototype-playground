import { ArrowRight, ChevronDown, Flame, House, Lamp, LogOut, Play, RotateCcw } from 'lucide';
import { el } from '../../../lib/dom';
import { setBusy } from '../../../lib/feedback';
import { icon } from '../../../lib/icon';
import type { DefId, GameEvent, GameView, ItemKind } from '../types';
import { Bag } from './bag';
import { button, clock, div, makeThumbs } from './dom';
import { Hud } from './hud';

export interface Settings { sound: boolean; shake: boolean }

export interface UiHooks {
  start(fresh: boolean): void; resume(): void; restart(): void; next(): void; quit(): void;
  equip(uid: number, slot?: 0 | 1 | 2): boolean; temper(uid: number, slot: number, option: number): boolean;
  salvage(uid: number): boolean; forge(kind: ItemKind): boolean; forgePrice(): number;
  thumb(def: DefId): string;
  settings(s: Settings): void;
  menu(open: boolean): void;
}

export type UiMode = 'title' | 'play' | 'bag' | 'pause' | 'end';

const CONTROLS: Record<string, [string, string][]> = {
  mouse: [
    ['Move', 'WASD or arrows'], ['Attack', 'Left mouse or J'], ['Shoot', 'Right mouse or K'], ['Dodge', 'Space'],
    ['Flask', 'Q'], ['Keepsakes', '1, 2, 3'], ['Wear a find', 'E'], ['Bag', 'I or Tab'], ['Pause', 'Esc or P'],
  ],
  touch: [
    ['Move', 'Drag on the left'], ['Attack', 'Hold Attack'], ['Shoot', 'Hold Shoot'], ['Dodge', 'Tap Dodge'],
    ['Heal', 'Tap Flask'], ['Wear a find', 'Tap “Wear it”'],
  ],
  pad: [
    ['Move', 'Left stick'], ['Attack', 'X'], ['Shoot', 'Right trigger'], ['Dodge', 'A'], ['Flask', 'B'],
    ['Keepsakes', 'LB, RB, LT'], ['Wear a find', 'Y'], ['Bag', 'View'], ['Pause', 'Menu'],
  ],
};

/** Everything drawn over the game: title, HUD, bag, pause and end screens. */
export class Ui {
  readonly touch = div('touch');
  private readonly root = div('ui');
  private readonly hud: Hud;
  private readonly bag: Bag;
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
      forge: (k) => hooks.forge(k),
      forgePrice: () => hooks.forgePrice(),
      close: () => this.play(),
    });
    this.pauseScreen.setAttribute('role', 'dialog');
    this.pauseScreen.setAttribute('aria-label', 'Paused');

    this.root.append(this.touch, this.hud.root, this.title, this.pauseScreen, this.bag.root, this.end);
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
    const first = button(info.hasSave ? `Continue, threat ${info.threat}` : 'Light the wick', info.hasSave ? Play : Flame, 'btn--primary');
    first.addEventListener('click', start(!info.hasSave));
    actions.append(first);
    if (info.hasSave) {
      const fresh = button('New descent', RotateCcw);
      fresh.addEventListener('click', start(true));
      actions.append(fresh);
    }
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
    const wasMenu = this.state === 'bag' || this.state === 'pause';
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
    const quit = button('Quit to title', LogOut, '', () => this.run(quit, () => this.hooks.quit()));
    this.pauseScreen.replaceChildren(
      div(
        'label sootfall__pause-card',
        el('h2', {}, 'Paused'),
        div('actions', resume, restart, quit),
        div('switches', toggle('Sound', 'sound'), toggle('Screen shake', 'shake')),
        el('h3', {}, 'Controls'),
        this.controls(),
      ),
    );
  }

  toggleBag(): void {
    if (this.state === 'bag') {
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
    if (this.state !== 'bag' && this.state !== 'pause') return false;
    if (this.state === 'bag' && this.bag.back()) return true;
    this.play();
    return true;
  }

  /** Put on the item on the pickup card, if one is showing. */
  wear(): boolean {
    return this.state === 'play' && this.hud.wear();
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
    const again = button(won ? 'Go deeper' : 'Try again', won ? ArrowRight : RotateCcw, 'btn--primary');
    again.addEventListener('click', () => {
      this.hud.reset();
      this.run(again, () => (won ? this.hooks.next() : this.hooks.restart()));
    });
    const home = button('Back to title', House, '', () => this.run(home, () => this.hooks.quit()));
    const rows: [string, string][] = [
      ['Time', clock(stats.time)], ['Bugs seen off', `${view.kills}`], ['Level', `${view.hero.level}`],
      ['Gear power', `${Math.round(view.power)}`], ['Threat', `${view.threat}`], ['Cinders', `${view.hero.cinders}`],
    ];
    this.end.replaceChildren(
      div(
        'label sootfall__end-card',
        icon(won ? Lamp : Flame, 24),
        el('h2', {}, won ? 'The lamps hold' : 'Snuffed out'),
        el('p', {}, won ? 'The street is warm again. It gets colder further down.' : 'The ash settles. Your wick can be lit again.'),
        el('dl', { className: 'sootfall__stats' }, ...rows.map(([a, b]) => el('div', {}, el('dt', {}, a), el('dd', {}, b)))),
        div('actions', again, home),
      ),
    );
    this.setMode('end');
    this.end.scrollTop = 0;
    again.focus({ preventScroll: true });
  }
}
