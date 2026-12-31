/** The satchel: the grid, the ground tray, the action bar, and every way of moving or using an item. */
import { ArrowDownToLine, ArrowRight, Check, Heart, Hourglass, Repeat, RotateCw, Shield, Swords, X, Zap } from 'lucide';
import { el } from '../../../lib/dom';
import { icon } from '../../../lib/icon';
import { ITEMS } from '../data/items';
import { cellsOf, sizeOf } from '../sim/shape';
import { PACK_H, PACK_W, type Game, type GameView, type Item } from '../types';
import { button, itemArt, roomy, setText, type Ctx } from './common';

type Turns = Item['turns'];
interface Drag {
  uid: number; pointer: number; sx: number; sy: number; touch: boolean; source: HTMLElement;
  /** Set once the pointer has moved far enough to count as a drag. */
  float?: HTMLElement; turns: Turns;
  /** Which part of the item is held, as a fraction of its size. */
  fx: number; fy: number; px: number; py: number;
  timer?: number;
  /** A sideways swipe on the tray scrolls it instead; this is where it started. */
  pan?: number;
}
interface Fit { x: number; y: number; ok: boolean; over: number[] }

export interface PackCtx extends Ctx {
  /** Show an item's card (null hides it). `pinned` cards stay until closed. */
  inspect(uid: number | null, pinned?: boolean): void;
  /** The foe an aimed item will hit. */
  target(): number | undefined;
  /** Something the hints care about happened. */
  did(what: 'use' | 'block' | 'place'): void;
  locked(): boolean;
}

export class PackView {
  readonly root: HTMLElement;
  private board = el('div', { className: 'mp-board' });
  private cellLayer = el('div', { className: 'mp-cells' });
  private itemLayer = el('div', { className: 'mp-items' });
  private links = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  private ghost = el('div', { className: 'mp-ghost' });
  private wrap: HTMLElement;
  private tray = el('div', { className: 'mp-tray' });
  private trayNote = el('p', { className: 'mp-tray__note' });
  private trayList = el('div', { className: 'mp-tray__list' });
  private note = el('p', { className: 'mp-note' });
  private live = el('p', { className: 'visually-hidden' });
  private rotateBtn: HTMLButtonElement;
  private dropBtn: HTMLButtonElement;
  private leaveBtn: HTMLButtonElement;
  private endBtn: HTMLButtonElement;
  private cells: HTMLButtonElement[] = [];
  private packEls = new Map<number, HTMLElement>();
  private trayEls = new Map<number, HTMLButtonElement>();
  private cell = 44;
  private cursor = 0;
  selected: number | null = null;
  /** Rotation chosen for the selected item but not yet placed. */
  private turns: Turns = 0;
  private drag: Drag | null = null;
  private swallowClick = false;
  private hoverTimer = 0;

