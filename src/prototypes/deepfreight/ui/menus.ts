/** Title, captain select, pause, how to play, and how it ended. One screen at a time, over the live scene. */
import { Check, ChevronLeft, CircleHelp, Play, RotateCcw, Sailboat, Smartphone, Users, Vibrate, VibrateOff, Volume2, VolumeX } from 'lucide';
import { el } from '../../../lib/dom';
import { icon } from '../../../lib/icon';
import { libraryLink } from '../../../lib/library';
import { CAPTAIN, CAPTAINS, STAGES } from '../data/world';
import type { Best } from '../save';
import type { CaptainId, GameView, ItemId } from '../types';
import { fishSprite } from '../view/sprites';
import { fishName, itemButton, itemWords } from './hud';
import { button, keycap, lettering, panel, price, setLabel, spriteImg, toggle, trapFocus } from './kit';

export type Screen = 'loading' | 'title' | 'captains' | 'pause' | 'help' | 'end';
export interface MenuHandlers {
  /** The captain being looked at changed: put them in the scene. */
  captain(id: CaptainId): void;
  /** Start a new run. */
  sail(id: CaptainId): void;
  resume(): void;
  /** Start over with the same captain. */
  restart(): void;
  sound(on: boolean): void;
  shake(on: boolean): void;
  /** Any change of screen, null for none: for the camera and for pausing. */
  screen?(screen: Screen | null): void;
}
export interface MenuState { captain: CaptainId; sound: boolean; shake: boolean; best: Best | null }
/** `pause` needs `view`; `end` needs `view`, and `newBest` if it is one. */
export interface MenuData { view?: GameView; newBest?: boolean }

const KILLED: Record<NonNullable<GameView['killer']>, string> = {
  rock: 'You hit a rock. The rock is fine.', dread: 'You looked at it for too long.', fire: 'The boat was on fire. You were on the boat.',
  lampwisp: 'A lamp got you. A small one.', buoyling: 'That was not a buoy.', bellmaw: 'It tolled for you, specifically.', slatejaw: 'It had you in its sights. All one of them.',
  stitcher: 'You are now slightly sewn.', hullmite: 'It ate the boat, politely.', tarpot: 'Oiled. Then lit. Classic.', trawler: 'It caught you. It throws nothing back.', hush: 'It went quiet. Then it didn’t.',
  bellmother: 'You went to the light. Everyone does.', breakwater: 'You sailed into a mountain’s bad mood.', kilnworm: 'Clocked out by the night shift.', sender: 'Returned to sender.', consignee: 'Signed for. By you, for you, with you.',
};
const HELP: readonly [string, string][] = [
  ['Fish', 'Stop by a ripple. Press when the needle meets a mark. You can’t lose the fish, only time.'],
  ['Pack', 'Every fish has to fit in the hold. Bigger is worth more.'],
  ['Sell', 'The dock buys fish, mends holes, and is safe. It’s also closed-minded about ghosts.'],
  ['Spend', 'Pods hold lost freight. It bolts to the boat and stacks forever.'],
  ['Get home, or don’t', 'Night fish pay double. In the dark, dread climbs, and then things start looking back.'],
  ['Leave', 'Feed fish to the Lift, stay in its circle, survive. Four places, each worse. The last Lift goes down.'],
];
const KEYS: readonly [string, string][] = [['WASD', 'sail'], ['Shift', 'boost'], ['E', 'use, reel'], ['Q', 'ability'], ['Tab', 'hold'], ['Drag', 'look'], ['Esc', 'pause']];
const clock = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

export class Menus {
  current: Screen | null = null;
  private layer = el('div', { className: 'deepfreight-menu', hidden: true });
  private release: (() => void) | null = null;
  private data: MenuData = {};
  private back: Screen = 'title';
  private timer = 0;

  constructor(private root: HTMLElement, private on: MenuHandlers, private state: MenuState) {
    root.append(this.layer);
    this.layer.addEventListener('keydown', (event) => {
      // A key still held from the sea must not press whatever a new screen has focused.
      if (event.repeat && (event.key === 'Enter' || event.key === ' ')) event.preventDefault();
      if (event.key !== 'Escape') return;
      event.preventDefault();
      event.stopPropagation();
      if (this.current === 'pause') this.on.resume();
      else if (this.current === 'help') this.show(this.back);
      else if (this.current === 'captains') this.show('title');
    });
  }

