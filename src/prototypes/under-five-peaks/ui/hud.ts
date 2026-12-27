/** What's on screen while playing: health, belt, powers, clock, goal, boss, and labels pinned to the world. */
import { ArrowUp, Backpack, ChevronDown, Coins, Eye, Flame, FlaskRound, Flag, Hand, Layers, Menu, Pickaxe, Pin, Pointer, Shield, Skull, Snail, Sparkles, Swords, Utensils, Wind, Ghost, type IconNode } from 'lucide';
import { el } from '../../../lib/dom';
import { icon, setIcon } from '../../../lib/icon';
import { BOSSES } from '../data/foes';
import { ITEMS } from '../data/items';
import { POWERS } from '../data/powers';
import { DAY, MOVE } from '../data/tune';
import type { ItemId, NpcId, PowerId } from '../ids';
import type { Hero, Recipe, State } from '../types';
import { button, div, key, pixels, replay, setText, setVar, show, span, type Ports } from './dom';
import type { Controls } from './input';
import { holdings, itemName } from './text';

const PER_PEACH = 20;
const PEACH = ['...gg......', '....gg.g...', '..aaa.aaa..', '.apppapppb.', 'apwppapppbb', 'apwppapppbb', 'appppapppbb', '.apppapppb.', '..appappb..', '...aapbb...', '.....b.....'];
const FULL = { g: '#5d7a4b', a: '#e08a6a', p: '#d8604c', w: '#f3c3a4', b: '#9c3329' };
const GONE = { g: '#39413c', a: '#3d3436', p: '#2a2529', w: '#2a2529', b: '#1f1c20' };
/** Short enough to sit under a 44 px button. */
export const SHORT: Record<PowerId, string> = { bind: 'Stay', cloudstep: 'Away', firering: 'Ring', hairs: 'Hairs', boulder: 'Stone' };
const BUFFS: Record<keyof Hero['buffs'] & string, [string, IconNode, boolean]> = {
  iron: ['Iron', Shield, true], swift: ['Swift', Wind, true], night: ['Night eyes', Eye, true], fresh: ['Refreshed', Sparkles, true], flags: ['Flags', Flag, true], decoyed: ['Elsewhere', Ghost, true],
  burn: ['Burning', Flame, false], poison: ['Poisoned', Skull, false], slow: ['Slowed', Snail, false],
};
const LABEL_ROOM = 10;
/** What the touch Strike button will do with what's in hand. */
type Does = 'Strike' | 'Dig' | 'Place' | 'Use';
const DOES: Record<Does, IconNode> = { Strike: Swords, Dig: Pickaxe, Place: Pointer, Use: Utensils };
const does = (id: ItemId | undefined): Does => {
  const kind = id ? ITEMS[id].kind : 'weapon';
  return kind === 'pick' ? 'Dig' : kind === 'block' || kind === 'wall' || kind === 'thing' ? 'Place' : kind === 'use' || kind === 'summon' ? 'Use' : 'Strike';
};

export interface HudCalls { bag(): void; pause(): void; interact(): void; unpin(): void }

export class Hud {
  readonly root = div('hud');
  /** Column under the health, and column under the clock: the feed and the find slip live in these. */
  readonly left = div('left');
  readonly right = div('right');
  /** Bottom middle: lessons and short notes. */
  readonly low = div('low');
  private readonly peaches = el('canvas', { className: 'ufp-peaches' });
  private readonly health = span('health');
  private readonly stamina = div('stamina', div('fill'));
  private readonly beads = div('beads', ...[0, 1, 2].map(() => span('bead')));
  private readonly gourd = div('gourd', icon(FlaskRound, 16), span('pips'), span('wait'));
  private readonly will = span('will-n', '0');
  private readonly buffs = div('buffs');
  private readonly edge = div('edge');
  private readonly sky = el('canvas', { className: 'ufp-sky', width: 36, height: 22 });
  private readonly day = span('day');
  private readonly goal: HTMLButtonElement;
  private readonly goalTitle = span('goal-title');
  private readonly goalHint = span('goal-hint');
  private readonly goalCount = span('goal-count');
  private readonly goalBar = div('bar', div('fill'));
  private readonly pinned = div('pinned');
  private readonly bossBar = div('boss', div('boss-name'), div('boss-line', div('ghost'), div('fill')), div('boss-phases', span('phase'), span('phase'), span('phase')));
  private readonly belt = div('belt');
  private readonly slots: { root: HTMLButtonElement; img: HTMLImageElement; n: HTMLElement; id: ItemId | null; count: number }[] = [];
  private readonly weapon: HTMLButtonElement;
  private readonly weaponImg = el('img', { alt: '', draggable: false });
  private readonly powers = div('powers');
  private readonly casts: { root: HTMLButtonElement; img: HTMLImageElement; name: HTMLElement; wait: HTMLElement; id: PowerId | null | undefined }[] = [];
  private readonly wall: HTMLButtonElement;
  private readonly prompt: HTMLButtonElement;
  private readonly promptText = span('prompt-text');
  private readonly promptKey = key('E');
  private readonly pointer = div('pointer', icon(ArrowUp, 20), span('pointer-n'));
  private readonly bubbles = new Map<NpcId, { root: HTMLElement; until: number }>();
  private readonly ticks = [0, 1, 2, 3].map(() => div('tick'));
  private readonly wards = [div('world'), div('world')] as const;
  private drawn = '';
  private skyDrawn = -1;
  private lastHealth = -1;
  private buffKey = '';
  private goalId = '';
  private goalOpen = true;
  private goalFold = 0;
  private foe = -1;
  private pin: Recipe | null = null;
  private pinCheck = 0;
  private stare = 0;
  private time = 0;
  private does: Does = 'Strike';

