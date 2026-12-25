/** One texture for every inked thing on a creature: eyes, mouths, stencilled addresses, and a white square for plain geometry. */
import * as THREE from 'three';
import { eyeTexture, mouthTexture } from '../faces';
import { CREAM, INK, NAVY, pixelTexture } from '../kit';

const EYES = ['happy', 'plead', 'sleepy', 'focused', 'shut', 'shock', 'dizzy', 'pin', 'blank', 'slot', 'hollow', 'cross'] as const;
const MOUTHS = ['w', 'smile', 'open', 'grit', 'fangs', 'jaws', 'line', 'squiggle', 'human'] as const;
const SIGNS = {
  you: ['TO: YOU', 'STILL AFLOAT'], sender: ['RETURN', 'TO SENDER'], fragile: ['FRAGILE', 'IT CAN HEAR'], up: ['THIS WAY UP', '(NO)'],
  home: ['14 KELP LANE', 'NOBODY HOME'], late: ['URGENT', '9 YEARS LATE'],
} as const;
export type Sign = keyof typeof SIGNS;
export type Cell = (typeof EYES)[number] | `m-${(typeof MOUTHS)[number]}` | Sign | 'label' | 'postmark' | 'white';

const SIZE = 512;
const cells = new Map<Cell, [number, number, number, number]>();
let texture: THREE.CanvasTexture | undefined;

function draw(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = SIZE;
  const c = canvas.getContext('2d')!;
  const put = (id: Cell, x: number, y: number, w: number, h: number, image?: CanvasImageSource) => {
    cells.set(id, [x, y, w, h]);
    if (image) c.drawImage(image, x + 1, y + 1, w - 2, h - 2);
  };
  EYES.forEach((k, i) => put(k, (i % 8) * 64, (i >> 3) * 64, 64, 64, eyeTexture(k).image as HTMLCanvasElement));
  MOUTHS.forEach((k, i) => put(`m-${k}`, (i % 4) * 128, 128 + (i >> 2) * 74, 128, 74, mouthTexture(k).image as HTMLCanvasElement));
  c.textAlign = 'center'; c.textBaseline = 'middle';
  (Object.keys(SIGNS) as Sign[]).forEach((k, i) => {
    const x = (i % 4) * 128, y = 350 + (i >> 2) * 64;
    put(k, x, y, 128, 64);
    c.fillStyle = CREAM;
    c.font = '900 23px Arial Narrow, Arial, sans-serif';
    c.fillText(SIGNS[k][0], x + 64, y + 20, 122);
    c.font = '700 16px Arial Narrow, Arial, sans-serif';
    c.fillText(SIGNS[k][1], x + 64, y + 46, 118);
  });
  // The label over the Consignee's face: an address, a barcode, and a stamp that smiles.
  put('label', 256, 414, 80, 98);
  c.fillStyle = CREAM; c.fillRect(257, 415, 78, 96);
  c.fillStyle = '#ac0029'; c.fillRect(257, 415, 78, 13);
  c.fillStyle = NAVY;
  for (const [y, w] of [[436, 58], [445, 44], [454, 52]] as const) c.fillRect(266, y, w, 4);
  c.fillStyle = INK;
  for (let i = 0; i < 15; i++) c.fillRect(266 + i * 4, 492, 1 + ((i * 7) % 3), 14);
  c.lineWidth = 3; c.strokeStyle = '#ac0029';
  c.beginPath(); c.arc(312, 474, 12, 0.2, Math.PI - 0.2); c.stroke();
  // The Sender's postmark, in white so a decal can ink it.
  c.strokeStyle = c.fillStyle = '#ffffff';
  put('postmark', 128, 276, 74, 74);
  c.lineWidth = 4;
  for (const r of [33, 23]) { c.beginPath(); c.arc(165, 313, r, 0, Math.PI * 2); c.stroke(); }
  c.fillRect(146, 307, 38, 4); c.fillRect(146, 316, 38, 4); c.fillRect(154, 298, 22, 4); c.fillRect(154, 325, 22, 4);
  put('white', 480, 480, 32, 32);
  c.fillStyle = '#ffffff'; c.fillRect(480, 480, 32, 32);
  const t = pixelTexture(canvas);
  t.minFilter = THREE.NearestMipmapNearestFilter;
  t.generateMipmaps = true;
  return t;
}
export const atlas = (): THREE.CanvasTexture => (texture ??= draw());
/** u0, v0, u1, v1 */
export function cellUv(id: Cell): [number, number, number, number] {
  atlas();
  const [x, y, w, h] = cells.get(id)!;
  return [x / SIZE, 1 - (y + h) / SIZE, (x + w) / SIZE, 1 - y / SIZE];
}