  constructor(private ctx: PackCtx) {
    const { signal } = ctx;
    for (let i = 0; i < PACK_W * PACK_H; i++) {
      const c = el('button', { type: 'button', className: 'mp-cell', tabIndex: i === 0 ? 0 : -1 });
      c.dataset.cell = String(i);
      this.cells.push(c);
      this.cellLayer.append(c);
    }
    this.cellLayer.setAttribute('role', 'group');
    this.cellLayer.setAttribute('aria-label', 'Satchel. Arrow keys move, Enter picks up or places, R rotates.');
    this.links.setAttribute('class', 'mp-links');
    this.links.setAttribute('aria-hidden', 'true');
    this.ghost.hidden = true;
    this.board.append(this.cellLayer, this.itemLayer, this.links, this.ghost);
    this.wrap = el('div', { className: 'mp-boardwrap' }, this.board);
    this.tray.append(this.trayNote, this.trayList);
    this.live.setAttribute('role', 'status');
    this.note.setAttribute('role', 'status');

    this.rotateBtn = button('Rotate', RotateCw, () => this.rotate());
    this.rotateBtn.title = 'Rotate (R)';
    this.dropBtn = button('Set down', ArrowDownToLine, () => this.setDown());
    this.leaveBtn = button('Carry on', ArrowRight, () => {
      ctx.sound('tap');
      ctx.run((g) => g.leave());
    }, 'mp-btn--go');
    this.endBtn = button('End turn', Hourglass, () => {
      ctx.sound('tap');
      ctx.run((g) => g.endTurn());
    }, 'mp-end');
    this.endBtn.append(el('small', { className: 'mp-end__energy' }));
    const bar = el('div', { className: 'mp-actions' }, this.rotateBtn, this.dropBtn, this.leaveBtn, this.endBtn);

    this.root = el('div', { className: 'mp-pack' }, this.note, this.wrap, this.tray, bar, this.live);

    this.cellLayer.addEventListener('pointerdown', (e) => this.down(e), { signal });
    this.trayList.addEventListener('pointerdown', (e) => this.down(e), { signal });
    this.cellLayer.addEventListener('click', (e) => this.cellClick(e), { signal });
    this.cellLayer.addEventListener('keydown', (e) => this.arrows(e), { signal });
    this.cellLayer.addEventListener('focusin', (e) => this.focusCell(e), { signal });
    this.cellLayer.addEventListener('pointerover', (e) => this.hover(e), { signal });
    this.cellLayer.addEventListener('pointerleave', () => this.unhover(), { signal });
    this.board.addEventListener('contextmenu', (e) => {
      e.preventDefault();
      // A long press also raises this; only a mouse right click means "rotate".
      if ((e as PointerEvent).pointerType === 'touch' || this.drag) return;
      const uid = this.uidAt(this.cellOfEvent(e));
      if (uid === null) return this.rotate();
      if (this.view?.phase === 'battle') return ctx.inspect(uid, true);
      if (this.selected !== uid) this.select(uid);
      this.rotate();
    }, { signal });
    this.tray.addEventListener('contextmenu', (e) => e.preventDefault(), { signal });
    window.addEventListener('pointermove', (e) => this.move(e), { signal });
    window.addEventListener('pointerup', (e) => this.up(e), { signal });
    window.addEventListener('pointercancel', () => this.cancelDrag(), { signal });
    // A right click (or a second finger) while dragging turns the item.
    window.addEventListener('pointerdown', (e) => {
      if (this.drag?.float && (e.button === 2 || e.pointerId !== this.drag.pointer)) this.rotate();
    }, { signal });
    window.addEventListener('mousedown', (e) => {
      if (this.drag?.float && !this.drag.touch && e.button === 2) this.rotate();
    }, { signal });

    const ro = new ResizeObserver(() => this.resize());
    ro.observe(this.wrap);
    signal.addEventListener('abort', () => {
      ro.disconnect();
      this.cancelDrag();
      clearTimeout(this.hoverTimer);
    });
  }

  private get view(): GameView | null { return this.ctx.view(); }
  private get free(): boolean { const p = this.view?.phase; return p !== undefined && p !== 'battle' && p !== 'dead' && p !== 'won'; }

  private find(uid: number): { item: Item; inPack: boolean } | null {
    const v = this.view;
    if (!v) return null;
    const p = v.pack.items.find((i) => i.uid === uid);
    if (p) return { item: p, inPack: true };
    const g = v.ground.find((i) => i.uid === uid);
    return g ? { item: g, inPack: false } : null;
  }
  private uidAt(index: number): number | null {
    if (index < 0) return null;
    const x = index % PACK_W, y = Math.floor(index / PACK_W);
    const hit = this.view?.pack.items.find((it) => cellsOf(it.id, it.turns).some((c) => it.x + c.x === x && it.y + c.y === y));
    return hit?.uid ?? null;
  }
  private cellOfEvent(e: Event): number {
    const c = (e.target as Element).closest<HTMLElement>('[data-cell]');
    return c ? Number(c.dataset.cell) : -1;
  }

  // ---------- Rendering ----------

  private resize(): void {
    const { width, height } = this.wrap.getBoundingClientRect();
    if (!width || !height) return;
    const cell = Math.max(24, Math.min(roomy() ? 160 : 68, Math.floor(Math.min(width / PACK_W, height / PACK_H))));
    if (cell === this.cell && this.board.style.width) return;
    this.cell = cell;
    this.board.style.setProperty('--cell', `${cell}px`);
    this.board.style.width = `${cell * PACK_W}px`;
    this.board.style.height = `${cell * PACK_H}px`;
    this.links.setAttribute('viewBox', `0 0 ${cell * PACK_W} ${cell * PACK_H}`);
    if (this.view) this.sync(this.view);
  }

  sync(v: GameView): void {
    this.root.dataset.phase = v.phase;
    // Until the cursor has been moved, keep it on an unlocked cell.
    if (!v.pack.cells[this.cursor]) {
      this.cells[this.cursor]!.tabIndex = -1;
      this.cursor = Math.max(0, v.pack.cells.indexOf(true));
      this.cells[this.cursor]!.tabIndex = 0;
    }
    if (this.selected !== null && !this.find(this.selected)) this.select(null);
    if (!this.free) this.cancelDrag();
    this.syncCells(v);
    this.syncItems(v);
    this.syncTray(v);
    this.syncActions(v);
    this.syncSelection();
  }

