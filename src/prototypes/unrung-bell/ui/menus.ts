/** Title, pause, shrine, death, winning and the controls sheet. */
import { Check, Flame, Gamepad2, Keyboard, Lock, MoveLeft, Play, RotateCcw, Smartphone, Sunrise, type IconNode } from 'lucide';
import { el } from '../../../lib/dom';
import { icon } from '../../../lib/icon';
import { libraryLink } from '../../../lib/library';
import { sparkCost } from '../sim/progress';
import { HERO, PARRY, TOOLS } from '../sim/tuning';
import type { GameView, SparkId, SparkInfo, SpiritId, ToolId } from '../types';
import { SPIRIT_INFO, standardPad } from './input';

export interface Settings { sound: boolean; shake: boolean; sensitivity: number; invertY: boolean }
export type MenuName = 'title' | 'pause' | 'shrine' | 'dead' | 'won' | 'controls';
export interface MenuHandlers {
  begin(fresh: boolean): void;
  resume(): void;
  leaveShrine(): void;
  kindle(id: SparkId): boolean;
  /** At a shrine: which won spirit follows. */
  follow?(id: SpiritId): boolean;
  revive(): void;
  restart(): void;
  setting(name: keyof Settings, value: boolean | number): void;
  press(kind: 'press' | 'open' | 'close' | 'kindle' | 'deny'): void;
}
export interface MenuData { view?: GameView; sparks?: SparkInfo[] }

const GROUPS: readonly SparkInfo['group'][] = ['Body', 'Bell', 'Arm', 'Staff', 'Relic'];
type Tab = SparkInfo['group'] | 'Spirit';
/** [what it does, keys and mouse, gamepad, touch] */
const BINDINGS: readonly (readonly [string, string, string, string])[] = [
  ['Move', 'W A S D', 'Left stick', 'Left thumb, anywhere on the left'],
  ['Look', 'Mouse', 'Right stick', 'Drag on the right'],
  ['Parry (hold to guard)', 'Right click', 'LB', 'Parry'],
  ['Strike', 'Left click', 'RB', 'Strike'],
  ['Heavy (hold to charge)', 'F', 'RT', 'Heavy'],
  ['Dodge (hold to sprint)', 'Space, or Shift to sprint', 'B', 'Dodge; push the stick to its ring to sprint'],
  ['Shoot (hold to aim)', 'Q', 'LT', 'Shoot; drag from it to aim'],
  ['Change tool', '1 to 4, or scroll', 'D-pad left and right', 'The tool button'],
  ['Lock on', 'Tab or middle click', 'R3', 'Lock'],
  ['Move the lock', 'Z and X, or Shift + scroll', 'Flick right stick', 'Flick on the right'],
  ['Gourd', 'R', 'X', 'Gourd'],
  ['Hold Still', 'C', 'Y', 'Still'],
  ['Spirit', 'V', 'D-pad up', 'Spirit'],
  ['Use, rest, fatal blow', 'E', 'A', 'The button that appears'],
  ['Pause', 'Esc or P', 'Start', 'Pause, top right'],
];
const ms = (s: number) => Math.round(s * 1000);
/** What each spark does, in numbers: the shrine shows these under the names. */
const SPARK_NUMBERS: Record<SparkId, string> = {
  vigour: `Health ${HERO.health} → ${HERO.health + 25}`,
  breath: `Stamina ${HERO.stamina} → ${HERO.stamina + 25}, returns 30% faster`,
  gourd: `Gourd sips ${HERO.gourd} → ${HERO.gourd + 1}`,
  resonance: 'Qi from a perfect parry 1 → 2',
  longbell: `Parry window ${ms(PARRY.window)} → ${ms(PARRY.window + PARRY.longbell)} ms`,
  returning: 'Sent-back shots: damage +70%, poise +33%',
  quiver: `Most qi held ${HERO.qi} → ${HERO.qi + 2}`,
  splitting: 'Needles per shot 3 → 5',
  saltpetre: 'Fire lance damage and blast +30%',
  barbs: `Thread damage ${TOOLS.thread.damage} → 22, poise it cracks tripled`,
  mountain: 'Focus heavy damage +30%',
  afterimage: 'Focus from a perfect dodge 1 → 2; dodge safe 40 ms longer',
  secondwind: 'Once a rest: 1 health instead of death',
  ichor: '+8 health a kill',
  peal: 'Every 5th parry: 45 damage within 4.5 m',
  stillness: 'Hold Still 10 s sooner, 1 s longer',
  kindling: 'Weak-point needles burn 24 over 3 s',
  spokes: 'Wheel hits 2 more times',
  cadence: '+6% a staff hit in a row, up to +30%',
  quietus: 'Fatal blows +25%, heal 25, give 3 qi',
  phalanx: 'Guard stamina halved, damage let through 35% → 20%',
  shackles: 'Poise cracked by a parry +35%',
  whitehot: 'Heavy charge 35% faster',
  huntersmark: 'Staff damage +20% for 5 s after a shot lands',
  foresight: 'Perfect dodge window 160 → 220 ms, qi from any range',
};
const SPARK_TOOL: Partial<Record<SparkId, ToolId>> = { saltpetre: 'lance', barbs: 'thread', spokes: 'wheel' };
const clock = (seconds: number) => `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, '0')}`;

