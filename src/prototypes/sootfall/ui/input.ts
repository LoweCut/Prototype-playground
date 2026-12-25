import { Crosshair, FlaskRound, Sparkles, Sword, Wind, type IconNode } from 'lucide';
import { el } from '../../../lib/dom';
import { icon } from '../../../lib/icon';

export type InputKind = 'mouse' | 'touch' | 'pad';
type KeyAction = 'bag' | 'pause' | 'wear';
type Slot = -1 | 0 | 1 | 2;

const AIM_MEMORY = 3000; // ms the mouse keeps steering the aim after it last moved
const STICK = 56; // px of travel for full speed
const DEAD = 0.22;

const MOVE: Record<string, [number, number]> = {
  KeyW: [0, 1], ArrowUp: [0, 1], KeyS: [0, -1], ArrowDown: [0, -1],
  KeyA: [-1, 0], ArrowLeft: [-1, 0], KeyD: [1, 0], ArrowRight: [1, 0],
};
const HELD: Record<string, 'attack' | 'shoot'> = { KeyJ: 'attack', KeyK: 'shoot' };

export class Input {
  private readonly keys = new Set<string>();
  private readonly mouse = { left: false, right: false, x: 0, y: 0, at: -Infinity };
  private readonly held = { attack: new Set<number>(), shoot: new Set<number>() };
  private once = { attack: false, shoot: false, dodge: false, flask: false, keepsake: -1 as Slot };
  private stick: { id: number; x: number; y: number; dx: number; dy: number } | null = null;
  private pad = { x: 0, y: 0, attack: false, shoot: false, buttons: [] as boolean[] };
  private readonly base = el('div', { className: 'sootfall__stick' }, el('div', { className: 'sootfall__knob' }));

  constructor(
    private readonly canvas: HTMLElement,
    private readonly touch: HTMLElement,
    signal: AbortSignal,
    private readonly onKey: (action: KeyAction) => void,
  ) {
    this.build(signal);
    const on = <K extends keyof WindowEventMap>(type: K, fn: (e: WindowEventMap[K]) => void) =>
      window.addEventListener(type, fn, { signal });

    on('keydown', (e) => this.keydown(e));
    on('keyup', (e) => this.keys.delete(e.code));
    on('blur', () => this.clear());
    document.addEventListener('visibilitychange', () => document.hidden && this.clear(), { signal });
    on('pointerdown', (e) => this.setKind(e.pointerType === 'mouse' ? 'mouse' : 'touch'));
    on('pointermove', (e) => {
      if (e.pointerType !== 'mouse' || (!e.movementX && !e.movementY)) return;
      this.setKind('mouse');
      this.track(e);
    });
    canvas.addEventListener('pointerdown', (e) => {
      if (e.pointerType !== 'mouse') return;
      e.preventDefault();
      this.track(e);
      this.press(e, true);
    }, { signal });
    // A second button pressed while one is held arrives as pointermove, not pointerdown.
    canvas.addEventListener('pointermove', (e) => {
      if (e.pointerType === 'mouse' && e.button >= 0) this.press(e, true);
    }, { signal });
    on('pointerup', (e) => {
      if (e.pointerType === 'mouse') this.press(e, false);
    });
    for (const node of [canvas, touch]) node.addEventListener('contextmenu', (e) => e.preventDefault(), { signal });

    // Menus open over held buttons, which then never see their release.
    const watch = new MutationObserver(() => this.clear());
    watch.observe(touch, { attributes: true, attributeFilter: ['data-mode', 'data-kind'] });

    let frame = 0;
    const scan = () => {
      this.scanPad();
      frame = requestAnimationFrame(scan);
    };
    frame = requestAnimationFrame(scan);
    signal.addEventListener('abort', () => {
      watch.disconnect();
      cancelAnimationFrame(frame);
    }, { once: true });
  }

  get kind(): InputKind {
    return (this.touch.dataset.kind as InputKind | undefined) ?? 'mouse';
  }

  get pointer(): { x: number; y: number } | null {
    return this.aiming ? { x: this.mouse.x, y: this.mouse.y } : null;
  }

  private get aiming(): boolean {
    return this.kind === 'mouse' && (this.mouse.left || this.mouse.right || performance.now() - this.mouse.at < AIM_MEMORY);
  }

  private setKind(kind: InputKind): void {
    if (this.touch.dataset.kind !== kind) this.touch.dataset.kind = kind;
  }

  private track(e: PointerEvent): void {
    const box = this.canvas.getBoundingClientRect();
    this.mouse.x = e.clientX - box.left;
    this.mouse.y = e.clientY - box.top;
    this.mouse.at = performance.now();
  }

