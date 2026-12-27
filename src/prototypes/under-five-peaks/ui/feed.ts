/** Things that come and go: pickups, finds worth wearing, name cards, short notes. */
import { Check, Shirt, X } from 'lucide';
import { el } from '../../../lib/dom';
import { icon } from '../../../lib/icon';
import { BOSSES } from '../data/foes';
import { ITEMS, SETS } from '../data/items';
import { BIOME_NAME } from '../data/tune';
import type { BiomeId, ItemId } from '../ids';
import type { GameEvent, Stack } from '../types';
import { button, div, key, replay, setText, span, type Ports } from './dom';
import type { Hud } from './hud';
import { bestPick, compare, isBetter, isGear, itemName, kindName, RARITY, rival } from './text';

const BIOME_LINE: Record<BiomeId, string> = {
  grove: 'The bamboo was here first.', snow: 'Colder than it looks.', dunes: 'The sand is always leaving.', roots: 'Something chewed these.',
  loess: 'Court is in session.', silk: 'Mind the washing.', kiln: 'Nobody has let the fire go out.',
};
const FEED = 5, FEED_TIME = 3.2, NOTE_TIME = 2.8, SLIP_TIME = 9, CARD_TIME = 3.2;
interface Row { root: HTMLElement; n: HTMLElement; id: ItemId; count: number; until: number }
interface Card { seal: string; title: string; text: string; bad?: boolean; time?: number }

export class Feed {
  private readonly rows: Row[] = [];
  private readonly list = div('feed');
  private readonly slip = div('find ufp-paper');
  private readonly card = div('card');
  private readonly notes: { root: HTMLElement; text: string; until: number }[] = [];
  private readonly noteList = div('notes');
  private readonly finds: Stack[] = [];
  private find: Stack | null = null;
  private slipLeft = 0;
  private readonly cards: Card[] = [];
  private cardLeft = 0;
  private time = 0;

  constructor(private readonly ports: Ports, private readonly hud: Hud) {
    this.list.setAttribute('role', 'log'); this.list.setAttribute('aria-label', 'Picked up');
    this.noteList.setAttribute('role', 'status'); this.card.setAttribute('role', 'status');
    this.slip.hidden = this.card.hidden = true;
    hud.left.append(this.list);
    hud.right.append(this.slip);
    hud.root.append(this.card);
    hud.low.append(this.noteList);
  }
  clear(): void {
    this.rows.splice(0).forEach((r) => r.root.remove()); this.notes.splice(0).forEach((n) => n.root.remove());
    this.finds.length = this.cards.length = 0; this.find = null; this.slip.hidden = this.card.hidden = true; this.cardLeft = 0;
  }

  handle(events: readonly GameEvent[]): void {
    const { hero } = this.ports.state();
    for (const e of events) {
      switch (e.type) {
        case 'pickup':
          if (e.fresh && isGear(e.stack.id)) this.finds.push(e.stack); else this.got(e.stack, e.fresh);
          break;
        case 'craft':
          if (!isGear(e.stack.id)) this.got(e.stack, false); else if (isBetter(this.ports.state().bag, e.stack) || bestPick(this.ports.state().bag)?.id === e.stack.id) this.finds.push(e.stack);
          break;
        case 'full': this.note('Bag full. Toss something, or put it in a chest.', true); break;
        case 'denied': this.note(e.why, true); break;
        case 'set': {
          const set = SETS[e.set];
          if (e.pieces >= 2) this.show({ seal: `${e.pieces} of 3`, title: set.name, text: e.pieces >= 3 ? set.three : set.two });
          break;
        }
        case 'biome': this.show({ seal: 'Now entering', title: e.name || BIOME_NAME[e.biome], text: BIOME_LINE[e.biome] }); break;
        case 'boss': {
          const b = BOSSES[e.boss];
          if (e.stage === 'coming') this.note('The ground has opinions about this.');
          if (e.stage === 'enter') this.show({ seal: 'Tenant', title: b.name, text: b.title, bad: true }, true);
          if (e.stage === 'beaten') this.show({ seal: 'Evicted', title: b.name, text: 'The way down is a little quieter.' }, true);
          if (e.stage === 'left') this.note(`${b.name} got bored and left. The summons is back in your bag.`);
          break;
        }
        case 'dusk': if (e.red) this.show({ seal: 'Night', title: 'The moon is red', text: 'Everything is awake. Stay near a wall.', bad: true }); else this.note('Dusk. Worse things come out now.'); break;
        case 'dawn': this.note(`Day ${this.ports.state().day}.`); break;
        case 'arrive': this.show({ seal: 'Visitor', title: e.name, text: 'Has come up the path with luggage.' }); break;
        case 'housed': this.show({ seal: 'Let', title: e.name, text: 'Has taken the room, and is moving the furniture.' }); break;
        case 'goal': if (e.done) this.note(`Done: ${e.title}`); break;
        case 'learn': this.note('A power. Cast it, or swap it in the bag under Powers.'); break;
        case 'equip': if (this.find?.id === e.id && ITEMS[e.id].kind !== 'pick') this.stamp(); break;
        case 'respawn': if (hero.will > 0) this.note('Your things are still yours.'); break;
      }
    }
  }

