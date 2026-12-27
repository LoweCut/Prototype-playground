/** The Dune Magistrate's painted patches and parts. Joints are made by the class; this only draws onto them. */
import type { Atlas, Build } from '../kit';

export type MArt = ReturnType<typeof paintMagistrate>;
const SAND = '#c9a56a', SAND_D = '#9a7a48', PALE = '#e3cf9f', CRIMSON = '#8e2f29', CRIM_D = '#631f21', CRIM_L = '#a94234', GILT = '#d9a441', INK = '#1d1920';
export const TONES = { SAND, SAND_D, PALE, CRIMSON, CRIM_D, CRIM_L, GILT, INK };

export function paintMagistrate(A: Atlas) {
  return {
    fur: A.patch(12, 12, (p) => p.fill(SAND).rect(0, 10, 12, 2, SAND_D).rect(11, 0, 1, 12, SAND_D).rows(2, 2, { d: SAND_D }, ['d...', '....', '..d.', '....', 'd...d'])),
    // Heavy lids, round gold spectacles, a small mouth that has said no many times.
    face: A.patch(20, 18, (p) => p.fill('#d8b87c').rect(0, 0, 20, 2, SAND_D).rect(4, 9, 12, 9, '#f0e2b8').rows(1, 4, { g: GILT, w: '#dfe6dc', k: INK, d: SAND_D }, [
      '.dddd........dddd.', '..gggg......gggg..', '.gwwwwg....gwwwwg.', '.gwkkwggggggwkkwg.', '.gwkkwg....gwkwwg.', '..gggg......gggg..']).rows(7, 13, { n: '#a8605a', k: INK }, ['.nnnn.',
        '..nn..', '..k...', 'kkkkkk']).rect(9, 16, 2, 2, '#f4ecd8')),
    side: A.patch(16, 18, (p) => p.fill(SAND).rect(0, 0, 16, 3, SAND_D).rect(0, 12, 8, 6, PALE).rows(2, 5, { k: INK, g: GILT, w: '#dfe6dc' }, ['.ggg.', 'gwkwg', 'gwkwg', '.ggg.']).rect(7, 7, 9,
      1, INK)),
    ear: A.patch(12, 32, (p) => p.fill(SAND).rect(0, 0, 12, 5, '#5e4a3a').rect(2, 8, 8, 22, '#c2807a').rect(5, 10, 2, 20, '#a8605a').rect(3, 6, 6, 2, '#c2807a').rect(0, 0, 1, 32, SAND_D).rect(11,
      0, 1, 32, SAND_D)),
    earBack: A.patch(8, 16, (p) => p.fill(SAND).rect(0, 0, 8, 3, '#5e4a3a').rect(3, 3, 1, 13, SAND_D)),
    robe: A.patch(24, 24, (p) => {
      p.fill(CRIMSON).rect(0, 0, 24, 2, CRIM_D).rect(2, 2, 2, 18, CRIM_L).rect(15, 2, 2, 18, CRIM_L).rect(8, 4, 1, 16, CRIM_D).rect(20, 3, 1, 17, CRIM_D);
      // Waves and a hem band: the only embroidery he could requisition.
      p.rect(0, 18, 24, 1, GILT).rect(0, 19, 24, 5, '#2f3a58'); for (let x = 0; x < 24; x += 6) p.rows(x, 20, { a: '#3f7d6e', c: '#cfc0a0' }, ['.cc...', 'caac..', 'a..a.a', '...aa.']);
    }),
    chest: A.patch(24, 28, (p) => {
      p.fill(CRIMSON).rect(0, 26, 24, 2, CRIM_D).rect(1, 0, 2, 28, CRIM_L).rows(4, 0, { w: '#e6dcc0', d: CRIM_D }, ['wwd..........dww', '.wwd........dww.', '..wwd......dww..', '...wwd....dww...',
        '....wwd..dww....', '.....wwddww.....', '......wwww......']);
      p.rect(6, 10, 12, 12, GILT).rect(7, 11, 10, 10, '#2f3a58').rows(7, 11, { g: GILT, w: '#cfc0a0', v: '#3f7d6e', r: '#b5382e' }, ['.......rr.', '......rr..', '....wwww..', '...wwwgw..',
        'g..www....', 'gwwwww....', '.g.ww.....', '...g.g....', 'vv.g.g.vvv', 'vvvvvvvvvv']);
    }),
    sleeve: A.patch(14, 18, (p) => p.fill(CRIMSON).rect(0, 0, 1, 18, CRIM_L).rect(8, 0, 1, 14, CRIM_D).rect(0, 14, 14, 1, GILT).rect(0, 15, 14, 3, INK)),
    stone: A.patch(16, 12, (p) => p.fill('#a9a08e').rect(0, 0, 16, 2, '#c8c0ac').rect(0, 5, 16, 1, '#86796a').rect(0, 9, 16, 3, '#86796a').speckle('#776a5c', 0.08).rows(3, 2, { d: '#6e6052' },
      ['d........', '.d.......', '.d...d...', 'd....d...', '......dd.'])),
    stoneEnd: A.patch(12, 12, (p) => p.fill('#c8c0ac').rect(1, 1, 10, 10, '#86796a').rect(2, 2, 8, 8, '#a9a08e').rows(3, 3, { k: '#7c2d28' }, ['kkkkkk', 'k....k', 'k.kk.k', 'k.kk.k', 'k....k',
      'kkkkkk'])),
    gauze: A.patch(16, 8, (p) => { p.fill('#232029'); for (let y = 0; y < 8; y++) for (let x = (y & 1); x < 16; x += 2) p.dot(x, y, '#38333f'); p.rect(0, 7, 16, 1, '#121016'); }),
  };
}

