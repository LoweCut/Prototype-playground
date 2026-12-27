/** The stuff the interface is made of: obsidian, gold and ink, drawn as vectors so it stays sharp at any pixel density. */

const INK = '#07050a', OBS = '#130e19', OBS_LIT = '#261d30';
const GOLD = '#d9a441', GOLD_HI = '#ffe6a0', GOLD_LO = '#85591f', BRONZE = '#9a6e38';
const CRIMSON = '#8a1024', CRIMSON_HI = '#c4283c', CRIMSON_LO = '#4f0917', TEAL = '#0d3f42';

/** One SVG user unit is one CSS px, so border-image slices read the same as widths. */
const svg = (w: number, h: number, body: string, extra = ''): string =>
  `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' width='${w}' height='${h}' viewBox='0 0 ${w} ${h}'${extra}>${body}</svg>`)}")`;
const path = (d: string, fill: string, stroke = 'none', width = 1, extra = ''): string =>
  `<path d='${d}' fill='${fill}' stroke='${stroke}' stroke-width='${width}' ${extra}/>`;
/** A square with its corners cut, inset from the tile's edge. */
const cut = (size: number, i: number, c: number): string => {
  const a = i, b = size - i;
  return `M${a + c} ${a}H${b - c}L${b} ${a + c}V${b - c}L${b - c} ${b}H${a + c}L${a} ${b - c}V${a + c}Z`;
};
/** Draws `body` in the top-left corner and mirrors it into the other three. */
const corners = (size: number, body: string): string =>
  `${body}<g transform='translate(${size} 0) scale(-1 1)'>${body}</g><g transform='translate(0 ${size}) scale(1 -1)'>${body}</g><g transform='translate(${size} ${size}) scale(-1 -1)'>${body}</g>`;

/** The main panel: black stone, gold double rule, a square key turned into each corner. */
const board = (): string => svg(48, 48,
  path(cut(48, 0.5, 8), OBS, INK) +
  path(cut(48, 2.5, 7), 'none', GOLD, 1.4) +
  path(cut(48, 5.5, 5.5), 'none', GOLD_LO, 0.8) +
  corners(48, path('M1 10L10 1L7 8Z', GOLD_HI) + path('M7.5 15V7.5H15M7.5 12H12V10', 'none', GOLD, 1.2)));

/** Small plates and buttons. */
const plate = (fill: string, rim: string, inner: string, mark = GOLD_HI): string => svg(30, 30,
  path(cut(30, 0.5, 7), fill, INK) +
  path(cut(30, 1.8, 6.4), 'none', rim, 1.4) +
  path(cut(30, 4.2, 5), 'none', inner, 0.7) +
  corners(30, path('M1 8.5L8.5 1L6 6Z', mark)));

/** A dry brush stroke of ink: torn ends, a thread of gold inside. */
const brush = (): string => svg(96, 40,
  path('M3 11L19 7L11 5.5L30 3L50 4.5L72 2.5L84 5.5L95 4L87 10L96 12.5L89 17L94 21.5L85 24L96 29L83 31L91 36L68 35.5L50 38L28 35.5L7 38L16 32L2 30.5L11 25L1 20L10 17L0 13Z', INK, 'none', 1, `fill-opacity='.93'`) +
  path('M24 7.5L50 7L72 7.5', 'none', GOLD, 1) + path('M24 32.5L50 33L72 32.5', 'none', GOLD, 1) +
  path('M14 9L4 8M15 31L5 34M82 9L92 8M81 32L93 33', 'none', INK, 1.2));

/** A parchment scroll between two lacquered rods. */
const scroll = (): string => {
  const rod = (y: number): string =>
    path(`M5 ${y}H67V${y + 9}H5Z`, CRIMSON, INK) + path(`M5 ${y + 2.5}H67`, 'none', CRIMSON_HI, 1.4) +
    path(`M5 ${y - 1}H9V${y + 10}H5ZM63 ${y - 1}H67V${y + 10}H63Z`, GOLD, INK, 0.8) +
    path(`M5 ${y + 1}L0 ${y + 4.5}L5 ${y + 8}ZM67 ${y + 1}L72 ${y + 4.5}L67 ${y + 8}Z`, GOLD_HI, INK, 0.8);
  return svg(72, 72,
    path('M8 8H64L63 20L65 33L63.5 48L64.5 64H8L7 50L8.5 37L7 22Z', '#ecd7a6', INK) +
    path('M10 10H13L11.5 22L12.5 36L11 50L12 62H10ZM62 10H59L60.5 24L59.5 38L61 52L60 62H62Z', '#c99a58', 'none', 1, `fill-opacity='.55'`) +
    path('M16 14H56M16 58H56', 'none', GOLD_LO, 0.8) +
    rod(2) + rod(61));
};