  constructor(private readonly ports: Ports, private readonly controls: Controls, private readonly call: HudCalls) {
    const bagButton = button('Bag', Backpack, 'menu-btn', call.bag), menu = button('Menu', Menu, 'menu-btn', call.pause);
    bagButton.append(key('Tab')); menu.append(key('Esc'));
    this.goal = el('button', { type: 'button', className: 'ufp-goal ufp-paper' }, span('goal-top', this.goalTitle, this.goalCount, icon(ChevronDown, 16)), el('span', { className: 'ufp-fold' }, el('span', { className: 'ufp-fold-in' }, this.goalHint)), this.goalBar);
    this.goal.addEventListener('click', () => { this.goalFold = Infinity; this.openGoal(!this.goalOpen); });
    this.prompt = el('button', { type: 'button', className: 'ufp-prompt ufp-paper' }, icon(Hand, 16), this.promptText, this.promptKey);
    this.prompt.addEventListener('click', () => call.interact());
    this.prompt.hidden = true;
    this.weapon = el('button', { type: 'button', className: 'ufp-slot ufp-slot-weapon', title: 'Weapon in hand' }, span('slot-key', icon(Swords, 12)), this.weaponImg);
    this.weapon.setAttribute('aria-label', 'Weapon in hand');
    this.weapon.addEventListener('click', () => controls.take(-1));
    this.belt.append(this.weapon);
    for (let i = 0; i < 8; i++) {
      const img = el('img', { alt: '', draggable: false }), n = span('n');
      const root = el('button', { type: 'button', className: 'ufp-slot' }, span('slot-key', String(i + 1)), img, n);
      root.addEventListener('click', () => controls.take(i));
      this.slots.push({ root, img, n, id: null, count: 0 });
      this.belt.append(root);
    }
    for (const i of [0, 1, 2] as const) {
      const img = el('img', { alt: '', draggable: false }), name = span('cast-name'), wait = span('cast-wait');
      const root = el('button', { type: 'button', className: 'ufp-cast' }, img, span('sweep'), wait, name, span('slot-key', ['Z', 'X', 'C'][i]!));
      root.addEventListener('pointerdown', (e) => { if (e.pointerType !== 'mouse') { e.preventDefault(); controls.cast(i); } });
      root.addEventListener('click', (e) => { if (e.detail === 0 || controls.device === 'mouse') controls.cast(i); });
      this.casts.push({ root, img, name, wait, id: undefined });
      this.powers.append(root);
    }
    this.wall = button('Back wall', Layers, 'wall-btn', () => controls.toggleWall());
    this.wall.append(key('V'));
    this.wall.setAttribute('aria-pressed', 'false');
    this.bossBar.hidden = this.pointer.hidden = true;
    this.bossBar.setAttribute('role', 'status');

    this.left.append(
      div('vitals', div('vital-row', this.peaches, this.health), this.stamina, div('vital-row small', this.beads, this.gourd, div('will', icon(Coins, 16), this.will))),
      this.buffs,
    );
    this.right.append(div('top-row', div('clock', this.sky, this.day), bagButton, menu), this.goal, this.pinned);
    this.wards[0].append(this.pointer, ...this.ticks);
    this.wards[1].append(this.prompt);
    this.root.append(this.edge, ...this.wards, div('top', this.left, this.right), this.bossBar, this.low, div('deck', this.wall, div('deck-row', this.belt)), this.powers, controls.cluster);
  }

