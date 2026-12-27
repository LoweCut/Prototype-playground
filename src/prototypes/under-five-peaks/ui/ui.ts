/** The whole interface behind one class: which screen is up, what keys do there, and what the simulation is told. */
import type { ItemId, NpcId, PowerId, RelicId } from '../ids';
import { BOSSES } from '../data/foes';
import type { Game, GameEvent, Input, Recipe, State, Vec } from '../types';
import { Bag, type Tab } from './bag';
import { div, type Device, type DollPort, type Ports, type Settings, type UiSound } from './dom';
import { Feed } from './feed';
import { moveFocus } from './focus';
import { Hud } from './hud';
import { Controls, type UiKey } from './input';
import { Menus, type SaveInfo } from './menus';
import { ChestPanel, TalkPanel } from './people';
import { dress } from './skin';
import { Teach } from './teach';

export type { Device, DollPort, SaveInfo, Settings, UiSound };
export interface UiHooks {
  /** Begin: call `ui.play(game)` with a fresh or a loaded one. */ start(fresh: boolean): void;
  /** Save, then `ui.showTitle(...)`. */ quit(): void;
  settings(s: Settings): void; menu(open: boolean): void; sound(kind: UiSound): void; say(npc: NpcId, text: string): void;
  /** A good moment to save. */ changed(): void;
}
export interface UiParts {
  root: HTMLElement; canvas: HTMLCanvasElement; signal: AbortSignal; settings: Settings;
  icon(id: ItemId): string; power(id: PowerId): string; relic(id: RelicId): string;
  project(x: number, y: number): Vec; doll: DollPort; hooks: UiHooks;
}
export type Mode = 'title' | 'play' | 'bag' | 'chest' | 'talk' | 'relic' | 'pause' | 'dead' | 'won';

const DEATH_AT = 0.7, ANY_KEY_AT = 1.1;                          // seconds after falling: the card, then any key gets up
const RELIC_AT = 1.6;                                            // let the boss finish dying first

export class Ui {
  readonly controls: Controls;
  mode: Mode = 'title';
  private readonly root = div('ui');
  private readonly hud: Hud;
  private readonly feed: Feed;
  private readonly teach = new Teach();
  private readonly bag: Bag;
  private readonly chest: ChestPanel;
  private readonly talk: TalkPanel;
  private readonly menus: Menus;
  private current: Game | null = null;
  private pin: Recipe | null = null;
  private last: Input | null = null;
  private fresh: GameEvent[] = [];
  private lost = 0;
  private fellTo: string | null = null;
  private offerWait = 0;
  private wonWait = -1;

  constructor(private readonly parts: UiParts) {
    const { signal, hooks, settings } = parts;
    dress(signal);
    this.controls = new Controls(this.root, parts.canvas, { key: (k) => this.key(k), device: (d) => this.setDevice(d), wall: (on) => { this.hud.setWall(on); hooks.sound(on ? 'on' : 'off'); }, nav: (x, y) => this.nav(x, y) }, signal);
    const ports: Ports = {
      icon: parts.icon, power: parts.power, relic: parts.relic, project: parts.project, doll: parts.doll, sound: (k) => hooks.sound(k), say: (n, t) => hooks.say(n, t),
      game: () => this.current!, state: () => this.current!.state, device: () => this.controls.device, note: (t) => this.feed.note(t, true), changed: () => hooks.changed(),
    };
    this.hud = new Hud(ports, this.controls, { bag: () => this.openBag('bag'), pause: () => this.pause(), interact: () => { if (!this.meet()) this.controls.press('interact'); }, unpin: () => this.setPin(null) });
    this.feed = new Feed(ports, this.hud);
    this.hud.low.prepend(this.teach.root);
    this.bag = new Bag(ports, () => this.back(), (r) => this.setPin(this.pin && this.pin.out === r.out ? null : r), () => this.pin, signal);
    this.chest = new ChestPanel(ports, () => this.back(), signal);
    this.talk = new TalkPanel(ports, () => this.back(), () => this.openBag('looks'));
    this.menus = new Menus({
      start: (f) => { hooks.sound('press'); if (f) { this.teach.forget(); this.pin = null; } hooks.start(f); }, resume: () => this.back(), quit: () => hooks.quit(),
      revive: () => this.getUp(), keepPlaying: () => this.back(), relic: (id) => this.takeRelic(id), settings: () => hooks.settings({ ...settings }), sound: (k) => hooks.sound(k), device: () => this.controls.device, relicIcon: parts.relic,
    }, settings);
    const m = this.menus;
    this.root.append(this.controls.touch, this.hud.root, this.bag.root, this.chest.root, this.talk.root, m.title, m.pause, m.death, m.win, m.relic);
    parts.root.append(this.root);
    this.root.dataset.device = this.controls.device;
    this.root.addEventListener('pointerover', (e) => { if (e.pointerType === 'mouse' && this.mode !== 'play' && (e.target as Element).closest('button:not(:disabled), a')?.contains(e.relatedTarget as Node | null) === false) hooks.sound('hover'); }, { signal });
    window.addEventListener('keydown', (e) => {
      if (this.mode === 'dead' && !e.repeat && !['Escape', 'Tab', 'Enter', 'Space'].includes(e.code) && this.current!.state.modeTime > ANY_KEY_AT) { e.preventDefault(); this.getUp(); }
      const digit = /^(?:Digit|Numpad)([1-3])$/.exec(e.code);
      if (this.mode === 'relic' && digit && !e.repeat) this.menus.chooseRelic(Number(digit[1]) - 1);
    }, { signal });
    signal.addEventListener('abort', () => this.root.remove(), { once: true });
    this.set('title');
  }

