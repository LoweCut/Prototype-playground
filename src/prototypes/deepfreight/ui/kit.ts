/** Small shared pieces of interface. Colours, fonts and shapes are the custom properties at the top of style.css. */
import { Stamp, type IconNode } from 'lucide';
import { el } from '../../../lib/dom';
import { icon, setIcon } from '../../../lib/icon';
import { small, snap } from './pixels';

const SVG = 'http://www.w3.org/2000/svg';
export function svg<K extends keyof SVGElementTagNameMap>(tag: K, attributes: Record<string, string | number> = {}, ...children: Node[]): SVGElementTagNameMap[K] {
  const node = document.createElementNS(SVG, tag);
  for (const [name, value] of Object.entries(attributes)) node.setAttribute(name, String(value));
  node.append(...children);
  return node;
}

/** A sheet of parcel card. */
export const panel = (className = '', ...children: (Node | string)[]): HTMLDivElement =>
  el('div', { className: `deepfreight-panel ${className}`.trim() }, ...children);

export interface ButtonOptions {
  icon?: IconNode;
  /** One primary per view. Quiet has no fill until hovered. */
  kind?: 'primary' | 'secondary' | 'danger' | 'quiet';
  className?: string;
  /** Shows the shortcut on devices with a keyboard. */
  key?: string;
  onClick?: () => void;
}
/** A painted plank; teal if primary. Its label is `.deepfreight-label`: change it with `setLabel`. */
export function button(label: string, options: ButtonOptions = {}): HTMLButtonElement {
  const kind = options.kind ?? 'secondary';
  const node = el('button', { type: 'button', className: `btn btn--${kind} ${options.className ?? ''}`.trim() });
  if (options.icon) node.append(icon(options.icon));
  node.append(el('span', { className: 'deepfreight-label' }, label));
  if (options.key) node.append(keycap(options.key));
  if (options.onClick) node.addEventListener('click', options.onClick);
  return node;
}
export function setLabel(control: Element, label: string): void {
  setText(control.querySelector('.deepfreight-label')!, label);
}
/** Only touches the page when the text differs, so it's fine every frame. */
export function setText(node: Element, text: string): void {
  if (node.textContent !== text) node.textContent = text;
}
export const keycap = (key: string): HTMLElement => {
  const node = el('kbd', { className: 'deepfreight-key' }, key);
  node.setAttribute('aria-hidden', 'true');
  return node;
};

/** A state toggle: the label stays put, `aria-pressed`, the fill and the icon carry the state. */
export function toggle(label: string, icons: { on: IconNode; off: IconNode }, value: boolean, onChange: (on: boolean) => void): HTMLButtonElement {
  let on = value;
  const node = button(label, { icon: on ? icons.on : icons.off, className: 'deepfreight-toggle' });
  const state = el('span', { className: 'deepfreight-toggle__state' });
  state.setAttribute('aria-hidden', 'true');
  node.append(state);
  const draw = () => {
    node.setAttribute('aria-pressed', String(on));
    state.textContent = on ? 'On' : 'Off';
  };
  node.addEventListener('click', () => {
    on = !on;
    setIcon(node, on ? icons.on : icons.off);
    draw();
    onChange(on);
  });
  draw();
  return node;
}

export const scripIcon = Stamp;
/** Scrip with its icon. Update with `setPrice`. */
export function price(amount: number, size = 16): HTMLSpanElement {
  const node = el('span', { className: 'deepfreight-price' }, icon(scripIcon, size), el('span', { className: 'deepfreight-number' }), el('span', { className: 'visually-hidden' }, ' scrip'));
  setPrice(node, amount);
  return node;
}
/** `affordable: false` adds a red strike-through and says so to screen readers. */
export function setPrice(node: HTMLElement, amount: number, affordable = true): void {
  setText(node.children[1]!, Math.round(amount).toLocaleString('en'));
  setText(node.children[2]!, affordable ? ' scrip' : ' scrip, which you don’t have');
  node.classList.toggle('is-short', !affordable);
}

/** Our own copy of a cached sprite, `size` CSS pixels on its longer side. Decorative: name the thing in text. */
export function spriteImg(source: HTMLCanvasElement, size: number): HTMLCanvasElement {
  const node = el('canvas', { className: 'deepfreight-sprite', width: source.width, height: source.height });
  node.getContext('2d')!.drawImage(source, 0, 0);
  const scale = size / Math.max(source.width, source.height);
  node.style.width = `${source.width * scale}px`;
  node.style.height = `${source.height * scale}px`;
  node.setAttribute('aria-hidden', 'true');
  return node;
}