export class Menus {
  current: MenuName | null = null;
  private layer = el('div', { className: 'unrung-bell-menu', hidden: true });
  private data: MenuData = {};
  /** Where the controls sheet was opened from. */
  private behind: MenuName = 'title';
  private sparks: SparkInfo[] = [];
  private embers = 0;
  /** The shrine's open group, kept between visits. */
  private tab: Tab = 'Body';
  private confirmFresh = false;
  private pad: boolean[] = [];
  private frame = 0;
  private repeatAt = 0;
  private root: HTMLElement;
  private handlers: MenuHandlers;
  private state: { hasSave: boolean; settings: Settings };

  constructor(root: HTMLElement, handlers: MenuHandlers, state: { hasSave: boolean; settings: Settings }, signal: AbortSignal) {
    this.root = root;
    this.handlers = handlers;
    this.state = state;
    root.append(this.layer);
    // Capture, so Esc is dealt with here before the game's own keys can pause again.
    window.addEventListener('keydown', (e) => this.onKey(e), { signal, capture: true });
    signal.addEventListener('abort', () => this.dispose(), { once: true });
  }

  show(name: MenuName, data: MenuData = {}): void {
    const same = this.current === name;
    if (name === 'controls' && this.current && !same) this.behind = this.current;
    else if (name !== 'controls') this.data = data;
    if (data.sparks) this.sparks = data.sparks;
    if (data.view) this.embers = data.view.hero.embers;
    const held = same ? (document.activeElement as HTMLElement | null)?.dataset.key : undefined;
    const scrolled = same ? (this.layer.querySelector('.unrung-bell-sheet__body')?.scrollTop ?? 0) : 0;
    this.current = name;
    this.confirmFresh = false;
    this.layer.dataset.menu = name;
    this.layer.hidden = false;
    this.root.classList.add('unrung-bell--menu');
    // A redraw of the same sheet mustn't fade in again.
    if (same) this.layer.classList.remove('is-in');
    this.layer.replaceChildren(this.build(name));
    const body = this.layer.querySelector('.unrung-bell-sheet__body');
    if (body) body.scrollTop = scrolled;
    const focus = (held && this.layer.querySelector<HTMLElement>(`[data-key="${held}"]`)) || this.layer.querySelector<HTMLElement>('[data-first]');
    focus?.focus({ preventScroll: true });
    if (!same) {
      this.layer.classList.remove('is-in');
      void this.layer.offsetWidth;
      this.layer.classList.add('is-in');
      if (name === 'pause' || name === 'shrine') this.handlers.press('open');
    }
    // Buttons already held (the one that opened this) mustn't press anything.
    this.pad = this.padState();
    if (!this.frame) this.frame = requestAnimationFrame(this.poll);
  }

  hide(): void {
    this.current = null;
    this.layer.hidden = true;
    this.layer.replaceChildren();
    this.root.classList.remove('unrung-bell--menu');
    cancelAnimationFrame(this.frame);
    this.frame = 0;
  }

  dispose(): void {
    this.hide();
    this.layer.remove();
  }