  private syncCells(v: GameView): void {
    const game = this.ctx.game();
    this.cells.forEach((c, i) => {
      const open = v.pack.cells[i] === true;
      const grow = v.phase === 'grow' && !open && game.canUnlock(i);
      c.classList.toggle('mp-cell--open', open);
      c.classList.toggle('mp-cell--grow', grow);
      const uid = this.uidAt(i);
      const item = uid === null ? null : this.find(uid)!.item;
      let what = !open ? (grow ? 'Can be unlocked' : 'Locked') : 'Empty';
      if (item) {
        const p = game.preview(item.uid);
        what = ITEMS[item.id].name + (p.hit !== undefined ? `, ${p.hit} damage` : '') + (p.block !== undefined ? `, ${p.block} block` : '') +
          (p.cost !== undefined ? `, costs ${p.cost}` : '') + (v.phase === 'battle' && !p.usable ? ', cannot be used' : '');
      }
      c.setAttribute('aria-label', `Row ${Math.floor(i / PACK_W) + 1}, column ${(i % PACK_W) + 1}: ${what}`);
    });
  }

  private dress(node: HTMLElement, it: Item, v: GameView): void {
    const def = ITEMS[it.id];
    const p = this.ctx.game().preview(it.uid);
    const art = itemArt(this.ctx.icons, it.id, it.turns, this.cell);
    const cells = cellsOf(it.id, it.turns);
    const first = cells[0]!, last = cells[cells.length - 1]!;
    const badge = (cls: string, x: number, y: number, ...children: (Node | string)[]) => {
      const b = el('span', { className: `mp-badge ${cls}` }, ...children);
      b.style.left = `${x}px`;
      b.style.top = `${y}px`;
      art.append(b);
    };
    const c = this.cell;
    if (p.cost !== undefined) badge('mp-badge--cost', first.x * c + 3, first.y * c + 3, icon(Zap, 10), String(p.cost));
    if (p.hit !== undefined || p.block !== undefined) {
      const nums: (Node | string)[] = [];
      if (p.hit !== undefined) nums.push(el('b', {}, icon(Swords, 10), `${p.hit}${p.times && p.times > 1 ? `×${p.times}` : ''}`));
      if (p.block !== undefined) nums.push(el('b', {}, icon(Shield, 10), String(p.block)));
      badge('mp-badge--num', (last.x + 1) * c - 3, (last.y + 1) * c - 3, ...nums);
    } else if (def.maxHp) badge('mp-badge--num', (last.x + 1) * c - 3, (last.y + 1) * c - 3, icon(Heart, 10), `+${def.maxHp}`);
    if (it.charges !== undefined) {
      // Pips up to five, a count past that.
      const pips = el('span', { className: 'mp-pips' });
      if (it.charges <= 5) for (let i = 0; i < it.charges; i++) pips.append(el('i'));
      else pips.textContent = String(it.charges);
      const tr = cells.filter((q) => q.y === first.y).at(-1)!;
      badge('mp-badge--charge', (tr.x + 1) * c - 3, tr.y * c + 3, pips);
    }
    node.replaceChildren(art);
    node.classList.toggle('mp-item--off', v.phase === 'battle' && !p.usable && def.cost !== undefined);
    node.classList.toggle('mp-item--curse', def.kind === 'curse');
    node.dataset.kind = def.kind;
  }

  private syncItems(v: GameView): void {
    const seen = new Set<number>();
    for (const it of v.pack.items) {
      seen.add(it.uid);
      let node = this.packEls.get(it.uid);
      const place = `translate(${it.x * this.cell}px, ${it.y * this.cell}px)`;
      if (!node) {
        node = el('div', { className: 'mp-item' });
        node.dataset.uid = String(it.uid);
        node.style.transform = place;
        this.packEls.set(it.uid, node);
        this.itemLayer.append(node);
      }
      const p = this.ctx.game().preview(it.uid);
      const sig = [it.id, it.turns, it.charges, this.cell, p.cost, p.hit, p.times, p.block, v.phase === 'battle' && !p.usable].join();
      if (node.dataset.sig !== sig) {
        node.dataset.sig = sig;
        this.dress(node, it, v);
      }
      node.style.transform = place;
    }
    for (const [uid, node] of this.packEls) if (!seen.has(uid)) {
      node.remove();
      this.packEls.delete(uid);
    }
  }

