/** The hold: a boat-shaped grid you pack by dragging, tapping or with the arrow keys. */
import { ArchiveRestore, Check, RotateCw, Undo2 } from 'lucide';
import { el } from '../../../lib/dom';
import { FISH } from '../data/fish';
import { GEAR_COLOR, GEAR_NAME } from '../data/world';
import { cellsOf } from '../sim/hold';
import type { GameCommands, GameView, Hold, Piece, Rot, Shape } from '../types';
import { fishSprite, gearSprite } from '../view/sprites';
import { button, setText, svg } from './kit';
import { small, snap } from './pixels';

const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const reach = (name: string): HTMLElement => el('div', { className: name });

/** Width and height after `rot` quarter turns. */
const sizeOf = (shape: Shape, rot: Rot): [number, number] => (rot % 2 ? [shape.length, shape[0]!.length] : [shape[0]!.length, shape.length]);
const covers = (p: Piece, x: number, y: number): boolean => cellsOf(p.shape, p.rot).some(([cx, cy]) => p.x + cx === x && p.y + cy === y);

export const pieceName = (p: Piece): string =>
  p.fish ? (p.aberrant ? FISH[p.fish].aberrant.name : FISH[p.fish].name) : GEAR_NAME[p.gear!][(p.tier ?? 1) - 1]!;
export const freshName = (fresh: number): string => (fresh > 0.8 ? 'Fresh' : fresh > 0.5 ? 'Going soft' : fresh > 0.2 ? 'On the turn' : 'Rotten');

/** A piece unrotated: a joined-up tile in its own colour with its sprite on top. Sized in `--cell`s. */
function pieceArt(p: Piece): HTMLElement {
  const w = p.shape[0]!.length, h = p.shape.length, def = p.fish && FISH[p.fish];
  const color = def ? (p.aberrant ? '#c3aee6' : def.colors[1]) : GEAR_COLOR[p.gear!];
  const cells = cellsOf(p.shape, 0), has = (x: number, y: number) => p.shape[y]?.[x] === '#';
  const solid = (inset: number) => cells.flatMap(([x, y]) => [
    svg('rect', { x: x * 48 + inset, y: y * 48 + inset, width: 48 - inset * 2, height: 48 - inset * 2 }),
    ...(has(x + 1, y) ? [svg('rect', { x: x * 48 + 24, y: y * 48 + inset, width: 48, height: 48 - inset * 2 })] : []),
    ...(has(x, y + 1) ? [svg('rect', { x: x * 48 + inset, y: y * 48 + 24, width: 48 - inset * 2, height: 48 })] : []),
    ...(has(x + 1, y) && has(x, y + 1) && has(x + 1, y + 1) ? [svg('rect', { x: x * 48 + 24, y: y * 48 + 24, width: 48, height: 48 })] : []),
  ]);
  const art = svg('svg', { viewBox: `0 0 ${w * 48} ${h * 48}`, 'aria-hidden': 'true' },
    svg('g', { class: 'deepfreight-piece__rim' }, ...solid(1)), svg('g', { class: 'deepfreight-piece__tile' }, ...solid(4)));
  const source = p.fish ? fishSprite(p.fish, p.aberrant) : gearSprite(p.gear!, p.tier ?? 1);
  const sprite = el('canvas', { width: source.width, height: source.height });
  sprite.getContext('2d')!.drawImage(source, 0, 0);
  const node = el('div', { className: 'deepfreight-piece__art' });
  node.append(art, sprite);
  node.style.setProperty('--w', String(w));
  node.style.setProperty('--h', String(h));
  node.style.setProperty('--tile', color);
  // As big as fits its box, a touch over the edge.
  const fit = Math.min((w * 1.02) / source.width, (h * 1.02) / source.height);
  node.style.setProperty('--sw', (source.width * fit).toFixed(3));
  node.style.setProperty('--sh', (source.height * fit).toFixed(3));
  if (p.aberrant) node.classList.add('is-aberrant');
  return node;
}

