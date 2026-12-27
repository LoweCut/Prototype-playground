/** Old Kiln's pixels: thumbed raw clay, sooty kiln brick, the gilt that was poured over him, and the wet calf inside. */
import type { Atlas, Patch, Pixels } from '../kit';

export type KilnArt = ReturnType<typeof paintKiln>;

export function paintKiln(atlas: Atlas) {
  const p = (w: number, h: number, draw: (p: Pixels) => void): Patch => atlas.patch(w, h, draw);
  const pic = (key: Record<string, string>, rows: string[]) => p(rows[0]!.length, rows.length, (x) => x.rows(0, 0, key, rows));
  /** Clay worked by hand: thumb dents and coil lines, darker towards the foot. */
  const clay = (w: number, h: number) => p(w, h, (x) => {
    x.fill('#a35c3c').speckle('#96512f', 0.12).speckle('#b36a45', 0.08);
    for (let y = 5; y < h; y += 8) x.rect(0, y, w, 1, '#8a4a30').rect(0, y + 1, w, 1, '#b96f49');
    for (let i = 0; i < (w * h) / 90; i++) { const cx = (i * 13 + 3) % (w - 3), cy = (i * 7 + 2) % (h - 3); x.rect(cx, cy, 3, 1, '#82442c').rect(cx + 1, cy + 1, 2, 1, '#c07c54'); }
    x.rect(0, h - 3, w, 3, '#7c412b').rect(0, 0, w, 1, '#c07c54');
  });
  const brick = (w: number, h: number) => p(w, h, (x) => {
    x.fill('#4b3330');
    for (let row = 0; row * 6 < h; row++) for (let i = -1; i * 11 < w; i++) { const bx = i * 11 + (row % 2) * 5, by = row * 6, c = ['#8e452f', '#7a3a2a', '#9c5236',
      '#83402c'][(i + 1 + row * 2) % 4]!; x.rect(bx, by, 10, 5, c).rect(bx, by, 10, 1, '#b4684a').rect(bx, by + 4, 10, 1, '#5e2e24'); }
    x.speckle('#2c2026', 0.07);
  });
  /** Gold glaze that ran while it cooled: pooled thick at the top, dripping, the old clay showing under it. */
  const gilt = (w: number, h: number, show: number, seams: boolean) => p(w, h, (x) => {
    x.fill(seams ? '#6a4a2c' : '#d79c34').speckle(seams ? '#553a26' : '#c0842a', 0.12);
    x.rect(0, 0, w, 3, seams ? '#a88040' : '#ffe28a').rect(0, 3, w, 2, seams ? '#8a6430' : '#f2c454');
    for (let i = 0; i < w; i += 3) { const d = 3 + ((i * 11) % 17) % Math.max(4, h - 10); x.rect(i, 3, 2, d, seams ? '#8a6430' : '#f2c454').rect(i, 3, 1, d, seams ? '#a88040' : '#ffe28a').rect(i,
      3 + d, 2, 1, seams ? '#c89a50' : '#fff2bc').rect(i, 4 + d, 2, 1, seams ? '#3c2618' : '#9a6422'); }
    if (!seams) for (let y = 9; y < h - show; y += 9) for (let i = 0; i < w; i += 7) x.rect(i + (y % 5), y, 2, 1, '#fff2bc');
    for (let i = 0; i < w; i++) { const d = show + ((i * 5) % 7 > 3 ? 2 : 0); if (d) x.rect(i, h - d, 1, d, '#8f5034').dot(i, h - d - 1, '#ffd873'); }
    if (seams) for (let s = 0; s < 2; s++) { let cx = 7 + s * Math.floor(w / 2); for (let y = 0; y < h; y++) { cx += ((y + s) * 7) % 5 > 2 ? 1 : ((y + s) % 3 ? 0 : -1);
      x.rect(cx - 2, y, 5, 1, '#241410').rect(cx - 1, y, 2, 1, '#ffb23c'); } }
  });
  const goldBrick = (w: number, h: number, seams: boolean) => p(w, h, (x) => {
    x.fill(seams ? '#3c2a1c' : '#7e5520');
    for (let row = 0; row * 6 < h; row++) for (let i = -1; i * 11 < w; i++) { const bx = i * 11 + (row % 2) * 5, by = row * 6;
      x.rect(bx, by, 10, 5, (i + row) % 2 ? (seams ? '#6a4a2c' : '#d79c34') : (seams ? '#5c4028' : '#c48a2c')).rect(bx, by, 10, 1, seams ? '#a88040' : '#ffe28a').rect(bx, by + 4, 10, 1,
      seams ? '#4a3220' : '#9a6422'); }
    for (let i = 0; i < w; i += 4) x.rect(i, 0, 2, 2 + ((i * 7) % 9), seams ? '#8a6430' : '#f2c454').dot(i, 2 + ((i * 7) % 9), seams ? '#c89a50' : '#fff2bc');
    if (seams) for (let s = 0; s < 2; s++) { let cx = 5 + s * Math.floor(w / 2); for (let y = 0; y < h; y++) { cx += ((y + s) * 5) % 4 > 1 ? 1 : -1;
      x.rect(cx - 2, y, 5, 1, '#241410').rect(cx - 1, y, 2, 1, '#ffb23c'); } }
  });
  const eye = { c: '#a35c3c', d: '#6d3a27', k: '#241a1c', l: '#c07c54', o: '#ff9a34', y: '#ffe08a' };
  return {
    clay: clay(40, 40), clayDark: p(16, 16, (x) => x.fill('#7c412b').speckle('#6b3725', 0.15).speckle('#8c4c32', 0.1)),
    brick: brick(32, 24),
    gilt: gilt(40, 40, 5, false), giltCrack: gilt(40, 40, 8, true), goldBrick: goldBrick(32, 24, false), goldBrickCrack: goldBrick(32, 24, true),
    horn: p(8, 24, (x) => { x.bands('#efe2c0', '#d8c49a', '#b59a72'); for (let y = 3; y < 24; y += 4) x.rect(0, y, 8, 1, '#8c7454'); }),
    hoof: p(12, 8, (x) => x.fill('#2e2426').rect(0, 0, 12, 1, '#5a4642').rect(5, 2, 2, 6, '#17131a').speckle('#43343a', 0.15)),
    brow: pic(eye, [
      'llllllllllllllllllll', 'cccccccccccccccccccc', 'ccddddccccccccddddcc', 'cddddddccccccddddddc', 'ckkkkkkkddccddkkkkkk', 'ckkoyykkkddddkkyyokk', 'ckkoooookccccdooookk', 'ccddkkkdcccccdkkkddc',
      'cccdddcccllccccddccc', 'cccccccccllccccccccc', 'ccccccccclcccccccccc', 'ccccccccccccccccccc.',
    ]),
    snout: pic(eye, ['llllllllllllll', 'cccccccccccccc', 'cckkkcccckkkcc', 'ckkkkkccckkkkk', 'ckkkkdccccdkkk', 'ccdddccccccddc', 'cccccccccccccc', 'dddddddddddddd']),
    fire: p(16, 16, (x) => { x.bands('#c2431e', '#f07a26', '#ffb23c', '#ffe08a'); for (let i = 0; i < 16;
      i += 3) x.rect(i, (i * 5) % 9, 2, 5, '#ffd873').rect(i + 1, (i * 7) % 11 + 3, 1, 3, '#fff4c8'); }),
    ash: p(16, 16, (x) => x.fill('#2a2022').speckle('#4a3a38', 0.2).speckle('#171214', 0.2)),
    // The calf: clay that never saw the fire, still grey-brown and damp.
    wet: p(24, 24, (x) => { x.fill('#8d7564').speckle('#7f6858', 0.12).speckle('#9c8472', 0.08).rect(0, 0, 24, 2, '#ab9482').rect(0, 20, 24, 4, '#6e594d');
      for (const [sx, sy] of [[4, 4], [15, 10], [8, 15]] as const) x.rows(sx, sy, { k: '#4a3a34', l: '#b39c88' }, ['kl....', '.kl...', '..kkl.', '...kl.', '...k..']); }),
    calfFace: pic({ c: '#8d7564', l: '#ab9482', d: '#6e594d', k: '#1f1718', w: '#f4ecd8', o: '#e8904a' }, [
      'llllllllllllllll', 'cccccccccccccccc', 'cddddccccccddddc', 'ddkkkkccccccccdd', 'dkwwkkkccckkkkcd', 'ckwkkkkccckwwkkc', 'ckkkkkkccckwkkkc', 'cckkkocccckkkocc', 'cccccccccccccccc',
        'cccccclllccccccc', 'cccccccccccccccc', 'cccccccccccccccc',
    ]),
    calfNose: pic({ c: '#a58c7a', k: '#3a2a28', d: '#8d7564' }, ['cccccccc', 'ckkcckkc', 'ckkcckkc', 'cccccccc', 'cddddddc']),
  };
}
