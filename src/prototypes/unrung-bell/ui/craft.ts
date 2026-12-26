/** The stuff the interface is made of, painted small with the game's own colours and scaled up hard-edged like the picture. */

const EDGE = '#0e0b11', LAC = '#1c1720', LIT = '#2d2533', GRAIN = '#453a50', PALE = '#f1e8d6';
const BRASS = '#c29a56', BRASS_HI = '#ecd08e', BRASS_LO = '#75582f';
const BRONZE = '#96805a', BRONZE_HI = '#c9b283', BRONZE_LO = '#5a4c3a', PATINA = '#6c8a78', PATINA_HI = '#9fc4ac';
const GILT = '#ffe0a0', RED = '#a82a16', RED_HI = '#d4492b', RED_LO = '#6e1a10';
const PAPER = '#efe7d4', PAPER_LO = '#cbbd9f', ROPE = '#b9a67f', ROPE_LO = '#7c6a4c';

/** A tiny pixel surface: hard pixels only, no anti-aliasing anywhere. */
class Pix {
  private readonly p: (string | undefined)[];
  constructor(readonly w: number, readonly h: number) { this.p = new Array(w * h); }
  get(x: number, y: number): string | undefined { return x < 0 || y < 0 || x >= this.w || y >= this.h ? undefined : this.p[y * this.w + x]; }
  dot(x: number, y: number, c?: string): this {
    if (x >= 0 && y >= 0 && x < this.w && y < this.h) this.p[y * this.w + x] = c;
    return this;
  }
  rect(x: number, y: number, w: number, h: number, c?: string): this {
    for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) this.dot(i, j, c);
    return this;
  }
  /** String rows; characters missing from the palette leave the pixel alone. */
  rows(rows: string[], pal: Record<string, string>, x = 0, y = 0): this {
    rows.forEach((row, j) => [...row].forEach((ch, i) => { if (pal[ch]) this.dot(x + i, y + j, pal[ch]); }));
    return this;
  }
  /** A one-pixel dark rim round whatever has been painted, so it reads on snow. */
  rim(c = EDGE): this {
    const add: [number, number][] = [];
    for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w; x++) {
      if (!this.get(x, y) && [this.get(x - 1, y), this.get(x + 1, y), this.get(x, y - 1), this.get(x, y + 1)].some((n) => n && n !== c)) add.push([x, y]);
    }
    for (const [x, y] of add) this.dot(x, y, c);
    return this;
  }
  url(): string {
    const canvas = document.createElement('canvas');
    canvas.width = this.w;
    canvas.height = this.h;
    const g = canvas.getContext('2d')!;
    this.p.forEach((c, i) => { if (c) { g.fillStyle = c; g.fillRect(i % this.w, (i / this.w) | 0, 1, 1); } });
    return `url(${canvas.toDataURL()})`;
  }
}

/** A square plate with stepped corners: outline, then one ring per colour (top, sides, bottom). */
function plate(size: number, cut: number, fill: string, rings: [string, string, string][]): Pix {
  const t = new Pix(size, size);
  const inside = (x: number, y: number, d: number): boolean => {
    const a = Math.min(x, size - 1 - x) - d, b = Math.min(y, size - 1 - y) - d;
    return a >= 0 && b >= 0 && a + b >= cut - d;
  };
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    if (!inside(x, y, 0)) continue;
    let d = 0;
    while (d < rings.length && inside(x, y, d + 1)) d++;
    const ring = rings[d];
    t.dot(x, y, ring ? ring[!inside(x, y - 1, d) ? 0 : !inside(x, y + 1, d) ? 2 : 1] : fill);
  }
  return t;
}

