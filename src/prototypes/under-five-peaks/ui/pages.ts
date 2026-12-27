/** The bag's quieter pages: looks, powers, room. */
import { Check, CircleHelp, Eye, EyeOff, X } from 'lucide';
import { el } from '../../../lib/dom';
import { icon } from '../../../lib/icon';
import { SETS } from '../data/items';
import { ITEMS } from '../data/items';
import { POWERS } from '../data/powers';
import { RELICS } from '../data/relics';
import type { ArmourId, NpcId, Part, PowerId, SetId } from '../ids';
import type { Page } from './bag';
import { button, div, span, type Ports } from './dom';
import { PART_NAME, PARTS, PEOPLE } from './text';

const SET_IDS = Object.keys(SETS) as SetId[];

/** Every piece of armour there is. Seen ones can be worn over the real thing; the rest are shadows to go and find. */
export class LooksPage implements Page {
  readonly root = div('page-looks');
  private readonly host = div('doll');
  private readonly now = div('now');
  private readonly gallery = div('gallery');
  constructor(private readonly ports: Ports) {
    let at = 0;
    this.host.addEventListener('pointerdown', (e) => { at = e.clientX; this.host.setPointerCapture(e.pointerId); });
    this.host.addEventListener('pointermove', (e) => { if (e.buttons) { ports.doll.turn((e.clientX - at) * 0.012); at = e.clientX; } });
    this.root.append(div('person', this.host, this.now), this.gallery);
  }
  open(): void { this.host.append(this.ports.doll.canvas); this.ports.doll.show(this.ports.state().hero.look); }
  close(): void { this.ports.doll.show(null); }
  private wear(part: Part, id: ArmourId | null): void {
    const focus = (document.activeElement as HTMLElement | null)?.dataset.look;
    const ok = this.ports.game().setLook(part, id);
    this.ports.sound(ok ? 'press' : 'deny');
    if (ok) this.ports.changed();
    this.refresh();
    if (focus) this.gallery.querySelector<HTMLElement>(`[data-look="${focus}"]`)?.focus({ preventScroll: true });
  }
  refresh(): void {
    const { bag, hero } = this.ports.state();
    let seen = 0;
    const rows = SET_IDS.map((set) => {
      const info = SETS[set], pieces = PARTS.map((part) => {
        const id: ArmourId = `${set}.${part}`, known = bag.seen.has(id), on = bag.looks[part] === id;
        if (known) seen++;
        const b = el('button', { type: 'button', className: known ? 'ufp-slot' : 'ufp-slot ufp-unseen', disabled: !known }, el('img', { src: this.ports.icon(id), alt: '' }));
        b.dataset.look = id;
        if (known) b.dataset.rarity = String(ITEMS[id].rarity);
        b.setAttribute('aria-label', known ? ITEMS[id].name : `${PART_NAME[part]}, not found yet`);
        b.setAttribute('aria-pressed', String(on));
        if (known) b.addEventListener('click', () => this.wear(part, on ? null : id));
        return b;
      });
      const any = pieces.some((p) => !p.disabled);
      return div(any ? 'look-set' : 'look-set unknown', span('look-name', any ? info.name : 'Not met yet'), div('look-pieces', ...pieces));
    });
    this.gallery.replaceChildren(div('head', el('h2', {}, 'Seen so far'), span('count', `${seen} of ${SET_IDS.length * 3}`)), div('look-grid', ...rows));
    if (this.host.contains(this.ports.doll.canvas)) this.ports.doll.show(hero.look);
    this.now.replaceChildren(el('p', { className: 'ufp-hint' }, 'A look is worn over your armour. The numbers stay as they are.'), ...PARTS.map((part) => {
      const id = bag.looks[part];
      const b = button(id ? 'Show armour' : 'As worn', id ? EyeOff : Eye, '', () => this.wear(part, null));
      b.disabled = !id;
      return div('now-row', span('now-part', PART_NAME[part]), span('now-name', id ? ITEMS[id].name : bag.armour[part] ? ITEMS[bag.armour[part]!.id].name : 'Fur'), b);
    }));
  }
}