  // ------------------------------------------------------------ screens

  private build(name: MenuName): HTMLElement {
    switch (name) {
      case 'title': return this.title();
      case 'pause': return this.pause();
      case 'shrine': return this.shrine();
      case 'dead': return this.dead();
      case 'won': return this.won();
      case 'controls': return this.controls();
    }
  }

  private sheet(label: string, ...children: Node[]): HTMLElement {
    const node = el('div', { className: 'unrung-bell-sheet' }, ...children);
    node.setAttribute('role', 'dialog');
    node.setAttribute('aria-label', label);
    return node;
  }

  /** The bell the screen is about, drawn by craft. Decoration only: the words say it too. */
  private art(kind: 'big' | 'split' | 'ring'): HTMLElement {
    const node = el('span', { className: `unrung-bell-art unrung-bell-art--${kind}` });
    node.setAttribute('aria-hidden', 'true');
    return node;
  }

  private button(key: string, label: string, glyph: IconNode, run: () => void, primary = false): HTMLButtonElement {
    const node = el('button', { type: 'button', className: `unrung-bell-slip${primary ? ' unrung-bell-slip--primary' : ''}` }, icon(glyph), el('span', {}, label));
    node.dataset.key = key;
    if (primary) node.dataset.first = '';
    node.addEventListener('click', run);
    return node;
  }
  private library(): HTMLAnchorElement {
    const link = libraryLink('unrung-bell-slip unrung-bell-slip--quiet');
    link.dataset.key = 'library';
    return link;
  }
  /** Close first, so whatever the handler opens stays open. */
  private leave(kind: 'press' | 'close', act: () => void): void {
    this.handlers.press(kind);
    this.hide();
    act();
  }
  private controlsButton(): HTMLButtonElement {
    return this.button('controls', 'Controls', Keyboard, () => { this.handlers.press('press'); this.show('controls'); });
  }

  private title(): HTMLElement {
    const begin = (fresh: boolean) => this.leave('press', () => this.handlers.begin(fresh));
    const list = el('div', { className: 'unrung-bell-list' });
    if (this.state.hasSave) {
      const fresh = this.button('new', 'New climb', Sunrise, () => {
        if (this.confirmFresh) return begin(true);
        // Starting over throws the save away, so it takes two presses.
        this.confirmFresh = true;
        this.handlers.press('deny');
        fresh.querySelector('span')!.textContent = 'Press again to erase the save';
        fresh.classList.add('is-armed');
      });
      list.append(this.button('continue', 'Continue', Play, () => begin(false), true), fresh);
    } else list.append(this.button('new', 'Begin the climb', Sunrise, () => begin(true), true));
    list.append(this.controlsButton(), this.library());
    return this.sheet('The Unrung Bell',
      el('header', {},
        this.art('big'),
        el('p', { className: 'unrung-bell-eyebrow' }, 'The dead have lost the hour'),
        el('h1', {}, 'The Unrung Bell'),
        el('p', { className: 'unrung-bell-lede' }, 'Parry until the air rings, spend the ringing, and climb.')),
      list);
  }

  private pause(): HTMLElement {
    const toggle = (name: 'sound' | 'shake' | 'invertY', label: string) => {
      // An ember, lit or not, and the word for it; screen readers already get the pressed state.
      const word = el('em', {}, this.state.settings[name] ? 'On' : 'Off');
      const mark = el('i', {});
      word.setAttribute('aria-hidden', 'true');
      mark.setAttribute('aria-hidden', 'true');
      const node = el('button', { type: 'button', className: 'unrung-bell-toggle' }, el('span', {}, label), word, mark);
      node.dataset.key = name;
      node.setAttribute('aria-pressed', String(this.state.settings[name]));
      node.addEventListener('click', () => {
        const on = !this.state.settings[name];
        this.state.settings[name] = on;
        node.setAttribute('aria-pressed', String(on));
        word.textContent = on ? 'On' : 'Off';
        this.handlers.setting(name, on);
        this.handlers.press('press');
      });
      return node;
    };
    const value = el('output', {}, `${this.state.settings.sensitivity.toFixed(1)}×`);
    const slider = el('input', { type: 'range', min: '0.4', max: '2', step: '0.1' });
    slider.value = String(this.state.settings.sensitivity);
    slider.dataset.key = 'sensitivity';
    slider.addEventListener('input', () => {
      const v = Number(slider.value);
      this.state.settings.sensitivity = v;
      value.textContent = `${v.toFixed(1)}×`;
      this.handlers.setting('sensitivity', v);
    });
    const list = el('div', { className: 'unrung-bell-list' },
      this.button('resume', 'Resume', Play, () => this.leave('close', () => this.handlers.resume()), true),
      this.controlsButton());
    const settings = el('fieldset', { className: 'unrung-bell-settings' },
      el('legend', {}, 'Settings'),
      toggle('sound', 'Sound'), toggle('shake', 'Screen shake'), toggle('invertY', 'Invert look'),
      el('label', { className: 'unrung-bell-slider' }, el('span', {}, 'Look speed'), slider, value));
    return this.sheet('Paused', el('header', {}, el('h2', {}, 'Paused')),
      el('div', { className: 'unrung-bell-sheet__body' }, list, settings, this.library()));
  }