/** The lacquer board: flat in the middle (it stretches), brass at the corners. */
function board(): Pix {
  const t = plate(24, 1, LAC, [[EDGE, EDGE, EDGE], [GRAIN, LIT, EDGE]]);
  const corner = [
    'ooooooo.',
    'oHHHHHBo',
    'oHBBBBbo',
    'oHBHdooo',
    'oHBddo..',
    'oHBo....',
    'oBbo....',
    '.oo.....',
  ];
  corner.forEach((row, y) => [...row].forEach((ch, x) => {
    if (ch === '.') return;
    for (const [fx, fy] of [[0, 0], [1, 0], [0, 1], [1, 1]] as const) {
      // Light stays overhead: the lower fittings are a step darker.
      const pal: Record<string, string> = fy ? { o: EDGE, H: BRASS, B: BRONZE, b: BRASS_LO, d: EDGE } : { o: EDGE, H: BRASS_HI, B: BRASS, b: BRASS_LO, d: BRASS_LO };
      t.dot(fx ? 23 - x : x, fy ? 23 - y : y, pal[ch]);
    }
  }));
  return t;
}

function tag(): Pix {
  const t = plate(16, 2, LAC, [[EDGE, EDGE, EDGE], [BRONZE_LO, LIT, EDGE]]);
  for (const x of [2, 12]) for (const y of [2, 12]) t.rows(['hb', 'bd'], { h: BRASS_HI, b: BRASS, d: BRASS_LO }, x, y);
  return t;
}
const red = (down: boolean): Pix => plate(16, 2, down ? '#8c2112' : RED, [
  [EDGE, EDGE, EDGE],
  down ? [BRASS_LO, BRASS_LO, BRASS] : [BRASS_HI, BRASS, BRASS_LO],
  [EDGE, RED_LO, RED_LO],
  down ? [RED_LO, '#8c2112', '#8c2112'] : [RED_HI, RED, RED_LO],
]);
const slip = (): Pix => plate(16, 2, LIT, [[EDGE, EDGE, EDGE], [BRONZE, BRONZE_LO, BRONZE_LO], [EDGE, LIT, GRAIN]]);

/** Talisman paper: the torn edge repeats every eight pixels, so borders should `round` sideways. */
function talisman(): Pix {
  const t = new Pix(24, 24);
  const tear = [0, 1, 2, 1, 2, 3, 1, 1];
  for (let x = 0; x < 24; x++) {
    const bottom = 22 - tear[x % 8]!;
    for (let y = 0; y <= bottom; y++) t.dot(x, y, x === 0 || x === 23 || y === 0 ? BRONZE_LO : x === 22 || y === bottom ? PAPER_LO : PAPER);
    t.dot(x, bottom + 1, BRONZE_LO);
  }
  return t;
}

const stamp = (): Pix => new Pix(12, 12).rows([
  '.rrrrrrrrrr.',
  'rrrrrppRrrrr',
  'rrrrpRRprrrr',
  'rrrppppppRrr',
  'rrpppppppprr',
  'rrpRRRRRRprr',
  'rrpppppppprr',
  'rrpppppppprr',
  'rppppppppppr',
  'rrrrrpprrrrr',
  'rrrrrrrrrrrR',
  '.rrrrrrrrRr.',
], { r: RED, R: RED_HI, p: PAPER });

/** Iron ferrule on the staff; the flat side faces the binding. */
function ferrule(right: boolean): Pix {
  const rows = [
    '..oooooo',
    '.ohhhoho',
    'ohhmmomo',
    'ommmmomo',
    'ommmmomo',
    'ommmmomo',
    'omddmomo',
    '.odddodo',
    '..oooooo',
  ];
  return new Pix(8, 9).rows(right ? rows.map((r) => [...r].reverse().join('')) : rows, { o: EDGE, h: '#aab0bc', m: '#6d727f', d: '#41454f' });
}
/** Bronze end of the boss beam, gone green where the rain sits. */
function beamEnd(right: boolean): Pix {
  const rows = [
    '...ooooooooo',
    '..ohhhhhohho',
    '.ohbbbbbobbo',
    'ohbbGgbbobbo',
    'obbGggbbobbo',
    'obbbgbbbobpo',
    'obbbbbbbobpo',
    'obdbbbpgobpo',
    '.opddpppoppo',
    '..opppddoddo',
    '...ooooooooo',
  ];
  return new Pix(12, 11).rows(right ? rows.map((r) => [...r].reverse().join('')) : rows, { o: EDGE, h: BRONZE_HI, b: BRONZE, d: BRONZE_LO, p: PATINA, g: PATINA_HI, G: GILT });
}