/** A bronze key pattern that repeats sideways. */
const meander = (): string => svg(14, 10, path('M0 9.3H14M2 9.3V.7H12V7H6V3.8H9', 'none', GOLD_LO, 1.3));

/** The sigil on hints and buttons that stand for a word said to you. */
const seal = (): string => svg(24, 24,
  path('M12 0L24 12L12 24L0 12Z', OBS, INK) + path('M12 2L22 12L12 22L2 12Z', 'none', GOLD, 1.4) +
  path('M12 6L18 12L12 18L6 12Z', CRIMSON, GOLD_HI, 1) + path('M12 8.5L14 12L12 15.5L10 12Z', GOLD_HI));

/** A blade of gold capping each end of a health bar. */
const cap = (right: boolean): string => svg(16, 22,
  `<g${right ? ` transform='translate(16 0) scale(-1 1)'` : ''}>` +
  path('M15 0L9 5L1 11L9 17L15 22V16L12 11L15 6Z', GOLD, INK) + path('M14 2L9 6.5L3 11H9L12 8Z', GOLD_HI) +
  path('M9 8L12 11L9 14L6 11Z', CRIMSON_HI, INK, 0.8) + '</g>');
/** The boss bar's ends: a spread of spikes round a dark gem. */
const crest = (right: boolean): string => svg(30, 28,
  `<g${right ? ` transform='translate(30 0) scale(-1 1)'` : ''}>` +
  path('M30 6L18 7L4 0L11 10L0 14L11 18L4 28L18 21L30 22L23 14Z', GOLD, INK) +
  path('M29 7L18 8.5L7 3L13 11L3 14H15L23 11Z', GOLD_HI) +
  path('M18 8L24 14L18 20L12 14Z', CRIMSON, INK) + path('M18 10.5L21 14H15Z', '#ff7a8a') + '</g>');

/** A qi crystal: lit, or an empty socket. */
const gem = (on: boolean): string => svg(14, 18, on
  ? path('M7 .5L13 5.5V12.5L7 17.5L1 12.5V5.5Z', '#35b8da', INK) + path('M7 2L11.5 6L7 8.5L2.5 6Z', '#e6fdff') +
    path('M2.5 6L7 8.5V16L2.5 12Z', '#7fe9ff') + path('M11.5 6V12L7 16V8.5Z', '#1b7ba3')
  : path('M7 .5L13 5.5V12.5L7 17.5L1 12.5V5.5Z', INK) + path('M7 2.5L11.5 6.2V11.8L7 15.5L2.5 11.8V6.2Z', 'none', '#7a6a88', 1.2));

/** A little chime bell. Struck: gold. Waiting: dark with a bronze edge. */
const chime = (on: boolean): string => svg(22, 26,
  path('M8.5 4.5Q11 -1 13.5 4.5', 'none', on ? GOLD_HI : BRONZE, 1.6) +
  path('M11 4C5.5 4 5.5 10 5 14C4.6 18 3 20 1 22H21C19 20 17.4 18 17 14C16.5 10 16.5 4 11 4Z', on ? GOLD : OBS, on ? INK : BRONZE, 1.3) +
  (on ? path('M11 5.5C7.5 6 7.4 11 6.8 15C6.4 18 5.4 19.5 4.5 20.5H9C10 15 9 9 11 5.5Z', GOLD_HI) + path('M14 7C16 11 15 17 19 21H14.5C15 16 14.5 10 14 7Z', GOLD_LO) : path('M6 16H16', 'none', BRONZE, 1)) +
  path('M11 22.5L13.5 24.5L11 26L8.5 24.5Z', on ? GOLD_HI : BRONZE));

/** An ember: a cut stone, burning or cold. */
const ember = (on: boolean): string => svg(22, 30,
  (on ? path('M11 0C13 5 19 8 18 15C20 14 20 11 20 10C23 16 21 24 15 24H7C1 24 -1 16 4 10C4 13 5 14 6 14C5 8 10 6 11 0Z', '#ff6a1f', INK) +
    path('M11 6C13 10 16 12 15 18H7C6 13 10 11 11 6Z', '#ffc14a') : '') +
  path('M11 13L19 20L11 29L3 20Z', on ? CRIMSON_HI : OBS_LIT, INK) +
  path('M11 15L16 20H6Z', on ? '#ffd9a0' : '#6b5a78') + path('M6 20L11 27V20Z', on ? '#ff6a4a' : '#43354f') +
  path('M11 13L19 20L11 29L3 20Z', 'none', on ? GOLD_HI : BRONZE, 1.1));

