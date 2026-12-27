/** Cells that hold a stack, dragging between them, and the slip that describes what's in one. */
import { el } from '../../../lib/dom';
import { ITEMS, SETS } from '../data/items';
import { MODS } from '../data/mods';
import type { ItemId } from '../ids';
import type { Stack, State } from '../types';
import { div, replay, setText, show, span, type Ports } from './dom';
import { compare, isGear, itemName, kindName, lines, RARITY, rival } from './text';

/** One place for a stack: a button that redraws only when its stack changes. */
export class Cell {
  readonly root: HTMLButtonElement;
  stack: Stack | null = null;
  private readonly img = el('img', { alt: '', draggable: false });
  private readonly n = span('n');
  private stamp = '?';
  constructor(private readonly ports: Pick<Ports, 'icon'>, readonly key: string, private readonly empty: string, tag = '') {
    this.root = el('button', { type: 'button', className: 'ufp-slot' }, ...(tag ? [span('slot-key', tag)] : []), this.img, this.n);
    this.root.dataset.drop = key;
    this.img.hidden = true;
  }
  set(stack: Stack | null, better = false): void {
    this.root.classList.toggle('ufp-better', better);
    const stamp = stack ? `${stack.id}/${stack.mod ?? ''}/${stack.n}/${better}` : '';
    this.stack = stack;
    if (stamp === this.stamp) return;
    const first = this.stamp === '?';
    this.stamp = stamp;
    show(this.img, stack !== null);
    if (stack) { this.img.src = this.ports.icon(stack.id); if (!first) replay(this.img, 'ufp-bump'); this.root.dataset.rarity = String(ITEMS[stack.id].rarity); } else delete this.root.dataset.rarity;
    setText(this.n, stack && stack.n > 1 ? String(stack.n) : '');
    this.root.setAttribute('aria-label', stack ? `${itemName(stack)}${stack.n > 1 ? `, ${stack.n}` : ''}${better ? ', better than what you have on' : ''}` : this.empty);
  }
}

/**
 * Drag stacks between cells inside `root`. A mouse drags after a few pixels; a finger holds for a moment first, so
 * lists still scroll. Dropping outside `root` passes null.
 */
export function dragging(root: HTMLElement, icon: (key: string) => string | null, drop: (from: string, to: string | null) => void, signal: AbortSignal): void {
  let from: { key: string; id: number; x: number; y: number; at: HTMLElement; live: boolean; timer: number } | null = null, ghost: HTMLImageElement | null = null, over: Element | null = null;
  const start = () => {
    if (!from || from.live) return;
    const src = icon(from.key);
    if (!src) { from = null; return; }
    from.live = true;
    ghost = el('img', { className: 'ufp-ghost-item', src, alt: '' });
    document.body.append(ghost);
    from.at.classList.add('ufp-lifted');
    move(from.x, from.y);
  };
  const move = (x: number, y: number) => {
    if (ghost) ghost.style.transform = `translate(${x - 28}px, ${y - 34}px)`;
    const now = document.elementFromPoint(x, y)?.closest('[data-drop]') ?? null;
    if (now !== over) { over?.classList.remove('ufp-over'); now?.classList.add('ufp-over'); over = now; }
  };
  const stop = () => { if (from) { clearTimeout(from.timer); from.at.classList.remove('ufp-lifted'); } over?.classList.remove('ufp-over'); ghost?.remove(); ghost = over = from = null; };
  root.addEventListener('pointerdown', (e) => {
    const at = (e.target as Element).closest<HTMLElement>('[data-drop]');
    if (!at || e.button !== 0 || !icon(at.dataset.drop!)) return;
    stop();
    from = { key: at.dataset.drop!, id: e.pointerId, x: e.clientX, y: e.clientY, at, live: false, timer: e.pointerType === 'mouse' ? 0 : window.setTimeout(start, 170) };
  }, { signal });
  window.addEventListener('pointermove', (e) => {
    if (!from || e.pointerId !== from.id) return;
    if (!from.live) {
      const far = Math.hypot(e.clientX - from.x, e.clientY - from.y);
      if (e.pointerType === 'mouse' && far > 5) start(); else if (far > 10) { stop(); return; }
    }
    if (from?.live) move(e.clientX, e.clientY);
  }, { signal });
  window.addEventListener('pointerup', (e) => {
    if (!from || e.pointerId !== from.id) return;
    if (from.live) {
      const to = over instanceof HTMLElement ? over.dataset.drop! : null, inside = root.contains(document.elementFromPoint(e.clientX, e.clientY)), key = from.key;
      // The click that follows a drag must not also press the cell.
      window.addEventListener('click', (c) => c.stopPropagation(), { capture: true, once: true });
      setTimeout(() => window.dispatchEvent(new MouseEvent('click')), 0);
      stop();
      if (to ? to !== key : !inside) drop(key, to);
    } else stop();
  }, { signal });
  window.addEventListener('pointercancel', stop, { signal });
  // Once something is lifted the panel must not scroll under the finger.
  root.addEventListener('touchmove', (e) => { if (from?.live) e.preventDefault(); }, { signal, passive: false });
  signal.addEventListener('abort', stop, { once: true });
}