/** Cord wound on the diagonal; period 8 across. */
function binding(): Pix {
  const t = new Pix(8, 5);
  for (let y = 0; y < 5; y++) for (let x = 0; x < 8; x++) {
    const k = (x + y) % 4;
    t.dot(x, y, k === 3 ? RED_LO : y === 0 ? '#e4664a' : y === 4 ? RED : k === 0 ? RED_HI : '#bd351d');
  }
  return t;
}
const jade = (): Pix => new Pix(6, 2).rows(['jjhhjd', 'jdjjdd'], { h: '#c4e6d2', j: '#7fae95', d: '#4d7a66' });
/** Two plies twisted; period 4 down. */
const rope = (): Pix => {
  const t = new Pix(6, 12);
  for (let y = 0; y < 12; y += 4) t.rows(['ohrrdo', 'orrddo', 'orddho', 'odhhro'], { o: EDGE, h: '#d8c8a0', r: ROPE, d: ROPE_LO }, 0, y);
  return t;
};

/** One forearm bead: an octahedron, lit or dead. */
function bead(on: boolean): Pix {
  return new Pix(7, 7).rows([
    '...o...',
    '..oao..',
    '.oaabo.',
    'oaabbco',
    '.obbco.',
    '..oco..',
    '...o...',
  ], on ? { o: '#10323d', a: '#e2fbff', b: '#7fe9ff', c: '#35a6c4' } : { o: '#8b8094', a: '#5e5668', b: '#46404c', c: '#332d3a' });
}

/** Little chime bell. Struck: solid gilt. Waiting: dark, with a bronze outline. */
function smallBell(on: boolean): Pix {
  return new Pix(11, 13).rows([
    '....ooo....',
    '....o.o....',
    '...ooooo...',
    '..ohaaado..',
    '..ohaaado..',
    '..oddddao..',
    '..ohaaado..',
    '..ohaaado..',
    '.ohaaaaado.',
    '.ohaaaaado.',
    'ohhaaaaaddo',
    'ooooooooooo',
    '....oko....',
  ], on ? { o: '#6d4c14', h: '#fff6d8', a: GILT, d: '#d3a648', k: GILT } : { o: BRONZE, h: GRAIN, a: LIT, d: LAC, k: BRONZE });
}

/** The acolyte's lantern: black caps, ribbed barrel, tassel. */
function lantern(on: boolean): Pix {
  return new Pix(11, 15).rows([
    '....www....',
    '...w...w...',
    '..kkkkkkk..',
    '..KKKKKKK..',
    '.eppPPPppe.',
    'errrrrrrrre',
    'epPPfffPppe',
    'epPfffffPpe',
    'errrrffrrre',
    'eppPPPPPppe',
    '.errrrrrre.',
    '..KKKKKKK..',
    '..kkkkkkk..',
    '.....t.....',
    '....ttt....',
  ], on
    ? { w: BRONZE, k: LAC, K: '#4a3440', e: '#7a4a28', p: '#f0b868', P: '#ffd98e', f: '#fff7dc', r: '#c98a52', t: '#d4492b' }
    : { w: BRONZE, k: LAC, K: '#4a3440', e: '#948a9e', p: '#3a3442', P: '#453e4e', f: '#453e4e', r: '#655c70', t: '#8a4a6a' });
}

/** A studded drumhead: rim, rope-tension notches, brass studs, calm skin. */
function drum(kind: 'up' | 'down' | 'gilt'): Pix {
  const t = new Pix(40, 40), down = kind === 'down', gilt = kind === 'gilt';
  for (let y = 0; y < 40; y++) for (let x = 0; x < 40; x++) {
    const dx = x - 19.5, dy = y - 19.5, r = Math.hypot(dx, dy), top = -dy / (r || 1);
    if (r > 20) continue;
    let c: string;
    if (r > 19) c = EDGE;
    else if (r > 15) c = gilt ? (top > 0.5 ? '#fff2c8' : top > -0.4 ? GILT : '#c3973f') : top > 0.55 ? GRAIN : top > -0.5 ? LIT : '#17121b';
    else if (r > 14) c = EDGE;
    // A whole bronze hoop inside, so the button keeps its outline over black water.
    else if (r > 13) c = down ? BRASS_HI : gilt ? BRASS : top < -0.3 ? BRASS : BRONZE;
    else c = down ? '#100d13' : gilt ? '#33241f' : LAC;
    // Pressed: the shadow falls inward from the top.
    if (down && r <= 13 && r > 11 && top > 0.3) c = EDGE;
    t.dot(x, y, c);
  }
  for (let i = 0; i < 12; i++) {
    const a = ((i + 0.5) / 12) * Math.PI * 2;
    const x = Math.round(19.5 + Math.sin(a) * 17 - 0.5), y = Math.round(19.5 - Math.cos(a) * 17 - 0.5);
    t.rows(gilt ? ['ab', 'bc'] : down ? ['bc', 'cc'] : ['ab', 'bc'], gilt ? { a: '#fffbe8', b: BRASS, c: BRASS_LO } : { a: BRASS_HI, b: BRASS, c: BRASS_LO }, x, y);
  }
  return t;
}