/** Obsidian medallions with gold rims; the parry wears spikes so it's found without looking. */
const medal = (kind: 'up' | 'down' | 'gilt'): string => {
  const down = kind === 'down', gilt = kind === 'gilt';
  const ring = (r: number, fill: string, stroke: string, w: number): string => `<circle cx='40' cy='40' r='${r}' fill='${fill}' stroke='${stroke}' stroke-width='${w}'/>`;
  const spikes = Array.from({ length: gilt ? 8 : 4 }, (_, i) =>
    path('M40 1L45 10H35Z', GOLD_HI, INK, 0.8, `transform='rotate(${i * (gilt ? 45 : 90) + (gilt ? 0 : 45)} 40 40)'`)).join('');
  return svg(80, 80,
    ring(38.5, down ? CRIMSON_LO : OBS, INK, 2) +
    ring(36, 'none', gilt ? GOLD_HI : GOLD, gilt ? 4.5 : 2.6) +
    ring(31.5, down ? CRIMSON : gilt ? CRIMSON_LO : 'none', gilt ? GOLD_LO : BRONZE, 1) +
    path('M14 30A28 28 0 0 1 50 14', 'none', down ? INK : '#6d5a80', 2, `stroke-linecap='round'`) +
    spikes);
};

/** Four gold blades closing on a crimson heart. */
const lock = (): string => svg(24, 24,
  corners(24, path('M1 1H11L6 4.5L4.5 6L1 11Z', GOLD_HI, INK, 1.2)) +
  path('M12 8L16 12L12 16L8 12Z', '#ff3b4a', INK, 1.2));

/** The torn right-hand edge of the title screen's ink, and the top of it on upright screens. */
const washEdge = (): string => svg(200, 1000,
  // One slanted pull of a wide brush, stretched to the height of the screen: a dry edge, then loose bristles.
  path('M0 0H176L168 90L172 96L150 260L155 268L139 392L128 470L134 480L112 640L117 650L98 770L86 860L91 868L70 1000H0Z', '#08050c', 'none', 1, `fill-opacity='.94'`) +
  path('M186 0L179 70L164 250L158 262L170 130L182 0ZM166 236L150 372L144 420L147 350L161 230ZM146 430L128 590L119 640L126 560L141 428ZM194 40L184 180L180 200L186 110ZM132 600L112 742L106 760L112 700L127 598ZM108 770L88 930L80 990L86 900L103 768ZM152 470L142 560L139 566L146 500Z', '#08050c', 'none', 1, `fill-opacity='.94'`) +
  path('M170 0L144 250L104 640L64 1000', 'none', '#b8862f', 1.5, `stroke-opacity='.55'`), ` preserveAspectRatio='none'`);
const washTop = (): string => svg(600, 60, path('M0 60V34L50 22L72 30L138 8L160 24L228 18L270 34L322 4L352 26L420 20L468 36L524 10L548 28L600 34V60Z', '#08050c', 'none', 1, `fill-opacity='.94'`), ` preserveAspectRatio='none'`);