/** Planks under the grid, bow up. In cells, with a rim to spare; twelve pixels to a cell. */
function hullArt(w: number, h: number): HTMLElement {
  const m = w / 2, K = 12, hull = new Path2D(`M-.22 ${h - 0.5}L-.22 2.2Q-.1 .1 ${m} -.62Q${w + 0.1} .1 ${w + 0.22} 2.2L${w + 0.22} ${h - 0.5}Q${w + 0.2} ${h + 0.24} ${w - 0.6} ${h + 0.26}L.6 ${h + 0.26}Q-.2 ${h + 0.24} -.22 ${h - 0.5}Z`);
  const node = el('canvas', { width: Math.round((w + 0.8) * K), height: Math.round((h + 1.2) * K) });
  node.setAttribute('aria-hidden', 'true');
  const c = small(node), RIM = '#101c31', PAINT = '#c0421c', DECK = '#75492a', SEAM = '#5f3a20';
  c.setTransform(K, 0, 0, K, 0.4 * K, 0.8 * K);
  c.lineJoin = 'round';
  c.save();
  c.clip(hull);
  c.fillStyle = DECK;
  c.fillRect(-1, -1, w + 2, h + 2);
  c.fillStyle = SEAM;
  for (let y = 0; y <= h * 2; y++) (c.fillRect(-1, y / 2 - 0.04, w + 2, 1 / K), c.fillRect(((y * 7) % 5) + 0.6, y / 2, 1 / K, 0.5));
  for (const [width, color] of [[0.68, RIM], [0.52, PAINT], [0.17, RIM]] as const) (c.lineWidth = width, c.strokeStyle = color, c.stroke(hull));
  c.restore();
  snap(c, [RIM, PAINT, DECK, SEAM]);
  return node;
}

/** A copy with its picture: `cloneNode` leaves canvases blank. */
export function copyPiece(node: HTMLElement): HTMLElement {
  const copy = node.cloneNode(true) as HTMLElement;
  copy.querySelector('canvas')!.getContext('2d')!.drawImage(node.querySelector('canvas')!, 0, 0);
  return copy;
}

interface Token { node: HTMLElement; art: HTMLElement; turns: number; rot: number }
/** What you're holding: picked up, but still in its old place as far as the sim knows. */
interface Held { piece: Piece; x: number; y: number; rot: Rot; drag: { id: number; px: number; py: number; gx: number; gy: number; lift: number } | null }

export interface HoldOptions {
  /** Shown as the last button, or none in the dock. */
  onDone?: () => void;
  announce: (text: string) => void;
}

export class HoldGrid {
  readonly root: HTMLElement;
  readonly grid = el('div', { className: 'deepfreight-hold__grid', tabIndex: 0 });
  readonly done: HTMLButtonElement;
  private hull = reach('deepfreight-hold__art');
  private tray = reach('deepfreight-hold__tray');
  private cells: HTMLElement[] = [];
  private cursor = reach('deepfreight-hold__cursor');
  private ghosts = reach('deepfreight-hold__ghosts');
  private tokens = new Map<number, Token>();
  private name = el('p', { className: 'deepfreight-hold__name' });
  private facts = el('p', { className: 'deepfreight-hold__facts' });
  private rotate = button('Rotate', { icon: RotateCw, key: 'R', onClick: () => this.turn() });
  private toss = button('Throw back', { icon: Undo2, className: 'deepfreight-hold__toss', onClick: () => this.throwBack() });
  private auto = button('Auto stow', { icon: ArchiveRestore, onClick: () => this.autoStow() });
  private view: GameView | null = null;
  private held: Held | null = null;
  private down: { id: number; x: number; y: number; piece: Piece | null; wasHeld: boolean; touch: boolean } | null = null;
  private at = { x: 0, y: 0 };
  private drawn = '';
  private keyboard = false;
  private pendingId = -1;
  private wheel = 0;