  private shrine(): HTMLElement {
    const note = el('p', { className: 'unrung-bell-reason' });
    note.setAttribute('role', 'status');
    const hero = this.data.view?.hero;
    const spirits = hero && hero.spirits.length > 1 ? hero.spirits : null;
    if (this.tab === 'Spirit' && !spirits) this.tab = 'Body';
    const tabs = el('div', { className: 'unrung-bell-tabs unrung-bell-tabs--shrine' });
    tabs.setAttribute('role', 'group');
    tabs.setAttribute('aria-label', 'Kinds of spark');
    const panels = el('div', { className: 'unrung-bell-panels' });
    const body = el('div', { className: 'unrung-bell-sheet__body' });
    const add = (tab: Tab, name: string, under: (Node | string)[], spoken: string, ready: boolean, panel: HTMLElement) => {
      const button = el('button', { type: 'button' }, el('span', {}, name), el('small', {}, ...under));
      button.dataset.key = `tab-${tab}`;
      button.dataset.tab = tab;
      button.classList.toggle('has-ready', ready);
      button.setAttribute('aria-label', spoken);
      button.addEventListener('click', () => {
        if (this.tab === tab) return;
        this.tab = tab;
        this.pick(tabs, panels);
        body.scrollTop = 0;
        note.textContent = '';
        this.handlers.press('press');
      });
      tabs.append(button);
      panel.dataset.tab = tab;
      panels.append(panel);
    };
    for (const group of GROUPS) {
      const sparks = this.sparks.filter((s) => s.group === group);
      if (!sparks.length) continue;
      const name = group === 'Relic' ? 'Relics' : group;
      const owned = sparks.filter((s) => s.owned).length;
      const locked = sparks.filter((s) => !s.owned && s.locked).length;
      const ready = sparks.some((s) => this.canKindle(s));
      const panel = el('div', { className: 'unrung-bell-sparks' }, ...sparks.map((s) => this.spark(s, note)));
      panel.setAttribute('role', 'group');
      panel.setAttribute('aria-label', name);
      add(group, name, [...(locked ? [icon(Lock, 12)] : []), `${owned}/${sparks.length}`],
        `${name}: ${owned} of ${sparks.length} kindled${locked ? `, ${locked} locked` : ''}${ready ? ', one can be kindled' : ''}`, ready, panel);
    }
    if (spirits) add('Spirit', 'Spirit', [SPIRIT_INFO[hero!.spirit ?? spirits[0]!].name], `Spirit: ${SPIRIT_INFO[hero!.spirit ?? spirits[0]!].name} follows you`, false, this.spiritList(spirits, note, tabs));
    this.pick(tabs, panels);
    const leave = this.button('leave', 'Leave the shrine', MoveLeft, () => this.leave('close', () => this.handlers.leaveShrine()), true);
    const id = this.data.view?.shrine ?? -1;
    const name = this.data.view?.level.shrines.find((s) => s.id === id)?.name ?? 'Shrine';
    const purse = el('p', { className: 'unrung-bell-purse' }, icon(Flame, 16), el('b', {}, String(this.embers)), ' embers');
    // Every spark costs the same, so the price is said once, up here.
    const open = this.sparks.find((s) => !s.owned && !s.locked);
    const short = open ? open.cost - this.embers : 0;
    body.append(
      el('p', { className: 'unrung-bell-lede' }, !open ? 'Every spark you can reach is kindled.' : `The next spark costs ${open.cost} embers${short > 0 ? `: ${short} more to find.` : '. You have enough.'}`),
      panels);
    return this.sheet('Shrine',
      el('header', {}, el('div', {}, el('p', { className: 'unrung-bell-eyebrow' }, 'Rested'), el('h2', {}, name)), purse),
      tabs,
      body,
      el('footer', {}, note, leave));
  }

