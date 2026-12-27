/** Full-screen cards: title, pause, death, the relic choice and the end. */
import { Check, ChevronDown, LogOut, Play, RotateCcw, Sprout, Undo2, Volume2, Vibrate } from 'lucide';
import { el } from '../../../lib/dom';
import { icon } from '../../../lib/icon';
import { libraryLink } from '../../../lib/library';
import { BOSSES } from '../data/foes';
import { RELICS } from '../data/relics';
import { BIOME_NAME } from '../data/tune';
import type { BiomeId, RelicId } from '../ids';
import type { State } from '../types';
import { button, div, key, mmss, replay, seal, setText, span, type Device, type Settings, type UiSound } from './dom';
import { trap } from './focus';

export interface SaveInfo { day: number; biome: BiomeId; time: number }
const CONTROLS: Record<Device, [string, string][]> = {
  mouse: [['Walk', 'A D'], ['Jump', 'Space, hold for higher'], ['Drop through a platform', 'S'], ['Use what’s in hand: strike, dig, place', 'Left mouse or J'], ['Dig with your pick', 'Its belt number, then hold left mouse. Or hold K'], ['Back to your weapon', 'The same number again'], ['Heavy', 'Hold Q or F, with S or forward to change it'], ['Dodge', 'Shift or L'], ['Sip', 'R'], ['Powers', 'Z X C'], ['Belt', '1 to 8, or the wheel'], ['Use, open, talk', 'E'], ['Wear a find', 'G'], ['Work on the back wall', 'V'], ['Bag, craft, map', 'Tab, B, M'], ['Pause', 'Esc or P']],
  touch: [['Walk', 'Drag on the left'], ['Drop through a platform', 'Drag down'], ['Strike or use what’s in hand', 'Hold Strike. It aims for you'], ['Dig', 'Drag from Dig, or press on a tile. Or tap your pick and hold Strike'], ['Back to your weapon', 'Tap what’s in hand again'], ['Place', 'Tap the belt, then press where it goes'], ['Heavy', 'Hold Heavy, with down or forward to change it'], ['Work on the back wall', 'Back wall, above the belt'], ['Use, open, talk', 'Tap the label over it']],
  pad: [['Walk', 'Left stick'], ['Jump', 'A'], ['Strike or use what’s in hand', 'X'], ['Dig', 'RT, or take the pick and hold X. Right stick aims'], ['Heavy', 'Hold RB'], ['Dodge', 'B'], ['Sip', 'LB'], ['Powers', 'LT with X, Y, B'], ['Belt', 'D-pad left and right'], ['Use, open, talk', 'Y'], ['Wear a find', 'D-pad up'], ['Work on the back wall', 'D-pad down'], ['Bag', 'View'], ['Map', 'Right stick press'], ['Pause', 'Menu']],
};

/** A state switch: fixed label, and a tick as well as the colour when on. */
function toggle(label: string, node: typeof Check, on: boolean, change: (on: boolean) => void): HTMLButtonElement {
  const state = span('switch-state', on ? 'On' : 'Off'), b = el('button', { type: 'button', className: 'ufp-btn ufp-switch' }, icon(node), el('span', {}, label), state);
  const set = (v: boolean) => { b.setAttribute('aria-pressed', String(v)); setText(state, v ? 'On' : 'Off'); };
  set(on);
  b.addEventListener('click', () => { const v = b.getAttribute('aria-pressed') !== 'true'; set(v); change(v); });
  return b;
}

export interface MenuCalls { start(fresh: boolean): void; resume(): void; quit(): void; revive(): void; keepPlaying(): void; relic(id: RelicId): boolean; settings(): void; sound(kind: UiSound): void; device(): Device; relicIcon(id: RelicId): string }

export class Menus {
  readonly title = div('screen title');
  readonly pause = div('screen pause');
  readonly death = div('screen death');
  readonly win = div('screen win');
  readonly relic = div('screen relic');
  private readonly deathText = el('p', { className: 'ufp-does' });
  private readonly deathGo: HTMLButtonElement;
  private readonly controls = el('dl', { className: 'ufp-controls' });

  constructor(private readonly call: MenuCalls, private readonly settings: Settings) {
    for (const [s, label] of [[this.title, 'Under Five Peaks'], [this.pause, 'Paused'], [this.death, 'You fell'], [this.win, 'The mountain is quiet'], [this.relic, 'Choose a relic']] as const) {
      s.setAttribute('role', 'dialog'); s.setAttribute('aria-modal', 'true'); s.setAttribute('aria-label', label);
      s.addEventListener('keydown', (e) => trap(s, e));
      s.hidden = true;
    }
    this.deathGo = button('Get up', Sprout, 'primary', () => this.call.revive());
    this.death.append(div('docket', span('stamp', 'Fell'), el('h1', {}, 'You broke'), this.deathText, div('actions', this.deathGo)));
  }
  /** Esc with focus in the controls list folds it away first. True if it did. */
  fold(): boolean {
    const more = this.pause.querySelector<HTMLButtonElement>('.ufp-more[aria-expanded="true"]');
    if (!more?.parentElement!.contains(document.activeElement)) return false;
    more.click(); more.focus();
    return true;
  }
  hide(): void { for (const s of [this.title, this.pause, this.death, this.win, this.relic]) s.hidden = true; }
  private open(s: HTMLElement): void { this.hide(); s.hidden = false; replay(s, 'ufp-arrive'); s.querySelector<HTMLElement>('.ufp-primary')?.focus({ preventScroll: true }); }
  private switches(): HTMLElement {
    return div('switches',
      toggle('Sound', Volume2, this.settings.sound, (on) => { this.settings.sound = on; this.call.settings(); this.call.sound(on ? 'on' : 'off'); }),
      toggle('Screen shake', Vibrate, this.settings.shake, (on) => { this.settings.shake = on; this.call.settings(); this.call.sound(on ? 'on' : 'off'); }));
  }
  /** "New game" asks in place, only when there's something to lose. */
  private fresh(day: number | null): HTMLElement {
    const box = div('fresh'), start = () => this.call.start(true);
    const rest = () => { box.replaceChildren(button('New game', RotateCcw, day === null ? 'primary' : '', () => { if (day === null) start(); else { ask(); this.call.sound('press'); } })); };
    const ask = () => {
      const keep = button('Keep it', Undo2, '', () => { rest(); this.call.sound('press'); box.querySelector('button')?.focus(); });
      box.replaceChildren(el('p', { className: 'ufp-ask' }, day! > 1 ? `This forgets all ${day} days.` : 'This forgets today.'), div('actions', button('Start over', RotateCcw, 'danger', start), keep));
      keep.focus();
    };
    rest();
    return box;
  }