  constructor(private commands: GameCommands, private options: HoldOptions, signal: AbortSignal) {
    this.done = button('Done', { icon: Check, kind: 'primary', className: 'deepfreight-hold__done', onClick: () => this.finish() });
    const info = el('div', { className: 'deepfreight-hold__info' }, this.name, this.facts);
    const buttons = el('div', { className: 'deepfreight-hold__buttons' }, this.rotate, this.toss, this.auto);
    if (options.onDone) buttons.append(this.done);
    this.root = el('div', { className: 'deepfreight-hold' },
      el('div', { className: 'deepfreight-hold__hull' }, this.hull, this.grid),
      el('div', { className: 'deepfreight-hold__side' }, el('div', { className: 'deepfreight-hold__status' }, this.tray, info), buttons));
    this.grid.setAttribute('role', 'application');
    this.grid.setAttribute('aria-label', 'Hold. Arrow keys move, Enter picks up and puts down, R rotates, Delete throws a fish back.');
    this.grid.append(this.ghosts, this.cursor);

    this.root.addEventListener('pointerdown', (e) => this.onDown(e));
    // On the window so a drag survives leaving the panel.
    window.addEventListener('pointermove', (e) => this.onMove(e), { signal });
    window.addEventListener('pointerup', (e) => this.onUp(e), { signal });
    window.addEventListener('pointercancel', (e) => { if (this.down?.id === e.pointerId) { this.down = null; this.letGo(); } }, { signal });
    this.root.addEventListener('contextmenu', (e) => {
      e.preventDefault();
      if (this.held) return this.turn();
      const piece = this.pieceAt(e);
      if (piece) { this.pick(piece); this.turn(); }
    });
    this.root.addEventListener('wheel', (e) => {
      if (!this.held) return;
      e.preventDefault();
      if (performance.now() - this.wheel < 130) return;
      this.wheel = performance.now();
      this.turn(e.deltaY < 0 ? 3 : 1);
    }, { passive: false });
    this.grid.addEventListener('keydown', (e) => this.onGridKey(e));
    this.grid.addEventListener('blur', () => { this.keyboard = false; this.draw(); });
  }

  /** Call when it comes on show. */
  open(view: GameView): void {
    this.view = view;
    this.held = null;
    this.down = null;
    this.pendingId = -1;
    this.drawn = '';
    this.update(view);
  }

  update(view: GameView): void {
    this.view = view;
    const { hold } = view, pending = hold.pending;
    const key = `${hold.w}|${hold.cells.map((c) => c[0]).join('')}|${pending?.id ?? ''}|${hold.pieces.map((p) => `${p.id},${p.x},${p.y},${p.rot},${p.shape.join('/')},${p.tier ?? ''},${Math.round((p.fresh ?? 1) * 20)}`).join(';')}`;
    if (key === this.drawn) return;
    this.drawn = key;
    if (this.held && !this.find(this.held.piece.id)) this.held = null;
    // A new catch is in your hands straight away, over the first place it fits.
    if (pending && pending.id !== this.pendingId) this.pick(pending);
    this.pendingId = pending?.id ?? -1;
    this.layout(hold);
    this.draw();
  }

  private find(id: number): Piece | undefined {
    const hold = this.view!.hold;
    return hold.pending?.id === id ? hold.pending : hold.pieces.find((p) => p.id === id);
  }

  // ---------- Holding ----------

  private pick(piece: Piece): void {
    const pending = piece.id === this.view!.hold.pending?.id;
    const at = pending ? this.firstFit(piece) : null;
    this.held = { piece, x: at?.x ?? (pending ? 0 : piece.x), y: at?.y ?? (pending ? 0 : piece.y), rot: at?.rot ?? piece.rot, drag: null };
    this.at = { x: this.held.x, y: this.held.y };
    this.options.announce(`${pieceName(piece)}. ${this.describe(piece)}`);
    this.draw();
  }
  private firstFit(piece: Piece): { x: number; y: number; rot: Rot } | null {
    const { w, h } = this.view!.hold;
    for (const rot of [0, 1, 2, 3] as Rot[]) for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (this.commands.canPlace(piece.id, x, y, rot)) return { x, y, rot };
    return null;
  }
  /** Put the held piece at a place. False, and nothing changes, if it doesn't fit. */
  private put(x: number, y: number): boolean {
    const held = this.held!;
    if (!this.commands.place(held.piece.id, x, y, held.rot)) return false;
    const first = held.piece.id === this.pendingId;
    this.held = null;
    this.drawn = '';
    this.options.announce(`${pieceName(held.piece)} stowed.`);
    this.update(this.view!);
    const token = this.tokens.get(held.piece.id);
    if (token && !reduced.matches) token.node.animate([{ scale: '1.12 0.86' }, { scale: '0.95 1.06' }, { scale: '1' }], { duration: 220, easing: 'ease-out' });
    if (first && this.options.onDone && document.activeElement === document.body) this.done.focus({ preventScroll: true });
    return true;
  }
  private letGo(): void {
    this.held = null;
    this.drawn = '';
    if (this.view) this.update(this.view);
  }
  /** True if Esc had something to cancel. */
  cancel(): boolean {
    if (!this.held || this.held.piece.id === this.pendingId) return false;
    this.letGo();
    return true;
  }

