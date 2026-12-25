/** Whatever `view.mode` calls for: reeling, the hold, the dock or three parcels. */
import { el } from '../../../lib/dom';
import type { GameCommands, GameEvent, GameView, Mode } from '../types';
import { Choice } from './choice';
import { Dock } from './dock';
import { CatchCard, Fishing } from './fishing';
import { HoldGrid } from './hold';
import { setText, trapFocus } from './kit';

export class Panels {
  private fishing: Fishing;
  private catch = new CatchCard();
  private stow: HoldGrid;
  private stowRoot: HTMLElement;
  private stowHead: HTMLElement;
  private stowTitle = el('h2', { className: 'deepfreight-stow__title' }, 'Hold');
  private dock: Dock;
  private choice: Choice;
  private status = el('div', { className: 'visually-hidden' });
  private mode: Mode = 'sail';
  private release: (() => void) | null = null;
  private view: GameView | null = null;

  constructor(private root: HTMLElement, private commands: GameCommands, signal: AbortSignal) {
    this.status.setAttribute('role', 'status');
    const announce = (text: string) => setText(this.status, text);
    this.fishing = new Fishing(commands);
    this.stow = new HoldGrid(commands, { onDone: () => commands.closeHold(), announce }, signal);
    this.stowHead = el('div', { className: 'deepfreight-stow__head' }, this.stowTitle);
    this.stowRoot = el('section', { className: 'deepfreight-stow deepfreight-modal', hidden: true }, el('div', { className: 'deepfreight-panel deepfreight-stow__card' }, this.stowHead, this.stow.root));
    this.stowRoot.setAttribute('aria-label', 'Hold');
    this.dock = new Dock(commands, announce, signal);
    this.choice = new Choice(commands);
    for (const modal of this.modals) modal.setAttribute('role', 'dialog');
    root.append(this.fishing.root, this.catch.root, ...this.modals, this.status);
    // First in line, so a key a panel uses never also reaches the boat.
    window.addEventListener('keydown', (e) => this.onKey(e), { signal, capture: true });
  }
  private get modals(): HTMLElement[] { return [this.stowRoot, this.dock.root, this.choice.root]; }

  handle(events: readonly GameEvent[], view: GameView): void {
    for (const event of events) {
      if (event.type === 'caught') setText(this.status, this.catch.show(event.fish, event.aberrant, event.value));
      this.fishing.handle(event, view);
      if (view.mode === 'dock') this.dock.handle(event);
    }
  }

  update(view: GameView, dt: number): void {
    this.view = view;
    if (view.mode !== this.mode) this.enter(view);
    if (view.mode === 'fishing') this.fishing.update(view, dt);
    else if (view.mode === 'stow') this.stow.update(view);
    else if (view.mode === 'dock') this.dock.update(view, dt);
    else if (view.mode === 'choice') this.choice.update(view);
    this.catch.update(dt, view.mode === 'stow');
  }

  private enter(view: GameView): void {
    const { mode } = view;
    this.mode = mode;
    this.release?.();
    this.release = null;
    this.fishing.hide();
    this.dock.hide();
    this.choice.hide();
    this.stowRoot.hidden = true;
    // The catch heads the hold while it waits for a place, and floats over the sea otherwise.
    const heads = mode === 'stow' && this.catch.busy && !!view.hold.pending;
    (heads ? this.stowHead : this.root).append(this.catch.root);
    if (!heads && mode !== 'sail' && mode !== 'fishing') this.catch.hide();
    this.stowTitle.classList.toggle('visually-hidden', heads);

    if (mode === 'fishing') this.fishing.show(view);
    else if (mode === 'stow') {
      this.stowRoot.hidden = false;
      this.stow.open(view);
      this.release = trapFocus(this.stowRoot, this.stow.grid);
    } else if (mode === 'dock') {
      this.dock.show(view);
      this.release = trapFocus(this.dock.root, this.dock.main);
    } else if (mode === 'choice') {
      setText(this.status, this.choice.show(view));
      this.release = trapFocus(this.choice.root, this.choice.title);
    }
  }

  private onKey(e: KeyboardEvent): void {
    const at = document.activeElement, dialog = at?.closest<HTMLElement>('[role=dialog]');
    if (!this.view || e.metaKey || e.ctrlKey || e.altKey) return;
    // Something else is on top, such as the pause menu.
    if (at && at !== document.body && (!this.root.contains(at) || (dialog && !this.modals.includes(dialog)))) return;
    if (!this.use(e, this.view)) return;
    e.preventDefault();
    e.stopPropagation();
  }
  /** True if the panel took the key. Esc at the dock and over parcels is left for the pause menu. */
  private use(e: KeyboardEvent, view: GameView): boolean {
    const esc = e.code === 'Escape' && !e.repeat;
    if (view.mode === 'fishing' && esc) { this.commands.stopFishing(); return true; }
    if (view.mode === 'stow') {
      if (this.stow.onKey(e)) return true;
      if (!esc && e.code !== 'KeyI') return false;
      if (esc && this.stow.cancel()) return true;
      if (view.hold.pending) this.stow.nag();
      else this.commands.closeHold();
      return true;
    }
    if (view.mode === 'dock') return this.dock.hold.onKey(e) || (esc && this.dock.hold.cancel());
    return view.mode === 'choice' && this.choice.onKey(e);
  }

  dispose(): void {
    this.release?.();
    for (const node of [this.fishing.root, this.catch.root, ...this.modals, this.status]) node.remove();
  }
}
