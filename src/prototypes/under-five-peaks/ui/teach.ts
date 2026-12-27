/** The first minutes: one instruction at a time, in the words of whatever device is in hand, gone once it's been done. */
import { ITEMS } from '../data/items';
import type { GameEvent, Input, State } from '../types';
import { div, key, replay, span, type Device } from './dom';

const KEY = 'under-five-peaks:taught';
type Text = Record<Device, string>;                               // [square brackets] become key caps
interface Lesson {
  id: string; /** A function where the words depend on what's in hand or where the pick is. */ text: Text | ((s: State) => Text);
  /** Worth saying now? */ when(s: State): boolean;
  /** Done: seen in the events or in what was pressed. */ done(s: State, e: readonly GameEvent[], i: Input | null): boolean;
  /** How many times it must happen. */ times?: number;
}
const has = (s: State, id: string) => s.bag.slots.some((x) => x?.id === id);
const picked = (s: State): boolean => { const x = s.hero.hand >= 0 ? s.bag.slots[s.hero.hand] : null; return !!x && ITEMS[x.id].kind === 'pick'; };
/** The number that takes a pick in hand, or 0 if none is on the belt. */
const pickKey = (s: State): number => s.bag.slots.slice(0, 8).findIndex((x) => x && ITEMS[x.id].kind === 'pick') + 1;
const near = (s: State, d: number) => s.foes.some((f) => f.state !== 'dying' && Math.hypot(f.x - s.hero.x, f.y - s.hero.y) < d);

const LESSONS: Lesson[] = [
  { id: 'move', text: { mouse: '[A] [D] to walk', touch: 'Drag on the left to walk', pad: '[Left stick] to walk' }, when: () => true, done: (s, _e, i) => i !== null && Math.abs(i.moveX) > 0.3 && Math.abs(s.hero.vx) > 1, times: 40 },
  { id: 'jump', text: { mouse: '[Space] to jump. Hold it to go higher', touch: 'Hold Jump to go higher', pad: '[A] to jump. Hold it to go higher' }, when: () => true, done: (_s, e) => e.some((x) => x.type === 'jump') },
  // Not 'dig': the old lesson taught the right button, so a returning player hears this one.
  { id: 'pick', text: (s) => ({
    mouse: picked(s) ? 'Hold [Left mouse] to dig, wherever you point' : pickKey(s) ? `Press [${pickKey(s)}] for your pick, then hold [Left mouse] to dig` : 'Hold [K] to dig with your pick',
    touch: 'Drag from Dig to choose which way, or press on a rock', pad: 'Hold [RT] to dig. The right stick aims',
  }), when: () => true, done: (_s, e) => e.some((x) => x.type === 'break' || x.type === 'thingbreak'), times: 3 },
  // Only ever an issue for somebody who took the pick in hand: Dig and RT hand it back by themselves.
  { id: 'arm', text: (s) => ({
    mouse: `[${s.hero.hand + 1}] again for your weapon`, touch: 'Tap the pick on the belt again for your weapon', pad: '[D-pad] back to your weapon',
  }), when: (s) => picked(s) && near(s, 7), done: (s, _e, i) => i !== null && i.hotbar !== null && s.hero.hand < 0 },
  { id: 'strike', text: { mouse: 'Hold [Left mouse] to strike', touch: 'Hold Strike when something is close', pad: 'Hold [X] to strike' }, when: (s) => !picked(s) && near(s, 9), done: (s, e) => !picked(s) && e.some((x) => x.type === 'hit'), times: 2 },
  { id: 'fell', text: { mouse: 'Dig at the foot of a tree or bamboo to fell it', touch: 'Dig at the foot of a tree or bamboo to fell it', pad: 'Dig at the foot of a tree or bamboo to fell it' }, when: (s) => !has(s, 'wood'), done: (s) => has(s, 'wood') },
  { id: 'craft', text: { mouse: '[Tab] opens the bag. Make something under Craft', touch: 'Open the Bag and make something under Craft', pad: '[View] opens the bag. Make something under Craft' }, when: (s) => (s.bag.slots.find((x) => x?.id === 'wood')?.n ?? 0) >= 5, done: (_s, e) => e.some((x) => x.type === 'craft') },
  { id: 'belt', text: { mouse: '[1] to [8] takes something in hand. [Left mouse] places it', touch: 'Tap something on the belt, then press where it goes', pad: '[D-pad] picks from the belt. [X] places it' }, when: (s) => s.bag.slots.slice(0, 8).some((x) => x && ITEMS[x.id].kind === 'thing'), done: (_s, e) => e.some((x) => x.type === 'place') },
  { id: 'heavy', text: { mouse: 'A red bead is a heavy: hold and let go of [Q]. Down or forward changes it', touch: 'A red bead is a heavy: hold Heavy and let go. Down or forward changes it', pad: 'A red bead is a heavy: hold and let go of [RB]. Down or forward changes it' }, when: (s) => s.hero.focus >= 1, done: (_s, e) => e.some((x) => x.type === 'swing' && x.who === 'hero' && (x.anim === 'smash' || x.anim === 'thrust' || x.anim === 'pillar')) },
  { id: 'dodge', text: { mouse: '[Shift] to dodge through a blow', touch: 'Tap Dodge to roll through a blow', pad: '[B] to dodge through a blow' }, when: (s) => near(s, 5) && (s.tally.kills > 1 || s.hero.health < s.hero.maxHealth), done: (_s, e) => e.some((x) => x.type === 'dodge') },
  { id: 'sip', text: { mouse: '[R] to sip from the gourd', touch: 'Tap Sip to drink from the gourd', pad: '[LB] to sip from the gourd' }, when: (s) => s.hero.health < s.hero.maxHealth * 0.6 && s.hero.sips > 0, done: (_s, e) => e.some((x) => x.type === 'sip') },
  { id: 'interact', text: { mouse: '[E] to use or talk', touch: 'Tap the label to use or talk', pad: '[Y] to use or talk' }, when: (s) => s.prompt !== null, done: (_s, e, i) => (i?.interactPressed ?? false) || e.some((x) => x.type === 'open') },
  { id: 'power', text: { mouse: '[Z] [X] [C] cast powers', touch: 'Tap a power above Strike to cast it', pad: 'Hold [LT] and press [X] to cast' }, when: (s) => s.hero.powers.some(Boolean), done: (_s, e) => e.some((x) => x.type === 'power') },
];
/** Urgent ones jump the queue. */
const URGENT = ['sip', 'dodge', 'arm', 'strike', 'heavy', 'power'];
/** Seconds a lesson stays up before it gives up, and how long before it may ask again. */
const PATIENCE = 14, AGAIN = 60;

