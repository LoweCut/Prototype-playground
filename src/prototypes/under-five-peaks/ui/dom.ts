/** Small building blocks shared by every part of the interface. */
import type { IconNode } from 'lucide';
import { el } from '../../../lib/dom';
import { icon } from '../../../lib/icon';
import type { ItemId, NpcId, PowerId, RelicId } from '../ids';
import type { Game, Look, State, Vec } from '../types';

export type Device = 'mouse' | 'touch' | 'pad';
/** What `Sound.ui` can play. */
export type UiSound = 'hover' | 'press' | 'open' | 'close' | 'deny' | 'move' | 'tab' | 'coin' | 'on' | 'off';
export interface Settings { sound: boolean; shake: boolean }

/** The live hero in the bag. `show(null)` stops it rendering. */
export interface DollPort { canvas: HTMLCanvasElement; show(look: Look | null): void; turn(radians: number): void }

/** What every part of the interface is handed. */
export interface Ports {
  icon(id: ItemId): string; power(id: PowerId): string; relic(id: RelicId): string;
  /** World point at z = 0 to CSS pixels from the canvas's top left. */
  project(x: number, y: number): Vec;
  doll: DollPort;
  sound(kind: UiSound): void;
  say(npc: NpcId, text: string): void;
  game(): Game; state(): State; device(): Device;
  /** A short line at the bottom of the screen. */ note(text: string): void;
  changed(): void;
}

type Kids = (Node | string | null | false | undefined)[];
const real = (kids: Kids) => kids.filter((k): k is Node | string => k !== null && k !== false && k !== undefined);
const names = (name: string) => name.split(' ').filter(Boolean).map((n) => (n.startsWith('.') ? n.slice(1) : n.startsWith('ufp-') ? n : `ufp-${n}`)).join(' ');
/** `div('slip big')` has classes ufp-slip and ufp-big. A leading dot, or an `ufp-` already there, leaves a name alone. */
export const div = (name: string, ...kids: Kids): HTMLDivElement => el('div', { className: names(name) }, ...real(kids));
export const span = (name: string, ...kids: Kids): HTMLSpanElement => el('span', { className: names(name) }, ...real(kids));

export function button(label: string, node: IconNode | null, variant: string, onClick?: () => void): HTMLButtonElement {
  const b = el('button', { type: 'button', className: names(`btn ${variant}`.trim()) });
  if (node) b.append(icon(node));
  b.append(el('span', {}, label));
  if (onClick) b.addEventListener('click', onClick);
  return b;
}
export const key = (text: string): HTMLElement => el('kbd', { className: 'ufp-key' }, text);

/** Changes text only when it's different, so a per-frame update costs nothing. */
export function setText(node: HTMLElement, text: string): void { if (node.textContent !== text) node.textContent = text; }
export function setVar(node: HTMLElement, name: string, value: string): void { if (node.style.getPropertyValue(name) !== value) node.style.setProperty(name, value); }
export function show(node: HTMLElement, on: boolean): void { if (node.hidden === on) node.hidden = !on; }

/** Restarts a CSS animation class. */
export function replay(node: HTMLElement, name: string): void {
  node.classList.remove(name);
  void node.offsetWidth;
  node.classList.add(name);
}

/** Pixel art from rows of characters: each looks its colour up in `ink`; others are clear. */
export function pixels(rows: string[], ink: Record<string, string>, scale = 1): HTMLCanvasElement {
  const canvas = el('canvas', { width: rows[0]!.length * scale, height: rows.length * scale });
  const g = canvas.getContext('2d')!;
  rows.forEach((row, y) => [...row].forEach((c, x) => {
    const fill = ink[c];
    if (fill) { g.fillStyle = fill; g.fillRect(x * scale, y * scale, scale, scale); }
  }));
  canvas.setAttribute('aria-hidden', 'true');
  return canvas;
}

/** The mark of the game: five peaks cut into a vermilion seal. */
export function seal(): HTMLCanvasElement {
  const c = pixels([
    '.rrrrrrrrrrrrrrrrrr.', 'rrrrrrrrrrrrrrrrrrrr', 'rrppppppppppppppprrr', 'rrprrrrrrrrrrrrrrprr', 'rrprrrrrrrprrrrrrprr',
    'rrprrrrrrpprrrrrrprr', 'rrprrrrrrppprrrrrprr', 'rrprrrprrppprrrrrprr', 'rrprrpprpppprprrrprr', 'rrprrppppppppppprprr',
    'rrpprpppprppppppprrr', 'rrpppppprrrpppppprrr', 'rrprppprrrrrppprrprr', 'rrprrrrrrprrrrrrrprr', 'rrprrrrrrprrrrrrrprr',
    'rrprrprrpppprrprrprr', 'rrprrrrrrrrrrrrrrprr', 'rrrpppppppppppppprrr', 'rrrrrrrrrrrrrrrrrrr.', '.rrrrrrrrrrrrrrrrrr.',
  ], { r: '#b5382e', p: '#e4d6b0' }, 1);
  c.className = 'ufp-seal';
  return c;
}

export const mmss = (seconds: number): string => `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, '0')}`;