  private syncTray(v: GameView): void {
    this.tray.hidden = v.phase === 'battle' || v.phase === 'dead' || v.phase === 'won' || (v.phase === 'grow' && !v.ground.length);
    const seen = new Set<number>();
    for (const it of v.ground) {
      seen.add(it.uid);
      let node = this.trayEls.get(it.uid);
      if (!node) {
        node = el('button', { type: 'button', className: 'mp-loot' });
        node.dataset.uid = String(it.uid);
        node.addEventListener('click', (e) => this.trayClick(it.uid, e));
        this.trayEls.set(it.uid, node);
        this.trayList.append(node);
      }
      const turns = this.selected === it.uid ? this.turns : it.turns;
      const size = sizeOf(it.id, turns);
      const small = roomy() ? Math.floor(Math.min(76, 88 / size.h, 168 / size.w)) : Math.max(10, Math.min(22, Math.floor(36 / size.h)));
      const sig = `${it.id},${turns},${it.charges},${small}`;
      if (node.dataset.sig !== sig) {
        node.dataset.sig = sig;
        node.replaceChildren(itemArt(this.ctx.icons, it.id, turns, small), el('span', { className: 'mp-loot__name' }, ITEMS[it.id].name));
        node.setAttribute('aria-label', `${ITEMS[it.id].name}, on the ground`);
        node.dataset.kind = ITEMS[it.id].kind;
      }
    }
    for (const [uid, node] of this.trayEls) if (!seen.has(uid)) {
      node.remove();
      this.trayEls.delete(uid);
    }
    const note = !v.ground.length ? 'Ground is clear. Drag here to set something down.'
      : v.phase === 'loot' && Number.isFinite(v.picks) ? (v.picks > 0 ? `Take up to ${v.picks}. The rest stays behind.` : 'Nothing more to take.')
      : 'On the ground';
    setText(this.trayNote, note);
    this.tray.classList.toggle('mp-tray--empty', !v.ground.length);
  }

  private syncActions(v: GameView): void {
    const battle = v.phase === 'battle';
    const over = v.phase === 'dead' || v.phase === 'won';
    this.rotateBtn.hidden = this.dropBtn.hidden = battle || over;
    this.endBtn.hidden = !battle;
    const answered = v.phase === 'event' && v.event?.result !== undefined;
    this.leaveBtn.hidden = !(v.phase === 'loot' || v.phase === 'shop' || v.phase === 'rest' || answered);
    setText(this.leaveBtn.querySelector('span')!, v.phase === 'loot' || v.phase === 'event' ? 'Carry on' : 'Leave');
    const usable = battle && v.pack.items.some((i) => {
      const p = this.ctx.game().preview(i.uid);
      return p.usable && (p.cost ?? 0) > 0;
    });
    this.endBtn.classList.toggle('mp-end--spare', usable && v.energy > 0);
    this.endBtn.classList.toggle('mp-btn--go', battle && !usable);
    const tag = this.endBtn.querySelector('.mp-end__energy')!;
    const text = v.energy > 0 ? `${v.energy} energy left` : 'No energy left';
    if (tag.textContent !== text) tag.replaceChildren(icon(Zap, 14), text);
    const note = v.phase === 'grow' ? `Your satchel grows. Place ${v.growCells} more.` : '';
    setText(this.note, note);
    this.note.hidden = !note;
  }

  // ---------- Selection ----------

  select(uid: number | null, card = true): void {
    const changed = uid !== this.selected;
    this.selected = uid;
    const found = uid === null ? null : this.find(uid);
    if (changed) this.turns = found?.item.turns ?? 0;
    this.hideGhost();
    if (card) this.ctx.inspect(uid, true);
    if (this.view) this.syncTray(this.view);
    this.syncSelection();
  }

  private syncSelection(): void {
    const uid = this.selected;
    for (const [id, node] of this.packEls) node.classList.toggle('mp-item--sel', id === uid);
    for (const [id, node] of this.trayEls) {
      node.classList.toggle('mp-item--sel', id === uid);
      node.setAttribute('aria-pressed', String(id === uid));
    }
    const found = uid === null ? null : this.find(uid);
    this.rotateBtn.disabled = !found || !this.free;
    this.dropBtn.disabled = !found?.inPack || !this.free;
    this.showLinks(uid);
  }

  /** Lines from an item to everything that touches its numbers. */
  showLinks(uid: number | null): void {
    this.links.replaceChildren();
    for (const node of this.packEls.values()) node.classList.remove('mp-item--linked');
    const found = uid === null ? null : this.find(uid);
    if (!found?.inPack) return;
    const centre = (it: Item) => {
      const s = sizeOf(it.id, it.turns);
      return { x: (it.x + s.w / 2) * this.cell, y: (it.y + s.h / 2) * this.cell };
    };
    const a = centre(found.item);
    for (const other of this.ctx.game().linked(found.item.uid)) {
      const o = this.find(other);
      if (!o?.inPack || other === uid) continue;
      this.packEls.get(other)?.classList.add('mp-item--linked');
      const b = centre(o.item);
      const line = document.createElementNS('http://www.w3.org/2000/svg', 'path');
      line.setAttribute('d', `M${a.x} ${a.y}L${b.x} ${b.y}`);
      const dot = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
      dot.setAttribute('cx', String(b.x));
      dot.setAttribute('cy', String(b.y));
      dot.setAttribute('r', '5');
      this.links.append(line, dot);
    }
  }