const POWER_IDS = Object.keys(POWERS) as PowerId[];
export class PowersPage implements Page {
  readonly root = div('page-powers');
  private slot: 0 | 1 | 2 = 0;
  constructor(private readonly ports: Ports) {}
  open(): void { const free = this.ports.state().hero.powers.findIndex((p) => !p); this.slot = Math.max(0, free) as 0 | 1 | 2; this.refresh(); }
  refresh(): void {
    const { hero } = this.ports.state(), pad = this.ports.device() === 'pad', keys = pad ? ['X', 'Y', 'B'] : ['Z', 'X', 'C'];
    const set = (i: 0 | 1 | 2, id: PowerId | null) => { const ok = this.ports.game().setPower(i, id); this.ports.sound(ok ? 'press' : 'deny'); if (ok) this.ports.changed(); this.refresh(); };
    const sockets = ([0, 1, 2] as const).map((i) => {
      const id = hero.powers[i] ?? null;
      const b = el('button', { type: 'button', className: 'ufp-socket' }, span('socket-key', keys[i]!), ...(id ? [el('img', { src: this.ports.power(id), alt: '' })] : []), span('socket-name', id ? POWERS[id].name : 'Empty'));
      b.setAttribute('aria-pressed', String(this.slot === i));
      b.addEventListener('click', () => { this.slot = i; this.ports.sound('press'); this.refresh(); (this.root.querySelectorAll('.ufp-socket')[i] as HTMLElement).focus(); });
      return b;
    });
    const list = POWER_IDS.map((id) => {
      const p = POWERS[id], known = hero.known.includes(id), at = hero.powers.indexOf(id);
      if (!known) return div('power unknown', div('power-pic', icon(CircleHelp, 24)), div('power-words', span('power-name', 'Unread'), span('power-text', 'On an altar, further down.')));
      return div('power', el('img', { src: this.ports.power(id), alt: '' }), div('power-words', span('power-name', p.name, span('count', `${p.cooldown} s`)), span('power-text', p.text), span('power-lore', p.lore)),
        at === this.slot ? button('Put away', X, '', () => set(this.slot, null)) : button(at >= 0 ? `Move to ${keys[this.slot]}` : `Put on ${keys[this.slot]}`, Check, at >= 0 ? '' : 'primary', () => set(this.slot, id)));
    });
    this.root.replaceChildren(
      div('power-side', el('h2', { className: 'ufp-part' }, 'In use'), div('sockets', ...sockets), el('p', { className: 'ufp-hint' }, pad ? 'Hold the left trigger and press the button.' : 'Pick a place, then a power for it.'),
        el('h2', { className: 'ufp-part' }, 'Relics'), hero.relics.length ? div('relics', ...hero.relics.map((r) => div('relic-row', el('img', { src: this.ports.relic(r), alt: '' }), div('power-words', span('power-name', RELICS[r].name), span('power-text', RELICS[r].text))))) : el('p', { className: 'ufp-hint' }, 'None. Each of the four tenants has three, and lets go of one.')),
      div('power-list', el('h2', { className: 'ufp-part' }, 'Known'), ...list),
    );
  }
}

const WANT: Record<NpcId, string> = {
  keeper: 'Lives at the shrine. Has always lived at the shrine.', pedlar: 'Sells basics, buys anything.', smith: 'Re-forges the word in front of a weapon.', brewer: 'Better gourds, stronger brews.', tailor: 'Opinions, and the clothes to go with them.',
};
export class RoomPage implements Page {
  readonly root = div('page-room');
  constructor(private readonly ports: Ports) {}
  refresh(): void {
    const room = this.ports.game().house(), { npcs } = this.ports.state();
    const tick = (ok: boolean, text: string) => { const li = el('li', { className: ok ? 'ufp-ok' : '' }, icon(ok ? Check : X, 18), el('span', {}, text), el('span', { className: 'visually-hidden' }, ok ? ' (done)' : ' (missing)')); return li; };
    const people = (Object.keys(PEOPLE) as NpcId[]).map((id) => {
      const npc = npcs.find((n) => n.id === id), at = !npc ? 'Not here yet' : id === 'keeper' || npc.home ? 'Settled' : 'Waiting for a room';
      return div(npc ? 'neighbour' : 'neighbour unknown', span('power-name', npc?.name ?? PEOPLE[id]), span(at === 'Waiting for a room' ? 'neighbour-at waits' : 'neighbour-at', at), span('power-text', WANT[id]));
    });
    this.root.replaceChildren(
      div('room-check ufp-paper', el('h2', {}, room.ok ? 'This room will do' : 'Where you are standing'), el('ul', { className: 'ufp-ticks' }, ...room.lines.map((l) => tick(l.ok, l.label))),
        el('p', { className: 'ufp-against' }, room.ok ? 'Somebody will take it by morning.' : 'Stand inside a room and look here to see what it lacks. Each good room brings a neighbour.'), ...(room.ok ? [span('stamp', 'Approved')] : [])),
      div('neighbours', el('h2', { className: 'ufp-part' }, 'Neighbours'), ...people),
    );
  }
}