  show(screen: Screen, data?: MenuData): void {
    if (data) this.data = data;
    if (screen === 'help' && this.current) this.back = this.current;
    const from = this.current;
    this.clear();
    this.current = screen;
    this.layer.hidden = false;
    this.layer.dataset.screen = screen;
    this.root.dataset.menu = screen;
    const { body, focus } = this[screen]();
    body.classList.add('enter');
    this.layer.replaceChildren(body);
    this.layer.scrollTop = 0;
    if (screen !== 'loading') this.release = trapFocus(this.layer, (from === 'help' && this.layer.querySelector<HTMLElement>('[data-help]')) || focus);
    this.on.screen?.(screen);
  }
  hide(): void {
    if (!this.current) return;
    this.clear();
    this.layer.hidden = true;
    this.layer.replaceChildren();
    this.current = null;
    delete this.root.dataset.menu;
    this.on.screen?.(null);
  }
  /** After a run, so the title shows it. */
  setBest(best: Best | null): void {
    this.state.best = best;
  }
  dispose(): void {
    this.clear();
    this.layer.remove();
  }
  private clear(): void {
    clearTimeout(this.timer);
    this.release?.();
    this.release = null;
  }

  // ---------- Screens ----------

  private loading() {
    const text = el('p', { className: 'deepfreight-chip' }, 'Filling the sea…');
    text.setAttribute('role', 'status');
    return { body: el('div', { className: 'deepfreight-loading' }, text), focus: undefined };
  }

  private title() {
    const play = button('Play', { kind: 'primary', icon: Play, className: 'deepfreight-big', onClick: () => this.show('captains') });
    const { best } = this.state;
    const record = best && el('p', { className: 'deepfreight-chip deepfreight-best' }, el('strong', {}, 'Best run'),
      ` ${best.outcome === 'sunk' ? `reached ${STAGES[Math.min(best.stage, 4)]!.name}, ${clock(best.time)}`
        // A win from when the fourth Lift went home: still a win, with somewhere left to go.
        : best.stage < 4 ? `four places delivered, ${clock(best.time)}` : `home in ${clock(best.time)}`}`);
    const heading = el('h1', {}, lettering('Deep\nFreight', 'deepfreight-logo'));
    return {
      body: el('div', { className: 'deepfreight-start' },
        el('div', { className: 'deepfreight-start__head' }, heading, el('p', { className: 'deepfreight-chip' }, 'the mail fell in the sea. go get it')),
        el('div', { className: 'deepfreight-start__foot' }, record ?? '', panel('deepfreight-stack', play, this.helpButton(), this.toggles(), libraryLink()))),
      focus: play,
    };
  }

  private captains() {
    const name = el('h2');
    const boat = el('p', { className: 'deepfreight-boat' });
    const text = el('p');
    const abilityName = el('strong');
    const abilityText = el('p');
    const stats = (['Hull', 'Speed', 'Guns'] as const).map((label) => {
      const bar = el('i');
      const number = el('span', { className: 'deepfreight-number' });
      return { bar, number, row: el('div', { className: 'deepfreight-stat' }, el('span', {}, label), el('div', { className: 'deepfreight-bar' }, bar), number) };
    });
    const go = button('Set sail', { kind: 'primary', icon: Sailboat, onClick: () => this.on.sail(this.state.captain) });
    const pick = (id: CaptainId) => {
      const c = CAPTAIN[id];
      this.state.captain = id;
      name.replaceChildren(lettering(c.name));
      boat.textContent = `sails ${c.boat}`;
      text.textContent = c.text;
      abilityName.textContent = c.abilityName;
      abilityText.textContent = c.abilityText;
      const values: [number, string][] = [[c.hull / 140, `${c.hull}`], [(c.speed - 6) / 4, `${c.speed}`], [c.damage / 1.1, `${Math.round(c.damage * 100)}%`]];
      stats.forEach((s, i) => {
        s.bar.style.transform = `scaleX(${values[i]![0]})`;
        s.number.textContent = values[i]![1];
      });
      this.on.captain(id);
    };
    const choices = el('fieldset', { className: 'segmented deepfreight-captains' }, el('legend', { className: 'visually-hidden' }, 'Captain'));
    let chosen: HTMLInputElement | undefined;
    for (const c of CAPTAINS) {
      const input = el('input', { type: 'radio', name: 'deepfreight-captain', className: 'visually-hidden', checked: c.id === this.state.captain });
      input.addEventListener('change', () => pick(c.id));
      if (input.checked) chosen = input;
      choices.append(el('label', {}, input, el('span', {}, c.name)));
    }
    pick(this.state.captain);
    return {
      body: el('div', { className: 'deepfreight-start deepfreight-start--captains' },
        panel('deepfreight-captain', choices, el('div', { className: 'deepfreight-captain__who' }, name, boat), text,
          el('div', {}, ...stats.map((s) => s.row)), el('div', { className: 'deepfreight-well' }, abilityName, abilityText),
          el('div', { className: 'deepfreight-row' }, button('Back', { kind: 'quiet', icon: ChevronLeft, onClick: () => this.show('title') }), go))),
      focus: chosen,
    };
  }