  pulse(uid: number): void {
    const node = this.packEls.get(uid);
    if (!node) return;
    node.classList.remove('mp-item--pulse');
    void node.offsetWidth;
    node.classList.add('mp-item--pulse');
  }

  // ---------- Moving ----------

  /** Where an item would go with its top-left at x,y, and what's in the way. */
  private fit(uid: number, x: number, y: number, turns: Turns): Fit {
    const v = this.view!;
    const ok = this.ctx.game().canPlace(uid, x, y, turns);
    const it = this.find(uid)!.item;
    const over = new Set<number>();
    let inside = true;
    for (const c of cellsOf(it.id, turns)) {
      const cx = x + c.x, cy = y + c.y, i = cy * PACK_W + cx;
      if (cx < 0 || cy < 0 || cx >= PACK_W || cy >= PACK_H || !v.pack.cells[i]) { inside = false; continue; }
      const u = this.uidAt(i);
      if (u !== null && u !== uid) over.add(u);
    }
    return { x, y, ok, over: !ok && inside ? [...over] : [] };
  }

  /** Place, pushing whatever is in the way to the ground (or into the space just left). */
  private put(uid: number, fit: Fit, turns: Turns): void {
    const found = this.find(uid);
    if (!found || (!fit.ok && !fit.over.length)) {
      this.ctx.sound('deny');
      this.ctx.toast('It does not fit there.');
      return;
    }
    const from = found.inPack ? { x: found.item.x, y: found.item.y } : null;
    const others = fit.over.map((u) => ({ ...this.find(u)!.item }));
    this.ctx.run((g: Game) => {
      for (const o of others) g.lift(o.uid);
      if (!g.place(uid, fit.x, fit.y, turns)) {
        for (const o of others) g.place(o.uid, o.x, o.y, o.turns);
        this.ctx.toast(g.view.picks <= 0 ? 'You cannot take anything more.' : 'It does not fit there.');
        this.ctx.sound('deny');
        return;
      }
      const [only] = others;
      if (from && only && others.length === 1) g.place(only.uid, from.x, from.y, only.turns);
      this.ctx.sound('place');
      this.ctx.did('place');
    });
    if (this.selected === uid) this.select(null);
  }

  /** The best top-left that covers the tapped cell. */
  private fitAt(uid: number, index: number, turns: Turns): Fit {
    const x = index % PACK_W, y = Math.floor(index / PACK_W);
    const it = this.find(uid)!.item;
    const corner = this.fit(uid, x, y, turns);
    if (corner.ok) return corner;
    const tries = cellsOf(it.id, turns).map((c) => this.fit(uid, x - c.x, y - c.y, turns));
    return tries.find((f) => f.ok) ?? (corner.over.length ? corner : tries.find((f) => f.over.length)) ?? corner;
  }

  rotate(): void {
    const drag = this.drag;
    if (drag?.float) {
      drag.turns = ((drag.turns + 1) % 4) as Turns;
      [drag.fx, drag.fy] = [1 - drag.fy, drag.fx];
      this.dressFloat(drag);
      this.moveFloat(drag);
      this.ctx.sound('rotate');
      return;
    }
    const found = this.selected === null ? null : this.find(this.selected);
    if (!found || !this.free) return;
    const { item, inPack } = found;
    const turns = this.turns = ((this.turns + 1) % 4) as Turns;
    this.ctx.sound('rotate');
    setText(this.live, `Turned to ${turns * 90} degrees.`);
    if (inPack) {
      // Turn in place if it can, nudging by a cell or two; otherwise hold the turn until a cell is picked.
      const nudges = [[0, 0], [-1, 0], [0, -1], [1, 0], [0, 1], [-1, -1], [-2, 0], [0, -2]] as const;
      const spot = nudges.map(([dx, dy]) => this.fit(item.uid, item.x + dx, item.y + dy, turns)).find((f) => f.ok);
      if (spot) this.ctx.run((g) => g.place(item.uid, spot.x, spot.y, turns));
      else this.ctx.toast('No room to turn here. Pick a cell for it.');
    } else if (this.view) this.syncTray(this.view);
    this.syncSelection();
    // Keyboard: redraw the preview under the cursor with the new turn.
    if (document.activeElement === this.cells[this.cursor]) {
      this.showGhost(item.uid, this.fit(item.uid, this.cursor % PACK_W, Math.floor(this.cursor / PACK_W), turns), turns);
    }
  }