  get speaking(): boolean { return this.bubbles.size > 0; }
  setWall(on: boolean): void { this.wall.setAttribute('aria-pressed', String(on)); }
  setPin(recipe: Recipe | null): void { this.pin = recipe; this.pinCheck = 0; }
  private openGoal(open: boolean): void { this.goalOpen = open; this.goal.setAttribute('aria-expanded', String(open)); }

  /** A person speaks: a slip over their head, up for as long as it takes to read. */
  speak(npc: NpcId, text: string): void {
    this.bubbles.get(npc)?.root.remove();
    const root = div('bubble ufp-paper', text);
    root.setAttribute('role', 'status');
    this.wards[1].append(root);
    this.bubbles.set(npc, { root, until: this.time + 2.2 + text.length * 0.055 });
  }
  bump(what: 'will' | 'focus' | 'beltfull'): void {
    if (what === 'will') replay(this.will, 'ufp-bump');
    else replay(this.beads, 'ufp-bump');
  }
  /** Fresh game: forget everything drawn. */
  clear(): void { for (const b of this.bubbles.values()) b.root.remove(); this.bubbles.clear(); this.drawn = this.goalId = this.buffKey = ''; this.lastHealth = this.foe = this.skyDrawn = -1; this.pin = null; this.pinned.replaceChildren(); }

  update(state: State, dt: number): void {
    this.time += dt;
    const h = state.hero;
    this.vitals(h);
    this.clock(state);
    this.quest(state);
    this.boss(state);
    this.hands(state);
    this.world(state);
  }

  private vitals(h: Hero): void {
    const health = Math.max(0, Math.ceil(h.health)), max = Math.round(h.maxHealth), stamp = `${health}/${max}`;
    if (stamp !== this.drawn) {
      this.drawn = stamp;
      this.drawPeaches(health, max);
      setText(this.health, `${health}`);
      this.health.dataset.max = `/${max}`;
      if (health < this.lastHealth) replay(this.peaches, 'ufp-knock');
      this.lastHealth = health;
      this.peaches.setAttribute('role', 'img');
      this.peaches.setAttribute('aria-label', `Health ${health} of ${max}`);
    }
    setVar(this.stamina, '--k', (h.stamina / h.maxStamina).toFixed(2));
    this.stamina.classList.toggle('ufp-short', h.stamina < MOVE.dodgeStamina);
    for (let i = 0; i < 3; i++) {
      const bead = this.beads.children[i] as HTMLElement, k = Math.max(0, Math.min(1, h.focus - i));
      setVar(bead, '--k', k.toFixed(2)); bead.classList.toggle('ufp-full', k >= 1);
    }
    const pips = this.gourd.children[1] as HTMLElement, wait = this.gourd.children[2] as HTMLElement;
    setText(pips, `${h.sips}/${h.maxSips}`);
    setText(wait, h.sipWait > 0.05 ? `${Math.ceil(h.sipWait)}s` : '');
    this.gourd.classList.toggle('ufp-waiting', h.sipWait > 0.05 || h.sips <= 0);
    const sip = this.controls.buttons.sip;
    setText(sip.querySelector<HTMLElement>('.ufp-thumb-badge')!, String(h.sips));
    setVar(sip, '--k', Math.min(1, h.sipWait / MOVE.sipWait).toFixed(2));
    setText(this.will, String(Math.floor(h.will)));
    this.controls.buttons.heavy.classList.toggle('ufp-ready', h.focus >= 1);
    this.edge.classList.toggle('ufp-low-health', h.health < h.maxHealth * 0.3 && h.state !== 'dead');

    const on = (Object.keys(BUFFS) as (keyof typeof BUFFS)[]).filter((k) => (h.buffs[k] ?? 0) > 0.05), stampB = on.map((k) => `${k}${Math.ceil(h.buffs[k] ?? 0)}${k === 'flags' ? h.flags : ''}`).join();
    if (stampB !== this.buffKey) {
      this.buffKey = stampB;
      this.buffs.replaceChildren(...on.map((k) => {
        const [name, node, good] = BUFFS[k], left = Math.ceil(h.buffs[k] ?? 0);
        return div(good ? 'buff' : 'buff bad', icon(node, 14), span('buff-name', name), k === 'flags' ? `×${h.flags}` : left > 60 ? `${Math.ceil(left / 60)}m` : `${left}s`);
      }));
    }
  }
  /** Each peach is 20 health and drains from the top. */
  private drawPeaches(health: number, max: number): void {
    // Never more than two rows: past that each peach stands for more, and the number says the rest.
    const per = Math.max(PER_PEACH, max / 16), count = Math.max(1, Math.ceil(max / per - 1e-6)), across = Math.min(8, count), rows = Math.ceil(count / 8);
    this.peaches.width = across * 12 - 1; this.peaches.height = rows * 11 + (rows - 1);
    setVar(this.peaches, '--w', String(this.peaches.width));
    const g = this.peaches.getContext('2d')!, full = pixels(PEACH, FULL), gone = pixels(PEACH, GONE);
    for (let i = 0; i < count; i++) {
      const x = (i % 8) * 12, y = Math.floor(i / 8) * 12, size = Math.min(per, max - i * per), k = Math.max(0, Math.min(1, (health - i * per) / size));
      g.drawImage(gone, x, y);
      const tall = k <= 0 ? 0 : Math.max(2, Math.round(k * 11));
      if (tall) g.drawImage(full, 0, 11 - tall, 11, tall, x, y + 11 - tall, 11, tall);
    }
  }