  turn(by = 1): void {
    const held = this.held;
    if (!held) return;
    held.rot = ((held.rot + by) % 4) as Rot;
    if (held.drag) {
      for (let i = 0; i < by; i++) [held.drag.gx, held.drag.gy] = [-held.drag.gy, held.drag.gx];
      return this.follow();
    }
    // Turn about the middle, and shuffle over a little if that's what it takes.
    const [w, h] = sizeOf(held.piece.shape, held.rot), [ow, oh] = sizeOf(held.piece.shape, ((held.rot + 4 - by) % 4) as Rot);
    const cx = held.x + Math.round((ow - w) / 2), cy = held.y + Math.round((oh - h) / 2);
    const spots = [[0, 0], [-1, 0], [1, 0], [0, -1], [0, 1], [-1, -1], [1, 1], [-1, 1], [1, -1]].map(([x, y]) => [cx + x!, cy + y!] as const);
    const spot = spots.find(([x, y]) => this.commands.canPlace(held.piece.id, x, y, held.rot)) ?? [Math.max(0, cx), Math.max(0, cy)];
    [held.x, held.y] = spot;
    // A piece already aboard turns where it is; a new catch waits for you to say where.
    if (held.piece.id !== this.pendingId && this.commands.place(held.piece.id, held.x, held.y, held.rot)) {
      this.drawn = '';
      this.update(this.view!);
      const piece = this.find(held.piece.id);
      if (piece) this.held = { ...held, piece };
    }
    this.draw();
  }
  private throwBack(): void {
    const piece = this.held?.piece ?? this.view?.hold.pending;
    if (!piece?.fish) return;
    const token = this.tokens.get(piece.id);
    const ghost = token && copyPiece(token.node);
    this.held = null;
    this.drawn = '';
    this.commands.discard(piece.id);
    this.options.announce(`${pieceName(piece)} thrown back.`);
    if (ghost && token && !reduced.matches) {
      // Over the side it goes.
      token.node.parentElement!.append(ghost);
      ghost.animate([{ transform: 'none', opacity: 1 }, { transform: 'translate(30px, -46px) rotate(50deg)', opacity: 1, offset: 0.4 }, { transform: 'translate(70px, 60px) rotate(150deg)', opacity: 0 }], { duration: 380, easing: 'ease-out' }).finished.then(() => ghost.remove(), () => ghost.remove());
    }
    this.update(this.view!);
  }
  private autoStow(): void {
    if (this.commands.autoStow()) {
      this.held = null;
      this.drawn = '';
      this.options.announce('Stowed.');
      this.update(this.view!);
    } else {
      setText(this.facts, 'No room for it. Move something, or throw one back.');
      this.options.announce('No room for it.');
      this.shake();
    }
  }
  private finish(): void {
    if (this.view?.hold.pending) return this.nag();
    this.options.onDone?.();
  }
  /** Something is still waiting for a place. */
  nag(): void {
    const pending = this.view?.hold.pending;
    if (!pending) return;
    if (!this.held) this.pick(pending);
    setText(this.facts, 'Find it a place or throw it back first.');
    this.options.announce('Find it a place or throw it back first.');
    this.shake();
  }
  private shake(): void {
    if (!reduced.matches) this.tray.animate([{ translate: '-5px' }, { translate: '5px' }, { translate: '-3px' }, { translate: '0' }], { duration: 200 });
  }

  // ---------- Pointer ----------

  private cell(): number { return this.cells[0]!.offsetWidth; }
  private pieceAt(e: MouseEvent): Piece | null {
    if ((e.target as Element).closest('.deepfreight-hold__tray')) return this.view!.hold.pending;
    const at = this.cellAt(e);
    return (at && this.view!.hold.pieces.find((p) => covers(p, at.x, at.y))) || null;
  }
  private cellAt(e: { clientX: number; clientY: number }): { x: number; y: number } | null {
    const box = this.grid.getBoundingClientRect(), { w, h } = this.view!.hold;
    const x = Math.floor(((e.clientX - box.left) / box.width) * w), y = Math.floor(((e.clientY - box.top) / box.height) * h);
    return x >= 0 && y >= 0 && x < w && y < h ? { x, y } : null;
  }