  /** Show the chosen panel. The others keep their room, so the sheet never changes height under a thumb. */
  private pick(tabs: HTMLElement, panels: HTMLElement): void {
    for (const tab of tabs.children as HTMLCollectionOf<HTMLElement>) tab.setAttribute('aria-pressed', String(tab.dataset.tab === this.tab));
    for (const panel of panels.children as HTMLCollectionOf<HTMLElement>) panel.inert = panel.dataset.tab !== this.tab;
  }

  private canKindle(s: SparkInfo): boolean { return !s.owned && !s.locked && s.cost <= this.embers; }

  private spiritList(spirits: readonly SpiritId[], note: HTMLElement, tabs: HTMLElement): HTMLElement {
    const list = el('div', { className: 'unrung-bell-sparks unrung-bell-spirits' });
    list.setAttribute('role', 'radiogroup');
    list.setAttribute('aria-label', 'Which spirit follows you');
    const rows = spirits.map((id) => {
      const row = el('button', { type: 'button', className: 'unrung-bell-spirit' },
        el('i', {}), el('span', {}, el('strong', {}, SPIRIT_INFO[id].name), el('small', {}, SPIRIT_INFO[id].does)), el('b', {}));
      row.dataset.key = `spirit-${id}`;
      row.setAttribute('role', 'radio');
      row.addEventListener('click', () => {
        if (this.data.view?.hero.spirit === id) return;
        if (!this.handlers.follow?.(id)) {
          this.handlers.press('deny');
          note.textContent = `The ${SPIRIT_INFO[id].name} can't follow you just now.`;
          return;
        }
        this.handlers.press('press');
        this.data.view = this.data.view && { ...this.data.view, hero: { ...this.data.view.hero, spirit: id } };
        mark(id);
        note.textContent = `The ${SPIRIT_INFO[id].name} follows you now.`;
      });
      return row;
    });
    const mark = (chosen: SpiritId | null) => {
      rows.forEach((row, i) => {
        const on = spirits[i] === chosen;
        row.setAttribute('aria-checked', String(on));
        row.querySelector('b')!.replaceChildren(...(on ? [icon(Check, 16), 'Follows'] : []));
      });
      const tab = tabs.querySelector('[data-tab="Spirit"]');
      if (tab && chosen) {
        tab.querySelector('small')!.textContent = SPIRIT_INFO[chosen].name;
        tab.setAttribute('aria-label', `Spirit: ${SPIRIT_INFO[chosen].name} follows you`);
      }
    };
    mark(this.data.view?.hero.spirit ?? null);
    list.append(...rows);
    return list;
  }