const FOCUSABLE = 'button:not(:disabled), a[href], input:not(:disabled), [tabindex="0"]';
/** Keep Tab inside `root` and give focus back on release. Focuses `first`, or the first control. */
export function trapFocus(root: HTMLElement, first?: HTMLElement): () => void {
  const before = document.activeElement as HTMLElement | null;
  const onKey = (event: KeyboardEvent) => {
    if (event.key !== 'Tab') return;
    const all = [...root.querySelectorAll<HTMLElement>(FOCUSABLE)].filter((node) => node.checkVisibility());
    const at = all.indexOf(document.activeElement as HTMLElement);
    const next = event.shiftKey ? (at <= 0 ? all.length - 1 : null) : at === all.length - 1 || at < 0 ? 0 : null;
    if (next === null) return;
    event.preventDefault();
    all[next]?.focus();
  };
  root.addEventListener('keydown', onKey);
  (first ?? root.querySelector<HTMLElement>(FOCUSABLE))?.focus({ preventScroll: true });
  return () => {
    root.removeEventListener('keydown', onKey);
    if (before?.isConnected && before !== document.body) before.focus({ preventScroll: true });
    else if (root.contains(document.activeElement)) (document.activeElement as HTMLElement).blur();
  };
}

// ---------- Lettering ----------

/** Pen strokes on a 12-unit cap height, by width. Only M, L and Q, so every point can be nudged. */
const GLYPHS: Record<string, [number, string]> = {
  A: [8, 'M0 12L4 0L8 12M1.5 8L6.5 8'], B: [7.6, 'M0 0L0 12M0 0L4 0Q7 .4 7 3Q7 6 3.5 6L0 6M3.5 6Q7.6 6 7.6 9Q7.6 12 4 12L0 12'],
  C: [7.6, 'M7.5 2.4Q6 0 4 0Q0 0 0 6Q0 12 4 12Q6.5 12 7.6 9.6'], D: [8, 'M0 0L0 12M0 0L2.5 0Q8 .4 8 6Q8 12 2.5 12L0 12'],
  E: [7, 'M6.6 0L0 0L0 12L7 12M0 6L5.4 6'], F: [7, 'M7 0L0 0L0 12.3M0 6L5.4 6'],
  G: [8, 'M7.4 2.2Q6 0 4 0Q0 0 0 6Q0 12 4 12Q8 12 7.8 7L4.8 7'], H: [7.5, 'M0 0L0 12M7.5 0L7.5 12M0 6.2L7.5 6.2'],
  I: [0.5, 'M.2 0L.3 12'], J: [5.5, 'M5.5 0L5.5 8.6Q5.5 12 2.8 12Q.4 12 0 9.4'], K: [7.4, 'M0 0L0 12M7 0L0 7.2M2.6 5L7.4 12'],
  L: [6.5, 'M0 0L0 12L6.5 12'], M: [9, 'M0 12L.8 0L4.5 8L8.2 0L9 12'], N: [7.5, 'M0 12L0 0L7.5 12L7.5 0'],
  O: [8.4, 'M4.2 0Q8.4 0 8.4 6Q8.4 12 4.2 12Q0 12 0 6Q0 0 4.4 0'], P: [7.6, 'M0 12L0 0L3.8 0Q7.6 .3 7.6 3.6Q7.6 7 3.8 7L0 7'],
  Q: [8.4, 'M4.2 0Q8.4 0 8.4 6Q8.4 12 4.2 12Q0 12 0 6Q0 0 4.4 0M5.4 9L8.6 13'], R: [7.8, 'M0 12L0 0L3.8 0Q7.4 .3 7.4 3.5Q7.4 6.8 3.6 6.8L0 6.8M3.5 6.8L7.8 12'],
  S: [7.4, 'M7 2Q5.6 0 3.6 0Q.3 0 .3 3Q.3 5.4 3.8 6Q7.4 6.7 7.4 9.2Q7.4 12 3.8 12Q1.2 12 0 9.8'], T: [8, 'M0 0L8 0M4 0L4 12'],
  U: [7.6, 'M0 0L0 7.5Q0 12 3.8 12Q7.6 12 7.6 7.5L7.6 0'], V: [8, 'M0 0L4 12L8 0'], W: [11, 'M0 0L2.6 12L5.5 3L8.4 12L11 0'],
  X: [7.5, 'M0 0L7.5 12M7.5 0L0 12'], Y: [8, 'M0 0L4 6L8 0M4 6L4 12'], Z: [7.5, 'M0 0L7.5 0L0 12L7.5 12'],
  '’': [1, 'M1 0L.2 3'], '.': [0.4, 'M0 11.8L.4 12'], ',': [1, 'M1 11.4L0 14'], '!': [0.5, 'M.2 0L.3 7.8M.2 11.8L.3 12'], '?': [6.5, 'M0 2.4Q.8 0 3.4 0Q6.5 0 6.5 3Q6.5 5 3.4 6.4L3.4 8M3.4 11.8L3.5 12'],
};
/**
 * Wobbly hand lettering in fat pixels, cream with a thick navy outline. Unknown characters become spaces. It scales to
 * its box: size it with CSS. Lines split on \n.
 */
