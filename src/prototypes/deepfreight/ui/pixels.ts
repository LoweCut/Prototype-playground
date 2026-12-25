/** Makes the interface out of the same stuff as the game: hard pixels, deck planks, parcel card and one pixel font. */
import fontUrl from './jersey-20.woff2?url';
import { Pix } from '../view/sprites';

const parsed = new Map<string, readonly [number, number, number]>();
const rgb = (c: string) => {
  let v = parsed.get(c);
  if (!v) parsed.set(c, (v = [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16)) as unknown as [number, number, number]));
  return v;
};
/** Turn a small smooth drawing into pixel art: every pixel becomes the nearest of `palette` (#rrggbb), or nothing. */
export function snap(c: CanvasRenderingContext2D, palette: readonly string[]): void {
  const { width, height } = c.canvas, image = c.getImageData(0, 0, width, height), { data } = image;
  const colors = palette.map(rgb);
  for (let i = 0; i < data.length; i += 4) {
    if (data[i + 3]! < 128) { data[i + 3] = 0; continue; }
    let best = 1e9, pick = colors[0]!;
    for (const p of colors) {
      const d = (p[0] - data[i]!) ** 2 + (p[1] - data[i + 1]!) ** 2 + (p[2] - data[i + 2]!) ** 2;
      if (d < best) (best = d, pick = p);
    }
    data[i] = pick[0]; data[i + 1] = pick[1]; data[i + 2] = pick[2]; data[i + 3] = 255;
  }
  c.putImageData(image, 0, 0);
}
/** A context to draw on and then `snap`. */
export const small = (canvas: HTMLCanvasElement): CanvasRenderingContext2D => canvas.getContext('2d', { willReadFrequently: true })!;

/** Sea-worn planks, 48 × 16. Quiet, because words go on them. */
function planks(base: string, seam: string, light: string): string {
  const p = new Pix(48, 16).rect(0, 0, 48, 16, base);
  for (const y of [0, 8]) p.rect(0, y + 7, 48, 1, seam);
  p.rect(13, 0, 1, 7, seam).rect(37, 8, 1, 7, seam);
  p.rect(3, 2, 7, 1, light).rect(20, 4, 11, 1, light).rect(38, 1, 6, 1, light).rect(6, 11, 12, 1, light).rect(24, 13, 7, 1, light).rect(42, 10, 5, 1, light);
  return `url(${p.canvas().toDataURL()})`;
}
function card(): string {
  const p = new Pix(32, 32).rect(0, 0, 32, 32, '#d5aa73');
  for (let i = 0; i < 26; i++) p.rect((i * 13) % 31, (i * 23 + 5) % 32, 1 + (i % 3), 1, i % 2 ? '#cda067' : '#ddb681');
  return `url(${p.canvas().toDataURL()})`;
}
function disc(color: string): string {
  return `url(${new Pix(48, 48).ellipse(24, 24, 24, 24, color).canvas().toDataURL()})`;
}
/** The thumbstick: a coil of rope with a float in it. */
function rope(): string {
  const p = new Pix(40, 40).ellipse(20, 20, 20, 20, '#101c31').ellipse(20, 20, 19, 19, '#d5aa73').ellipse(20, 20, 15, 15, '#101c31').ellipse(20, 20, 14, 14, null);
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2;
    p.dots([20 + Math.sin(a) * 17 - 1, 20 - Math.cos(a) * 17 - 1], '#a06a38', 2);
  }
  return `url(${p.canvas().toDataURL()})`;
}
function float(): string {
  const p = new Pix(20, 20).ellipse(10, 10, 10, 10, '#101c31').ellipse(10, 10, 9, 9, '#ffeed5').inside().rect(0, 10, 20, 10, '#c0421c').rect(0, 9, 20, 1, '#101c31').all();
  return `url(${p.rect(6, 4, 3, 2, '#ffffff').canvas().toDataURL()})`;
}

/** A blob of red wax with a stamp pressed in it; `broken` is split down the middle and gone dull. */
function seal(broken: boolean): string {
  const rim = broken ? '#4a2c2c' : '#5b1819', wax = broken ? '#7d6460' : '#ac0029';
  const p = new Pix(9, 9).ellipse(4.5, 4.5, 4.5, 4.5, rim).ellipse(4.5, 4.5, 3.5, 3.5, wax);
  p.dots([1, 1, 7, 7, 8, 3], rim).rect(3, 3, 3, 3, broken ? '#5f4a48' : '#7d0b1e');
  if (broken) p.dots([5, 0, 5, 1, 4, 2, 4, 3, 5, 4, 4, 5, 3, 6, 4, 7, 4, 8], null).dots([6, 1, 5, 3, 6, 4, 4, 6, 5, 7], '#101c31');
  else p.dots([3, 2, 2, 3], '#ff617b');
  return `url(${p.canvas().toDataURL()})`;
}

/** Hand the materials to the stylesheet as `--df-*` images, and load the font until `signal` aborts. */
export function furnish(root: HTMLElement, signal: AbortSignal): void {
  const images = {
    wood: planks('#4f3120', '#3d2417', '#593a27'), plank: planks('#75492a', '#5f3a20', '#815535'), card: card(),
    disc: disc('#101c31'), 'disc-miss': disc('#5b1819'), rope: rope(), float: float(), seal: seal(false), 'seal-broken': seal(true),
  };
  for (const [name, value] of Object.entries(images)) root.style.setProperty(`--df-${name}`, value);
  // It runs small. One weight stands in for all of them, or browsers smear a fake bold.
  const face = new FontFace('Deepfreight Pixel', `url(${fontUrl})`, { weight: '400 900', display: 'swap', sizeAdjust: '122%' } as FontFaceDescriptors);
  document.fonts.add(face);
  face.load().catch(() => { /* The system font behind it will do. */ });
  signal.addEventListener('abort', () => document.fonts.delete(face), { once: true });
}