  private pause() {
    const resume = button('Resume', { kind: 'primary', icon: Play, onClick: () => this.on.resume() });
    const again = button('Restart run', { icon: RotateCcw });
    let sure = false;
    again.addEventListener('click', () => {
      if (sure) return this.on.restart();
      sure = true;
      setLabel(again, 'Lose this run? Tap again');
      again.classList.replace('btn--secondary', 'btn--danger');
      this.timer = window.setTimeout(() => {
        sure = false;
        setLabel(again, 'Restart run');
        again.classList.replace('btn--danger', 'btn--secondary');
      }, 4000);
    });
    const { view } = this.data;
    return {
      body: this.dialog('Paused', 'nobody is steering',
        el('div', { className: 'deepfreight-stack' }, resume, this.helpButton(), this.toggles()),
        view ? this.freight(view.items) : '',
        el('div', { className: 'deepfreight-stack' }, again, libraryLink())),
      focus: resume,
    };
  }

  private help() {
    const back = button('Got it', { kind: 'primary', icon: Check, onClick: () => this.show(this.back) });
    const list = el('dl', { className: 'deepfreight-help' });
    for (const [term, text] of HELP) list.append(el('dt', {}, term), el('dd', {}, text));
    const keys = el('ul', { className: 'deepfreight-keys' }, ...KEYS.map(([key, what]) => el('li', {}, Object.assign(keycap(key), { ariaHidden: null }), ` ${what}`)));
    const touch = el('p', { className: 'deepfreight-touchhelp' }, icon(Smartphone, 18), 'Drag anywhere to sail. The other thumb looks about and does the pressing.');
    return { body: this.dialog('How to play', 'in six easy regrets', list, keys, touch, back), focus: back };
  }

  private end() {
    const { view, newBest } = this.data;
    const again = button('Sail again', { kind: 'primary', icon: Sailboat, onClick: () => this.on.restart() });
    const swap = button('Change captain', { icon: Users, onClick: () => this.show('captains') });
    if (!view) return { body: this.dialog('Over', '', again), focus: again };
    if (view.outcome === 'won') return { body: this.delivered(view, !!newBest, again, swap), focus: again };
    const { stats } = view;
    const rows: [string, string | Node][] = [
      ['Time', clock(stats.time)], ['Place', `${view.world.index + 1} of 5`], ['Fish', String(stats.fish)], ['Odd ones', String(stats.aberrant)],
      ['Sent under', String(stats.kills)], ['Earned', price(stats.scrip)],
    ];
    const table = el('dl', { className: 'deepfreight-stats' });
    for (const [label, value] of rows) table.append(el('div', {}, el('dt', {}, label), el('dd', { className: 'deepfreight-number' }, value)));
    const top = stats.topFish;
    const best = top
      ? el('div', { className: 'deepfreight-well deepfreight-topfish' }, spriteImg(fishSprite(top.fish, top.aberrant), 72), el('div', {}, el('span', {}, 'Best catch'), el('strong', {}, fishName(top.fish, top.aberrant)), price(top.value)))
      : el('p', { className: 'deepfreight-well' }, 'No fish. On a fishing boat. Next time, try a ripple.');
    const why = view.killer ? KILLED[view.killer] : 'You sank. Nobody saw what did it.';
    const body = this.dialog('You sank', why, table, best, this.freight(view.items), el('div', { className: 'deepfreight-stack' }, again, swap, libraryLink()));
    if (newBest) body.firstElementChild!.append(el('p', { className: 'deepfreight-newbest' }, icon(Check, 16), 'New best run'));
    return { body, focus: again };
  }

