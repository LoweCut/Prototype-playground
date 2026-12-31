/** Ten short meetings along the line. */
import { WEAPONS, type ItemDef, type ItemId, type Kind, type Rarity } from '../types';

/** What an event may do to the run; game.ts provides it. */
export interface Deeds {
  readonly hp: number; readonly maxHp: number; readonly stamps: number;
  hurt(n: number): void; heal(n: number): void; pay(n: number): void; gain(n: number): void; grow(n: number): void;
  /** Puts an item on the ground, free to take. Returns its name. */
  give(o: { id?: ItemId; kinds?: readonly Kind[]; rarity?: Rarity }): string;
  curse(id: ItemId): void;
  has(kind: readonly Kind[]): boolean;
  /** Removes the humblest packed item of these kinds. */
  take(kinds: readonly Kind[]): ItemDef | undefined;
}
export interface Choice { label: string; detail: string; can?: (g: Deeds) => boolean; run(g: Deeds): string }
export interface EventDef { title: string; text: string; choices: Choice[] }

const pay = (n: number) => (g: Deeds) => g.stamps >= n;
const bleed = (n: number) => (g: Deeds) => g.hp > n;
const RANKS: Rarity[] = ['common', 'uncommon', 'rare', 'fabled'];
const walk = (label: string, result: string): Choice => ({ label, detail: 'Nothing happens.', run: () => result });

export const EVENTS: readonly EventDef[] = [
  { title: 'Insufficient Postage', text: 'A small beetle holds up a parcel with no stamp on it. He has been waiting since before the snow.', choices: [
    { label: 'Pay the postage', detail: 'Lose 10 stamps. Gain an uncommon item.', can: pay(10), run: (g) => { g.pay(10); return `He weeps, politely, and hands you the ${g.give({ rarity: 'uncommon' })}.`; } },
    { label: 'Open it yourself', detail: 'Gain a rare item and a Lump of Soot (a curse).', run: (g) => { const n = g.give({ rarity: 'rare' }); g.curse('lump-of-soot'); return `Inside: the ${n}, and a great deal of soot.`; } },
    walk('Wish him luck', 'He continues to wait. It is what he is good at.'),
  ] },
  { title: 'The Urn', text: 'A tea urn hisses alone on the platform. Somebody has been keeping it hot for years.', choices: [
    { label: 'Have a cup', detail: 'Heal 14.', run: (g) => { g.heal(14); return 'Tastes of tin and encouragement.'; } },
    { label: 'Fill a flask', detail: 'Gain a Flask of Black Tea.', run: (g) => { g.give({ id: 'flask-of-tea' }); return 'You take enough to be rude about it.'; } },
  ] },
  { title: 'Lost Property', text: 'A woodlouse in a peaked cap guards a window marked LOST. There is no window marked FOUND.', choices: [
    { label: 'Hand something in', detail: 'Lose your humblest packed trinket. Gain 25 stamps.', can: (g) => g.has(['trinket']), run: (g) => { const d = g.take(['trinket']); g.gain(25); return `He files the ${d?.name} forever and pays you by the ounce.`; } },
    { label: 'Climb through', detail: 'Lose 7 health. Gain a rare trinket.', can: bleed(7), run: (g) => { g.hurt(7); return `You come out, eventually, holding the ${g.give({ kinds: ['trinket'], rarity: 'rare' })}.`; } },
    walk('Report nothing', 'He writes down that you reported nothing.'),
  ] },
  { title: 'Retired Moth', text: 'An old moth knits by a lamp. She says you look thin, for a stain.', choices: [
    { label: 'Sit a while', detail: 'Heal 10.', run: (g) => { g.heal(10); return 'She talks about timetables until you feel better.'; } },
    { label: 'Buy her knitting', detail: 'Lose 14 stamps. Gain a cloak.', can: pay(14), run: (g) => { g.pay(14); return `She wraps up the ${g.give({ kinds: ['cloak'] })}, with advice.`; } },
  ] },
  { title: 'Frozen Pillar Box', text: 'A pillar box wears a beard of ice. Something inside is ticking, or shivering.', choices: [
    { label: 'Force it open', detail: 'Lose 8 health. Gain a rare item.', can: bleed(8), run: (g) => { g.hurt(8); return `Your drips may grow back. The ${g.give({ rarity: 'rare' })} is yours.`; } },
    { label: 'Fish through the slot', detail: 'Gain 9 stamps.', run: (g) => { g.gain(9); return 'Loose stamps, lightly gummed.'; } },
  ] },
  { title: 'Aphid Local 4', text: 'Several hundred aphids would like you to sign something. It is very long.', choices: [
    { label: 'Sign it', detail: 'Gain 30 stamps and a Length of Chain (a curse).', run: (g) => { g.gain(30); g.curse('dead-chain'); return 'Welcome, sibling. Your chain is standard issue.'; } },
    { label: 'Pay dues only', detail: 'Lose 12 stamps. Max health +5.', can: pay(12), run: (g) => { g.pay(12); g.grow(5); return 'Solidarity proves surprisingly nourishing.'; } },
    walk('Decline', 'They boo you in very small voices.'),
  ] },
  { title: 'Parcel Scales', text: 'The great brass scales still work. A card reads: WE ACCEPT PARTS OF THE SENDER.', choices: [
    { label: 'Post a bit of yourself', detail: 'Max health -5. Gain a rare item.', can: (g) => g.maxHp > 20, run: (g) => { g.grow(-5); return `Somewhere, a piece of you arrives. You receive the ${g.give({ rarity: 'rare' })}.`; } },
    walk('Step off', 'The needle returns to zero, a little disappointed.'),
  ] },
  { title: 'Silverfish Notary', text: 'A silverfish with a seal offers to unwrite your troubles, or to buy them.', choices: [
    { label: 'Unwrite a curse', detail: 'Lose 10 stamps. Remove one packed curse.', can: (g) => g.stamps >= 10 && g.has(['curse']), run: (g) => { g.pay(10); g.take(['curse']); return 'Stamped VOID. It is as if it never clung to you.'; } },
    { label: 'Sell a secret', detail: 'Lose 6 health. Gain 20 stamps.', can: bleed(6), run: (g) => { g.hurt(6); g.gain(20); return 'It was a good one. You already miss it.'; } },
    walk('Keep your business', 'He seals his own disappointment in an envelope.'),
  ] },
  { title: 'Sleeping Signal Worm', text: 'A worm as long as the platform sleeps around a lamp, snoring in semaphore.', choices: [
    { label: 'Borrow the lamp', detail: 'Lose 6 health. Gain a lamp.', can: bleed(6), run: (g) => { g.hurt(6); return `It rolls over onto you. Still, you have the ${g.give({ kinds: ['lamp'] })}.`; } },
    { label: 'Nap against it', detail: 'Heal 8.', run: (g) => { g.heal(8); return 'Warm. Occasionally it signals STOP.'; } },
  ] },
  { title: 'Returns Desk', text: 'A sign promises a better one for any tool handed in. The clerk is a pair of antennae.', choices: [
    { label: 'Exchange a weapon', detail: 'Lose your humblest packed weapon. Gain a weapon one rank rarer.', can: (g) => g.has(WEAPONS), run: (g) => { const d = g.take(WEAPONS); const r = RANKS[Math.min(3, RANKS.indexOf(d?.rarity ?? 'common') + 1)]; return `No receipt. Here is the ${g.give({ kinds: WEAPONS, rarity: r })}.`; } },
    { label: 'Complain', detail: 'Gain 6 stamps.', run: (g) => { g.gain(6); return 'You are compensated for your trouble, of which there was none.'; } },
  ] },
];