const BELL_CY = 36;
/** Half width of the great bell at each row from its crown (0) to its lip (50), after the Bell-Eater's casting. */
const PROFILE: [number, number][] = [[0, 6], [1, 11], [3, 15], [6, 18], [10, 19], [24, 20], [33, 21], [39, 23], [44, 26], [47, 28], [50, 27]];
const halfWidth = (row: number): number => {
  const i = PROFILE.findIndex(([y]) => y >= row);
  const [y1, w1] = PROFILE[i]!, [y0, w0] = PROFILE[i - 1] ?? PROFILE[i]!;
  return Math.round(y1 === y0 ? w1 : w0 + ((w1 - w0) * (row - y0)) / (y1 - y0));
};

/** The mountain's bell: whole and dumb, split, or ringing. 72×84. */
function greatBell(state: 'whole' | 'split' | 'ring'): Pix {
  const t = new Pix(72, 84), body = new Pix(72, 84);
  const ring = state === 'ring', split = state === 'split';
  // Darkest to lightest, then the verdigris that creeps up from the lip.
  const ramp = ring ? ['#8a6222', '#b98c34', '#e0b552', GILT, '#fff6d6'] : ['#3b3227', BRONZE_LO, '#786547', BRONZE, BRONZE_HI];
  const green = ['#35463e', '#4d6458', PATINA, '#84a894', PATINA_HI];
  const top = 17;
  // Light from the upper left, in hard steps with one dithered row between.
  const shade = (nx: number, x: number, y: number): number => {
    const v = nx < -0.86 ? 2 : nx < -0.66 ? 3 : nx < -0.42 ? 4 : nx < -0.1 ? 3 : nx < 0.42 ? 2 : nx < 0.75 ? 1 : nx < 0.9 ? 0 : 1;
    const next = nx + 0.09, w = next < -0.86 ? 2 : next < -0.66 ? 3 : next < -0.42 ? 4 : next < -0.1 ? 3 : next < 0.42 ? 2 : next < 0.75 ? 1 : next < 0.9 ? 0 : 1;
    return (x + y) % 2 ? v : w;
  };
  for (let row = 0; row <= 50; row++) {
    const w = halfWidth(row), y = top + row;
    for (let x = BELL_CY - w; x < BELL_CY + w; x++) {
      const nx = (x + 0.5 - BELL_CY) / w;
      let s = shade(nx, x, y);
      // Cast bands: a lit ridge with its shadow under it.
      if (row === 8 || row === 34 || row === 45) s = Math.min(4, s + 2);
      if (row === 9 || row === 35 || row === 46) s = Math.max(0, s - 2);
      if (row >= 48) s = Math.max(0, s - (row === 50 ? 2 : 1));
      const weather = !ring && row > 37 + ((x * 7) % 11) && (x * 5 + y * 3) % 4 !== 0;
      body.dot(x, y, (weather ? green : ramp)[s]!);
    }
  }
  const stud = (x: number, y: number): void => { body.rows(['hb', 'bd'], { h: ramp[4]!, b: ramp[3]!, d: ramp[0]! }, x, y); };
  // Four rows of bosses above the waist, as on a temple bell.
  for (const y of [top + 12, top + 16]) for (const x of [22, 26, 30, 40, 44, 48]) stud(x, y);
  for (const x of [19, 34, 36, 51]) for (let y = top + 10; y < top + 33; y++) body.dot(x, y, ramp[x < 36 ? 1 : 0]);
  // The striking seat: a round boss low on the face.
  body.rows(['..hhhh..', '.hbbbbd.', 'hbbddbbd', 'hbdhhdbd', 'hbdhbdbd', 'hbbddbbd', '.dbbbbd.', '..dddd..'], { h: ramp[4]!, b: ramp[2]!, d: ramp[0]! }, 32, top + 36);
  // Rope round the shoulder, and a talisman tucked under it.
  for (let row = 20; row < 24; row++) {
    const w = halfWidth(row) + 1;
    for (let x = BELL_CY - w; x < BELL_CY + w; x++) body.dot(x, top + row, row === 20 ? '#d8c8a0' : row === 23 || (x + row) % 3 === 0 ? ROPE_LO : ROPE);
  }
  const slipAt = (x: number, y: number, h: number): void => {
    body.rect(x, y, 6, h, PAPER).rect(x + 5, y, 1, h, PAPER_LO).rect(x + 1, y + 2, 3, 3, RED).dot(x + 2, y + 3, PAPER);
    for (let j = y + 7; j < y + h - 3; j += 2) body.rect(x + 1, j, 3, 1, RED_LO);
    body.dot(x, y + h - 1, undefined).dot(x + 2, y + h - 1, PAPER_LO).rect(x - 1, y, 1, h - 1, EDGE);
  };
  slipAt(24, top + 24, 15);
  slipAt(43, top + 24, 12);
  body.rim();

  // Crown loop and rope.
  t.rows([
    '...oooooooo...',
    '..ohhhbbbbbo..',
    '.ohhooooooddo.',
    '.ohbo....obdo.',
    '.ohbo....obdo.',
    'oohboooooobdoo',
    'obbbbbbbbbbbdo',
  ], { o: EDGE, h: ramp[4]!, b: ramp[3]!, d: ramp[1]! }, 29, 10);
  for (let y = 0; y < 12; y += 1) t.rows([['ohrrdo', 'orrddo', 'orddho', 'odhhro'][y % 4]!], { o: EDGE, h: '#d8c8a0', r: ROPE, d: ROPE_LO }, 33, y);
  t.rect(32, 8, 8, 1, EDGE).rect(32, 9, 8, 2, ROPE).rect(32, 11, 8, 1, ROPE_LO);

  // The clapper, seen below the lip.
  t.rect(BELL_CY - 19, top + 51, 38, 2, '#140d14').rect(BELL_CY - 12, top + 53, 24, 1, '#140d14');
  t.rows(['.hbbd.', 'hbbbbd', 'bbbbbd', '.bddd.'], { h: ramp[4]!, b: ramp[2]!, d: ramp[0]! }, split ? 40 : ring ? 41 : 33, split ? 74 : 71);

  if (split) {
    // A crack from the lip to the crown: the halves sag apart, lit from inside.
    const path = [37, 36, 34, 35, 37, 39, 38, 36, 33, 32, 34, 36, 37, 35, 34, 33, 35, 38, 40, 39];
    const cut = (row: number): number => { const f = row / 2.7, i = Math.floor(f); return Math.round(path[i]! + ((path[i + 1] ?? path[i]!) - path[i]!) * (f - i)); };
    for (let y = 0; y < 84; y++) {
      const row = y - top, gap = row < 1 || row > 50 ? 0 : 1 + Math.floor(row / 9);
      const at = cut(Math.max(0, Math.min(50, row)));
      for (let x = 0; x < 72; x++) {
        const c = body.get(x, y);
        if (!c) continue;
        const left = x < at;
        if (row >= 1 && row <= 50 && x >= at - (gap >> 1) && x < at + ((gap + 1) >> 1)) continue;
        t.dot(x + (left ? -(gap >> 2) - 1 : (gap >> 2) + 1), y + (left ? 0 : 2), c);
      }
      if (row >= 1 && row <= 50) {
        // The right half hangs two rows low, so the fire runs on to wherever its edge now starts.
        const up = Math.max(0, row - 2), under = cut(up) + ((2 + Math.floor(up / 9)) >> 1) + ((1 + Math.floor(up / 9)) >> 2) + 1;
        const l = at - (gap >> 1) - (gap >> 2) - 1, r = Math.max(at + ((gap + 1) >> 1) + (gap >> 2) + 1, under);
        for (let x = l; x < r; x++) t.dot(x, y, x === l || x === r - 1 ? '#ff7a2f' : row > 20 && (x * 7 + y * 13) % 23 === 0 ? '#ffcf8a' : '#140d14');
      }
    }
    // A shard on the floor.
    t.rows(['...ooo....', '..ohbbo...', '.ohbbbboo.', 'ohbppbbbdo', 'oooooooooo'], { o: EDGE, h: ramp[4]!, b: ramp[2]!, d: ramp[1]!, p: PATINA }, 8, 77);
    return t;
  }
  // Ringing, it swings: rows shear a little further the lower they hang.
  for (let y = 0; y < 84; y++) for (let x = 0; x < 72; x++) {
    const c = body.get(x, y);
    if (c) t.dot(x + (ring ? Math.floor((y - top + 6) / 14) - 1 : 0), y, c);
  }
  if (ring) {
    // Sound leaving it: two stepped arcs a side, dark-backed so they show on any ground.
    const waves = new Pix(72, 84);
    for (let y = 22; y < 74; y++) for (let x = 0; x < 72; x++) {
      const dx = x + 0.5 - BELL_CY, dy = y - 44, r = Math.hypot(dx, dy), steep = Math.abs(dy) / Math.abs(dx);
      if (t.get(x, y)) continue;
      if (Math.abs(r - 31.5) < 0.8 && steep < 0.55) waves.dot(x, y, '#fff6d6');
      else if (Math.abs(r - 35) < 0.8 && steep < 0.3) waves.dot(x, y, GILT);
    }
    waves.rim('#6d4c14');
    for (let y = 0; y < 84; y++) for (let x = 0; x < 72; x++) if (waves.get(x, y) && !t.get(x, y)) t.dot(x, y, waves.get(x, y));
    for (const [x, y] of [[13, 16], [57, 11], [62, 76], [9, 70]] as const) t.rows(['.g.', 'gwg', '.g.'], { g: GILT, w: '#fffbe8' }, x, y);
  }
  return t;
}