  private setDown(): void {
    const uid = this.selected;
    if (uid === null) return;
    this.ctx.sound('place');
    this.ctx.run((g) => g.lift(uid));
  }

  // ---------- Tapping and keys ----------

  private battleUse(uid: number): void {
    const p = this.ctx.game().preview(uid);
    if (!p.usable) {
      this.ctx.sound('deny');
      this.ctx.toast(p.why ?? (ITEMS[this.find(uid)!.item.id].cost === undefined ? 'It works just by being packed.' : 'Not usable right now.'));
      this.ctx.inspect(uid, true);
      return;
    }
    const foe = p.aims ? this.ctx.target() : undefined;
    this.ctx.inspect(null);
    this.ctx.sound('tap');
    this.pulse(uid);
    this.ctx.run((g) => {
      const before = g.view.block;
      if (g.use(uid, foe)) {
        this.ctx.did('use');
        if (g.view.block > before) this.ctx.did('block');
      }
    });
  }

  private cellClick(e: MouseEvent): void {
    const index = this.cellOfEvent(e);
    const v = this.view;
    if (index < 0 || !v) return;
    const keys = e.detail === 0;
    if (this.swallowClick && !keys) { this.swallowClick = false; return; }
    const uid = this.uidAt(index);
    if (v.phase === 'battle') return uid === null ? this.ctx.inspect(null) : this.battleUse(uid);
    if (!this.free) return;
    if (v.phase === 'grow' && !v.pack.cells[index]) {
      if (this.ctx.game().canUnlock(index)) {
        this.ctx.sound('place');
        this.ctx.run((g) => g.unlock(index));
      } else {
        this.ctx.sound('deny');
        this.ctx.toast('Grow from a cell that touches the satchel.');
      }
      return;
    }
    const held = this.selected === null ? null : this.find(this.selected);
    if (held && keys) {
      // The cursor is the top-left corner; choosing it again where the item already sits lets go.
      const same = held.inPack && held.item.turns === this.turns && held.item.y * PACK_W + held.item.x === index;
      if (same) return this.select(null);
      return this.put(held.item.uid, this.fitAt(held.item.uid, index, this.turns), this.turns);
    }
    if (uid !== null) {
      this.ctx.sound('pick');
      return this.select(uid === this.selected ? null : uid);
    }
    if (held) return this.put(held.item.uid, this.fitAt(held.item.uid, index, this.turns), this.turns);
    this.ctx.inspect(null);
  }

  private trayClick(uid: number, e: MouseEvent): void {
    const keys = e.detail === 0;
    if (this.swallowClick && !keys) { this.swallowClick = false; return; }
    this.ctx.sound('pick');
    this.select(uid === this.selected ? null : uid);
    // From the keyboard, carry straight on to the grid to choose a cell.
    if (keys && this.selected !== null) this.cells[this.cursor]!.focus();
  }

  private arrows(e: KeyboardEvent): void {
    const step = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
    if (!step) return;
    e.preventDefault();
    const x = Math.max(0, Math.min(PACK_W - 1, (this.cursor % PACK_W) + step[0]!));
    const y = Math.max(0, Math.min(PACK_H - 1, Math.floor(this.cursor / PACK_W) + step[1]!));
    this.cells[y * PACK_W + x]!.focus();
  }

  private focusCell(e: FocusEvent): void {
    const index = this.cellOfEvent(e);
    if (index < 0) return;
    this.cells[this.cursor]!.tabIndex = -1;
    this.cursor = index;
    this.cells[index]!.tabIndex = 0;
    if (!(e.target as Element).matches(':focus-visible')) return;
    const held = this.selected === null || !this.free ? null : this.find(this.selected);
    if (held) this.showGhost(held.item.uid, this.fit(held.item.uid, index % PACK_W, Math.floor(index / PACK_W), this.turns), this.turns);
    else {
      const uid = this.uidAt(index);
      this.showLinks(uid ?? this.selected);
      if (this.view?.phase === 'battle') this.ctx.inspect(uid);
    }
  }