  showTitle(save: SaveInfo | null): void {
    const go = save ? el('button', { type: 'button', className: 'ufp-btn ufp-primary ufp-big' }, icon(Play, 20), span('two', el('span', {}, 'Continue'), span('sub', `Day ${save.day}, ${BIOME_NAME[save.biome]} · ${mmss(save.time)}`))) : null;
    go?.addEventListener('click', () => this.call.start(false));
    this.title.replaceChildren(div('docket', div('masthead', seal(), el('h1', {}, 'Under Five Peaks')), el('p', { className: 'ufp-does' }, 'The Monkey King got out. You hatched in the hole he left. Four tenants have moved in since, and the way out is down.'),
      div('stack', go, this.fresh(save?.day ?? null)), this.switches(), libraryLink('ufp-btn ufp-library')));
    this.open(this.title);
  }
  /** Rows for the device in hand. */
  setDevice(d: Device): void { this.controls.replaceChildren(...CONTROLS[d].map(([a, b]) => el('div', {}, el('dt', {}, a), el('dd', {}, b)))); }
  showPause(state: State): void {
    this.setDevice(this.call.device());
    const fold = div('fold', div('fold-in', this.controls)), more = el('button', { type: 'button', className: 'ufp-btn ufp-more' }, el('span', {}, 'Controls'), icon(ChevronDown));
    fold.id = 'ufp-controls'; fold.inert = true;
    more.setAttribute('aria-expanded', 'false'); more.setAttribute('aria-controls', fold.id);
    more.addEventListener('click', () => { const on = more.getAttribute('aria-expanded') !== 'true'; more.setAttribute('aria-expanded', String(on)); fold.inert = !on; this.call.sound(on ? 'open' : 'close'); });
    const resume = button('Resume', Play, 'primary big', () => this.call.resume());
    resume.append(key('Esc'));
    this.pause.replaceChildren(div('docket', div('masthead', seal(), el('h1', {}, 'Paused')), el('p', { className: 'ufp-against' }, `Day ${state.day}, ${BIOME_NAME[state.biome]} · ${mmss(state.time)} played`),
      div('stack', resume), this.switches(), div('folder', more, fold), div('leave', this.fresh(state.day), button('Save and stop', LogOut, '', () => this.call.quit())), libraryLink('ufp-btn ufp-library')));
    this.open(this.pause);
  }
  showDeath(lost: number, boss: string | null): void {
    setText(this.deathText, `${lost > 0 ? `${Math.round(lost)} will is lying where you fell.` : 'You had nothing on you worth dropping.'} ${boss ? `${boss} is putting the furniture back. The summons is in your bag.` : 'Everything else is still yours.'}`);
    this.open(this.death);
  }
  showWin(state: State): void {
    const t = state.tally, rows: [string, string][] = [['Time', mmss(state.time)], ['Days', String(state.day)], ['Dug', t.dug.toLocaleString('en-GB')], ['Placed', String(t.placed)], ['Made', String(t.crafted)], ['Chests', String(t.chests)], ['Seen off', String(t.kills)], ['Fell', String(t.deaths)]];
    this.win.replaceChildren(div('docket', span('stamp', 'Settled'), el('h1', {}, 'The mountain is quiet'), el('p', { className: 'ufp-does' }, 'All four tenants are out. The keeper still thinks you are him. You have stopped correcting him.'),
      el('dl', { className: 'ufp-tally' }, ...rows.map(([a, b]) => el('div', {}, el('dt', {}, a), el('dd', {}, b)))), div('stack', button('Stay a while', Play, 'primary big', () => this.call.keepPlaying()), this.fresh(state.day)), libraryLink('ufp-btn ufp-library')));
    this.open(this.win);
  }
  showRelics(offer: NonNullable<State['offer']>): void {
    const cards = offer.relics.map((id, i) => {
      const r = RELICS[id], b = el('button', { type: 'button', className: 'ufp-relic-card ufp-paper' }, el('img', { src: this.call.relicIcon(id), alt: '' }), span('find-name', r.name), span('power-text', r.text), span('lore', r.lore), key(String(i + 1)));
      b.addEventListener('click', () => { if (this.call.relic(id)) for (const c of cards) c.classList.toggle('ufp-taken', c === b); });
      b.style.setProperty('--i', String(i));
      return b;
    });
    this.relic.replaceChildren(div('relic-box', el('h1', {}, 'Take one'), el('p', { className: 'ufp-does' }, `${BOSSES[offer.boss].name} left three things behind. The other two go back in the ground.`), div('relic-cards', ...cards)));
    this.open(this.relic);
    cards[0]?.focus({ preventScroll: true });
  }
  chooseRelic(i: number): void { this.relic.querySelectorAll<HTMLElement>('.ufp-relic-card')[i]?.click(); }
}
