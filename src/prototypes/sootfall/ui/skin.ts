/**
 * The stuff the interface is made of: tin, cloth, matchbox card, wax, brass. Each is a few pixels
 * drawn once into a canvas and handed to the stylesheet as a custom property, either a nine-slice
 * for `border-image` or a whole picture. One drawn pixel shows as two or three on screen, as in the game.
 */
import { PAL } from '../models/kit';
import { useStyles } from '../../../lib/styles';
import { mix } from '../models/ground';
import fontUrl from './jersey-20.woff2?url';

type Draw = (box: (x: number, y: number, w: number, h: number, colour: number) => void, clear: (x: number, y: number, w: number, h: number) => void) => void;

const css = (hex: number) => `#${hex.toString(16).padStart(6, '0')}`;
/** Fixed noise, so every visit gets the same scuffs. */
const speck = (x: number, y: number) => {
  const n = Math.sin(x * 12.9898 + y * 78.233) * 43758.5453;
  return n - Math.floor(n);
};

function draw(w: number, h: number, paint: Draw): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const c = canvas.getContext('2d');
  if (c) paint((x, y, bw, bh, colour) => { c.fillStyle = css(colour); c.fillRect(x, y, bw, bh); }, (x, y, bw, bh) => c.clearRect(x, y, bw, bh));
  return canvas;
}

const N = 32; // nine-slice tiles are this big, with 8 for each corner
const INK = 0x140d17;

interface Plate {
  /** Body, lit edge, shaded edge. */ body: number; light: number; dark: number;
  /** How many pixels are nibbled from each corner. */ notch?: number;
  scuff?: number; extra?: Draw;
}

/** A dark outline with cut corners, bevelled, scuffed, then whatever is drawn on top. */
const plate = ({ body, light, dark, notch = 2, scuff = 0.08, extra }: Plate): HTMLCanvasElement => draw(N, N, (box, clear) => {
  box(0, 0, N, N, INK);
  box(1, 1, N - 2, N - 2, body);
  for (let y = 2; y < N - 2; y++) for (let x = 2; x < N - 2; x++) {
    const r = speck(x, y);
    if (r < scuff) box(x, y, 1, 1, mix(body, dark, 0.35));
    else if (r > 1 - scuff * 0.6) box(x, y, 1, 1, mix(body, light, 0.3));
  }
  box(1, 1, N - 2, 1, light); box(1, 1, 1, N - 2, light);
  box(1, N - 3, N - 2, 2, dark); box(N - 2, 1, 1, N - 2, dark);
  extra?.(box, clear);
  // Step the corners: outline follows the bite.
  for (let k = 0; k < notch; k++) for (const [cx, cy] of [[0, 0], [1, 0], [0, 1], [1, 1]] as const) {
    const w = notch - k, y = cy ? N - 1 - k : k;
    clear(cx ? N - w : 0, y, w, 1);
    box(cx ? N - w - 1 : w, y, 1, 1, INK);
  }
});

/** Running stitches just inside the edge. */
const stitched = (colour: number, inset = 3): Draw => (box) => {
  for (let i = 5; i < N - 5; i += 4) {
    box(i, inset, 2, 1, colour); box(i, N - 2 - inset, 2, 1, colour);
    box(inset, i, 1, 2, colour); box(N - 1 - inset, i, 1, 2, colour);
  }
};
const weave = (thread: number): Draw => (box) => {
  for (let y = 3; y < N - 3; y++) for (let x = 3; x < N - 3; x++) if ((x + y * 2) % 4 === 0) box(x, y, 1, 1, thread);
};
const studs = (light: number, dark: number, at = 3): Draw => (box) => {
  for (const x of [at, N - at - 2]) for (const y of [at, N - at - 2]) { box(x, y, 2, 2, dark); box(x, y, 1, 1, light); }
};
const all = (...layers: Draw[]): Draw => (box, clear) => layers.forEach((l) => l(box, clear));
const CLOTH = 0x33243a;
const CARD = 0xeaddba;

