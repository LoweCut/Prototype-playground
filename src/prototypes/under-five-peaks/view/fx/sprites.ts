/** Hand-pixelled bits: digits, petals, flames. 15-16 texels a tile, the same size the screen shows. */
import { Atlas, type Patch } from '../kit';

const DIGITS: Record<string, string[]> = {
  '0': ['.####.', '##..##', '##..##', '##..##', '##..##', '##..##', '##..##', '.####.'],
  '1': ['..##..', '.###..', '..##..', '..##..', '..##..', '..##..', '..##..', '.####.'],
  '2': ['.####.', '##..##', '....##', '...##.', '..##..', '.##...', '##....', '######'],
  '3': ['.####.', '##..##', '....##', '..###.', '....##', '....##', '##..##', '.####.'],
  '4': ['...##.', '..###.', '.####.', '##.##.', '######', '...##.', '...##.', '...##.'],
  '5': ['######', '##....', '#####.', '....##', '....##', '....##', '##..##', '.####.'],
  '6': ['.####.', '##..##', '##....', '#####.', '##..##', '##..##', '##..##', '.####.'],
  '7': ['######', '....##', '...##.', '...##.', '..##..', '..##..', '..##..', '..##..'],
  '8': ['.####.', '##..##', '##..##', '.####.', '##..##', '##..##', '##..##', '.####.'],
  '9': ['.####.', '##..##', '##..##', '.#####', '....##', '....##', '##..##', '.####.'],
  '+': ['......', '..##..', '..##..', '######', '######', '..##..', '..##..', '......'],
};
export interface Sprites { digits: Record<string, Patch>; petal: Patch; web: Patch; needle: Patch; flame: Patch[]; pit: Patch; glyphs: Patch[]; note: Patch; mote: Patch; peach: Patch }

export function paintSprites(atlas: Atlas): Sprites {
  const digits: Record<string, Patch> = {};
  for (const [ch, rows] of Object.entries(DIGITS)) digits[ch] = atlas.patch(8, 11, (p) => {
    for (const [ox, oy] of [[0, 0], [1, 0], [2, 0], [0, 1], [2, 1], [0, 2], [1, 2], [2, 2], [0, 3], [1, 3], [2, 3]] as const) p.rows(ox, oy, { '#': '#221a20' }, rows);
    p.rows(1, 1, { '#': '#ffffff' }, rows.slice(0, 5)); p.rows(1, 6, { '#': '#d9ccc0' }, rows.slice(5));
  });
  const art = (key: Record<string, string>, ...rows: string[]): Patch => atlas.patch(rows[0]!.length, rows.length, (p) => p.rows(0, 0, key, rows));
  const pink = { a: '#fbd3cc', b: '#f0a0a8', c: '#c85a74', d: '#7d3350' };
  const hot = { w: '#fff4cc', y: '#ffd070', o: '#ff8a3c', r: '#c8402a', d: '#5a2420' };
  const mark = { '#': '#ffffff' };
  return {
    digits,
    petal: art(pink, '....bb......', '..bbaabb....', '.baaaaaabb..', 'cbaaaaabbbbc', 'ccbbbbbbccdd', '.ccccccccd..', '...dddcc....'),
    web: art({ w: '#fbf6fb', s: '#cfc4d4', d: '#7a6a88' }, '.....w.....w', '.w...s....w.', '..w.www..s..', '...wwwwws...', '..wwwwwwww..', 'wswwwwwwwwsw', '..wwwwwwwd..', '...swwwwd...', '..s..ssd.s..', '.w...s....s.', 'w....w.....w'),
    needle: art({ w: '#fff8e4', g: '#e2bc62', d: '#7a5a34', r: '#b5382e' }, '.gg...............', 'g..gggggwwwwww....', 'g..rggggggwwwwwwww', '.gg.dddddddddd....'),
    flame: [
      art(hot, '.....o....', '....oo....', '...ooo..o.', '.o.oyo.oo.', '.oooyyooo.', 'ooyyyyyoo.', 'ooywwyyoor', 'royywwyyor', '.rowwwyor.', '..roooor..'),
      art(hot, '...o......', '...oo.....', 'o..ooo....', 'oo.oyoo...', '.oooyyo.o.', '.oyyyyyooo', 'ooyywwyyoo', 'royywwwyor', '.rowwwyor.', '..roooor..'),
      art(hot, '......o...', '.o...oo...', '.oo.ooo...', '..oooyo..o', '.ooyyyooo.', '.ooyyyyyoo', 'ooyyywwyor', 'royywwwyor', '.rowwyyor.', '..roooor..')],
    pit: art({ a: '#b87848', b: '#8a5230', c: '#54301f', l: '#dca070' }, '..aaaa..', '.alabab.', 'alaabcab', 'aabaabcb', 'abcabacb', 'aacbabbc', '.bacbcc.', '..cccc..'),
    /** Seal-like marks for the binding ring: invented, not writing. */
    glyphs: [art(mark, '#####', '..#..', '#####', '#.#.#', '#.#.#'), art(mark, '#...#', '#####', '..#..', '#####', '..#..'), art(mark, '..#..', '#####', '#...#', '#.#.#', '###.#'), art(mark, '#.#.#', '#.#.#', '#####', '..#..', '###.#')],
    note: art({ '#': '#ffffff', b: '#c8c8c8' }, '.####', '.#..#', '.#..#', '##.##', '#b.#b'),
    mote: art({ w: '#ffffff', a: '#e0b050', b: '#a06a30' }, '..a..', '.awa.', 'awwwa', '.awb.', '..b..'),
    peach: art({ a: '#f7c9a4', b: '#e8907c', c: '#b85a58', g: '#7d9a55', d: '#4d6038' }, '....gg...', '.ggddg...', '.bbdbbb..', 'baabbbbb.', 'baabbbcbb', 'babbbbcbb', 'bbbbbccbc', '.bbbccbc.', '..bccc...', '...cc....'),
  };
}

/** Item pictures from `view/icons.ts`, copied into one texture as they are first needed. */
export class IconAtlas {
  readonly atlas = new Atlas(512, 3);
  private readonly have = new Map<string, Patch | null>();
  private live = true;
  constructor(private readonly iconOf: (id: string) => string) {}
  /** null while it loads, or if there's no picture. */
  get(id: string): Patch | null {
    const known = this.have.get(id); if (known !== undefined) return known;
    this.have.set(id, null);
    let url = ''; try { url = this.iconOf(id); } catch { return null; }
    if (!url) return null;
    const image = new Image();
    image.onload = () => { if (!this.live) return; try { this.have.set(id, this.atlas.patch(32, 32, (p) => { p.ctx.imageSmoothingEnabled = false; p.ctx.drawImage(image, p.x, p.y, 32, 32); })); } catch { /* full: the plain voxel stands in */ } };
    image.src = url; return null;
  }
  dispose(): void { this.live = false; this.atlas.dispose(); }
}