  /** Whether the simulation should stand still. */
  get paused(): boolean { return this.mode !== 'play' && this.mode !== 'dead'; }
  get device(): Device { return this.controls.device; }

  // ---------------------------------------------------------------- screens
  showTitle(save: SaveInfo | null): void { this.shut(); this.set('title'); this.menus.showTitle(save); }
  play(game: Game): void {
    this.current = game; this.hud.clear(); this.feed.clear(); this.hud.setPin(this.pin); this.offerWait = 0; this.wonWait = -1; this.fresh = [];
    this.set('play');
  }
  private set(mode: Mode): void {
    const was = this.mode;
    this.mode = mode; this.root.dataset.mode = mode;
    if (mode === 'play') { this.menus.hide(); (document.activeElement as HTMLElement | null)?.blur(); }
    this.controls.enabled = mode === 'play';
    this.controls.touch.inert = this.hud.root.inert = mode !== 'play';
    if ((was === 'play' || was === 'dead') !== (mode === 'play' || mode === 'dead')) this.parts.hooks.menu(mode !== 'play' && mode !== 'dead');
  }
  private shut(): void {
    if (this.mode === 'chest') { this.chest.root.hidden = true; this.current?.closeChest(); }
    if (this.mode === 'talk') { this.talk.root.hidden = true; this.talk.npc = null; }
    this.bag.close();
  }
  /** Close whatever is up and go back to the game. */
  private back(): void { this.shut(); this.parts.hooks.sound('close'); this.set('play'); }
  openBag(tab: Tab): void {
    if (!this.current || this.mode === 'dead') return;
    this.shut(); this.parts.hooks.sound('open');
    this.set('bag'); this.bag.open(tab);
  }
  pause(): void { if (this.mode !== 'play' || !this.current) return; this.parts.hooks.sound('open'); this.set('pause'); this.menus.showPause(this.current.state); }
  private getUp(): void { if (this.mode !== 'dead') return; this.current!.revive(); this.set('play'); }
  private takeRelic(id: RelicId): boolean {
    if (this.mode !== 'relic' || !this.current!.takeRelic(id)) return false;
    this.parts.hooks.changed();
    setTimeout(() => { if (this.mode === 'relic') this.set('play'); }, 260);
    return true;
  }
  /** Someone or something the interface deals with itself. False: let the simulation have the press. */
  private meet(): boolean {
    const p = this.current?.state.prompt;
    if (p?.kind === 'talk' && p.npc) { this.parts.hooks.sound('open'); this.set('talk'); this.talk.open(p.npc); return true; }
    if (p?.kind === 'station') { this.openBag('craft'); return true; }
    return false;
  }
  private setPin(r: Recipe | null): void { this.pin = r; this.hud.setPin(r); }
  private setDevice(d: Device): void { this.root.dataset.device = d; this.menus.setDevice(d); }