  /** A little window on the sky: the sun or moon crosses it over the mountain. */
  private clock(state: State): void {
    const dusk = DAY.dayPart, k = state.night ? (state.clock - dusk) / (1 - dusk) : state.clock / dusk, step = Math.floor(k * 30) + (state.night ? 100 : 0) + (state.redMoon ? 200 : 0);
    if (step !== this.skyDrawn) {
      this.skyDrawn = step;
      const g = this.sky.getContext('2d')!, late = !state.night && k > 0.82, early = !state.night && k < 0.08;
      g.fillStyle = state.night ? (state.redMoon ? '#3a1a22' : '#182338') : late || early ? '#a8674c' : '#8fa6ad';
      g.fillRect(0, 0, 36, 22);
      if (state.night) { g.fillStyle = state.redMoon ? '#8a4a48' : '#5f6f8c'; for (const [x, y] of [[5, 4], [13, 9], [22, 3], [30, 8], [27, 13], [9, 14]]) g.fillRect(x!, y!, 1, 1); }
      const x = Math.round(1 + k * 28), y = Math.round(15 - Math.sin(k * Math.PI) * 13);
      g.fillStyle = state.night ? (state.redMoon ? '#d8432f' : '#d8dfe2') : late ? '#ffb45c' : '#ffe0a0';
      g.fillRect(x + 1, y, 4, 6); g.fillRect(x, y + 1, 6, 4);
      if (state.night) { g.fillStyle = state.redMoon ? '#a52c23' : '#a9b6bf'; g.fillRect(x + 3, y + 1, 2, 2); }
      g.fillStyle = state.night ? '#0e1420' : '#4c5a4a';
      [3, 5, 8, 6, 5, 7, 11, 8, 5, 6, 9, 7, 5, 4, 6, 8, 5, 3].forEach((t, i) => g.fillRect(i * 2, 22 - t + 1, 2, t));
      this.sky.setAttribute('role', 'img');
      this.sky.setAttribute('aria-label', state.night ? (state.redMoon ? 'Night, red moon' : 'Night') : late ? 'Nearly dusk' : 'Day');
    }
    setText(this.day, state.redMoon && state.night ? 'Red moon' : `Day ${state.day}`);
  }