  private onDown(e: PointerEvent): void {
    if (!this.view) return;
    // A second finger turns what the first one carries.
    if (this.down && e.pointerId !== this.down.id) { e.preventDefault(); return this.turn(); }
    if (e.button || !(e.target as Element).closest('.deepfreight-hold__grid, .deepfreight-hold__tray')) return;
    this.keyboard = false;
    const piece = this.pieceAt(e);
    this.down = { id: e.pointerId, x: e.clientX, y: e.clientY, piece, wasHeld: !!piece && this.held?.piece.id === piece.id, touch: e.pointerType !== 'mouse' };
    // Tapping a space with something in hand puts it there, on the way down.
    if (this.held && (!piece || (this.held.piece.id === this.pendingId && piece.id !== this.pendingId && this.tapPlace(e)))) {
      if (!piece) this.tapPlace(e);
      this.down = null;
      return;
    }
    if (piece && !this.down.wasHeld) this.pick(piece);
  }
  /** The tapped cell can be any part of the piece: nearest its middle first. */
  private tapPlace(e: PointerEvent): boolean {
    const held = this.held!, at = this.cellAt(e);
    if (!at) return false;
    const [w, h] = sizeOf(held.piece.shape, held.rot), mx = (w - 1) / 2, my = (h - 1) / 2;
    const parts = [...cellsOf(held.piece.shape, held.rot)].sort((a, b) => Math.hypot(a[0] - mx, a[1] - my) - Math.hypot(b[0] - mx, b[1] - my));
    const part = parts.find(([x, y]) => this.commands.canPlace(held.piece.id, at.x - x, at.y - y, held.rot));
    if (part) return this.put(at.x - part[0], at.y - part[1]);
    if (this.view!.hold.pieces.some((p) => covers(p, at.x, at.y))) return false;
    // Show why not.
    held.x = at.x - parts[0]![0]; held.y = at.y - parts[0]![1];
    this.draw();
    setText(this.facts, 'It doesn’t fit there. Try rotating it.');
    this.options.announce('It doesn’t fit there.');
    return false;
  }
  private onMove(e: PointerEvent): void {
    const down = this.down;
    if (!down || e.pointerId !== down.id || !down.piece) {
      // With a mouse, what you hold hovers where a click would put it.
      if (this.held && !this.held.drag && !down && e.pointerType === 'mouse' && !this.grid.closest('[hidden]') && this.grid.contains(e.target as Node)) {
        const at = this.cellAt(e);
        if (!at) return;
        const [w, h] = sizeOf(this.held.piece.shape, this.held.rot);
        const x = at.x - Math.floor((w - 1) / 2), y = at.y - Math.floor((h - 1) / 2);
        if (x !== this.held.x || y !== this.held.y) { this.held.x = x; this.held.y = y; this.draw(); }
      }
      return;
    }
    if (!this.held) return;
    if (!this.held.drag) {
      if (Math.hypot(e.clientX - down.x, e.clientY - down.y) < 6) return;
      const box = this.tokens.get(down.piece.id)!.node.getBoundingClientRect(), k = this.cell() / (down.piece.id === this.pendingId ? this.trayCell(down.piece) : this.cell());
      // From the finger to the middle of the piece. Lifted clear of a thumb, not of a mouse.
      this.held.drag = { id: e.pointerId, px: e.clientX, py: e.clientY, gx: (box.left + box.width / 2 - down.x) * k, gy: (box.top + box.height / 2 - down.y) * k, lift: down.touch ? this.cell() * 1.1 : 0 };
      if (down.piece.id === this.pendingId) { this.held.drag.gx = this.held.drag.gy = 0; }
    }
    this.held.drag.px = e.clientX; this.held.drag.py = e.clientY;
    this.follow();
  }
  /** Snap the ghost under what's being carried. */
  private follow(): void {
    const held = this.held!, drag = held.drag!, box = this.grid.getBoundingClientRect(), cell = this.cell();
    const [w, h] = sizeOf(held.piece.shape, held.rot);
    held.x = Math.round((drag.px + drag.gx - box.left) / cell - w / 2);
    held.y = Math.round((drag.py + drag.gy - drag.lift - box.top) / cell - h / 2);
    this.draw();
  }
  private onUp(e: PointerEvent): void {
    const down = this.down;
    if (!down || e.pointerId !== down.id) return;
    this.down = null;
    const held = this.held;
    if (!held) return;
    if (!held.drag) {
      // A second tap on the same piece lets go of it.
      if (down.wasHeld && held.piece.id !== this.pendingId) this.letGo();
      return;
    }
    held.drag = null;
    const over = document.elementFromPoint(e.clientX, e.clientY);
    if (over?.closest('.deepfreight-hold__toss') && held.piece.fish) return this.throwBack();
    if (this.commands.canPlace(held.piece.id, held.x, held.y, held.rot)) { this.put(held.x, held.y); return; }
    const piece = held.piece;
    this.letGo();
    if (piece.id === this.pendingId) this.pick(piece);
    setText(this.facts, 'It doesn’t fit there.');
  }