  private press(e: PointerEvent, down: boolean): void {
    const left = (e.buttons & 1) !== 0;
    const right = (e.buttons & 2) !== 0;
    // A click shorter than a frame must still swing once.
    if (down && left && !this.mouse.left) this.once.attack = true;
    if (down && right && !this.mouse.right) this.once.shoot = true;
    this.mouse.left = left;
    this.mouse.right = right;
  }

  private keydown(e: KeyboardEvent): void {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const target = e.target instanceof HTMLElement ? e.target : null;
    if (target?.matches('input[type="text"], textarea, select')) return;
    const mode = this.touch.dataset.mode;
    const code = e.code;

    if (code === 'Escape' || code === 'KeyP') {
      if (!e.repeat) this.onKey('pause');
      return;
    }
    if (code === 'KeyI' || (code === 'Tab' && mode === 'play' && !e.shiftKey)) {
      e.preventDefault();
      if (!e.repeat) this.onKey('bag');
      return;
    }
    if (mode !== 'play') return;
    // Someone tabbing round the HUD gets to press what they've focused.
    if ((code === 'Space' || code === 'Enter') && target?.matches(':is(button, a):focus-visible')) return;

    if (MOVE[code] || HELD[code] || code === 'Space') {
      e.preventDefault();
      this.setKind('mouse');
    }
    if (e.repeat) return;
    this.keys.add(code);
    const held = HELD[code];
    if (held) this.once[held] = true;
    if (code === 'Space') this.once.dodge = true;
    else if (code === 'KeyQ') this.once.flask = true;
    else if (code === 'KeyE') this.onKey('wear');
    else if (code === 'Digit1' || code === 'Numpad1') this.once.keepsake = 0;
    else if (code === 'Digit2' || code === 'Numpad2') this.once.keepsake = 1;
    else if (code === 'Digit3' || code === 'Numpad3') this.once.keepsake = 2;
  }

