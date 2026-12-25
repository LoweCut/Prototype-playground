/** The Pilot Light: the last warm room in town, and where every dungeon starts from. */
import { TILE, type Level, type Prop, type Rect, type Station } from '../types';

// '.' floor, '#' solid, ' ' void. Walls only stand north and west, away from the camera.
const PLAN = [
  '               ',
  ' ############  ',
  ' ############  ',
  ' ##..........  ',
  ' ##..........  ',
  ' ##........... ',
  ' ##........... ',
  ' ##........... ',
  ' ##..........  ',
  ' ##..........  ',
  ' ##.........   ',
  '    .......    ',
  '               ',
];

export const STATIONS: Station[] = [
  { id: 'forge', at: { x: 10, z: 7.6 }, half: { x: 1.7, z: 1.1 }, name: 'Old Tongs', does: 'Forge something new' },
  { id: 'melt', at: { x: 18.6, z: 7.6 }, half: { x: 1.6, z: 1.1 }, name: 'Dregs', does: 'Melt gear down' },
  { id: 'wick', at: { x: 7.6, z: 13 }, half: { x: 1.1, z: 1.3 }, name: 'Nan Tallow', does: 'Buy lasting upgrades' },
  { id: 'stall', at: { x: 7.7, z: 18.4 }, half: { x: 1.1, z: 1.6 }, name: 'Pocket', does: 'Browse the stall' },
  { id: 'plug', at: { x: 20, z: 17 }, half: null, name: 'The plughole', does: 'Go down' },
];

export function buildHub(threat: number, seed: number): Level {
  const cols = PLAN[0]!.length, rows = PLAN.length;
  const cells = new Uint8Array(cols * rows);
  PLAN.forEach((row, z) => [...row].forEach((c, x) => (cells[z * cols + x] = c === '.' ? 1 : c === '#' ? 2 : 0)));
  const rect: Rect = { x0: 3 * TILE, z0: 3 * TILE, x1: 14 * TILE, z1: 12 * TILE };
  const start = { x: 14.5, z: 15.5 };
  const plug = STATIONS.find((s) => s.id === 'plug')!.at;
  const prop = (kind: string, x: number, z: number, facing = 0, scale = 1): Prop => ({ kind, at: { x, z }, facing, scale, seed: x * 7 + z });
  return {
    biome: 'town', name: 'The Pilot Light', seed, threat, cols, rows, cells, start, exit: plug,
    rooms: [{ id: 0, kind: 'rest', name: 'The Pilot Light', rect, centre: start, theme: 'attic' }],
    encounters: [], gates: [], chests: [],
    lamps: [{ id: 0, at: { x: 14.2, z: 7.2 }, room: 0 }, { id: 1, at: { x: 24.6, z: 11.5 }, room: 0 }],
    pots: [
      { id: 0, at: { x: 23.3, z: 7.2 }, look: 1 }, { id: 1, at: { x: 22.2, z: 6.9 }, look: 0 },
      { id: 2, at: { x: 10, z: 22.8 }, look: 2 }, { id: 3, at: { x: 25.2, z: 14.4 }, look: 0 },
    ],
    props: [
      prop('rug', 14.5, 14.8, 0.12), prop('candles', 6.7, 10.2), prop('candles', 21.4, 6.8), prop('candles', 11.3, 22.6),
      prop('fence', 9, 24.05), prop('fence', 13, 24.05), prop('fence', 17, 24.05), prop('litter', 18, 21, 1),
    ],
    path: [start, plug], stations: STATIONS,
  };
}