export function lettering(text: string, className = ''): HTMLCanvasElement {
  let n = 0;
  const wobble = (by: number) => {
    const s = Math.sin(++n * 91.7 + text.length * 13.1) * 43758.5453;
    return (s - Math.floor(s) - 0.5) * 2 * by;
  };
  const lines = text.toUpperCase().split('\n').map((line, row) => {
    let x = 0;
    let d = '';
    for (const letter of line) {
      const [width, strokes] = GLYPHS[letter] ?? [4, ''];
      const lift = wobble(0.7), lean = wobble(0.07), size = 1 + wobble(0.06);
      const place = (px: number, py: number) => `${(x + px * size + (6 - py) * lean + wobble(0.22)).toFixed(2)} ${(row * 18 + 6 + (py - 6) * size + lift + wobble(0.22)).toFixed(2)}`;
      let at = [0, 0];
      for (const [, op, args] of strokes.matchAll(/([MLQ])([^MLQ]+)/g)) {
        const p = args!.trim().split(/\s+/).map(Number);
        const end = p.slice(-2);
        if (op === 'M') d += `M${place(end[0]!, end[1]!)}`;
        else if (op === 'Q') d += `Q${place(p[0]!, p[1]!)} ${place(end[0]!, end[1]!)}`;
        else d += `Q${place((at[0]! + end[0]!) / 2 + wobble(0.35), (at[1]! + end[1]!) / 2 + wobble(0.35))} ${place(end[0]!, end[1]!)}`;
        at = end;
      }
      x += width * size + 4.6;
    }
    return { d, width: x - 4.6 };
  });
  const width = Math.max(...lines.map((l) => l.width));
  // Three passes, as a sign painter would: shadow, outline, then cream with a tan lower half.
  const K = 1.5, wide = Math.ceil((width + 8) * K), high = Math.ceil((lines.length * 18 + 3.5) * K);
  const node = el('canvas', { className: `deepfreight-lettering ${className}`.trim(), width: wide, height: high });
  node.setAttribute('role', 'img');
  node.setAttribute('aria-label', text.replace('\n', ' '));
  const c = small(node);
  c.lineCap = c.lineJoin = 'round';
  const pass = (color: string | CanvasGradient, stroke: number, dy: number, row?: number) => lines.forEach((l, i) => {
    if (row !== undefined && row !== i) return;
    c.setTransform(K, 0, 0, K, (4 + (width - l.width) / 2) * K, (4.5 + dy) * K);
    c.strokeStyle = color;
    c.lineWidth = stroke;
    c.stroke(new Path2D(l.d));
  });
  pass('#101c31', 6.2, 1.4);
  pass('#101c31', 6.2, 0);
  lines.forEach((_, i) => {
    const paint = c.createLinearGradient(0, i * 18, 0, i * 18 + 12);
    paint.addColorStop(0.62, '#ffeed5');
    paint.addColorStop(0.62, '#ecc890');
    pass(paint, 3.1, 0, i);
  });
  snap(c, ['#101c31', '#ffeed5', '#ecc890']);
  return node;
}

// ---------- Toasts ----------

/** A short stack of messages. Call `tick` with real seconds while it's on show, so nothing expires unseen. */
export class Toasts {
  readonly root = el('div', { className: 'deepfreight-toasts' });
  private list: { node: HTMLElement; left: number }[] = [];
  constructor(private max = 3) {
    this.root.setAttribute('role', 'status');
  }
  add(node: HTMLElement, seconds = 4): void {
    node.classList.add('deepfreight-toast', 'enter');
    this.root.append(node);
    this.list.push({ node, left: seconds });
    // Several at once wait their turn off screen rather than pushing each other out unread.
    this.trim();
  }
  tick(dt: number): void {
    if (!this.list.length) return;
    for (const toast of this.list.slice(0, this.max)) toast.left -= dt;
    const before = this.list.length;
    this.list = this.list.filter((toast) => toast.left > 0 || (toast.node.remove(), false));
    if (this.list.length !== before) this.trim();
  }
  clear(): void {
    this.list = [];
    this.root.replaceChildren();
  }
  private trim(): void {
    this.list.forEach((toast, i) => (toast.node.hidden = i >= this.max));
  }
}