  private spark(spark: SparkInfo, note: HTMLElement): HTMLButtonElement {
    const locked = !spark.owned && !!spark.locked;
    const short = spark.cost - this.embers;
    const state = spark.owned ? 'owned' : locked ? 'locked' : short > 0 ? 'short' : 'ready';
    const price = spark.owned
      ? el('b', {}, icon(Check, 16), 'Kindled')
      : locked
        ? el('b', {}, icon(Lock, 14), 'Locked')
        : el('b', {}, icon(Flame, 14), String(spark.cost), el('small', {}, short > 0 ? `${short} short` : 'Kindle'));
    const words = el('span', {}, el('strong', {}, spark.name), el('small', {}, SPARK_NUMBERS[spark.id]));
    const tool = SPARK_TOOL[spark.id];
    if (tool && this.data.view && !this.data.view.hero.tools.includes(tool)) words.lastElementChild!.append(` (${tool} not found yet)`);
    if (locked) words.append(el('em', {}, `Falls with ${spark.locked}`));
    const node = el('button', { type: 'button', className: `unrung-bell-spark is-${state}` }, words, price);
    node.dataset.key = spark.id;
    // Left focusable, so it can say why not.
    if (state !== 'ready') node.setAttribute('aria-disabled', 'true');
    node.addEventListener('click', () => {
      if (state !== 'ready' || !this.handlers.kindle(spark.id)) {
        this.handlers.press('deny');
        note.textContent =
          spark.owned ? `${spark.name} is already kindled.`
          : locked ? `${spark.name} is a relic. It waits until ${spark.locked} falls.`
          : short > 0 ? `${spark.name} needs ${short} more embers.`
          : `${spark.name} can't be kindled now.`;
        node.classList.remove('is-denied');
        void node.offsetWidth;
        node.classList.add('is-denied');
        return;
      }
      this.handlers.press('kindle');
      // The handler may have redrawn the menu with fresh numbers already.
      if (node.isConnected) {
        spark.owned = true;
        this.embers -= spark.cost;
        const cost = sparkCost(this.sparks.filter((s) => s.owned).length);
        this.sparks = this.sparks.map((s) => ({ ...s, cost }));
        this.data.view = this.data.view && { ...this.data.view, hero: { ...this.data.view.hero, embers: this.embers } };
        this.show('shrine', { view: this.data.view });
      }
      const said = this.layer.querySelector('.unrung-bell-reason');
      if (said) said.textContent = `${spark.name} kindled.`;
    });
    return node;
  }

  private dead(): HTMLElement {
    const lost = this.data.view?.remains?.amount ?? 0;
    return this.sheet('The bell is silent',
      this.art('split'),
      el('header', {},
        el('h2', {}, 'The bell is silent'),
        el('p', { className: 'unrung-bell-lede' }, lost > 0 ? `${lost} embers lie where you fell. Walk back for them.` : 'Even the dead get another go. Wake at the last shrine.')),
      el('div', { className: 'unrung-bell-list' },
        this.button('revive', 'Rise again', RotateCcw, () => this.leave('press', () => this.handlers.revive()), true),
        this.library()));
  }

  private won(): HTMLElement {
    const view = this.data.view;
    const stat = (name: string, value: string) => el('div', {}, el('dt', {}, name), el('dd', {}, value));
    return this.sheet('The bell rings',
      this.art('ring'),
      el('header', {},
        el('p', { className: 'unrung-bell-eyebrow' }, 'The dead have their hours back'),
        el('h2', {}, 'The bell rings')),
      el('dl', { className: 'unrung-bell-stats' },
        stat('Time', clock(view?.time ?? 0)), stat('Deaths', String(view?.deaths ?? 0)), stat('Parries', String(view?.parries ?? 0))),
      el('div', { className: 'unrung-bell-list' },
        this.button('restart', 'Climb again', RotateCcw, () => this.leave('press', () => this.handlers.restart()), true),
        this.library()));
  }

  private controls(): HTMLElement {
    const touch = matchMedia('(pointer: coarse)').matches;
    const columns: [string, IconNode, 1 | 2 | 3][] = [['Keys and mouse', Keyboard, 1], ['Gamepad', Gamepad2, 2], ['Touch', Smartphone, 3]];
    let at: 1 | 2 | 3 = standardPad() ? 2 : touch ? 3 : 1;
    const list = el('dl', { className: 'unrung-bell-bindings' });
    const fill = () => list.replaceChildren(...BINDINGS.map((b) => el('div', {}, el('dt', {}, b[0]), el('dd', {}, b[at]))));
    fill();
    const tabs = el('div', { className: 'unrung-bell-tabs' });
    tabs.setAttribute('role', 'group');
    tabs.setAttribute('aria-label', 'Device');
    for (const [name, glyph, column] of columns) {
      const tab = el('button', { type: 'button' }, icon(glyph, 16), el('span', {}, name));
      tab.dataset.key = `tab-${column}`;
      tab.setAttribute('aria-pressed', String(column === at));
      tab.addEventListener('click', () => {
        at = column;
        for (const other of tabs.children) other.setAttribute('aria-pressed', String(other === tab));
        fill();
        this.handlers.press('press');
      });
      tabs.append(tab);
    }
    return this.sheet('Controls',
      el('header', {}, el('h2', {}, 'Controls')),
      tabs,
      el('div', { className: 'unrung-bell-sheet__body' }, list),
      el('footer', {}, this.button('back', 'Back', MoveLeft, () => this.back(), true)));
  }

