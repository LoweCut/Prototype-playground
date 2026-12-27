/** First-time hints: one at a time, each tied to a real moment, and gone for good once you've done the thing. */
import type { GameEvent, GameView } from '../types';
import { keyName } from './hud';
import type { Device } from './input';

type Id = 'move' | 'strike' | 'parry' | 'fury' | 'returnshot' | 'shoot' | 'empty' | 'open' | 'fatal' | 'gourd' | 'dodge' | 'lock' | 'focus' | 'tool' | 'still' | 'spirit' | 'block' | 'wheel' | 'arrow';
/** Higher interrupts lower: what's about to hurt comes first. */
const RANK: Record<Id, number> = { fatal: 9, fury: 8, open: 7, block: 7, parry: 6, arrow: 5, wheel: 4, returnshot: 5, gourd: 4, spirit: 3, tool: 3, empty: 3, shoot: 3, still: 2, focus: 2, dodge: 2, lock: 1, strike: 1, move: 0 };
/** Said once ever: a remark, not a skill to practise. */
const ONCE: ReadonlySet<Id> = new Set<Id>(['block', 'wheel', 'arrow']);
const STORE = 'unrung-bell:learnt';
const LASTS = 4.5; // seconds on screen
const STALE = 6; // a moment this old has passed

export class Teacher {
  private done = new Set<Id>();
  private shows: Partial<Record<Id, number>> = {};
  private queue = new Map<Id, number>(); // id -> seconds waited
  private now: Id | null = null;
  private left = 0;
  private gap = 0;
  private from: { x: number; z: number } | null = null;
  private hits = 0;

  constructor() {
    try {
      const saved: unknown = JSON.parse(localStorage.getItem(STORE) ?? '[]');
      if (Array.isArray(saved)) for (const id of saved) this.done.add(id as Id);
    } catch { /* private mode */ }
  }

  private want(id: Id): void {
    if (!this.done.has(id) && this.now !== id && !this.queue.has(id)) this.queue.set(id, 0);
  }
  private learnt(id: Id): void {
    this.queue.delete(id);
    if (this.now === id) { this.now = null; this.gap = 1; }
    if (this.done.has(id)) return;
    this.done.add(id);
    try { localStorage.setItem(STORE, JSON.stringify([...this.done])); } catch { /* private mode */ }
  }

  event(e: GameEvent, view: GameView): void {
    switch (e.type) {
      case 'notice': this.want('parry'); break;
      case 'tell': this.want(e.fury ? 'fury' : 'parry'); break;
      case 'parry':
        this.learnt('parry');
        if (e.fury) this.learnt('fury');
        if (e.shot) this.learnt('returnshot');
        else if (view.hero.qi >= 1) this.want('shoot');
        break;
      case 'shoot':
        // A spirit's arrows aren't her shooting.
        if (e.who === 'hero') { if (e.shot !== 'arrow') this.learnt('shoot'); }
        else if (e.shot === 'arrow') this.want('arrow');
        else if (e.shot === 'lantern' || e.shot === 'bead') this.want('returnshot');
        break;
      case 'empty': if (view.hero.qi < 1) this.want('empty'); break;
      case 'reel': this.want('open'); break;
      case 'topple': this.learnt('open'); this.want('fatal'); break;
      case 'fatal': this.learnt('fatal'); break;
      // Not a second lesson while the first is still being learnt.
      case 'hurt': if (this.done.has('parry') && ++this.hits >= 2) this.want('dodge'); break;
      case 'perfectdodge': case 'dodge': this.learnt('dodge'); break;
      case 'lock': if (e.foe !== null) this.learnt('lock'); break;
      case 'drink': this.learnt('gourd'); break;
      case 'focus': if (this.done.has('parry')) this.want('focus'); break;
      case 'swing':
        if (e.who !== 'hero') break;
        this.learnt('strike');
        if (e.move.startsWith('heavy')) this.learnt('focus');
        break;
      case 'block': this.want('block'); break;
      case 'pickup':
        if (e.kind === 'tool') this.want(e.tool === 'wheel' ? 'wheel' : 'tool');
        break;
      case 'tool': this.learnt('tool'); break;
      case 'boss': if (e.stage === 'enter') this.want('still'); break;
      case 'still': this.learnt('still'); break;
      case 'spiritgained': this.want('spirit'); break;
      case 'spirit': this.learnt('spirit'); break;
    }
  }