  private hover(e: PointerEvent): void {
    if (e.pointerType !== 'mouse' || this.drag) return;
    const uid = this.uidAt(this.cellOfEvent(e));
    for (const [id, node] of this.packEls) node.classList.toggle('mp-item--hover', id === uid);
    clearTimeout(this.hoverTimer);
    this.hoverTimer = window.setTimeout(() => {
      // In portrait the card would cover the foes, so there it's only for a long press or right click.
      if (this.view?.phase === 'battle' && matchMedia('(min-aspect-ratio: 1/1)').matches) this.ctx.inspect(uid);
      this.showLinks(uid ?? this.selected);
    }, uid === null ? 60 : 160);
  }
  private unhover(): void {
    clearTimeout(this.hoverTimer);
    for (const node of this.packEls.values()) node.classList.remove('mp-item--hover');
    if (this.view?.phase === 'battle') this.ctx.inspect(null);
    this.showLinks(this.selected);
  }

  // ---------- Dragging ----------

  private down(e: PointerEvent): void {
    this.swallowClick = false;
    if (e.button !== 0 || this.drag) return;
    const loot = (e.target as Element).closest<HTMLElement>('.mp-loot');
    const uid = loot ? Number(loot.dataset.uid) : this.uidAt(this.cellOfEvent(e));
    if (uid === null) return;
    const found = this.find(uid);
    if (!found) return;
    const source = loot ?? this.packEls.get(uid)!;
    const rect = (loot ? loot.querySelector('.mp-art')! : source.querySelector('.mp-art')!).getBoundingClientRect();
    const clamp = (n: number) => Math.max(0.1, Math.min(0.9, n));
    const drag: Drag = {
      uid, pointer: e.pointerId, sx: e.clientX, sy: e.clientY, px: e.clientX, py: e.clientY, touch: e.pointerType !== 'mouse', source,
      turns: this.selected === uid ? this.turns : found.item.turns,
      fx: clamp((e.clientX - rect.left) / rect.width), fy: clamp((e.clientY - rect.top) / rect.height),
    };
    this.drag = drag;
    // Holding still opens the card instead.
    drag.timer = window.setTimeout(() => {
      this.swallowClick = true;
      this.ctx.inspect(uid, true);
      this.showLinks(uid);
    }, 450);
  }

  private move(e: PointerEvent): void {
    const d = this.drag;
    if (!d || e.pointerId !== d.pointer) return;
    d.px = e.clientX;
    d.py = e.clientY;
    if (d.pan !== undefined) {
      this.trayList.scrollLeft = d.pan - (e.clientX - d.sx);
      return;
    }
    if (!d.float) {
      if (Math.hypot(e.clientX - d.sx, e.clientY - d.sy) < (d.touch ? 9 : 5)) return;
      clearTimeout(d.timer);
      const sideways = Math.abs(e.clientX - d.sx) > 2 * Math.abs(e.clientY - d.sy);
      if (d.touch && sideways && d.source.classList.contains('mp-loot') && this.trayList.scrollWidth > this.trayList.clientWidth) {
        d.pan = this.trayList.scrollLeft;
        this.swallowClick = true;
        return;
      }
      if (!this.free || this.ctx.locked()) {
        if (this.view?.phase === 'battle') this.ctx.toast('The satchel is strapped shut until the fight ends.');
        this.swallowClick = true;
        this.drag = null;
        return;
      }
      d.float = el('div', { className: 'mp-float' });
      this.root.closest('.mp-ui')!.append(d.float);
      this.dressFloat(d);
      d.source.classList.add('mp-item--lifted');
      this.ctx.inspect(null);
      this.ctx.sound('pick');
    }
    this.moveFloat(d);
  }

  private dressFloat(d: Drag): void {
    const it = this.find(d.uid)!.item;
    d.float!.replaceChildren(itemArt(this.ctx.icons, it.id, d.turns, this.cell));
    d.float!.dataset.kind = ITEMS[it.id].kind;
  }

  /** Top-left of the floating item. On touch it rides above the finger so it can be seen. */
  private floatPos(d: Drag): { x: number; y: number; w: number; h: number } {
    const s = sizeOf(this.find(d.uid)!.item.id, d.turns);
    const w = s.w * this.cell, h = s.h * this.cell;
    return { x: d.px - d.fx * w, y: d.touch ? d.py - h - 32 : d.py - d.fy * h, w, h };
  }

  private dropFit(d: Drag): Fit | null {
    const p = this.floatPos(d);
    const b = this.board.getBoundingClientRect();
    const c = this.cell;
    const cx = p.x + p.w / 2, cy = p.y + p.h / 2;
    if (cx < b.left - c / 2 || cx > b.right + c / 2 || cy < b.top - c / 2 || cy > b.bottom + c / 2) return null;
    return this.fit(d.uid, Math.round((p.x - b.left) / c), Math.round((p.y - b.top) / c), d.turns);
  }

