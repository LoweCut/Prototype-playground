/** The one texture atlas the static world shares, so a whole chunk is a single draw. */
import * as THREE from 'three';
import { PAL, pixels, rng } from './kit';
import type { Room } from '../types';

export type Theme = Room['theme'];
const CELL = 32, COLS = 8;
/** Atlas row for each floor theme; four variants along it. */
export const FLOOR_ROW: Record<Theme, number> = { street: 0, kitchen: 1, cellar: 2, attic: 3, square: 4 };
/** Wall faces live on row 5. */
export const WALL = { brick: 0, planks: 1, tin: 2, paper: 3 } as const;
const WHITE = { col: 7, row: 7 };

const css = (hex: number) => `#${hex.toString(16).padStart(6, '0')}`;
export function mix(a: number, b: number, t: number): number {
  const channel = (s: number) => Math.round(((a >> s) & 255) * (1 - t) + ((b >> s) & 255) * t);
  return (channel(16) << 16) | (channel(8) << 8) | channel(0);
}

export function atlas(): THREE.CanvasTexture {
  const random = rng(91);
  const texture = pixels(CELL * COLS, CELL * COLS, (c) => {
    const box = (x: number, y: number, w: number, h: number, colour: number) => { c.fillStyle = css(colour); c.fillRect(x, y, w, h); };
    const speckle = (x: number, y: number, n: number, colour: number, size = 2) => {
      for (let i = 0; i < n; i++) box(x + Math.floor(random() * (CELL - size)), y + Math.floor(random() * (CELL - size)), size, size, colour);
    };
    const drift = (x: number, y: number, colour: number) => {
      const px = 6 + random() * 20, py = 6 + random() * 20;
      c.fillStyle = css(colour);
      for (let i = 0; i < 7; i++) {
        const r = 2 + random() * 3;
        c.fillRect(Math.round(x + px + (random() - 0.5) * 8 - r / 2), Math.round(y + py + (random() - 0.5) * 6 - r / 2), Math.round(r), Math.round(r * 0.7));
      }
    };
    for (let v = 0; v < 4; v++) {
      const x = v * CELL;
      // Street: ash-snow over old paving.
      const street = mix(PAL.ash, PAL.snow, 0.22);
      box(x, 0, CELL, CELL, street);
      speckle(x, 0, 14, mix(street, PAL.slate, 0.14));
      speckle(x, 0, 8, mix(street, PAL.snow, 0.3), 3);
      if (v > 1) drift(x, 0, mix(street, PAL.snow, 0.4));

      // Kitchen: two-by-two checks, worn.
      const y1 = CELL;
      const pale = mix(PAL.china, PAL.ash, 0.3), dark = mix(PAL.chinaBlue, PAL.ash, 0.55);
      for (let i = 0; i < 4; i++) box(x + (i % 2) * 16, y1 + Math.floor(i / 2) * 16, 16, 16, (i % 2) ^ Math.floor(i / 2) ? dark : pale);
      speckle(x, y1, 14, mix(PAL.ash, PAL.snow, 0.35));
      if (v === 3) drift(x, y1, mix(pale, PAL.snow, 0.6));

      // Cellar: big damp flags with moss in the joints.
      const y2 = CELL * 2;
      const stone = mix(PAL.ash, PAL.teal, 0.2);
      box(x, y2, CELL, CELL, mix(stone, PAL.slate, 0.6));
      const split = 12 + v * 3;
      box(x + 1, y2 + 1, 30, split - 1, stone);
      box(x + 1, y2 + split + 1, split + 2, 30 - split, mix(stone, PAL.slate, 0.15));
      box(x + split + 4, y2 + split + 1, 27 - split, 30 - split, mix(stone, PAL.snow, 0.1));
      speckle(x, y2, 16, mix(stone, PAL.slate, 0.3));
      if (v > 0) for (let i = 0; i < 9; i++) box(x + Math.floor(random() * 30), y2 + split + Math.floor(random() * 3) - 1, 3, 2, PAL.moss);

      // Attic: floorboards.
      const y3 = CELL * 3;
      const board = mix(PAL.wood, PAL.straw, 0.55);
      for (let i = 0; i < 4; i++) {
        box(x, y3 + i * 8, CELL, 8, mix(board, i % 2 ? PAL.wood : PAL.ash, 0.12 + random() * 0.14));
        box(x, y3 + i * 8, CELL, 1, mix(board, PAL.woodDark, 0.6));
        const end = Math.floor(random() * 28);
        box(x + end, y3 + i * 8, 1, 8, mix(board, PAL.woodDark, 0.6));
        box(x + end + 2, y3 + i * 8 + 3, 1, 1, PAL.iron);
      }
      if (v > 1) drift(x, y3, mix(board, PAL.snow, 0.55));

      // Square: round cobbles.
      const y4 = CELL * 4;
      const cobble = mix(PAL.ash, PAL.china, 0.2);
      box(x, y4, CELL, CELL, mix(PAL.ash, PAL.slate, 0.55));
      for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) {
        const cx = x + i * 8 + (j % 2 && i < 3 ? 3 : 0), tone = mix(cobble, random() < 0.5 ? PAL.slate : PAL.snow, random() * 0.22);
        box(cx + 1, y4 + j * 8 + 2, 6, 4, tone);
        box(cx + 2, y4 + j * 8 + 1, 4, 6, tone);
      }
      if (v > 1) drift(x, y4, mix(cobble, PAL.snow, 0.55));
    }
    // Wall faces are near-white so vertex colour can tint them.
    const y = CELL * 5;
    box(0, y, CELL * 4, CELL, 0xf0f0f0);
    for (let j = 0; j < 4; j++) {
      box(0, y + j * 8, CELL, 2, 0x9a9a9a);
      for (let i = 0; i < 2; i++) box(((j % 2) * 8 + i * 16) % 32, y + j * 8, 2, 8, 0x9a9a9a);
    }
    speckle(0, y, 12, 0xcccccc);
    for (let i = 0; i < 4; i++) box(CELL + i * 8, y, 1, CELL, 0x8a8a8a);
    speckle(CELL, y, 16, 0xbdbdbd);
    box(CELL * 2, y + 3, CELL, 2, 0xa8a8a8);
    box(CELL * 2, y + 26, CELL, 2, 0xa8a8a8);
    box(CELL * 2 + 6, y, 3, CELL, 0xffffff);
    speckle(CELL * 2, y, 8, 0xc4c4c4);
    for (let i = 0; i < 4; i++) box(CELL * 3 + i * 8 + 2, y, 2, CELL, 0xd2d2d2);
    speckle(CELL * 3, y, 10, 0xbbbbbb);
    box(WHITE.col * CELL, WHITE.row * CELL, CELL, CELL, 0xffffff);
  });
  // No mips: they'd bleed neighbouring cells together.
  texture.minFilter = THREE.NearestFilter;
  texture.generateMipmaps = false;
  texture.wrapS = texture.wrapT = THREE.ClampToEdgeWrapping;
  return texture;
}

/** UV inside an atlas cell; u and v are 0–1 within it. */
export function atlasUv(col: number, row: number, u: number, v: number): [number, number] {
  const inset = 0.02;
  return [(col + inset + u * (1 - 2 * inset)) / COLS, 1 - (row + 1 - inset - v * (1 - 2 * inset)) / COLS];
}
export const WHITE_UV = atlasUv(WHITE.col, WHITE.row, 0.5, 0.5);