export class Teach {
  readonly root = div('teach ufp-paper');
  private readonly taught = new Set<string>();
  private readonly counts = new Map<string, number>();
  private now: Lesson | null = null;
  private shown = '';
  private age = 0;
  private rest = 1.2;
  private time = 0;
  private readonly later = new Map<string, number>();

  constructor() {
    try { for (const id of JSON.parse(localStorage.getItem(KEY) ?? '[]') as string[]) this.taught.add(id); } catch { /* teach it again, then */ }
    this.root.hidden = true; this.root.setAttribute('role', 'status');
  }
  forget(): void { this.taught.clear(); this.later.clear(); this.counts.clear(); this.now = null; this.shown = ''; this.rest = 1.2; try { localStorage.removeItem(KEY); } catch { /* fine */ } }

  update(s: State, events: readonly GameEvent[], input: Input | null, device: Device, dt: number): void {
    for (const l of LESSONS) {
      if (this.taught.has(l.id) || !l.done(s, events, input)) continue;
      const n = (this.counts.get(l.id) ?? 0) + 1;
      this.counts.set(l.id, n);
      if (n < (l.times ?? 1)) continue;
      this.taught.add(l.id);
      try { localStorage.setItem(KEY, JSON.stringify([...this.taught])); } catch { /* private window */ }
      if (this.now === l) { this.root.classList.add('ufp-done'); this.rest = 0.9; }
    }
    if (this.rest > 0) {
      this.rest -= dt;
      if (this.rest > 0) return;
      this.now = null; this.root.hidden = true; this.root.classList.remove('ufp-done');
    }
    this.age += dt; this.time += dt;
    // Nobody reads the same line for a minute: put it away and try again later.
    if (this.now && this.age > PATIENCE) { this.later.set(this.now.id, this.time + AGAIN); this.now = null; this.rest = 6; this.root.hidden = true; return; }
    const due = (l: Lesson | undefined): l is Lesson => !!l && !this.taught.has(l.id) && (this.later.get(l.id) ?? 0) <= this.time && l.when(s);
    const urgent = LESSONS.find((l) => URGENT.includes(l.id) && due(l));
    const next = urgent && urgent !== this.now && (!this.now || this.age > 2) && !(URGENT.includes(this.now?.id ?? '') && due(this.now ?? undefined)) ? urgent : due(this.now ?? undefined) ? this.now : LESSONS.find((l) => due(l)) ?? null;
    if (next !== this.now) { this.now = next; this.age = 0; }
    const words = next ? (typeof next.text === 'function' ? next.text(s) : next.text)[device] : '';
    const stamp = next ? `${next.id}:${words}` : '';
    if (stamp === this.shown && this.root.hidden === !next) return;
    this.shown = stamp;
    this.root.hidden = !next;
    if (!next) return;
    this.root.replaceChildren(...words.split(/(\[[^\]]+\])/).filter(Boolean).map((t) => (t.startsWith('[') ? key(t.slice(1, -1)) : span('', t))));
    replay(this.root, 'ufp-arrive');
  }
}