/** A hanging panel of robe: wider at the foot, cut in two tails. */
export function panel(b: Build, A: MArt, w: number, h: number, flare: number, t = 0.14): void {
  b.box({ from: 'top', size: [w * flare, h, t], taper: [1 / flare, 1], patch: A.robe });
}
/** One upright ear, root at the origin. `s`: which side. */
export function ear(b: Build, A: MArt, s: number): void {
  b.box({ from: 'base', size: [0.34, 0.5, 0.2], taper: [1.9, 1], patch: A.fur });
  b.box({ from: 'base', at: [0, 0.48, 0], size: [0.66, 1.0, 0.18], taper: [0.92, 1], patch: A.earBack, faces: { front: A.ear } });
  b.box({ from: 'base', at: [0, 1.47, 0], size: [0.6, 0.55, 0.16], taper: [0.28, 1], lean: [s * 0.06, 0], patch: A.earBack, faces: { front: A.ear } });
}
/** The gavel-staff: grip at the origin, stone head up at +2.4, iron foot down at -2.4. */
export function staff(b: Build, A: MArt): void {
  b.box({ at: [0, 0, 0], size: [0.18, 4.7, 0.18], color: '#5e4030' }).box({ at: [0, -0.35, 0], size: [0.24, 0.9, 0.24], color: '#2f3a58' }).box({ at: [0, -2.4, 0], size: [0.28, 0.3, 0.28],
    color: GILT });
  const y = 2.4;
  b.box({ at: [0, y, 0], size: [0.82, 0.82, 1.3], patch: A.stone }).box({ at: [0, y, 0.77], size: [0.96, 0.96, 0.26], patch: A.stone, faces: { front: A.stoneEnd } }).box({ at: [0, y, -0.77],
    size: [0.96, 0.96, 0.26], patch: A.stone, faces: { back: A.stoneEnd } });
  b.box({ at: [0, y, 0], size: [0.9, 0.9, 0.18], color: GILT }).box({ at: [0, y + 0.55, 0], size: [0.3, 0.24, 0.3], taper: 0.5, color: GILT });
  // A red cord and its knot, tied under the head.
  b.box({ at: [0, y - 0.55, 0], size: [0.3, 0.22, 0.3], color: '#b5382e' }).box({ from: 'top', at: [0.05, y - 0.6, -0.16], rot: [0.4, 0, 0.1], size: [0.14, 0.75, 0.08], taper: 1.8,
    color: '#b5382e' });
}