function skins(): Record<string, HTMLCanvasElement> {
  const frame = (metal: number, light: number, dark: number, inner: number): Draw => (box) => {
    // a metal rim round a sunken middle
    box(5, 5, N - 10, N - 10, dark);
    box(6, 6, N - 12, N - 12, inner);
    for (let y = 6; y < N - 6; y++) for (let x = 6; x < N - 6; x++) if ((x + y * 2) % 4 === 0) box(x, y, 1, 1, mix(inner, metal, 0.09));
    box(2, 2, N - 4, 1, mix(metal, light, 0.5));
    studs(light, dark, 2)(box, () => {});
  };
  const wood = (tone: number): Plate => ({
    body: tone, light: mix(tone, PAL.straw, 0.45), dark: mix(tone, INK, 0.5), scuff: 0.03,
    extra: (box) => {
      for (const [y, from, to] of [[8, 4, 19], [13, 11, 28], [19, 3, 15], [23, 16, 27]] as const) box(from, y, to - from, 1, mix(tone, INK, 0.22));
      for (const x of [3, N - 4]) { box(x, N / 2 - 1, 1, 2, PAL.brass); }
    },
  });
  const well = (rim: number, light: number, inner: number): Plate => ({
    body: rim, light, dark: mix(rim, INK, 0.45), scuff: 0,
    extra: (box) => { box(3, 3, N - 6, N - 6, INK); box(4, 5, N - 8, N - 9, inner); box(4, 4, N - 8, 1, mix(inner, INK, 0.4)); },
  });
  return {
    tin: plate({ body: PAL.tin, light: 0xd5d8d4, dark: 0x5d6266, notch: 3, extra: frame(PAL.tin, 0xe6e8e2, 0x4c5056, CLOTH) }),
    shelf: plate({ body: PAL.woodDark, light: PAL.wood, dark: 0x24161a, extra: wood(0x4b3230).extra }),
    cloth: plate({ body: CLOTH, light: 0x4d3a54, dark: 0x1f1525, scuff: 0, extra: all(weave(0x3c2c43), stitched(0xb59a7e)) }),
    ember: plate({ body: 0x47281f, light: 0x7a4326, dark: 0x27151a, scuff: 0, extra: all(weave(0x532f22), stitched(PAL.ember)) }),
    card: plate({
      body: CARD, light: 0xfbf1d4, dark: 0xbda678, notch: 1, scuff: 0.05,
      extra: (box) => {
        const red = 0x9c3d12;
        box(4, 4, N - 8, 1, red); box(4, N - 6, N - 8, 1, red); box(4, 4, 1, N - 9, red); box(N - 5, 4, 1, N - 9, red);
        // printer's corners
        for (const x of [3, N - 6]) for (const y of [3, N - 7]) { box(x, y, 3, 3, CARD); box(x + 1, y + 1, 1, 1, red); }
      },
    }),
    // buttons
    wood: plate(wood(PAL.wood)),
    brass: plate({ body: 0xe08a34, light: PAL.flame, dark: 0x8a4a1c, scuff: 0.05, extra: studs(0xfff0c0, 0x8a4a1c) }),
    stub: plate({ body: 0xf3e8c8, light: 0xfffaea, dark: 0xb79c6c, notch: 1, scuff: 0.04 }),
    wax: plate({ body: 0x9c3d12, light: 0xcf6a35, dark: 0x5e2008, notch: 3, scuff: 0.05 }),
    // places to keep things
    slot: plate(well(PAL.brass, PAL.flame, 0x2d2032)),
    hole: plate(well(0x55445c, 0x6d5a74, 0x241a29)),
    common: plate(well(PAL.tin, 0xd5d8d4, 0x3a2b40)),
    rare: plate({ ...well(0x3f9bb5, 0x9fe0ea, 0x263a4c), extra: all(well(0x3f9bb5, 0x9fe0ea, 0x263a4c).extra!, (box) => { for (const x of [4, N - 7]) for (const y of [4, N - 7]) box(x, y, 3, 3, 0x9fe0ea); }) }),
    unique: plate({ ...well(0xe08a14, PAL.flame, 0x4f2c22), notch: 3, extra: all(well(0xe08a14, PAL.flame, 0x4f2c22).extra!, (box) => {
      for (const x of [3, N - 8]) for (const y of [3, N - 8]) { box(x, y, 5, 5, 0xe08a14); box(x + 1, y + 1, 3, 3, PAL.flame); box(x + 2, y + 2, 1, 1, 0x8a4a1c); }
    }) }),
    tag: plate({ body: CARD, light: 0xfbf1d4, dark: 0xbda678, notch: 1, scuff: 0 }),
    cap: disc(34, 0x46334d, 0x6d5476, 0x2a1d30, PAL.brass),
    capHot: disc(34, 0x8a4427, 0xc9702f, 0x57261a, PAL.flame),
    capDown: disc(34, 0xb35a2a, 0xffb45c, 0x6a2f1c, 0xfff0c0),
    knob: disc(26, 0xd8c9a6, 0xfbf1d4, 0x9a8259, 0xf3e8c8, true),
    ring: hoop(48),
    jar: jar(),
    candle: candle(),
    needle: needle(),
    aim: aim(),
  };
}

/** A crimped bottle cap; `holes` makes it a coat button. */
function disc(size: number, body: number, light: number, dark: number, rim: number, holes = false): HTMLCanvasElement {
  return draw(size, size, (box) => {
    const mid = size / 2;
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
      const dx = x + 0.5 - mid, dy = y + 0.5 - mid, a = Math.atan2(dy, dx);
      const d = Math.hypot(dx, dy) + (holes ? 0 : (Math.sin(a * 16) > 0.1 ? 0 : 1.1));
      if (d > mid) continue;
      const lit = (-dx - dy) / mid;
      let colour = d > mid - 1.3 ? INK : d > mid - 3.4 ? mix(rim, INK, lit > 0 ? 0 : 0.35) : d > mid - 4.6 ? (lit > 0 ? dark : light) : body;
      if (d < mid - 5 && lit > 0.75) colour = mix(body, light, 0.5);
      box(x, y, 1, 1, colour);
    }
    if (holes) for (const x of [mid - 4, mid + 2]) for (const y of [mid - 4, mid + 2]) box(x, y, 2, 2, 0x4c3a2c);
  });
}

