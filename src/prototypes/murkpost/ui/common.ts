import { ChevronDown, type IconNode } from 'lucide';
import { el } from '../../../lib/dom';
import { icon } from '../../../lib/icon';
import { cellsOf, sizeOf } from '../sim/shape';
import type { Game, GameView, Item, ItemId, Kind, Status } from '../types';

export type SoundName = 'pick' | 'place' | 'rotate' | 'deny' | 'tap' | 'open';
export interface Hooks {
  /** Run a command; the integrator drains and plays the events, then calls sync. */
  act(fn: (g: Game) => unknown): void;
  start(fresh: boolean): void;
  setting(name: 'sound' | 'shake', on: boolean): void;
  sound(name: SoundName): void;
}
export type Icons = (id: ItemId, px?: number) => HTMLCanvasElement;

/** What the parts of the interface share. */
export interface Ctx {
  game(): Game;
  view(): GameView | null;
  /** Run a command, or hold it (one only) while the director is animating. */
  run(fn: (g: Game) => unknown): void;
  icons: Icons;
  sound: Hooks['sound'];
  toast(text: string): void;
  signal: AbortSignal;
}

export const DISTRICTS = ['Frost Cellars', 'Mildew Exchange', 'Kilnworks'] as const;
export const KIND_NAME: Record<Kind, string> = {
  blade: 'Blade', heavy: 'Heavy', reach: 'Reach', bow: 'Bow', ammo: 'Ammo', shield: 'Shield', helm: 'Helm', armour: 'Armour',
  cloak: 'Cloak', gloves: 'Gloves', boots: 'Boots', trinket: 'Trinket', lamp: 'Lamp', food: 'Food', curse: 'Curse',
};
export const STATUS_NAME: Record<Status, string> = { venom: 'Venom', chill: 'Chill', might: 'Might', thorns: 'Thorns', stun: 'Stun', mend: 'Mend' };

export function button(label: string, node: IconNode | null, onClick: (e: MouseEvent) => void, className = ''): HTMLButtonElement {
  const b = el('button', { type: 'button', className: `btn mp-btn ${className}`.trim() });
  if (node) b.append(icon(node));
  b.append(el('span', {}, label));
  b.addEventListener('click', onClick);
  return b;
}

export function setText(node: Element, text: string): void {
  if (node.textContent !== text) node.textContent = text;
}

/** A disclosure button that shuts a sheet down to its title, so what's under it can be reached. */
export function folder(sheet: HTMLElement, body: HTMLElement, label: string, sound: Hooks['sound']): { button: HTMLButtonElement; set(open: boolean): void } {
  let open = true;
  const set = (next: boolean) => {
    open = next;
    sheet.classList.toggle('mp-sheet--shut', !open);
    toggle.setAttribute('aria-expanded', String(open));
    body.inert = !open;
  };
  const toggle = button(label, ChevronDown, () => {
    sound('open');
    set(!open);
  }, 'mp-fold');
  body.id ||= `mp-body-${label.toLowerCase()}`;
  toggle.setAttribute('aria-controls', body.id);
  set(true);
  return { button: toggle, set };
}

/** A desktop-sized window, where pictures and panels grow to use the space. Matches "Roomy" in style.css. */
export const roomyQuery = matchMedia('(min-width: 1000px) and (min-height: 600px) and (min-aspect-ratio: 1/1)');
export const roomy = (): boolean => roomyQuery.matches;

/** An item drawn over the cells it covers: kind-coloured cells, an outline on the real edge, and the picture. */
export function itemArt(icons: Icons, id: ItemId, turns: Item['turns'], cell: number): HTMLElement {
  const { w, h } = sizeOf(id, turns);
  const base = sizeOf(id, 0);
  const cells = cellsOf(id, turns);
  const has = (x: number, y: number) => cells.some((c) => c.x === x && c.y === y);
  const NS = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('viewBox', `0 0 ${w * cell} ${h * cell}`);
  svg.setAttribute('aria-hidden', 'true');
  let fill = '', edge = '';
  for (const c of cells) {
    const x0 = c.x * cell, y0 = c.y * cell, x1 = x0 + cell, y1 = y0 + cell;
    fill += `M${x0} ${y0}h${cell}v${cell}h${-cell}z`;
    // Inset each outer side by 2px so neighbouring items keep separate outlines.
    const L = has(c.x - 1, c.y) ? x0 : x0 + 2, R = has(c.x + 1, c.y) ? x1 : x1 - 2;
    const T = has(c.x, c.y - 1) ? y0 : y0 + 2, B = has(c.x, c.y + 1) ? y1 : y1 - 2;
    if (!has(c.x, c.y - 1)) edge += `M${L} ${T}H${R}`;
    if (!has(c.x, c.y + 1)) edge += `M${L} ${B}H${R}`;
    if (!has(c.x - 1, c.y)) edge += `M${L} ${T}V${B}`;
    if (!has(c.x + 1, c.y)) edge += `M${R} ${T}V${B}`;
  }
  for (const [cls, d] of [['mp-art__fill', fill], ['mp-art__edge', edge]] as const) {
    const p = document.createElementNS(NS, 'path');
    p.setAttribute('class', cls);
    p.setAttribute('d', d);
    svg.append(p);
  }
  const pic = el('div', { className: 'mp-art__pic' });
  pic.style.cssText = `width:${base.w * cell - 6}px;height:${base.h * cell - 6}px;transform:translate(-50%,-50%) rotate(${turns * 90}deg)`;
  pic.append(icons(id, Math.max(base.w, base.h) * cell));
  const art = el('div', { className: 'mp-art' }, svg, pic);
  art.style.width = `${w * cell}px`;
  art.style.height = `${h * cell}px`;
  return art;
}
