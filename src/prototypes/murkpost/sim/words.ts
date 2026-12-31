/** Plain rules text, generated from the data so it can't drift from the numbers. */
import { ITEMS } from '../data/items';
import type { Act, Aura, ItemDef, ItemId, Kind, Per, Spot, Status, Trigger, Where } from '../types';

const KIND: Record<Kind, string> = { blade: 'blade', heavy: 'heavy weapon', reach: 'long weapon', bow: 'bow', ammo: 'ammo', shield: 'shield', helm: 'helm', armour: 'armour', cloak: 'cloak', gloves: 'gloves', boots: 'boots', trinket: 'trinket', lamp: 'lamp', food: 'food', curse: 'curse' };
const PLURAL: Record<Kind, string> = { blade: 'blades', heavy: 'heavy weapons', reach: 'long weapons', bow: 'bows', ammo: 'ammo', shield: 'shields', helm: 'helms', armour: 'armour', cloak: 'cloaks', gloves: 'gloves', boots: 'boots', trinket: 'trinkets', lamp: 'lamps', food: 'food', curse: 'curses' };
const STATUS: Record<Status, string> = { venom: 'Venom', chill: 'Chill', might: 'Might', thorns: 'Thorns', stun: 'Stun', mend: 'Mend' };
const WHERE: Record<Where, string> = { adjacent: 'touching it', row: 'in its row', column: 'in its column', above: 'above it', below: 'below it', pack: 'in the satchel' };
const SPOT: Record<Spot, string> = { top: 'on the top row', bottom: 'on the bottom row', side: 'on a side edge', alone: 'touching nothing' };

const list = (words: string[]) => (words.length < 2 ? words.join('') : `${words.slice(0, -1).join(', ')} or ${words[words.length - 1]}`);
const each = (per: Per): string =>
  `, +${per.add} for each ${per.kind === 'empty' ? 'empty cell' : per.kind ? list(per.kind.map((k) => KIND[k])) : 'item'} ${WHERE[per.where]}`;

function phrase(a: Act): string {
  const tail = a.per ? each(a.per) : '';
  if (a.do === 'hit') return `hits ${a.all ? 'every foe ' : ''}for ${a.n}${a.times ? `, ${a.times} times` : ''}${a.pierce ? ', through block' : ''}${tail}`;
  if (a.do === 'block') return `+${a.n} block${tail}`;
  if (a.do === 'heal') return `heals ${a.n}${tail}`;
  if (a.do === 'energy') return `+${a.n} energy${tail}`;
  if (a.do !== 'status') return '';
  const who = a.to === 'self' ? 'gives you' : a.to === 'foes' ? 'gives every foe' : 'gives the foe';
  return `${who} ${a.n} ${STATUS[a.status]}${tail}`;
}
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const ON: Record<Trigger['on'], string> = { battle: 'at the start of a fight', turn: 'each turn', hurt: 'each time you are hurt', kill: 'when a foe falls', 'neighbour-used': 'when an item touching it is used' };

function trigger(t: Trigger): string {
  const body = t.acts.map(phrase).join(' and ');
  if (t.when) return `While ${SPOT[t.when]}: ${body} ${ON[t.on]}.`;
  return `${cap(ON[t.on])}: ${body}.`;
}
function aura(a: Aura): string {
  const who = `${a.kind ? list(a.kind.map((k) => PLURAL[k])) : 'items'} ${WHERE[a.to]}`;
  const sign = (n: number) => (n > 0 ? `+${n}` : `${n}`);
  const gains = [a.hit && `${sign(a.hit)} damage`, a.block && `${sign(a.block)} block`, a.cost && `${sign(a.cost)} energy cost`].filter(Boolean).join(' and ');
  return a.when ? `While ${SPOT[a.when]}: ${who} get ${gains}.` : `${cap(who)} get ${gains}.`;
}

export function describe(id: ItemId): string[] {
  const d: ItemDef = ITEMS[id], out: string[] = [];
  if (d.kind === 'ammo') out.push(`Ammo: a bow touching it adds ${(d.use ?? []).map((a) => (a.do === 'hit' ? `${a.n} damage` : phrase(a))).join(' and ')}.`);
  else if (d.use) out.push(`${cap(d.use.map(phrase).join(' and '))}.`);
  if (d.needs === 'ammo') out.push('Needs ammo touching it; each shot spends one.');
  for (const t of d.triggers ?? []) out.push(trigger(t));
  for (const a of d.auras ?? []) out.push(aura(a));
  if (d.maxHp) out.push(`+${d.maxHp} max health while packed.`);
  if (d.perTurn) out.push(d.perTurn === 1 ? 'Once a turn.' : `${d.perTurn} times a turn.`);
  if (d.charges) out.push(d.kind === 'ammo' ? `${d.charges} shots.` : `${d.charges} ${d.charges === 1 ? 'use' : 'uses'}, then gone.`);
  if (d.kind === 'curse') out.push('A curse: it must be packed, and can’t be sold.');
  return out;
}