/** The thread hoop the thumb stick sits in. */
function hoop(size: number): HTMLCanvasElement {
  return draw(size, size, (box) => {
    const mid = size / 2;
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
      const dx = x + 0.5 - mid, dy = y + 0.5 - mid, d = Math.hypot(dx, dy);
      if (d > mid || d < mid - 3) continue;
      const stitch = Math.sin(Math.atan2(dy, dx) * 14) > -0.35;
      box(x, y, 1, 1, d > mid - 1 || !stitch ? INK : CARD);
    }
  });
}

/** Health: a jam jar with a brass lid. The middle is left open for what's inside. */
function jar(): HTMLCanvasElement {
  return draw(31, 46, (box, clear) => {
    box(4, 0, 23, 7, INK); box(5, 1, 21, 5, PAL.brass); box(5, 1, 21, 1, PAL.flame); box(5, 5, 21, 1, PAL.brassDark);
    for (let x = 7; x < 25; x += 3) box(x, 2, 1, 3, PAL.brassDark);
    box(5, 7, 21, 1, INK);
    const glass = 0x9fc0c4;
    box(2, 9, 27, 36, INK); box(0, 12, 31, 30, INK); box(4, 7, 23, 39, INK);
    box(1, 12, 29, 30, glass); box(3, 9, 25, 36, glass); box(5, 8, 21, 37, glass);
    box(1, 38, 29, 4, 0x64888f); box(3, 42, 25, 3, 0x64888f);
    clear(3, 12, 25, 29); clear(5, 10, 21, 33);
    // light down one side
    box(4, 12, 1, 7, 0xe8f6f2); box(26, 34, 1, 5, 0xc4dcda);
  });
}

/** Glow: a brass tube with a cap of melted wax. */
function candle(): HTMLCanvasElement {
  return draw(11, 38, (box, clear) => {
    box(0, 3, 11, 35, INK); box(1, 4, 9, 33, PAL.brass); box(1, 4, 1, 33, PAL.flame);
    box(2, 5, 7, 29, INK); clear(3, 6, 5, 27);
    box(0, 33, 11, 5, INK); box(1, 34, 9, 3, PAL.brassDark); box(1, 34, 9, 1, PAL.brass);
    box(1, 1, 9, 5, INK); box(2, 2, 7, 3, PAL.wax); box(8, 5, 1, 3, PAL.wax); box(5, 0, 1, 2, INK);
  });
}

function needle(): HTMLCanvasElement {
  return draw(16, 16, (box) => {
    for (let i = 0; i < 13; i++) { const w = i < 3 ? 2 : 4; box(i, i, w, w > 2 ? 3 : 2, INK); }
    for (let i = 1; i < 13; i++) box(i, i, i < 3 ? 1 : 2, 1, i < 6 ? 0xffffff : 0xc9d0d2);
    box(11, 11, 2, 2, PAL.coal);
  });
}
/** White inside a heavy dark edge: one or the other stands out on every floor, light or dark. */
function aim(): HTMLCanvasElement {
  return draw(23, 23, (box) => {
    const mark: [number, number][] = [];
    for (let y = 0; y < 23; y++) for (let x = 0; x < 23; x++) {
      const dx = Math.abs(x - 11), dy = Math.abs(y - 11), d = Math.hypot(dx, dy);
      const ring = d > 6.4 && d < 8.4 && Math.min(dx, dy) > 2;
      const arm = Math.min(dx, dy) < 1.5 && Math.max(dx, dy) >= 5 && Math.max(dx, dy) <= 10;
      if (ring || arm || d < 1.5) mark.push([x, y]);
    }
    for (const [x, y] of mark) box(x - 1, y - 1, 3, 3, INK);
    for (const [x, y] of mark) box(x, y, 1, 1, 0xffffff);
  });
}

/** Cursors can't be scaled by the browser, so those are drawn up beforehand. */
function enlarge(source: HTMLCanvasElement, by: number): HTMLCanvasElement {
  const big = document.createElement('canvas');
  big.width = source.width * by;
  big.height = source.height * by;
  const c = big.getContext('2d');
  if (c) {
    c.imageSmoothingEnabled = false;
    c.drawImage(source, 0, 0, big.width, big.height);
  }
  return big;
}

/** Set `--skin-*` on the game's root and load its lettering, until `signal` aborts. */
export function dress(root: HTMLElement, signal: AbortSignal): void {
  for (const [name, canvas] of Object.entries(skins())) {
    const cursor = name === 'needle' || name === 'aim';
    root.style.setProperty(`--skin-${name}`, `url(${(cursor ? enlarge(canvas, 2) : canvas).toDataURL()})`);
  }
  // The face is small for its size, so it's scaled to sit where the system font did. It has one weight.
  useStyles(`@font-face { font-family: Sootfall; src: url(${fontUrl}) format('woff2'); size-adjust: 118%; font-weight: 100 900; font-display: swap; }`, signal);
}