  /** A won run: Marge's letter, stamped, with the voyage declared to customs behind it. */
  private delivered(view: GameView, newBest: boolean, again: HTMLElement, swap: HTMLElement): HTMLElement {
    const { name } = CAPTAIN[view.captain], { stats, boat } = view, top = stats.topFish;
    const stamp = el('h2', { className: 'deepfreight-stamp' }, 'Delivered');
    const letter = el('article', { className: 'deepfreight-letter' }, stamp,
      el('p', { className: 'deepfreight-letter__to' }, name === 'Admiral' ? 'Dear Admiral,' : `Dear Captain ${name},`),
      el('p', {}, 'The big one was the Postmaster: he posted everything he couldn’t bear to lose, so it would always be on its way back to him.'),
      el('p', {}, 'I’m taking it all round to the names on the labels, and most of them are glad.'),
      el('p', {}, 'One has yours on it, in his handwriting; I’ve put it by the kettle, and I wouldn’t open it.'),
      el('p', { className: 'deepfreight-letter__from' }, 'Yours, at every dock,', el('strong', {}, 'Marge'), 'acting postmistress'));
    const form = el('dl');
    const items = [...view.items.values()].reduce((a, b) => a + b, 0);
    const rows: [string, string | Node][] = [
      ['Time at sea', clock(stats.time)], ['Places', `${view.world.index + 1} of 5`], ['Fish', String(stats.fish)], ['Odd ones', String(stats.aberrant)],
      ['Sent under', String(stats.kills)], ['Earned', price(stats.scrip)], ['Freight items', String(items)], ['Hull left', `${Math.max(0, Math.ceil(boat.hull))} of ${Math.round(boat.maxHull)}`],
    ];
    for (const [label, value] of rows) form.append(el('div', {}, el('dt', {}, label), el('dd', { className: 'deepfreight-number' }, value)));
    if (top) form.append(el('div', { className: 'deepfreight-customs__wide' }, el('dt', {}, 'Item of note'), el('dd', {}, spriteImg(fishSprite(top.fish, top.aberrant), 40), el('strong', {}, fishName(top.fish, top.aberrant)), price(top.value))));
    const box = panel('deepfreight-ending', letter,
      el('section', { className: 'deepfreight-customs' }, el('h3', {}, 'Customs declaration'), form, this.freight(view.items)),
      el('div', { className: 'deepfreight-ending__actions' }, newBest ? el('p', { className: 'deepfreight-newbest' }, icon(Check, 16), 'New best run') : '', again, swap, libraryLink()));
    box.setAttribute('role', 'dialog');
    box.setAttribute('aria-modal', 'true');
    box.setAttribute('aria-label', 'Delivered');
    return box;
  }

  // ---------- Bits ----------

  private dialog(title: string, sub: string, ...children: (Node | string)[]): HTMLElement {
    const heading = el('h2', {}, lettering(title));
    const box = panel('deepfreight-dialog', el('div', { className: 'deepfreight-dialog__head' }, heading, sub ? el('p', {}, sub) : ''), ...children.filter((c) => c !== ''));
    box.setAttribute('role', 'dialog');
    box.setAttribute('aria-modal', 'true');
    box.setAttribute('aria-label', title);
    return box;
  }
  private helpButton(): HTMLButtonElement {
    const node = button('How to play', { icon: CircleHelp, onClick: () => this.show('help') });
    node.dataset.help = '';
    return node;
  }
  private toggles(): HTMLElement {
    return el('div', { className: 'deepfreight-row' },
      toggle('Sound', { on: Volume2, off: VolumeX }, this.state.sound, (on) => (this.state.sound = on, this.on.sound(on))),
      toggle('Shake', { on: Vibrate, off: VibrateOff }, this.state.shake, (on) => (this.state.shake = on, this.on.shake(on))));
  }
  /** What's bolted to the boat; press one to read it. */
  private freight(items: ReadonlyMap<ItemId, number>): HTMLElement {
    const ids = [...items].filter(([, n]) => n > 0);
    const label = el('h3', {}, 'Freight aboard');
    if (!ids.length) return el('div', { className: 'deepfreight-well deepfreight-aboard' }, label, el('p', {}, 'None yet. Open a pod.'));
    const words = el('div', { className: 'deepfreight-freightwords' });
    words.setAttribute('role', 'status');
    const row = el('div', { className: 'deepfreight-tray' });
    for (const [id, n] of ids) {
      const node = itemButton(id);
      if (n > 1) node.querySelector('.deepfreight-number')!.textContent = `×${n}`;
      node.setAttribute('aria-label', `${itemWords(id)[0]!.textContent}, ${n}`);
      node.addEventListener('click', () => {
        for (const other of row.children) other.setAttribute('aria-pressed', String(other === node));
        words.replaceChildren(...itemWords(id));
      });
      row.append(node);
    }
    (row.firstElementChild as HTMLElement).click();
    return el('div', { className: 'deepfreight-well deepfreight-aboard' }, label, row, words);
  }
}
