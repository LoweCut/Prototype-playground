/** Abbot Cinderpaw's pixels: soot fur with ash tips, a scorched vermilion cassock, verdigris bronze, and a tired face. */
import type { Atlas, Patch, Pixels } from '../kit';

export type CinderArt = ReturnType<typeof paintCinder>;

export function paintCinder(atlas: Atlas) {
  const p = (w: number, h: number, draw: (p: Pixels) => void): Patch => atlas.patch(w, h, draw);
  const pic = (key: Record<string, string>, rows: string[]) => p(rows[0]!.length, rows.length, (x) => x.rows(0, 0, key, rows));
  /** Black fur in short strokes, ash on the tips. */
  const fur = (w: number, h: number, base: string, tip: string, share = 0.07) => p(w, h, (x) => {
    x.fill(base).speckle('#231e24', 0.08).speckle('#332d32', 0.06);
    for (let i = 0; i < w * h * share * 0.4; i++) { const cx = (i * 7 + ((i * i) % 11)) % w, cy = (i * 5 + ((i * 3) % 7)) % h; x.rect(cx, cy, 2, 3, tip).rect(cx, cy + 3, 2, 1, '#1b171c'); }
    x.rect(0, h - 2, w, 2, '#1d181e');
  });
  const scorch = (x: Pixels, w: number, h: number, edge: number) => {
    for (let i = 0; i < w; i++) { const d = edge + ((i * 13) % 5 > 2 ? 1 : 0) + ((i * 7) % 11 > 8 ? 1 : 0);
      x.rect(i, h - d, 1, d, '#2a1a18').dot(i, h - d - 1, '#6b2a1c').dot(i, h - d - 2, (i % 3 ? '#8c3320' : '#d07a3a')); }
  };
  /** Patchwork monk's cloth: gold stitched squares, burnt along the bottom. */
  const cloth = (w: number, h: number, burn: number, holes: number) => p(w, h, (x) => {
    x.fill('#a63d27').speckle('#b5472c', 0.18).speckle('#8a3020', 0.14);
    for (let gx = 0; gx < w; gx += 8) x.rect(gx, 0, 1, h, '#c08a3c').rect(gx + 1, 0, 1, h, '#7a2a1c');
    for (let gy = 2; gy < h; gy += 9) x.rect(0, gy, w, 1, '#c08a3c').rect(0, gy + 1, w, 1, '#7a2a1c');
    for (let i = 0; i < holes; i++) { const hx = (i * 17 + 5) % (w - 4), hy = (i * 11 + 4) % (h - 6);
      x.rect(hx, hy, 3, 2, '#2a1a18').rect(hx + 1, hy - 1, 2, 4, '#2a1a18').dot(hx + 3, hy, '#d07a3a').dot(hx, hy + 2, '#6b2a1c'); }
    if (burn) scorch(x, w, h, burn);
  });
  return {
    fur: fur(32, 32, '#2c262c', '#514a4e'),
    furDark: fur(16, 16, '#201b21', '#4f484a', 0.08),
    furAsh: fur(24, 24, '#423b40', '#8f8880', 0.16),
    belly: p(24, 24, (x) => { x.fill('#3d3538').speckle('#2f2a2e', 0.1).speckle('#4a4244', 0.08); for (let y = 3; y < 24; y += 5) for (let i = 2; i < 22;
      i += 3) x.rect(i + (y % 3), y, 1, 2, '#6f6765'); x.rect(11, 0, 2, 24, '#2a2429'); }),
    muzzle: p(12, 10, (x) => x.fill('#a3836a').speckle('#8c6e5a', 0.12).speckle('#b59479', 0.08).rect(5, 0, 2, 10, '#665046').rect(0, 8, 12, 2, '#4d3c36')),
    // Small eyes, set slightly wrong: the right one lower, both half shut.
    face: pic({ f: '#2c262c', a: '#423b40', d: '#17131a', b: '#8f8880', w: '#efe6c8', y: '#f0ab3c', k: '#0e0b10', g: '#6a5e5c' }, [
      'ffffffffffffffffffffffff', 'fffafffffffffffffffaffff', 'ffaffffffffffffffffffaff', 'fbbbbbbffffffffffffffaff', 'fbbbbbbbbffffffbbbbbbfff', 'fffdddddbbffffbbbbbbbbff',
      'fdddddddddfffffdddddddbf', 'fdwwyyddddffffdddddddddf', 'fdwwykkkddffffdwwyydddff', 'fdwyykkkddffffdwykkkddff', 'ffddddddfffffffddkkkddff', 'ffggggggffffffffdddddfff',
      'ffffgggfffffffffgggggfff', 'fffffffffffffffffffffaff', 'ffaffffffffffffffffffaff', 'ffffffffffffffffffffffff',
    ]),
    nose: pic({ k: '#141016', h: '#5a5058', d: '#261f26' }, ['.hhkk.', 'hhkkkk', 'kkkkkk', 'kdkkdk', '.kkkk.']),
    teeth: pic({ w: '#d8cfb4', y: '#b7a57e', k: '#2a1416' }, ['wykkkkkkyw', 'wkkkkkkkkw', 'kkkkkkkkkk']),
    claw: p(4, 8, (x) => x.fill('#d9cfb2').rect(0, 0, 1, 8, '#efe8d0').rect(3, 0, 1, 8, '#a2987c').rect(0, 0, 4, 2, '#8d826c')),
    pad: p(8, 8, (x) => x.fill('#4d3c36').speckle('#3a2c2a', 0.3).rect(2, 2, 4, 3, '#665046')),
    cassock: cloth(40, 40, 2, 3),
    cassockHem: cloth(24, 24, 4, 1),
    cassockTorn: cloth(40, 40, 6, 9),
    hemTorn: p(24, 24, (x) => {
      x.fill('#8c3320').speckle('#a63d27', 0.3).speckle('#4a221c', 0.2).rect(0, 0, 24, 1, '#c08a3c'); x.rect(8, 0, 1, 24, '#c08a3c');
      for (let i = 0; i < 24; i++) { const d = 3 + ((i * 7) % 13) % 9; x.rect(i, 24 - d - 2, 1, 2, '#2a1a18').clear(i, 24 - d, 1, d); }
      for (const [hx, hy] of [[3, 5], [14, 9], [19, 3]] as const) x.clear(hx, hy, 3, 2).rect(hx - 1, hy + 2, 5, 1, '#2a1a18');
    }),
    sash: p(24, 6, (x) => x.fill('#c08a3c').rect(0, 0, 24, 1, '#e0b25a').rect(0, 5, 24, 1, '#7a5426').rows(1, 1, { d: '#7a5426' }, ['d..d..d..d..d..d..d..d', '.dd.dd.dd.dd.dd.dd.dd.',
      '..d..d..d..d..d..d..d.'])),
    bead: p(8, 8, (x) => x.fill('#8a5230').rect(0, 0, 8, 2, '#b4764a').rect(0, 6, 8, 2, '#5c321f').rect(1, 1, 2, 2, '#e0a86c').rect(5, 4, 2, 2, '#6c3e24')),
    rope: p(4, 16, (x) => { x.fill('#b49a6a'); for (let y = 0; y < 16; y += 4) x.rect(0, y, 2, 2, '#8a7248').rect(2, y + 2, 2, 2, '#8a7248').rect(0, y + 3, 4, 1, '#d2bb8a'); }),
    bronze: p(64, 32, (x) => {
      x.bands('#8a6a34', '#a8813c', '#8a6a34', '#6e5430').speckle('#5f8a72', 0.06).speckle('#c8a052', 0.07);
      for (const y of [3, 4, 22, 23]) x.rect(0, y, 64, 1, y % 2 ? '#56401f' : '#d0aa5c');
      for (let i = 0; i < 64; i += 4) x.rect(i, 8, 2, 2, '#d0aa5c').rect(i, 10, 2, 1, '#56401f');
      for (let i = 2; i < 64; i += 8) x.rows(i, 13, { d: '#56401f', l: '#d0aa5c' }, ['.ll.', 'ldd.', '.ld.', 'll..', '.dd.', 'd..d', '.dd.']);
      for (let i = 5; i < 64; i += 13) x.rect(i, 24, 1, 6 + (i % 3), '#5f8a72').rect(i + 1, 25, 1, 3, '#76a58a');
      x.rect(0, 30, 64, 2, '#56401f');
    }),
    bronzeCrack: pic({ k: '#1d1410', l: '#e2c070' }, ['.kl.....', '..kl....', '...kkl..', '....kl..', '...kl...', '..kl....', '.kk.....', 'kl.kk...', '.....kl.', '......kl']),
    inside: p(8, 8, (x) => x.fill('#2a1d14').speckle('#453020', 0.3)),
  };
}