/** Four pale corners and a vermilion heart, all dark-rimmed: shows on snow and on black water. */
const lock = (): Pix => new Pix(11, 11).rows([
  'ooooo.ooooo',
  'owwwo.owwwo',
  'owooo.ooowo',
  'owo.....owo',
  'ooo.ooo.ooo',
  '....oro....',
  'ooo.ooo.ooo',
  'owo.....owo',
  'owooo.ooowo',
  'owwwo.owwwo',
  'ooooo.ooooo',
], { o: EDGE, w: PALE, r: '#ff5a3c' });

const TILES: Record<string, () => Pix> = {
  board, tag, red: () => red(false), 'red-down': () => red(true), slip, paper: talisman, stamp,
  'staff-l': () => ferrule(false), 'staff-r': () => ferrule(true), 'beam-l': () => beamEnd(false), 'beam-r': () => beamEnd(true),
  binding, jade, rope, 'bead-on': () => bead(true), 'bead-off': () => bead(false),
  'bell-on': () => smallBell(true), 'bell-off': () => smallBell(false), 'lantern-on': () => lantern(true), 'lantern-off': () => lantern(false),
  drum: () => drum('up'), 'drum-down': () => drum('down'), 'drum-gilt': () => drum('gilt'),
  'bell-big': () => greatBell('whole'), 'bell-split': () => greatBell('split'), 'bell-ring': () => greatBell('ring'), lock,
};

/** Paints the tiles and hangs them on `root` as custom properties. Call once; undone by `signal`. */
export function craft(root: HTMLElement, signal: AbortSignal): void {
  if (signal.aborted) return;
  for (const [name, paint] of Object.entries(TILES)) root.style.setProperty(`--ubc-${name}`, paint().url());
  signal.addEventListener('abort', () => { for (const name in TILES) root.style.removeProperty(`--ubc-${name}`); }, { once: true });
}