  private overTray(d: Drag): boolean {
    const r = this.tray.getBoundingClientRect();
    return !this.tray.hidden && d.px >= r.left && d.px <= r.right && d.py >= r.top && d.py <= r.bottom + 60;
  }

  private moveFloat(d: Drag): void {
    const p = this.floatPos(d);
    const o = this.root.closest('.mp-ui')!.getBoundingClientRect();
    d.float!.style.transform = `translate(${p.x - o.left}px, ${p.y - o.top}px)`;
    // A finger on the tray means "set down", even though the item above it still overlaps the grid.
    const inPack = this.find(d.uid)!.inPack;
    const down = inPack && this.overTray(d);
    const fit = down ? null : this.dropFit(d);
    if (fit) this.showGhost(d.uid, fit, d.turns);
    else this.hideGhost();
    // With a mouse the item sits right on the ghost, so it carries the same mark.
    const state = fit ? this.ghost.dataset.state! : down ? 'down' : '';
    if (d.float!.dataset.state !== state || !d.float!.querySelector('.mp-float__mark')) {
      d.float!.dataset.state = state;
      d.float!.querySelector('.mp-float__mark')?.remove();
      const mark = state === 'ok' ? Check : state === 'swap' ? Repeat : state === 'down' ? ArrowDownToLine : X;
      d.float!.append(el('span', { className: 'mp-float__mark' }, icon(mark, 14)));
    }
    this.tray.classList.toggle('mp-tray--drop', down);
  }

  private showGhost(uid: number, fit: Fit, turns: Turns): void {
    const it = this.find(uid)!.item;
    const state = fit.ok ? 'ok' : fit.over.length ? 'swap' : 'no';
    this.ghost.hidden = false;
    this.ghost.dataset.state = state;
    this.ghost.style.transform = `translate(${fit.x * this.cell}px, ${fit.y * this.cell}px)`;
    // Shape as well as colour: a tick, swap arrows or a cross in every cell.
    this.ghost.replaceChildren(...cellsOf(it.id, turns).map((c) => {
      const node = el('i', {}, icon(state === 'ok' ? Check : state === 'swap' ? Repeat : X, 16));
      node.style.cssText = `left:${c.x * this.cell}px;top:${c.y * this.cell}px`;
      return node;
    }));
    setText(this.live, state === 'ok' ? 'Fits here.' : state === 'swap' ? 'Would swap.' : 'Does not fit.');
  }
  private hideGhost(): void {
    this.ghost.hidden = true;
  }

  private up(e: PointerEvent): void {
    const d = this.drag;
    if (!d || e.pointerId !== d.pointer || e.button !== 0) return;
    clearTimeout(d.timer);
    this.drag = null;
    if (!d.float) return;
    this.swallowClick = true;
    // The click that follows a drag (if any) lands in this task; forget it after.
    window.setTimeout(() => (this.swallowClick = false), 0);
    d.px = e.clientX;
    d.py = e.clientY;
    const inPack = this.find(d.uid)?.inPack;
    const toTray = inPack === true && this.overTray(d);
    const fit = toTray ? null : this.dropFit(d);
    this.tray.classList.remove('mp-tray--drop');
    this.hideGhost();
    const clear = () => {
      d.float!.remove();
      d.source.classList.remove('mp-item--lifted');
    };
    if (fit && (fit.ok || fit.over.length)) {
      clear();
      this.put(d.uid, fit, d.turns);
    } else if (toTray) {
      clear();
      this.ctx.sound('place');
      this.ctx.run((g) => g.lift(d.uid));
    } else {
      this.ctx.sound('deny');
      this.springBack(d);
    }
  }

  private springBack(d: Drag): void {
    const float = d.float!;
    const r = d.source.querySelector('.mp-art')!.getBoundingClientRect();
    const o = this.root.closest('.mp-ui')!.getBoundingClientRect();
    float.classList.add('mp-float--back');
    float.style.transform = `translate(${r.left - o.left}px, ${r.top - o.top}px)`;
    const ms = parseFloat(getComputedStyle(float).transitionDuration) * 1000;
    window.setTimeout(() => {
      float.remove();
      d.source.classList.remove('mp-item--lifted');
    }, ms || 0);
  }

  cancelDrag(): void {
    const d = this.drag;
    if (!d) return;
    clearTimeout(d.timer);
    this.drag = null;
    d.float?.remove();
    d.source.classList.remove('mp-item--lifted');
    this.tray.classList.remove('mp-tray--drop');
    this.hideGhost();
  }

  /** Escape: let go of whatever is held. Returns whether there was anything. */
  escape(): boolean {
    if (this.drag) { this.cancelDrag(); return true; }
    if (this.selected !== null) { this.select(null); return true; }
    return false;
  }
}