/** Everything worth knowing about a stack, on paper. `worn`: it's already on, so there's nothing to compare. */
export function describe(ports: Pick<Ports, 'icon'>, state: State, stack: Stack, worn: boolean, ...actions: (Node | null)[]): HTMLElement[] {
  const info = ITEMS[stack.id], gear = isGear(stack.id), other = worn ? null : rival(state.bag, stack.id);
  const diff = gear && !worn ? compare(stack, other) : [];
  const set = info.set ? SETS[info.set] : null, has = info.set ? state.hero.sets[info.set] ?? 0 : 0;
  const real = lines(stack);
  return [
    div(`tag-top r${info.rarity}`, el('img', { src: ports.icon(stack.id), alt: '' }), div('find-names', span('find-name', itemName(stack)), span('rarity', `${RARITY[info.rarity]} · ${kindName(stack.id)}${stack.n > 1 ? ` · ${stack.n}` : ''}`))),
    ...(info.kind === 'armour' ? [] : [el('p', { className: 'ufp-does' }, info.text)]),
    ...(real.length ? [el('dl', { className: 'ufp-numbers' }, ...real.map((l) => {
      const d = diff.find((x) => x.label === l.label);
      return el('div', {}, el('dt', {}, l.label), el('dd', {}, l.text, ...(d ? [span(d.better ? 'delta up' : 'delta down', d.text)] : [])));
    }), ...diff.filter((d) => !real.some((l) => l.label === d.label)).map((d) => el('div', {}, el('dt', {}, d.label), el('dd', {}, span(d.better ? 'delta up' : 'delta down', d.text)))))] : []),
    ...(gear && !worn && other && other.id !== stack.id ? [el('p', { className: 'ufp-against' }, `Against ${itemName(other)}`)] : []),
    ...(stack.mod ? [el('p', { className: 'ufp-mod' }, `${MODS[stack.mod].name}: ${MODS[stack.mod].text}`)] : []),
    ...(set ? [div('set', span('set-name', `${set.name} ${has}/3`), span(has >= 2 ? 'set-line on' : 'set-line', `2: ${set.two}`), span(has >= 3 ? 'set-line on' : 'set-line', `3: ${set.three}`))] : []),
    ...(actions.some(Boolean) ? [div('actions', ...actions)] : []),
    ...(info.lore ? [el('p', { className: 'ufp-lore' }, info.lore)] : []),
  ];
}
export const iconOfKey = (stack: Stack | null | undefined, ports: Pick<Ports, 'icon'>): string | null => (stack ? ports.icon(stack.id as ItemId) : null);