  // ------------------------------------------------------------ keys and pad

  private back(): void {
    if (this.current === 'controls') {
      this.handlers.press('close');
      const from = this.behind;
      this.show(from, this.data);
      this.layer.querySelector<HTMLElement>('[data-key="controls"]')?.focus();
    } else if (this.current === 'pause') this.leave('close', () => this.handlers.resume());
    else if (this.current === 'shrine') this.leave('close', () => this.handlers.leaveShrine());
  }

  private focusables(): HTMLElement[] {
    return [...this.layer.querySelectorAll<HTMLElement>('button, a[href], input')].filter((e) => !e.closest('[inert]'));
  }
  private step(way: number): void {
    const all = this.focusables();
    const i = all.indexOf(document.activeElement as HTMLElement);
    const next = all[i < 0 ? 0 : (i + way + all.length) % all.length];
    next?.focus();
    next?.scrollIntoView({ block: 'nearest' });
  }

  private onKey(e: KeyboardEvent): void {
    if (!this.current || e.ctrlKey || e.metaKey || e.altKey) return;
    const { code } = e;
    const slider = (e.target as HTMLElement).tagName === 'INPUT';
    if (code === 'Escape' || (code === 'KeyP' && this.current === 'pause')) {
      if (!e.repeat) this.back();
    } else if (code === 'Tab') this.step(e.shiftKey ? -1 : 1);
    else if (code === 'ArrowDown' || (code === 'ArrowRight' && !slider)) this.step(1);
    else if (code === 'ArrowUp' || (code === 'ArrowLeft' && !slider)) this.step(-1);
    else return;
    e.preventDefault();
    e.stopPropagation();
  }

  /** Bumpers turn the page on the sheets that have tabs. */
  private turnTab(way: number): void {
    const tabs = [...this.layer.querySelectorAll<HTMLButtonElement>('.unrung-bell-tabs button')];
    const next = tabs[(tabs.findIndex((t) => t.getAttribute('aria-pressed') === 'true') + way + tabs.length) % tabs.length];
    next?.click();
    next?.focus();
  }

  /** Up, down, left, right, A, B, Start, LB, RB. */
  private padState(): boolean[] {
    const pad = standardPad();
    if (!pad) return [];
    const b = (i: number) => !!pad.buttons[i]?.pressed;
    const x = pad.axes[0] ?? 0, y = pad.axes[1] ?? 0;
    return [b(12) || y < -0.6, b(13) || y > 0.6, b(14) || x < -0.6, b(15) || x > 0.6, b(0), b(1), b(9), b(4), b(5)];
  }
  private poll = (now: number): void => {
    this.frame = 0;
    if (!this.current) return;
    const pad = this.padState();
    const pressed = (i: number) => !!pad[i] && !this.pad[i];
    const moving = [0, 1, 2, 3].find((i) => pad[i]);
    const focus = document.activeElement as HTMLElement | null;
    if (moving !== undefined && (pressed(moving) || now > this.repeatAt)) {
      this.repeatAt = now + (pressed(moving) ? 380 : 130);
      const way = moving === 1 || moving === 3 ? 1 : -1;
      if (moving >= 2 && focus instanceof HTMLInputElement) {
        focus.stepUp(way);
        focus.dispatchEvent(new Event('input'));
      } else this.step(way);
    }
    const a = pressed(4), b = pressed(5), start = pressed(6);
    const bumper = pressed(8) ? 1 : pressed(7) ? -1 : 0;
    this.pad = pad;
    if (bumper) this.turnTab(bumper);
    if (a) {
      if (focus && this.layer.contains(focus)) focus.click();
      else this.step(1);
    } else if (b) this.back();
    else if (start && this.current === 'pause') this.back();
    if (this.current && !this.frame) this.frame = requestAnimationFrame(this.poll);
  };
}