  got(stack: Stack, fresh: boolean): void {
    const old = this.rows.find((r) => r.id === stack.id && this.time < r.until);
    if (old) { old.count += stack.n; setText(old.n, `+${old.count}`); old.until = this.time + FEED_TIME; replay(old.n, 'ufp-bump'); return; }
    const n = span('feed-n', `+${stack.n}`), root = div('feed-row', el('img', { src: this.ports.icon(stack.id), alt: '' }), n, span('feed-name', itemName(stack)), fresh && span('new', 'New'));
    this.list.append(root);
    this.rows.push({ root, n, id: stack.id, count: stack.n, until: this.time + FEED_TIME });
    while (this.rows.length > FEED) this.rows.shift()!.root.remove();
  }
  note(text: string, bad = false): void {
    const old = this.notes.find((n) => n.text === text);
    if (old) { old.until = this.time + NOTE_TIME; replay(old.root, 'ufp-nudge'); return; }
    const root = div(bad ? 'note bad' : 'note', text);
    this.noteList.append(root);
    this.notes.push({ root, text, until: this.time + NOTE_TIME + text.length * 0.02 });
    while (this.notes.length > 2) this.notes.shift()!.root.remove();
  }
  private show(card: Card, first = false): void {
    if (first) { this.cards.unshift(card); this.cardLeft = Math.min(this.cardLeft, 0.2); } else if (this.cards.length < 4) this.cards.push(card);
  }

  // ---------------------------------------------------------------- the find slip
  /** The key for "wear it" was pressed. */
  wear(): boolean {
    if (!this.find || this.slip.hidden || this.slip.classList.contains('ufp-worn')) return false;
    const bag = this.ports.state().bag, at = bag.slots.findIndex((s) => s?.id === this.find!.id && s.mod === this.find!.mod);
    if (at < 0 || !isBetter(bag, this.find)) return false;
    const done = this.ports.game().equip(at);
    if (done) this.stamp();
    return done;
  }
  private stamp(): void {
    if (this.slip.classList.contains('ufp-worn')) return;
    this.slip.classList.add('ufp-worn');
    this.slip.append(span('stamp', 'Worn'));
    this.slipLeft = 0.9;
  }
  private open(stack: Stack): void {
    const { bag } = this.ports.state(), info = ITEMS[stack.id], better = isBetter(bag, stack), device = this.ports.device();
    // A pick isn't put on: it's already carried (a better one takes the belt place), so it's measured against the next best.
    const pick = info.kind === 'pick', worn = pick ? bestPick(bag, stack.id) : rival(bag, stack.id);
    const at = bag.slots.findIndex((s) => s?.id === stack.id), where = pick && at >= 0 && at < 8 ? 'On your belt' : 'In the bag';
    this.find = stack; this.slipLeft = SLIP_TIME;
    const lore = (info.lore ?? info.text).split(/(?<=[.?])\s/)[0]!;
    const wear = button(info.kind === 'weapon' ? 'Use it' : 'Wear it', Shirt, 'primary', () => this.wear());
    if (device !== 'touch') wear.append(key(device === 'pad' ? 'D-pad up' : 'G'));
    const shut = el('button', { type: 'button', className: 'ufp-shut' }, icon(X, 18));
    shut.setAttribute('aria-label', 'Close');
    shut.addEventListener('click', () => { this.slipLeft = 0; });
    this.slip.className = `ufp-find ufp-paper ufp-r${info.rarity}`;
    this.slip.replaceChildren(
      div('find-top', el('img', { src: this.ports.icon(stack.id), alt: '' }), div('find-names', span('find-name', itemName(stack)), span('rarity', `${RARITY[info.rarity]} · ${kindName(stack.id)}`)), shut),
      div('find-lore', lore),
      div('find-end', div('deltas', ...compare(stack, worn).slice(0, 3).map((d) => span(d.better ? 'delta up' : 'delta down', `${d.text} ${d.label.toLowerCase()}`))), better && !pick ? wear : span('kept', icon(Check, 14), where)),
    );
    this.slip.hidden = false;
    replay(this.slip, 'ufp-arrive');
  }

  /** A find waits for a fight, a name card or somebody talking to be over: there's one top of the screen. */
  private roomForSlip(): boolean { return this.ports.state().boss === null && !this.cards.length && this.cardLeft <= 0 && !this.hud.speaking; }

  update(dt: number): void {
    this.time += dt;
    while (this.rows[0] && this.time > this.rows[0].until) this.rows.shift()!.root.remove();
    for (const r of this.rows) r.root.classList.toggle('ufp-going', this.time > r.until - 0.2);
    for (let i = this.notes.length - 1; i >= 0; i--) {
      const n = this.notes[i]!;
      n.root.classList.toggle('ufp-going', this.time > n.until - 0.2);
      if (this.time > n.until) { n.root.remove(); this.notes.splice(i, 1); }
    }
    if (this.find) {
      this.slipLeft -= dt;
      this.slip.classList.toggle('ufp-going', this.slipLeft < 0.16);
      if (this.slipLeft <= 0 || (this.finds.length && this.slipLeft < SLIP_TIME - 5)) { this.find = null; this.slip.hidden = true; }
    } else if (this.finds.length && this.roomForSlip()) this.open(this.finds.shift()!);

    this.cardLeft -= dt;
    this.card.classList.toggle('ufp-going', this.cardLeft < 0.2);
    if (this.cardLeft <= 0) {
      const next = this.cards.shift();
      this.card.hidden = !next;
      if (next) {
        this.cardLeft = next.time ?? CARD_TIME;
        this.card.className = next.bad ? 'ufp-card ufp-bad' : 'ufp-card';
        this.card.replaceChildren(span('card-seal', next.seal), span('card-title', next.title), span('card-text', next.text));
        replay(this.card, 'ufp-arrive');
      }
    }
  }
}