/** The underworld's bell: whole and dumb, split, or ringing. */
const BODY = 'M72 34C50 34 45 50 43 76C41 104 38 120 24 136L20 146H124L120 136C106 120 103 104 101 76C99 50 94 34 72 34Z';
function greatBell(state: 'whole' | 'split' | 'ring'): string {
  const ring = state === 'ring';
  const mid = ring ? '#f0bd4c' : BRONZE, lit = ring ? '#fff4c8' : '#e2b364', dark = ring ? '#a86f1c' : '#4a2c16';
  const body =
    path(BODY, mid, INK, 2) +
    // Shadow is a shape with a hard edge, not a blend.
    path('M84 36C96 44 99 56 101 76C103 104 106 120 120 136L124 146H92C100 124 82 112 90 78C94 60 90 46 84 36Z', dark) +
    path('M62 38C50 46 50 62 49 82C47 108 44 122 33 138C46 126 53 112 55 90C57 68 54 50 62 38Z', lit) +
    path('M46 62H98L99 70H45Z', GOLD, INK, 1.2) +
    path('M38 112H106L111 126H33Z', OBS, INK, 1.2) +
    path('M38 123H45V115H55V121H50V118H52M55 123H62V115H72V121H67V118H69M72 123H79V115H89V121H84V118H86M89 123H96V115H106V121H101V118H103', 'none', GOLD_HI, 1.4) +
    path('M20 138H124V147H20Z', GOLD, INK, 1.6) + path('M24 140H70', 'none', GOLD_HI, 1.6) +
    path('M72 80L84 94L72 108L60 94Z', OBS, GOLD_HI, 2) + path('M72 87L78 94L72 101L66 94Z', ring ? '#fffbe8' : CRIMSON_HI);
  const yoke =
    path('M22 16L12 8L14 18L4 22L14 26L12 36L22 28H122L132 36L130 26L140 22L130 18L132 8L122 16Z', OBS, INK, 1.6) +
    path('M20 19H124M20 25H124', 'none', GOLD, 1.6) +
    path('M60 28V36M84 28V36', 'none', GOLD_LO, 5) +
    path('M58 36C60 24 84 24 86 36', 'none', GOLD, 4);
  const clapper = path('M70 147H74V154H70ZM72 152L79 160L72 167L65 160Z', GOLD, INK, 1.2);
  if (state === 'split') {
    // Both halves share the jagged line, then lean apart over the molten seam.
    const crack = ['76 30', '68 52', '80 70', '66 92', '78 108', '68 126', '74 150'];
    const left = `M0 0H76L${crack.join('L')}L74 168H0Z`, right = `M76 0H144V168H74L${[...crack].reverse().join('L')}Z`;
    return svg(144, 168,
      yoke + `<clipPath id='l'><path d='${left}'/></clipPath><clipPath id='r'><path d='${right}'/></clipPath>` +
      path('M76 36L62 52L72 70L58 92L70 108L60 126L68 146H86L78 126L88 108L76 92L90 70L78 52L84 36Z', '#ff7a2f') +
      path('M76 46L70 54L78 70L68 92L78 108L70 128L74 144L78 128L84 108L74 92L84 70L76 54Z', '#ffe08a') +
      `<g transform='rotate(-4 40 40) translate(-4 0)'><g clip-path='url(#l)'>${body}</g></g>` +
      `<g transform='rotate(6 104 40) translate(5 6)'><g clip-path='url(#r)'>${body}</g></g>` +
      path('M14 166L24 154L38 160L44 167ZM98 167L110 158L116 167Z', mid, INK, 1.6));
  }
  const waves = !ring ? '' :
    path('M22 62Q8 92 22 122Q16 92 22 62ZM122 62Q136 92 122 122Q128 92 122 62Z', GOLD_HI, GOLD, 1.4) +
    path('M10 48Q-8 92 10 136Q2 92 10 48ZM134 48Q152 92 134 136Q142 92 134 48Z', GOLD, GOLD, 1) +
    ([[16, 40], [126, 44], [10, 156], [132, 158]] as const).map(([x, y]) => path(`M${x} ${y - 8}L${x + 2} ${y - 2}L${x + 8} ${y}L${x + 2} ${y + 2}L${x} ${y + 8}L${x - 2} ${y + 2}L${x - 8} ${y}L${x - 2} ${y - 2}Z`, '#fffbe8')).join('');
  return svg(144, 168, waves + yoke + (ring ? `<g transform='rotate(-7 72 30)'>${body}${clapper}</g>` : body + clapper));
}

const TILES: Record<string, () => string> = {
  board, brush, scroll, meander, seal, lock,
  tag: () => plate(OBS, GOLD, GOLD_LO),
  slip: () => plate(OBS_LIT, BRONZE, OBS, BRONZE),
  red: () => plate(CRIMSON, GOLD_HI, CRIMSON_HI),
  'red-down': () => plate(CRIMSON_LO, GOLD, CRIMSON),
  teal: () => plate(TEAL, GOLD_HI, '#1f6f6c'),
  'cap-l': () => cap(false), 'cap-r': () => cap(true), 'crest-l': () => crest(false), 'crest-r': () => crest(true),
  'gem-on': () => gem(true), 'gem-off': () => gem(false),
  'bell-on': () => chime(true), 'bell-off': () => chime(false), 'ember-on': () => ember(true), 'ember-off': () => ember(false),
  medal: () => medal('up'), 'medal-down': () => medal('down'), 'medal-gilt': () => medal('gilt'),
  'bell-big': () => greatBell('whole'), 'bell-split': () => greatBell('split'), 'bell-ring': () => greatBell('ring'),
  'wash-edge': washEdge, 'wash-top': washTop,
};

/** Draws the tiles and hangs them on `root` as custom properties. Call once; undone by `signal`. */
export function craft(root: HTMLElement, signal: AbortSignal): void {
  if (signal.aborted) return;
  for (const [name, paint] of Object.entries(TILES)) root.style.setProperty(`--ubc-${name}`, paint());
  signal.addEventListener('abort', () => { for (const name in TILES) root.style.removeProperty(`--ubc-${name}`); }, { once: true });
}