  /** The words to show now, or null. */
  update(view: GameView, dt: number, device: Device): string | null {
    const hero = view.hero;
    if (view.mode !== 'play') return null;
    if (!this.done.has('move')) {
      this.from ??= { x: hero.pos.x, z: hero.pos.z };
      this.want('move');
      if (Math.hypot(hero.pos.x - this.from.x, hero.pos.z - this.from.z) > 4) this.learnt('move');
    } else if (!this.done.has('strike')) this.want('strike');
    // Locking on matters once there's a choice of targets, or a boss.
    if (!this.done.has('lock') && hero.lock === null) {
      let awake = 0;
      for (const foe of view.foes) if (foe.awake && foe.state !== 'dead') awake++;
      if (awake > 1 || view.boss !== null) this.want('lock');
    }
    if (hero.health < hero.maxHealth * 0.5 && hero.gourd > 0) this.want('gourd');

    this.gap -= dt;
    let best: Id | null = null;
    for (const [id, age] of this.queue) {
      // A card or two can stand in front of the wheel's hint; it stays true.
      if (age > STALE && id !== 'move' && id !== 'strike' && id !== 'wheel') { this.queue.delete(id); continue; }
      this.queue.set(id, age + dt);
      if (!best || RANK[id] > RANK[best]) best = id;
    }
    if (this.now && (this.left -= dt) <= 0) {
      // Seen twice and still not tried: stop saying it.
      if (ONCE.has(this.now) || (this.shows[this.now] ?? 0) >= 2) this.learnt(this.now);
      this.now = null;
      this.gap = 1.5;
    }
    if (best && (this.now ? RANK[best] > RANK[this.now] + 1 : this.gap <= 0 || RANK[best] >= 6)) {
      if (this.now === 'move' || this.now === 'strike') this.queue.set(this.now, 0);
      this.now = best;
      this.queue.delete(best);
      this.left = LASTS;
      this.shows[best] = (this.shows[best] ?? 0) + 1;
    }
    return this.now && words(this.now, device, hero.tools.length);
  }
}

function words(id: Id, d: Device, tools: number): string {
  switch (id) {
    case 'move': return `Move: ${keyName('move', d)}`;
    case 'strike': return `Strike with the staff · ${keyName('strike', d)}`;
    case 'parry': return `Parry as the blow lands · ${keyName('parry', d)}`;
    case 'fury': return "Red can't be blocked. Parry it or get away";
    case 'returnshot': return 'Parry a shot to send it back';
    case 'shoot': return `Ringing fills qi. Spend it · ${keyName('shoot', d)}`;
    case 'empty': return 'No qi. Parry or land staff hits to refill it';
    case 'open': return `It's reeling. Charge a heavy · ${keyName('heavy', d)}`;
    case 'fatal': return `It's down. Get close · ${d === 'touch' ? 'tap Strike' : keyName('use', d)}`;
    case 'gourd': return `Drink from the gourd · ${keyName('gourd', d)}`;
    case 'dodge': return `Dodge late for focus · ${keyName('dodge', d)}`;
    case 'lock': return `Lock on · ${keyName('lock', d)}`;
    case 'focus': return `A focus bell. A heavy spends it · ${keyName('heavy', d)}`;
    case 'tool': return `Change tool · ${d === 'keys' ? `1-${tools} or scroll` : keyName('tool', d)}`;
    case 'block': return 'Its shield turned that · Heavy, lance or behind';
    case 'wheel': return `The wheel cuts going out and coming back · ${keyName('shoot', d)}`;
    case 'arrow': return 'Arrows can be parried back';
    case 'still': return `Hold Still freezes what's ahead · ${keyName('still', d)}`;
    case 'spirit': return `Call the spirit · ${keyName('spirit', d)}`;
  }
}