  // ---------- Keys ----------

  /** R turns whatever is held, wherever focus is. */
  onKey(e: KeyboardEvent): boolean {
    if (e.code !== 'KeyR' || !this.held) return false;
    this.turn(e.shiftKey ? 3 : 1);
    return true;
  }
  private onGridKey(e: KeyboardEvent): void {
    const { w, h, pieces } = this.view!.hold, held = this.held;
    const step = ({ ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] } as Record<string, [number, number]>)[e.code];
    if (step) {
      const spot = held ?? this.at, [pw, ph] = held ? sizeOf(held.piece.shape, held.rot) : [1, 1];
      spot.x = Math.max(0, Math.min(w - pw, spot.x + step[0]));
      spot.y = Math.max(0, Math.min(h - ph, spot.y + step[1]));
      const under = pieces.find((p) => covers(p, spot.x, spot.y));
      this.options.announce(held ? (this.commands.canPlace(held.piece.id, held.x, held.y, held.rot) ? 'Fits' : 'Doesn’t fit') : under ? pieceName(under) : this.view!.hold.cells[spot.y * w + spot.x] === 'open' ? 'Empty' : this.view!.hold.cells[spot.y * w + spot.x] === 'broken' ? 'Holed' : 'Hull');
    } else if (e.code === 'Enter' || e.code === 'Space') {
      if (e.repeat) return e.preventDefault();
      if (held) {
        this.at = { x: held.x, y: held.y };
        if (!this.put(held.x, held.y)) { setText(this.facts, 'It doesn’t fit there.'); this.options.announce('It doesn’t fit there.'); }
      } else {
        const piece = pieces.find((p) => covers(p, this.at.x, this.at.y)) ?? this.view!.hold.pending;
        if (piece) this.pick(piece);
      }
    } else if (e.code === 'Delete' || e.code === 'Backspace') this.throwBack();
    else return;
    e.preventDefault();
    e.stopPropagation();
    this.keyboard = true;
    this.draw();
  }

  // ---------- Drawing ----------

  private describe(p: Piece): string {
    if (p.fish) return `${freshName(p.fresh ?? 1)}, worth ${Math.round(this.commands.sellValue(p.id))}`;
    return { engine: 'Engine. Drives the boat.', rod: 'Rod. Reels in the fish.', lamp: 'Lamp. Holds off the dark.', gun: 'Gun. Fires by itself.' }[p.gear!];
  }
  private trayCell(p: Piece): number { return Math.min(30, 84 / Math.max(p.shape[0]!.length, p.shape.length)); }

  /** Cells and pieces, when the sim's hold changed. */
  private layout(hold: Hold): void {
    if (this.cells.length !== hold.cells.length) {
      for (const c of this.cells) c.remove();
      this.cells = hold.cells.map(() => reach('deepfreight-hold__cell'));
      this.grid.prepend(...this.cells);
      this.grid.parentElement!.style.setProperty('--rows', String(hold.h));
      this.hull.replaceChildren(hullArt(hold.w, hold.h));
    }
    hold.cells.forEach((state, i) => (this.cells[i]!.dataset.state = state));
    const all = hold.pending ? [...hold.pieces, hold.pending] : hold.pieces, live = new Set(all.map((p) => p.id));
    for (const [id, token] of this.tokens) if (!live.has(id)) { token.node.remove(); this.tokens.delete(id); }
    for (const p of all) {
      let token = this.tokens.get(p.id);
      if (!token) {
        const art = pieceArt(p), node = el('div', { className: 'deepfreight-piece' }, art);
        this.tokens.set(p.id, (token = { node, art, turns: p.rot, rot: p.rot }));
      }
      const parent = p === hold.pending ? this.tray : this.grid;
      if (token.node.parentElement !== parent) parent.append(token.node);
      token.art.style.setProperty('--spoil', `${Math.round((1 - (p.fresh ?? 1)) * 75)}%`);
      if (p === hold.pending) token.node.style.setProperty('--cell', `${this.trayCell(p)}px`);
      else token.node.style.removeProperty('--cell');
    }
    this.tray.hidden = !hold.pending;
  }

  /** Where everything sits right now, including what's in your hands. */
  private draw(): void {
    const view = this.view;
    if (!view) return;
    const { hold } = view, held = this.held, cell = this.cells[0] ? this.cell() : 0;
    for (const p of [...hold.pieces, ...(hold.pending ? [hold.pending] : [])]) {
      const token = this.tokens.get(p.id);
      if (!token) continue;
      const mine = held?.piece.id === p.id, rot = mine ? held.rot : p.rot;
      if (rot !== token.rot) {
        // The short way round.
        const by = (rot - token.rot + 4) % 4;
        token.turns += by === 3 ? -1 : by;
        token.rot = rot;
      }
      const [bw, bh] = sizeOf(p.shape, rot), style = token.node.style, inTray = p === hold.pending;
      style.setProperty('--bw', String(bw));
      style.setProperty('--bh', String(bh));
      style.setProperty('--x', inTray ? '0' : String(p.x));
      style.setProperty('--y', inTray ? '0' : String(p.y));
      token.art.style.setProperty('--turn', `${token.turns * 90}deg`);
      const drag = mine ? held.drag : null;
      token.node.classList.toggle('is-held', mine);
      token.node.classList.toggle('is-dragged', !!drag);
      if (drag) {
        const home = token.node.parentElement!.getBoundingClientRect();
        style.setProperty('--cell', `${cell}px`);
        style.transform = `translate(${drag.px + drag.gx - home.left - (bw * cell) / 2}px, ${drag.py + drag.gy - drag.lift - home.top - (bh * cell) / 2}px)`;
      } else {
        style.transform = '';
        if (inTray) style.setProperty('--cell', `${this.trayCell(p)}px`); else style.removeProperty('--cell');
      }
    }

    const marks: HTMLElement[] = [];
    if (held) {
      const moved = held.drag || held.piece.id === this.pendingId || held.x !== held.piece.x || held.y !== held.piece.y || held.rot !== held.piece.rot;
      const fits = this.commands.canPlace(held.piece.id, held.x, held.y, held.rot);
      if (moved) for (const [x, y] of cellsOf(held.piece.shape, held.rot)) {
        const gx = held.x + x, gy = held.y + y;
        if (gx < 0 || gy < 0 || gx >= hold.w || gy >= hold.h) continue;
        const mark = reach(`deepfreight-hold__ghost ${fits ? 'is-fit' : 'is-not'}`);
        mark.style.setProperty('--x', String(gx));
        mark.style.setProperty('--y', String(gy));
        marks.push(mark);
      }
    }
    this.ghosts.replaceChildren(...marks);
    this.cursor.hidden = !this.keyboard || !!held;
    this.cursor.style.setProperty('--x', String(this.at.x));
    this.cursor.style.setProperty('--y', String(this.at.y));

    const focus = held?.piece ?? hold.pending, fish = hold.pieces.filter((p) => p.fish).length;
    setText(this.name, focus ? pieceName(focus) : fish ? `${fish} fish aboard` : 'No fish aboard');
    setText(this.facts, focus ? this.describe(focus) : fish ? `Worth ${Math.round(this.commands.sellValue())} in all. Tap one to move it.` : 'Tap your gear to move it.');
    this.rotate.disabled = !held;
    this.toss.disabled = !focus?.fish;
    this.auto.hidden = !hold.pending;
    this.root.classList.toggle('has-pending', !!hold.pending);
  }

  /** Fish sprites on the grid now, for the dock to send flying. */
  fishNodes(): HTMLElement[] {
    return (this.view?.hold.pieces ?? []).filter((p) => p.fish).map((p) => this.tokens.get(p.id)?.node).filter((n): n is HTMLElement => !!n);
  }
}
