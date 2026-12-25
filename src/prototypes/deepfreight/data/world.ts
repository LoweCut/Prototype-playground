import type { CaptainDef, CaptainId, EnemyKind, GearKind, Shape, StageDef, StageId } from '../types';

export const STAGES: readonly StageDef[] = [
  { id: 'shallows', name: 'Parcel Shallows', subtitle: 'Where the light mail washed up', boss: 'bellmother' },
  { id: 'stacks', name: 'Rookery Stacks', subtitle: 'Chalk, fog, and something nesting', boss: 'breakwater' },
  { id: 'kiln', name: 'Kiln Trench', subtitle: 'The engine room came down here', boss: 'kilnworm' },
  { id: 'quiet', name: 'The Quiet Below', subtitle: 'The stars are on the wrong side', boss: 'consignee' },
  { id: 'return', name: 'Return Address', subtitle: 'This is where it was all posted from', boss: 'sender' },
];
export const STAGE = Object.fromEntries(STAGES.map((s) => [s.id, s])) as Record<StageId, StageDef>;

/**
 * Untinted palette: what colours are at noon in white light. The final pass multiplies the whole frame by
 * the tint for the hour, which is also the sky and the fog (fog and clear colour are white before the
 * tint). So author everything in daylight and never mix a tint in yourself. See view/render.ts.
 */
export interface StagePalette {
  tint: { dawn: string; day: string; dusk: string; night: string };
  /** near, middle, far, and foam */
  water: readonly [string, string, string, string];
  ground: string; groundLight: string; groundDark: string;
  cliff: string; cliffBase: string; rock: string; shore: string;
  leaves: readonly [string, string]; wood: string; accent: string;
}
export const PALETTE: Record<StageId, StagePalette> = {
  shallows: { tint: { dawn: '#ffe3d6', day: '#ffeed5', dusk: '#ffb874', night: '#3e4680' }, water: ['#227c75', '#3ea392', '#86c1b2', '#ffeed5'], ground: '#737c12', groundLight: '#858a14', groundDark: '#626912', cliff: '#632b16', cliffBase: '#5b1819', rock: '#a49d9c', shore: '#d5aa73', leaves: ['#a4aa39', '#b48141'], wood: '#432904', accent: '#ac0029' },
  stacks: { tint: { dawn: '#d8e4ea', day: '#c9d3d2', dusk: '#d99a7c', night: '#37406a' }, water: ['#2d5f66', '#4f8a8a', '#a3bdb8', '#ffeed5'], ground: '#5a755a', groundLight: '#6d876a', groundDark: '#445c36', cliff: '#d9cdb8', cliffBase: '#a4756a', rock: '#e4dccb', shore: '#c4b397', leaves: ['#445c36', '#5d6a2c'], wood: '#3a2a1c', accent: '#e69d00' },
  kiln: { tint: { dawn: '#ffc9b0', day: '#ffc08c', dusk: '#ff8a5c', night: '#5a2f55' }, water: ['#5a2a34', '#85423c', '#c98a6a', '#ffd9a8'], ground: '#4a3338', groundLight: '#5d4044', groundDark: '#38252c', cliff: '#3a1c20', cliffBase: '#8a2a16', rock: '#6a5552', shore: '#7d4b36', leaves: ['#c54400', '#8f2f1c'], wood: '#2a1512', accent: '#5fd8d0' },
  quiet: { tint: { dawn: '#b9a8e8', day: '#a898d8', dusk: '#9070c0', night: '#4a3a86' }, water: ['#1a1638', '#2c2560', '#5a4a94', '#dcd0ff'], ground: '#4a2c4a', groundLight: '#5f3a60', groundDark: '#361f3a', cliff: '#2a1c3c', cliffBase: '#101c31', rock: '#cfc6dc', shore: '#8a76a0', leaves: ['#8a4a9a', '#ff617b'], wood: '#1c1428', accent: '#ff617b' },
  return: { tint: { dawn: '#ffc478', day: '#ffdf9e', dusk: '#c26476', night: '#86486c' }, water: ['#2c2a56', '#463866', '#94608a', '#ffe2c4'], ground: '#3a2a3a', groundLight: '#4d3a4a', groundDark: '#281c2c', cliff: '#2a1c2c', cliffBase: '#101c31', rock: '#d9c3a0', shore: '#a4756a', leaves: ['#ac0029', '#c4552d'], wood: '#2a1512', accent: '#ac0029' },
};

export const CAPTAINS: readonly CaptainDef[] = [
  { id: 'cat', name: 'Biscuit', boat: 'The Tern', text: 'Steady hands, steady boat. Good at everything, smug about it.', ability: 'flare', abilityName: 'Flare', abilityText: 'Lights up the sea: burns away dread and phantoms, stuns what’s close.', hull: 100, speed: 9.5, damage: 1 },
  { id: 'dog', name: 'Admiral', boat: 'The Gannet', text: 'Has never once considered going around.', ability: 'ram', abilityName: 'Ram', abilityText: 'Charge ahead untouchable, wrecking whatever’s in front.', hull: 130, speed: 9, damage: 0.85 },
  { id: 'frog', name: 'Pip', boat: 'The Heron', text: 'Brought friends. The friends are buoys with guns.', ability: 'buoys', abilityName: 'Gun buoy', abilityText: 'Drops a buoy that shoots for 20 s.', hull: 85, speed: 9.5, damage: 0.9 },
];
export const CAPTAIN = Object.fromEntries(CAPTAINS.map((c) => [c.id, c])) as Record<CaptainId, CaptainDef>;

export const ENEMY_NAME: Record<EnemyKind, string> = {
  lampwisp: 'Lampwisp', buoyling: 'Buoyling', bellmaw: 'Bellmaw', slatejaw: 'Slatejaw', stitcher: 'Stitcher', hullmite: 'Hullmite', tarpot: 'Tarpot',
  trawler: 'Pale Trawler', hush: 'Hush', bellmother: 'Bellmother', breakwater: 'The Breakwater', kilnworm: 'Kilnworm', consignee: 'The Consignee', sender: 'The Sender',
};
export const BOSS_TITLE: Partial<Record<EnemyKind, string>> = {
  bellmother: 'Every light goes to her', breakwater: 'It was only resting', kilnworm: 'Still on shift', consignee: 'It has been waiting for its parcel', sender: 'It wants everything back',
};
/** Names for the threat bar, one per whole step of the coefficient from 1. */
export const THREAT_NAMES = ['Slack', 'Swell', 'Squall', 'Storm', 'Fathomless', 'It Knows Your Name', 'Come In, Come In'];

export const GEAR_NAME: Record<GearKind, readonly [string, string, string]> = {
  engine: ['Putterer', 'Twin Kettle', 'Hauler Core'],
  rod: ['Twig Rod', 'Company Rod', 'Deep Line'],
  lamp: ['Jam-jar Lamp', 'Fog Lamp', 'Bridge Light'],
  gun: ['Popgun', 'Harpoon Gun', 'Freight Cannon'],
};
export const GEAR_SHAPE: Record<GearKind, Shape> = { engine: ['##'], rod: ['#'], lamp: ['#'], gun: ['##'] };
export const GEAR_COLOR: Record<GearKind, string> = { engine: '#7a8a90', rod: '#b5814f', lamp: '#f2c14e', gun: '#c4552d' };