  private quest(state: State): void {
    const goal = state.goal;
    show(this.goal, goal !== null);
    if (goal) {
      if (goal.id !== this.goalId) {
        this.goalId = goal.id;
        setText(this.goalTitle, goal.title); setText(this.goalHint, goal.hint);
        show(this.goalBar, goal.need > 1); show(this.goalCount, goal.need > 1);
        this.openGoal(true); this.goalFold = this.time + 14;
        replay(this.goal, 'ufp-arrive');
      }
      if (goal.hint !== this.goalHint.textContent) setText(this.goalHint, goal.hint);
      if (this.time > this.goalFold && this.goalOpen && this.controls.device === 'touch') this.openGoal(false);
      setText(this.goalCount, `${Math.floor(Math.min(goal.have, goal.need))}/${goal.need}`);
      setVar(this.goalBar, '--k', Math.min(1, goal.have / Math.max(1, goal.need)).toFixed(3));
    }
    if (this.pin && this.time > this.pinCheck) {
      this.pinCheck = this.time + 0.5;
      const have = holdings(state), pin = this.pin, done = pin.need.every((n) => (have.get(n.id) ?? 0) >= n.n);
      const off = button('Unpin', Pin, 'unpin', this.call.unpin);
      this.pinned.replaceChildren(div('pin-top', el('img', { src: this.ports.icon(pin.out), alt: '' }), span('pin-name', ITEMS[pin.out].name), off),
        div('pin-needs', ...(done ? [span('pin-ready', 'Ready to make')] : pin.need.map((n) => span((have.get(n.id) ?? 0) >= n.n ? 'need ok' : 'need', `${ITEMS[n.id].name} ${Math.min(have.get(n.id) ?? 0, n.n)}/${n.n}`)))));
    }
    show(this.pinned, this.pin !== null);
  }

  private boss(state: State): void {
    const foe = state.boss === null ? undefined : state.foes.find((f) => f.id === state.boss);
    show(this.bossBar, foe !== undefined);
    if (!foe) { this.foe = -1; return; }
    if (foe.id !== this.foe) {
      this.foe = foe.id;
      const info = BOSSES[foe.kind as keyof typeof BOSSES];
      (this.bossBar.children[0] as HTMLElement).replaceChildren(span('boss-title', info.name));
      replay(this.bossBar, 'ufp-arrive');
    }
    const line = this.bossBar.children[1] as HTMLElement;
    setVar(line, '--k', Math.max(0, foe.health / foe.maxHealth).toFixed(3));
    this.bossBar.classList.toggle('ufp-glazed', foe.armoured);
    [...this.bossBar.children[2]!.children].forEach((p, i) => p.classList.toggle('ufp-on', i < foe.phase));
  }

  private hands(state: State): void {
    const { bag, hero: h } = state;
    if (this.weapon.dataset.id !== bag.weapon.id) { this.weapon.dataset.id = bag.weapon.id; this.weaponImg.src = this.ports.icon(bag.weapon.id); }
    this.held(this.weapon, h.hand < 0);
    const will = does(h.hand < 0 ? undefined : bag.slots[h.hand]?.id);
    if (will !== this.does) {
      const strike = this.controls.buttons.strike;
      this.does = will; setIcon(strike, DOES[will]); setText(strike.querySelector<HTMLElement>('.ufp-thumb-label')!, will);
    }
    for (let i = 0; i < 8; i++) {
      const slot = this.slots[i]!, stack = bag.slots[i] ?? null;
      if (slot.id !== (stack?.id ?? null)) {
        slot.id = stack?.id ?? null;
        show(slot.img, stack !== null);
        if (stack) { slot.img.src = this.ports.icon(stack.id); replay(slot.img, 'ufp-bump'); }
        slot.root.setAttribute('aria-label', stack ? `${i + 1}: ${itemName(stack)}` : `${i + 1}: empty`);
        slot.count = -1;
      }
      const n = stack?.n ?? 0;
      if (n !== slot.count) { slot.count = n; setText(slot.n, n > 1 ? String(n) : ''); }
      this.held(slot.root, h.hand === i);
    }
    let any = false;
    for (let i = 0; i < 3; i++) {
      const cast = this.casts[i]!, id = h.powers[i] ?? null;
      if (cast.id !== id) {
        cast.id = id;
        show(cast.root, id !== null);
        if (id) { cast.img.src = this.ports.power(id); setText(cast.name, SHORT[id]); cast.root.setAttribute('aria-label', POWERS[id].name); replay(cast.root, 'ufp-arrive'); }
      }
      if (!id) continue;
      any = true;
      const left = h.cooldowns[id] ?? 0, k = Math.min(1, left / POWERS[id].cooldown);
      setVar(cast.root, '--k', k.toFixed(2));
      setText(cast.wait, left > 0.05 ? String(Math.ceil(left)) : '');
      const was = cast.root.classList.contains('ufp-waiting');
      cast.root.classList.toggle('ufp-waiting', left > 0.05);
      if (was && left <= 0.05) replay(cast.root, 'ufp-ready-now');
    }
    show(this.powers, any);
    // The back-wall switch matters only to someone building or digging walls.
    const hand = h.hand >= 0 ? bag.slots[h.hand] : null, builds = hand ? ['block', 'wall', 'thing'].includes(ITEMS[hand.id].kind) : false;
    show(this.wall, this.controls.wall || builds);
  }

