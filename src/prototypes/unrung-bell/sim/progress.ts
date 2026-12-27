/** What lasts between deaths and visits: sparks, names, the save. */
import type { AreaId, FoeKind, Level, Save, SparkId, SparkInfo, SpiritId, ToolId } from '../types';
import { PRICE } from './tuning';

export const AREA_NAMES: Record<AreaId, string> = { grove: 'The Drowned Halls', stairs: 'The Cinder Stair', temple: 'The Pale Meadow', lake: 'The Last Shore' };

export const BOSS_TITLES: Partial<Record<FoeKind, string>> = {
  general: 'Champion of the drowned watch',
  abbot: 'Seer of the pale meadow',
  belleater: 'It swallowed the hours',
  gaoler: 'Keeper of the flooded cells',
  smith: 'Forger of every chain below',
  huntress: 'She never missed but once',
};
export const BOSS_SPIRITS: Partial<Record<FoeKind, SpiritId>> = { general: 'general', abbot: 'abbot', gaoler: 'gaoler', smith: 'smith', huntress: 'huntress' };
/** Arm tools won from bosses. */
export const BOSS_TOOLS: Partial<Record<FoeKind, ToolId>> = { smith: 'wheel' };

type Spark = Omit<SparkInfo, 'cost' | 'owned' | 'locked'> & { /** Encounter that must be won first, and how to name it. */ needs?: [string, string] };
const SPARKS: Spark[] = [
  { id: 'vigour', group: 'Body', name: 'Stone marrow', text: '25 more health.' },
  { id: 'breath', group: 'Body', name: 'Forge lungs', text: '25 more stamina, and it returns faster.' },
  { id: 'gourd', group: 'Body', name: 'Deeper gourd', text: 'One more sip.' },
  { id: 'resonance', group: 'Bell', name: 'Rich bronze', text: 'Perfect parries give 2 qi.' },
  { id: 'longbell', group: 'Bell', name: 'Long toll', text: 'The parry window is 40 ms wider.' },
  { id: 'returning', group: 'Bell', name: 'Loud echo', text: 'Shots you send back hit far harder.' },
  { id: 'quiver', group: 'Arm', name: 'Deep reliquary', text: 'Hold 2 more qi.' },
  { id: 'splitting', group: 'Arm', name: 'Split quills', text: 'Needles fly five at a time.' },
  { id: 'saltpetre', group: 'Arm', name: 'Cinder salt', text: 'The fire lance blasts wider and harder.' },
  { id: 'barbs', group: 'Arm', name: 'Barbed thread', text: 'The thread cuts deep and cracks poise.' },
  { id: 'mountain', group: 'Staff', name: 'Weight of stone', text: 'Focus heavies hit a third harder.' },
  { id: 'afterimage', group: 'Staff', name: 'Second self', text: 'Perfect dodges give 2 focus and dodges last longer.' },
  { id: 'secondwind', group: 'Body', name: 'Borrowed breath', text: 'Once a rest, a killing blow leaves you standing.' },
  { id: 'ichor', group: 'Body', name: 'Gold in the blood', text: 'Every foe you fell gives back some health.' },
  { id: 'peal', group: 'Bell', name: 'Rolling peal', text: 'Every fifth parry in a row bursts round you.' },
  { id: 'stillness', group: 'Bell', name: 'Held breath', text: 'Hold Still returns sooner and lasts longer.' },
  { id: 'kindling', group: 'Arm', name: 'Lit quills', text: 'Needles to a weak point set it alight.' },
  { id: 'spokes', group: 'Arm', name: 'Toothed rim', text: 'The wheel lingers and bites again.' },
  { id: 'cadence', group: 'Staff', name: 'Marching time', text: 'Staff hits in a row grow stronger.' },
  { id: 'quietus', group: 'Staff', name: 'Last kindness', text: 'Fatal blows cut deeper, heal and refill qi.' },
  { id: 'phalanx', group: 'Relic', name: 'Champion\'s rim', text: 'Guarding costs half the stamina and lets less through.', needs: ['general', 'the Threadbare General'] },
  { id: 'shackles', group: 'Relic', name: 'Gaoler\'s link', text: 'Every parry cracks more poise.', needs: ['gaoler', 'the Tide-Gaoler'] },
  { id: 'whitehot', group: 'Relic', name: 'White-hot head', text: 'Heavies charge faster.', needs: ['smith', 'Brasshand'] },
  { id: 'huntersmark', group: 'Relic', name: 'Hunter\'s mark', text: 'A foe your shots have struck takes more from the staff.', needs: ['huntress', 'the Marble Huntress'] },
  { id: 'foresight', group: 'Relic', name: 'Unlidded eye', text: 'Perfect dodges come easier and give qi from any distance.', needs: ['abbot', 'the Faceless Oracle'] },
];

/** Prices rise with every spark kindled, whichever it is. */
export const sparkCost = (owned: number): number => PRICE.base + owned * PRICE.each;

export function sparkList(owned: readonly SparkId[], cleared: ReadonlySet<string>): SparkInfo[] {
  const cost = sparkCost(owned.length);
  return SPARKS.map(({ needs, ...s }) => ({ ...s, cost, owned: owned.includes(s.id), ...(needs && !cleared.has(needs[0]) ? { locked: needs[1] } : {}) }));
}

export interface Progress {
  shrine: number;
  litShrines: Set<number>;
  sparks: SparkId[];
  embers: number;
  tools: ToolId[];
  spirit: SpiritId | null;
  spirits: SpiritId[];
  /** Beaten bosses, taken pickups, opened seals. */
  cleared: Set<string>;
  deaths: number;
  time: number;
  /** Perfect parries over the whole climb, for the last card. */
  parries: number;
}

export function loadProgress(save: Save | null | undefined, level: Level): Progress {
  const s = save && save.version === 1 ? save : null;
  const cleared = new Set(s?.cleared ?? []);
  const spirits = new Set(s?.spirits ?? []);
  if (s?.spirit) spirits.add(s.spirit);
  const tools = new Set<ToolId>(s?.tools?.length ? s.tools : ['needles']);
  // Boss encounters share their foe's name. A save from before a gift existed still gets it: that boss won't stand again.
  for (const [kind, spirit] of Object.entries(BOSS_SPIRITS)) if (cleared.has(kind)) spirits.add(spirit);
  for (const [kind, tool] of Object.entries(BOSS_TOOLS)) if (cleared.has(kind)) tools.add(tool);
  return {
    shrine: s && level.shrines[s.shrine] ? s.shrine : -1,
    litShrines: new Set(s?.litShrines ?? []),
    sparks: [...(s?.sparks ?? [])],
    embers: Math.max(0, s?.embers ?? 0),
    tools: [...tools],
    spirit: s?.spirit ?? null,
    spirits: [...spirits],
    cleared,
    deaths: s?.deaths ?? 0,
    time: s?.time ?? 0,
    parries: (s as { parries?: number } | null)?.parries ?? 0,
  };
}

/** `dropped` is what still lies where the hero fell; a reload hands it back rather than losing it. */
export function toSave(p: Progress, dropped: number): Save {
  // `parries` rides along beyond the contract's `Save`; JSON keeps it.
  const save: Save & { parries: number } = {
    parries: p.parries,
    version: 1,
    shrine: p.shrine,
    litShrines: [...p.litShrines],
    sparks: [...p.sparks],
    embers: p.embers + dropped,
    tools: [...p.tools],
    spirit: p.spirit,
    spirits: [...p.spirits],
    cleared: [...p.cleared],
    deaths: p.deaths,
    time: Math.round(p.time),
  };
  return save;
}