  /** Floating stick on the left half, action cluster on the right. */
  private build(signal: AbortSignal): void {
    const zone = el('div', { className: 'sootfall__zone' });
    this.base.hidden = true;
    zone.append(this.base);
    const knob = this.base.firstElementChild as HTMLElement;
    zone.addEventListener('pointerdown', (e) => {
      if (this.stick) return;
      e.preventDefault();
      zone.setPointerCapture(e.pointerId);
      const box = zone.getBoundingClientRect();
      this.stick = { id: e.pointerId, x: e.clientX, y: e.clientY, dx: 0, dy: 0 };
      this.base.hidden = false;
      this.base.style.transform = `translate(${e.clientX - box.left}px, ${e.clientY - box.top}px)`;
      knob.style.transform = 'translate(0px, 0px)';
    }, { signal });
    zone.addEventListener('pointermove', (e) => {
      const s = this.stick;
      if (!s || s.id !== e.pointerId) return;
      let dx = (e.clientX - s.x) / STICK;
      let dy = (e.clientY - s.y) / STICK;
      const length = Math.hypot(dx, dy);
      if (length > 1) [dx, dy] = [dx / length, dy / length];
      s.dx = dx;
      s.dy = dy;
      knob.style.transform = `translate(${dx * STICK}px, ${dy * STICK}px)`;
    }, { signal });
    const lift = (e: PointerEvent) => {
      if (this.stick?.id !== e.pointerId) return;
      this.stick = null;
      this.base.hidden = true;
    };
    for (const type of ['pointerup', 'pointercancel', 'lostpointercapture'] as const) zone.addEventListener(type, lift, { signal });

    const cluster = el('div', { className: 'sootfall__cluster' });
    const make = (act: string, label: string, node: IconNode, down: (id: number) => void, up?: (id: number) => void) => {
      const b = el(
        'button',
        { type: 'button', className: `sootfall__touch-button sootfall__touch-button--${act}` },
        el('span', { className: 'sootfall__touch-picture' }, icon(node, act === 'attack' ? 30 : 22)),
        el('span', { className: 'sootfall__touch-label' }, label),
        el('span', { className: 'sootfall__badge' }),
        ...(act === 'shoot' ? [el('span', { className: 'sootfall__refill' })] : []),
        el('span', { className: 'sootfall__sweep' }),
      );
      b.dataset.act = act;
      b.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        b.setPointerCapture(e.pointerId);
        b.classList.add('sootfall__touch-button--down');
        down(e.pointerId);
      }, { signal });
      const release = (e: PointerEvent) => {
        b.classList.remove('sootfall__touch-button--down');
        up?.(e.pointerId);
      };
      for (const type of ['pointerup', 'pointercancel', 'lostpointercapture'] as const) b.addEventListener(type, release, { signal });
      // Enter or Space on a focused button: a click with no pointer behind it.
      b.addEventListener('click', (e) => {
        if (e.detail !== 0) return;
        down(-1);
        up?.(-1);
      }, { signal });
      cluster.append(b);
      return b;
    };
    const hold = (which: 'attack' | 'shoot') => [
      (id: number) => {
        this.held[which].add(id);
        this.once[which] = true;
      },
      (id: number) => void this.held[which].delete(id),
    ] as const;
    make('attack', 'Attack', Sword, ...hold('attack'));
    make('shoot', 'Shoot', Crosshair, ...hold('shoot'));
    make('dodge', 'Dodge', Wind, () => (this.once.dodge = true));
    make('flask', 'Flask', FlaskRound, () => (this.once.flask = true));
    for (const i of [0, 1, 2] as const) {
      make(`keepsake${i}`, `Keepsake ${i + 1}`, Sparkles, () => (this.once.keepsake = i)).hidden = true;
    }
    this.touch.append(zone, cluster);
    signal.addEventListener('abort', () => this.touch.replaceChildren(), { once: true });
  }

  /** Scanned on its own loop so Menu still works while the game isn't polling. */
  private scanPad(): void {
    const gamepad = navigator.getGamepads?.().find((p) => p?.mapping === 'standard');
    if (!gamepad) return;
    const x = gamepad.axes[0] ?? 0;
    const y = gamepad.axes[1] ?? 0;
    const length = Math.hypot(x, y);
    const k = length > DEAD ? Math.min(1, (length - DEAD) / (1 - DEAD)) / length : 0;
    const down = gamepad.buttons.map((b) => b.pressed);
    const hit = (i: number) => down[i] === true && !this.pad.buttons[i];
    if (k > 0 || down.some(Boolean)) this.setKind('pad');
    this.pad.x = x * k;
    this.pad.y = -y * k;
    this.pad.attack = !!down[2];
    this.pad.shoot = !!down[7];
    if (hit(9)) this.onKey('pause');
    if (hit(8)) this.onKey('bag');
    if (this.touch.dataset.mode === 'play') {
      if (hit(2)) this.once.attack = true;
      if (hit(7)) this.once.shoot = true;
      if (hit(0)) this.once.dodge = true;
      if (hit(1)) this.once.flask = true;
      if (hit(3)) this.onKey('wear');
      if (hit(4)) this.once.keepsake = 0;
      if (hit(5)) this.once.keepsake = 1;
      if (hit(6)) this.once.keepsake = 2;
    } else {
      // Menus: the d-pad walks the visible buttons and A presses one.
      const step = (hit(13) || hit(15) ? 1 : 0) - (hit(12) || hit(14) ? 1 : 0);
      if (step) {
        const all = [...(this.touch.parentElement?.querySelectorAll<HTMLElement>('button:not(:disabled), input, a[href]') ?? [])]
          .filter((e) => e.checkVisibility({ visibilityProperty: true }) && !e.closest('[inert]'));
        const at = all.indexOf(document.activeElement as HTMLElement);
        all[(at + step + all.length) % all.length]?.focus({ focusVisible: true } as FocusOptions);
      }
      if (hit(0)) (document.activeElement as HTMLElement | null)?.click();
      if (hit(1)) this.onKey('pause');
    }
    this.pad.buttons = down;
  }

  poll(): {
    move: { x: number; y: number }; attack: boolean; shoot: boolean; dodge: boolean; flask: boolean;
    keepsake: Slot; aiming: boolean;
  } {
    let x = this.pad.x;
    let y = this.pad.y;
    for (const code of this.keys) {
      const m = MOVE[code];
      if (m) [x, y] = [x + m[0], y + m[1]];
    }
    if (this.stick && Math.hypot(this.stick.dx, this.stick.dy) > 0.15) [x, y] = [x + this.stick.dx, y - this.stick.dy];
    const length = Math.hypot(x, y);
    if (length > 1) [x, y] = [x / length, y / length];
    const once = this.once;
    this.once = { attack: false, shoot: false, dodge: false, flask: false, keepsake: -1 };
    return {
      move: { x, y },
      attack: once.attack || this.mouse.left || this.keys.has('KeyJ') || this.held.attack.size > 0 || this.pad.attack,
      shoot: once.shoot || this.mouse.right || this.keys.has('KeyK') || this.held.shoot.size > 0 || this.pad.shoot,
      dodge: once.dodge,
      flask: once.flask,
      keepsake: once.keepsake,
      aiming: this.aiming,
    };
  }

  clear(): void {
    this.keys.clear();
    this.held.attack.clear();
    this.held.shoot.clear();
    this.mouse.left = this.mouse.right = false;
    this.stick = null;
    this.base.hidden = true;
    this.pad.x = this.pad.y = 0;
    this.pad.attack = this.pad.shoot = false;
    this.once = { attack: false, shoot: false, dodge: false, flask: false, keepsake: -1 };
  }
}