  private held(cell: HTMLElement, on: boolean): void {
    if (cell.classList.contains('ufp-in-hand') === on && cell.hasAttribute('aria-pressed')) return;
    cell.classList.toggle('ufp-in-hand', on); cell.setAttribute('aria-pressed', String(on));
  }

  // ---------------------------------------------------------------- pinned to the world
  private put(node: HTMLElement, x: number, y: number, room = LABEL_ROOM, top = room): void {
    const w = this.root.clientWidth, half = node.offsetWidth / 2, tall = node.offsetHeight;
    const px = Math.max(half + room, Math.min(w - half - room, x)), py = Math.max(tall + top, y);
    node.style.transform = `translate(${Math.round(px - half)}px, ${Math.round(py - tall)}px)`;
  }
  private world(state: State): void {
    const w = this.root.clientWidth, tall = this.root.clientHeight, { project } = this.ports, p = state.prompt, h = state.hero;
    show(this.prompt, p !== null);
    if (p) {
      setText(this.promptText, p.label);
      setText(this.promptKey, this.controls.device === 'pad' ? 'Y' : 'E');
      // Above the hero's head as well as the thing's, so it never sits on the face.
      const at = project(p.x, Math.max(p.y, h.y + h.h) + 0.7);
      this.put(this.prompt, at.x, at.y);
    }
    for (const [id, b] of this.bubbles) {
      const npc = state.npcs.find((n) => n.id === id);
      if (!npc || this.time > b.until) { b.root.remove(); this.bubbles.delete(id); continue; }
      const at = project(npc.x, npc.y + npc.h + 0.5);
      show(b.root, at.x > -80 && at.x < w + 80 && at.y > -40 && at.y < tall + 80);
      // Below the health, and drawn over the rest of the column: it's up for a few seconds at most.
      if (!b.root.hidden) this.put(b.root, at.x, at.y, LABEL_ROOM, this.left.firstElementChild!.getBoundingClientRect().bottom - this.root.getBoundingClientRect().top + 8);
    }
    const goal = state.goal?.at ?? null;
    let on = goal !== null;
    if (goal) {
      const at = project(goal.x, goal.y + 1), far = Math.hypot(goal.x - h.x, goal.y - h.y);
      const inside = at.x > 24 && at.x < w - 24 && at.y > 24 && at.y < tall - 24;
      on = far > 5 && !(inside && far < 9);
      if (on && inside) this.aim(at.x, at.y - 26, Math.PI, '');
      else if (on) {
        // Round the edge of a box about the hero, clear of the corners the HUD fills.
        const cx = w / 2, cy = tall / 2, dx = at.x - cx, dy = at.y - cy, rx = Math.min(w / 2 - 34, 330), ry = Math.min(tall / 2 - 56, 210), k = 1 / Math.max(Math.abs(dx) / rx, Math.abs(dy) / ry, 1e-3);
        this.aim(cx + dx * k, cy + dy * k, Math.atan2(dx, -dy), String(Math.round(far)));
      }
    }
    show(this.pointer, on);
    this.warn(state, w, tall);
  }
  private aim(x: number, y: number, turn: number, text: string): void {
    this.pointer.style.transform = `translate(${Math.round(x)}px, ${Math.round(y)}px)`;
    setVar(this.pointer, '--turn', `${turn.toFixed(2)}rad`);
    setText(this.pointer.lastElementChild as HTMLElement, text);
  }
  /** The wind bell: a tick at the screen's edge for foes just beyond it. */
  private warn(state: State, w: number, tall: number): void {
    this.stare = (this.stare + 1) % 3;
    if (this.stare) return;
    const bell = state.bag.curios.some((c) => c?.id === 'windbell');
    let i = 0;
    if (bell) for (const f of state.foes) {
      if (i >= 4) break;
      if (f.state === 'dying' || Math.hypot(f.x - state.hero.x, f.y - state.hero.y) > 32) continue;
      const at = this.ports.project(f.x, f.y + f.h / 2);
      if (at.x > 0 && at.x < w && at.y > 0 && at.y < tall) continue;
      const t = this.ticks[i++]!;
      t.hidden = false;
      t.style.transform = `translate(${Math.max(6, Math.min(w - 14, at.x))}px, ${Math.max(6, Math.min(tall - 14, at.y))}px)`;
    }
    for (; i < 4; i++) this.ticks[i]!.hidden = true;
  }

}