  // ---------------------------------------------------------------- keys that aren't play
  private key(k: UiKey): void {
    const tabs: Partial<Record<UiKey, Tab>> = { bag: 'bag', craft: 'craft', map: 'map' }, tab = tabs[k], m = this.mode;
    if (k === 'accept') { if (m === 'dead') { if (this.current!.state.modeTime > ANY_KEY_AT) this.getUp(); } else (document.activeElement as HTMLElement | null)?.click(); return; }
    if (tab) {
      if (m === 'play') this.openBag(tab);
      else if (m === 'bag') { if (this.bag.tab === tab || k === 'bag') this.back(); else { this.parts.hooks.sound('tab'); this.bag.open(tab); } } else if ((m === 'chest' || m === 'talk') && k === 'bag') this.back();
      return;
    }
    if (k === 'wear') { if (m === 'play') this.feed.wear(); return; }
    if (k === 'tabLeft' || k === 'tabRight') { if (m === 'bag') this.bag.step(k === 'tabLeft' ? -1 : 1); return; }
    if (m === 'play') { this.pause(); return; }                   // back and pause
    if (m === 'pause' && k === 'back' && this.menus.fold()) return;
    if (m === 'pause' || m === 'bag' || m === 'chest' || m === 'talk' || m === 'won') this.back();
  }
  private nav(x: number, y: number): void {
    const m = this.menus, open = { title: m.title, pause: m.pause, dead: m.death, won: m.win, relic: m.relic, bag: this.bag.root, chest: this.chest.root, talk: this.talk.root, play: null }[this.mode];
    if (!open) return;
    const now = document.activeElement;
    if (now instanceof HTMLInputElement && now.type === 'radio') {
      const all = [...open.querySelectorAll<HTMLInputElement>(`input[name="${now.name}"]`)], next = all[all.indexOf(now) + x];
      if (x) { if (next) { next.focus(); next.click(); } return; }
    }
    moveFocus(open, x, y);
  }

  // ---------------------------------------------------------------- each frame
  /** What the player wants now. Presses wait here until this is called, so skip it during a hit-stop. */
  read(pick: (px: number, py: number) => Vec): Input {
    const input = this.controls.read(pick, this.current!.state);
    if (input.interactPressed && this.meet()) input.interactPressed = false;
    this.last = input;
    return input;
  }
  handle(events: readonly GameEvent[]): void {
    if (!this.current) return;
    for (const e of events) {
      if (e.type === 'death') { this.lost = e.lost; const f = this.current.state.foes.find((x) => x.id === this.current!.state.boss); this.fellTo = f ? BOSSES[f.kind as keyof typeof BOSSES].name : null; }
      if (e.type === 'will' && e.amount > 0) this.hud.bump('will');
      if (e.type === 'focus') this.hud.bump('focus');
      if (e.type === 'relicoffer') this.offerWait = RELIC_AT;
      if (e.type === 'won') this.wonWait = 4;
      if (e.type === 'say' && this.mode !== 'talk') { this.hud.speak(e.npc, e.text); this.parts.hooks.say(e.npc, e.text); }
    }
    this.feed.handle(events);
    this.fresh.push(...events);
  }
  update(dt: number): void {
    this.controls.poll();
    if (!this.current || this.mode === 'title') return;
    const s: State = this.current.state;
    this.hud.update(s, this.paused ? 0 : dt);
    this.feed.update(dt);
    if (this.mode === 'play') this.teach.update(s, this.fresh, this.last, this.controls.device, dt);
    this.fresh.length = 0; this.last = null;
    if (this.mode === 'dead') { if (s.mode !== 'dead') this.set('play'); return; }
    if (this.mode !== 'play') return;
    if (s.mode === 'dead') { if (s.modeTime > DEATH_AT) { this.set('dead'); this.menus.showDeath(this.lost, this.fellTo); } return; }
    if (this.current.chest()) { this.parts.hooks.sound('open'); this.set('chest'); this.chest.open(); return; }
    if (s.offer) { this.offerWait -= dt; if (this.offerWait <= 0) { this.set('relic'); this.menus.showRelics(s.offer); } return; }
    if (this.wonWait > 0) { this.wonWait -= dt; if (this.wonWait <= 0) { this.wonWait = -1; this.set('won'); this.menus.showWin(s); } }
  }
}
