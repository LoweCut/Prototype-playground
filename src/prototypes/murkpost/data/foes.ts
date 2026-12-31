/** What lives along the line. Three districts: 0 Frost Cellars, 1 Mildew Exchange, 2 the Kilnworks. */
import type { FoeAct, FoeDef, Status } from '../types';
const attack = (n: number, times?: number): FoeAct => ({ do: 'attack', n, times });
const guard = (n: number, all?: boolean): FoeAct => ({ do: 'block', n, all });
const blot = (status: Status, n: number): FoeAct => ({ do: 'status', to: 'blot', status, n });
const self = (status: Status, n: number): FoeAct => ({ do: 'status', to: 'self', status, n });
const curse = (item: string): FoeAct => ({ do: 'curse', item });
const summon = (foe: string): FoeAct => ({ do: 'summon', foe });

const list = [
  // ---- 0: Frost Cellars: snowed-in platforms
  { id: 'snow-louse', name: 'Snow Louse', note: 'A round woodlouse under a cap of snow. Rolls.', district: 0, rank: 'small', hp: [18, 23], order: 'cycle', moves: [{ name: 'Nip', acts: [attack(6)] }, { name: 'Curl up', acts: [guard(7)] }] },
  { id: 'lamp-gnat', name: 'Lamp Gnat', note: 'A thin gnat hugging a broken bulb.', district: 0, rank: 'small', hp: [14, 20], order: 'cycle', moves: [{ name: 'Jab', acts: [attack(4, 2)] }, { name: 'Flicker', acts: [blot('chill', 1)] }] },
  { id: 'coal-mite', name: 'Coal Mite', note: 'A square mite hauling a lump of coal on its back.', district: 0, rank: 'normal', hp: [36, 45], order: 'cycle', moves: [{ name: 'Heave', acts: [attack(10)] }, { name: 'Brace', acts: [guard(10)] }, { name: 'Drop the lot', acts: [attack(13)] }] },
  { id: 'ticket-tick', name: 'Ticket Tick', note: 'A fat tick in a conductor’s waistcoat with a hole punch.', district: 0, rank: 'normal', hp: [40, 49], order: 'cycle', moves: [{ name: 'Punch', acts: [attack(8)] }, { name: 'Inspect', acts: [self('might', 2), guard(6)] }] },
  { id: 'icebound-porter', name: 'Icebound Porter', note: 'A tall beetle porter frozen to a stack of trunks.', district: 0, rank: 'elite', hp: [86, 97], order: 'cycle', moves: [{ name: 'Trunk swing', acts: [attack(13)] }, { name: 'Shoulder the load', acts: [guard(17)] }, { name: 'Overbalance', acts: [attack(7, 2), curse('dead-chain')] }] },
  { id: 'plough-beetle', name: 'Old Number Nine', note: 'BOSS. A dung-beetle fused with a rusted snowplough engine; one headlamp eye.', district: 0, rank: 'boss', hp: [152, 152], order: 'cycle', moves: [{ name: 'Build steam', acts: [guard(16), self('might', 1)] }, { name: 'Shunt', acts: [attack(13)] }, { name: 'Snow spray', acts: [attack(3, 3), blot('chill', 2)] }, { name: 'Full ahead', acts: [attack(21)] }] },
  // ---- 1: Mildew Exchange: fungal sorting office
  { id: 'spore-clerk', name: 'Spore Clerk', note: 'A mushroom-capped springtail with sleeve garters.', district: 1, rank: 'small', hp: [45, 55], order: 'cycle', moves: [{ name: 'File', acts: [attack(8), blot('venom', 1)] }, { name: 'Cough', acts: [blot('venom', 3)] }] },
  { id: 'paper-silverfish', name: 'Paper Silverfish', note: 'A long silverfish trailing shredded letters.', district: 1, rank: 'small', hp: [40, 50], order: 'random', moves: [{ name: 'Shred', acts: [attack(5, 2)] }, { name: 'Slip away', acts: [guard(14)] }] },
  { id: 'glue-slug', name: 'Glue Slug', note: 'A slug in a paste pot, dripping.', district: 1, rank: 'normal', hp: [95, 110], order: 'cycle', moves: [{ name: 'Slap', acts: [attack(14)] }, { name: 'Paste over', acts: [{ do: 'heal', n: 6 }, guard(10)] }, { name: 'Gum up', acts: [attack(8), blot('chill', 3)] }] },
  { id: 'stapler-crab', name: 'Stapler Crab', note: 'A crab whose big claw is an office stapler.', district: 1, rank: 'normal', hp: [85, 100], order: 'cycle', moves: [{ name: 'Staple', acts: [attack(6, 3)] }, { name: 'Reload', acts: [guard(18), self('might', 1)] }] },
  { id: 'pigeonhole-widow', name: 'Pigeonhole Widow', note: 'A spider living in a rack of pigeonholes, wearing reading glasses.', district: 1, rank: 'elite', hp: [205, 225], order: 'cycle', moves: [{ name: 'Sort', acts: [attack(8, 2), blot('venom', 2)] }, { name: 'Misfile', acts: [curse('lump-of-soot'), guard(21)] }, { name: 'Express', acts: [attack(22)] }] },
  { id: 'the-registrar', name: 'The Registrar', note: 'BOSS. A vast bookworm coiled through a filing cabinet, with rubber stamps for legs.', district: 1, rank: 'boss', hp: [323, 323], order: 'cycle', moves: [{ name: 'Call a clerk', acts: [summon('spore-clerk'), guard(17)] }, { name: 'Stamp', acts: [attack(17)] }, { name: 'Red tape', acts: [blot('chill', 3), blot('venom', 3)] }, { name: 'Stamp, stamp, stamp', acts: [attack(8, 3)] }, { name: 'Final notice', acts: [attack(28)], below: 0.5 }] },
  // ---- 2: The Kilnworks: where undelivered letters are burned
  { id: 'cinder-moth', name: 'Cinder Moth', note: 'A moth whose wing edges are always burning down.', district: 2, rank: 'small', hp: [87, 102], order: 'random', moves: [{ name: 'Singe', acts: [attack(16)] }, { name: 'Shed sparks', acts: [attack(6, 2), blot('venom', 2)] }] },
  { id: 'ash-tick', name: 'Bellows Bug', note: 'A stink bug that is mostly bellows. Pumps up its friends.', district: 2, rank: 'small', hp: [93, 108], order: 'cycle', moves: [{ name: 'Pump', acts: [{ do: 'status', to: 'all', status: 'might', n: 1 }, guard(16, true)] }, { name: 'Gust', acts: [attack(14), blot('chill', 1)] }] },
  { id: 'tongs-earwig', name: 'Tongs Earwig', note: 'An earwig with furnace tongs for a tail.', district: 2, rank: 'normal', hp: [167, 192], order: 'cycle', moves: [{ name: 'Grip', acts: [attack(22)] }, { name: 'Heat the tongs', acts: [self('might', 3), guard(16)] }, { name: 'Clamp', acts: [attack(12, 2)] }] },
  { id: 'brick-hauler', name: 'Brick Hauler', note: 'A weevil walled into its own oven bricks.', district: 2, rank: 'normal', hp: [155, 177], order: 'cycle', moves: [{ name: 'Wall up', acts: [guard(25), self('thorns', 1)] }, { name: 'Ram', acts: [attack(26)] }] },
  { id: 'furnace-matron', name: 'Furnace Matron', note: 'A huge ant with a stove for an abdomen and an apron of ash.', district: 2, rank: 'elite', hp: [388, 418], order: 'cycle', moves: [{ name: 'Stoke', acts: [self('might', 2), guard(25)] }, { name: 'Ladle', acts: [attack(28)] }, { name: 'Cinders', acts: [attack(8, 4), curse('lump-of-soot')] }] },
  { id: 'the-return-address', name: 'The Return Address', note: 'FINAL BOSS. A lighthouse-sized hermit crab wearing the burnt head office as its shell; every window a lamp, wax seals for joints.', district: 2, rank: 'boss', hp: [756, 756], order: 'cycle', moves: [{ name: 'Light every window', acts: [guard(38), self('might', 1)] }, { name: 'Slam the shutters', acts: [attack(28)] }, { name: 'Undeliverable', acts: [curse('wet-mailbag'), attack(14)] }, { name: 'Burn the post', acts: [attack(8, 4)] }, { name: 'Return to sender', acts: [attack(48)], below: 0.4 }] },
] as const satisfies readonly FoeDef[];

export type FoeId = (typeof list)[number]['id'];
export const FOES = Object.fromEntries(list.map((d) => [d.id, d])) as unknown as Record<FoeId, FoeDef>;
export const FOE_IDS = list.map((d) => d.id) as readonly FoeId[];
