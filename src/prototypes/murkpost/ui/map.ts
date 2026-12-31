/** The line map, drawn like a train timetable: stops, rails, and where you are. */
import { BedDouble, Check, Circle, ChevronsDown, CircleQuestionMark, Crown, DoorOpen, Gift, Skull, Store, Swords, TrainFront, type IconNode } from 'lucide';
import { el } from '../../../lib/dom';
import { icon, setIcon } from '../../../lib/icon';
import { reachable } from '../sim/map';
import type { GameView, Room, RoomKind } from '../types';
import { DISTRICTS, folder, roomy, setText, type Ctx } from './common';

const KIND: Record<RoomKind, [IconNode, string]> = {
  start: [TrainFront, 'Start'], fight: [Swords, 'Fight'], elite: [Skull, 'Elite'], chest: [Gift, 'Parcels'], shop: [Store, 'Shop'],
  rest: [BedDouble, 'Rest'], event: [CircleQuestionMark, 'Odd'], stairs: [ChevronsDown, 'Down'], boss: [Crown, 'Boss'],
};
const STEP = 64;

export class MapView {
  readonly root: HTMLElement;
  private title = el('h2', { className: 'mp-sheet__title' });
  private scroll = el('div', { className: 'mp-map__scroll' });
  private field = el('div', { className: 'mp-map__field' });
  private rails = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  private nodes = new Map<number, HTMLButtonElement>();
  private fold: ReturnType<typeof folder>;
  private shape = '';
  private zoom = 1;

  constructor(private ctx: Ctx) {
    this.rails.setAttribute('class', 'mp-map__rails');
    this.rails.setAttribute('aria-hidden', 'true');
    this.field.append(this.rails);
    this.scroll.append(this.field);
    const head = el('header', { className: 'mp-sheet__head' }, this.title);
    this.root = el('section', { className: 'mp-sheet mp-map' }, head, this.scroll);
    this.root.setAttribute('aria-label', 'Line map');
    this.fold = folder(this.root, this.scroll, 'Map', ctx.sound);
    head.append(this.fold.button);
    const ro = new ResizeObserver(() => this.fit());
    ro.observe(this.scroll);
    ctx.signal.addEventListener('abort', () => ro.disconnect(), { once: true });
  }

  /** With room to spare, the whole line grows to fill the sheet. */
  private fit(): void {
    const w = parseFloat(this.field.style.width), h = parseFloat(this.field.style.height);
    if (!w || !this.scroll.clientWidth) return;
    this.zoom = roomy() ? Math.max(1, Math.min(2.6, (this.scroll.clientWidth - 24) / w, (this.scroll.clientHeight - 24) / h)) : 1;
    this.field.style.zoom = String(this.zoom);
  }

  show(on: boolean): void {
    this.root.hidden = !on;
  }

  sync(v: GameView): void {
    setText(this.title, `Floor ${v.floor + 1}: ${DISTRICTS[v.district]}`);
    const here = v.rooms.find((r) => r.id === v.room);
    // The whole line is drawn so there's a route to plan, but only the way out is named before it's near.
    const shown = v.rooms;
    const known = (r: Room) => r.seen || r.id === v.room || !!here?.links.includes(r.id) || r.kind === 'stairs' || r.kind === 'boss';
    const xs = v.rooms.map((r) => r.x), ys = v.rooms.map((r) => r.y);
    const minX = Math.min(...xs), minY = Math.min(...ys);
    const pos = (r: Room) => ({ x: (r.x - minX) * STEP + STEP / 2, y: (r.y - minY) * STEP + STEP / 2 });
    const w = (Math.max(...xs) - minX + 1) * STEP, h = (Math.max(...ys) - minY + 1) * STEP;
    this.field.style.width = `${w}px`;
    this.field.style.height = `${h}px`;
    this.rails.setAttribute('viewBox', `0 0 ${w} ${h}`);

    const ids = new Set(shown.map((r) => r.id));
    let d = '';
    for (const r of shown) for (const id of r.links) {
      const n = v.rooms.find((q) => q.id === id);
      if (!n || !ids.has(id) || (id < r.id && n.links.includes(r.id))) continue;
      const a = pos(r), b = pos(n);
      d += `M${a.x} ${a.y}L${b.x} ${b.y}`;
    }
    const shape = `${v.floor}:${d}`;
    if (shape !== this.shape) {
      this.shape = shape;
      this.rails.replaceChildren(...['mp-rail', 'mp-rail__gap'].map((cls) => {
        const p = document.createElementNS('http://www.w3.org/2000/svg', 'path');
        p.setAttribute('class', cls);
        p.setAttribute('d', d);
        return p;
      }));
    }

    const can = reachable(v.rooms as Room[], v.room);
    can.delete(v.room);
    for (const [id, node] of this.nodes) if (!ids.has(id) || node.dataset.floor !== `${v.seed}.${v.floor}`) {
      node.remove();
      this.nodes.delete(id);
    }
    for (const r of shown) {
      let node = this.nodes.get(r.id);
      if (!node) {
        node = el('button', { type: 'button', className: 'mp-stop' }, icon(KIND[r.kind][0], 18), el('span'));
        node.dataset.floor = `${v.seed}.${v.floor}`;
        const id = r.id;
        node.addEventListener('click', () => {
          this.ctx.sound('tap');
          this.ctx.run((g) => g.move(id));
        });
        this.nodes.set(r.id, node);
        this.field.append(node);
      }
      const current = r.id === v.room;
      const [kindIcon, name]: [IconNode, string] = known(r) ? KIND[r.kind] : [Circle, '···'];
      const state = `${known(r)},${r.kind},${r.done},${current}`;
      if (node.dataset.state !== state) {
        node.dataset.state = state;
        setIcon(node, current ? DoorOpen : r.done && r.kind !== 'stairs' && r.kind !== 'start' && r.kind !== 'shop' ? Check : kindIcon);
        setText(node.querySelector('span')!, current ? 'Here' : name);
      }
      node.classList.toggle('mp-stop--here', current);
      node.classList.toggle('mp-stop--unknown', !known(r));
      node.classList.toggle('mp-stop--done', r.done && !current);
      node.classList.toggle('mp-stop--can', can.has(r.id));
      node.disabled = !can.has(r.id);
      if (current) node.setAttribute('aria-current', 'location');
      else node.removeAttribute('aria-current');
      node.setAttribute('aria-label', `${known(r) ? name : 'Unknown stop'}${current ? ', you are here' : r.done ? ', cleared' : ''}${can.has(r.id) ? ', go' : ''}`);
      const p = pos(r);
      node.style.left = `${p.x}px`;
      node.style.top = `${p.y}px`;
    }
    this.fit();
    const at = `${v.floor}:${v.room}`;
    if (here && this.scroll.dataset.at !== at && this.scroll.clientWidth) {
      this.scroll.dataset.at = at;
      const p = pos(here);
      this.scroll.scrollTo({ left: p.x * this.zoom - this.scroll.clientWidth / 2, top: p.y * this.zoom - this.scroll.clientHeight / 2 });
    }
  }
}
