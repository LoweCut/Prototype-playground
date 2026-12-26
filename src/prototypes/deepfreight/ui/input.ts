/** Keyboard, mouse, touch and gamepad, all turned into one `Input` for the sim. */
import { Zap } from 'lucide';
import { el } from '../../../lib/dom';
import { icon } from '../../../lib/icon';
import type { Input } from '../types';

export interface ControlActions {
  interact(): void;
  ability(): void;
  openHold(): void;
  pause(): void;
}

const STICK = 52; // px the float can leave the middle by
/** No finger. Not -1: iPhones can number touches below zero. */
const NONE = null;
type Id = number | null;
interface Finger { id: number; x: number; y: number; target: Element; mouse: boolean; /** The only one down. */ first: boolean }
const SLACK = 6, FULL = 30; // px from the middle: where the engine starts, and where it's flat out
const MOVES: Record<string, readonly [number, number]> = {
  KeyW: [0, 1], ArrowUp: [0, 1], KeyS: [0, -1], ArrowDown: [0, -1],
  KeyA: [-1, 0], ArrowLeft: [-1, 0], KeyD: [1, 0], ArrowRight: [1, 0],
};
const PAD = { interact: 0, ability: 2, hold: 3, boost: 7, pause: 9 };

/** None where a page isn't allowed to ask, as in some embedded browsers. */
function gamepads(): (Gamepad | null)[] {
  try {
    return [...(navigator.getGamepads?.() ?? [])];
  } catch {
    return [];
  }
}

/** Screen-space steering (right, up) to world space. The camera looks along (sin yaw, cos yaw), so its right is (-cos yaw, sin yaw). */
export function steer(right: number, up: number, yaw: number): { moveX: number; moveZ: number } {
  const s = Math.sin(yaw), c = Math.cos(yaw);
  return { moveX: up * s - right * c, moveZ: up * c + right * s };
}

export class Controls {
  /** False while a menu or panel is up: nothing reaches the game, though held keys are still tracked. */
  enabled = true;
  /** Set while a minigame is up. Then a tap on the sea, Space or the interact key reels. */
  onReel: (() => void) | null = null;
  readonly boostButton = el('button', { type: 'button', className: 'btn deepfreight-round deepfreight-boost' }, icon(Zap, 22), el('span', {}, 'Boost'));

  private keys = new Set<string>();
  private stick = { id: NONE as Id, x: 0, y: 0, dx: 0, dy: 0 };
  private drag = { id: NONE as Id, x: 0, y: 0 };
  /** The latest finger down, and the button under it. */
  private press: { id: Id; x: number; y: number; button: HTMLButtonElement | null } = { id: NONE, x: 0, y: 0, button: null };
  /** A button whose next real click has been dealt with already. */
  private muted: { button: HTMLButtonElement | null; until: number } = { button: null, until: 0 };
  private look = { yaw: 0, pitch: 0 };
  private boostPointer: Id = NONE;
  /** This browser sends touch events. */
  private touches = false;
  /** For the check screen. */
  private count = { touchstart: 0, touchmove: 0, touchend: 0, touchcancel: 0, cancel: 0, reset: 0, down: 0 };
  private padUsed = false;
  private pad: boolean[] = [];
  private padLook = { x: 0, y: 0 };
  private lastLook = performance.now();
  private base = el('div', { className: 'deepfreight-stick', hidden: true }, el('div', { className: 'deepfreight-stick__knob' }));
  private knob = this.base.firstElementChild as HTMLElement;

  constructor(private stage: HTMLElement, private canvas: HTMLCanvasElement, private actions: ControlActions, signal: AbortSignal) {
    this.base.setAttribute('aria-hidden', 'true');
    stage.append(this.base, this.boostButton);
    this.setTouch(matchMedia('(pointer: coarse)').matches);
    const on = <K extends keyof WindowEventMap>(target: EventTarget, type: K, handler: (event: WindowEventMap[K]) => void) =>
      target.addEventListener(type, handler as EventListener, { signal });

    on(window, 'keydown', (event) => this.onKey(event));
    on(window, 'keyup', (event) => this.keys.delete(event.code));
    on(window, 'blur', () => this.reset());
    on(document, 'visibilitychange' as 'blur', () => document.hidden && this.reset());
    on(window, 'pointerdown', (event) => this.setTouch(event.pointerType !== 'mouse'));

    on(canvas, 'contextmenu', (event) => event.preventDefault());
    // Fingers come as touch events where there are any. Each one lists every finger on the glass, so none gets lost, and
    // they go on when a browser cancels the pointer for a gesture of its own. Pointer events are the mouse, and a spare.
    const finger = (event: PointerEvent) => event.pointerType !== 'mouse' && !this.touches;
    const pointer = (event: PointerEvent): Finger => ({ id: event.pointerId, x: event.clientX, y: event.clientY, target: event.target as Element, mouse: event.pointerType === 'mouse', first: event.isPrimary });
    const touch = (t: Touch, first: boolean): Finger => ({ id: t.identifier, x: t.clientX, y: t.clientY, target: t.target as Element, mouse: false, first });
    on(stage, 'pointerdown', (event) => { if (event.pointerType === 'mouse' || finger(event)) this.down(pointer(event)); });
    on(window, 'pointermove', (event) => { if (event.pointerType === 'mouse' || finger(event)) this.move(pointer(event)); });
    on(window, 'pointerup', (event) => { if (event.pointerType === 'mouse' || finger(event)) this.up(pointer(event), true); });
    on(window, 'pointercancel', (event) => {
      this.count.cancel++;
      if (finger(event)) this.up(pointer(event), false);
    });
    const listen = (type: 'touchstart' | 'touchmove' | 'touchend' | 'touchcancel', handler: (event: TouchEvent) => void) =>
      stage.addEventListener(type, (event) => {
        this.count[type]++;
        // Or some phones scroll, zoom or swipe away mid-drag in spite of `touch-action`.
        if (event.target === canvas && this.enabled && event.cancelable) event.preventDefault();
        handler(event);
      }, { signal, passive: false });
    listen('touchstart', (event) => {
      if (!this.touches) {
        // The same finger has just come down as a pointer.
        this.touches = true;
        this.letGo();
      }
      const first = event.touches.length === event.changedTouches.length;
      [...event.changedTouches].forEach((t, i) => this.down(touch(t, first && i === 0)));
    });
    listen('touchmove', (event) => { for (const t of event.changedTouches) this.move(touch(t, event.touches.length === 1)); });
    const ended = (event: TouchEvent, tapped: boolean) => { for (const t of event.changedTouches) this.up(touch(t, event.touches.length === 0), tapped); };
    listen('touchend', (event) => ended(event, true));
    listen('touchcancel', (event) => ended(event, false));
    // The browser's own click after one of the above would press twice.
    stage.addEventListener('click', (event) => {
      if (!event.isTrusted || performance.now() > this.muted.until || !this.muted.button?.contains(event.target as Node)) return;
      event.preventDefault();
      event.stopImmediatePropagation();
    }, { signal, capture: true });
    on(this.boostButton, 'contextmenu', (event) => event.preventDefault());
  }

  private down(at: Finger): void {
    this.count.down++;
    if (!this.enabled) return;
    // The first finger down is the only one: whatever was held before got lost.
    if (!at.mouse && at.first) this.letGo();
    const button = at.target.closest?.('button') ?? null;
    this.press = { id: at.id, x: at.x, y: at.y, button };
    if (button === this.boostButton) return this.boostPointer === NONE ? this.holdBoost(at.id) : undefined;
    if (at.target !== this.canvas) return;
    const { stage, stick, drag } = this;
    if (document.activeElement instanceof HTMLElement && stage.contains(document.activeElement)) document.activeElement.blur();
    if (this.onReel) return this.onReel();
    const left = (x: number) => x < this.canvas.clientWidth / 2;
    // The first finger sails, wherever it lands. The next looks about, unless the two came down the wrong way round.
    if (at.mouse) {
      this.drag = { id: at.id, x: at.x, y: at.y };
      this.canvas.setPointerCapture(at.id); // keeps the drag going outside the window
    } else if (stick.id === NONE) this.takeStick(at.id, at.x, at.y);
    else if (drag.id === NONE && left(at.x) && !left(stick.x)) {
      this.drag = { id: stick.id, x: stick.x + stick.dx, y: stick.y + stick.dy };
      this.takeStick(at.id, at.x, at.y);
    } else if (drag.id === NONE) this.drag = { id: at.id, x: at.x, y: at.y };
  }

  private move(at: Finger): void {
    const { press, stick: s, drag } = this;
    if (this.enabled && !this.onReel && !at.mouse && s.id === NONE && drag.id !== at.id) {
      // The freight button lies where a thumb rests: dragging from it steers.
      if (at.id === press.id && press.button?.matches('.deepfreight-traytoggle')) {
        if (Math.hypot(at.x - press.x, at.y - press.y) > 10) {
          this.muted = { button: press.button, until: performance.now() + 1e4 };
          press.button = null;
          this.takeStick(at.id, press.x, press.y);
        }
        // A finger that was already down when a menu closed, or that something made us let go of.
      } else if (this.touches && at.target === this.canvas) this.takeStick(at.id, at.x, at.y);
    }
    if (at.id === s.id && !at.mouse) {
      const box = this.canvas.getBoundingClientRect(), hold = this.stick;
      hold.dx = at.x - box.left - hold.x;
      hold.dy = at.y - box.top - hold.y;
      const length = Math.hypot(hold.dx, hold.dy);
      if (length > STICK) {
        // The ring comes along behind the thumb, so turning back answers at once however far it has wandered.
        const over = 1 - STICK / length;
        hold.x += hold.dx * over;
        hold.y += hold.dy * over;
        hold.dx -= hold.dx * over;
        hold.dy -= hold.dy * over;
        this.base.style.transform = `translate(${hold.x}px, ${hold.y}px)`;
      }
      this.knob.style.transform = `translate(${hold.dx}px, ${hold.dy}px)`;
    } else if (at.id === drag.id) {
      const speed = at.mouse ? 0.0045 : 0.0075;
      this.look.yaw -= (at.x - drag.x) * speed;
      this.look.pitch += (at.y - drag.y) * speed * 0.6;
      drag.x = at.x;
      drag.y = at.y;
    }
  }

  private up(at: Finger, tapped: boolean): void {
    if (at.id === this.stick.id) this.dropStick();
    if (at.id === this.drag.id) this.drag.id = NONE;
    if (at.id === this.boostPointer) this.holdBoost(NONE);
    if (this.muted.until > performance.now() + 500) this.muted.until = performance.now() + 500;
    // Phones make no click of a second finger's tap, so buttons would be dead while the first one steers.
    const { button } = this.press;
    if (!tapped || at.id !== this.press.id || !button || button === this.boostButton || at.mouse || at.first || !this.enabled) return;
    const box = button.getBoundingClientRect();
    if (at.x < box.left || at.x > box.right || at.y < box.top || at.y > box.bottom) return;
    button.click();
    this.muted = { button, until: performance.now() + 500 };
  }
  private takeStick(id: number, clientX: number, clientY: number): void {
    const at = this.canvas.getBoundingClientRect(), x = clientX - at.left, y = clientY - at.top;
    this.stick = { id, x, y, dx: 0, dy: 0 };
    this.base.style.transform = `translate(${x}px, ${y}px)`;
    this.knob.style.transform = '';
    this.base.classList.add('is-held');
  }

  /** What the browser has been sending, for the check screen. */
  get report(): string {
    const { count: c, stick: s } = this;
    return `touch start ${c.touchstart} move ${c.touchmove} end ${c.touchend} cancel ${c.touchcancel} · pointer cancel ${c.cancel}\n`
      + `down ${c.down} reset ${c.reset} · finger ${s.id ?? 'none'} · stick ${Math.round(s.dx)}, ${Math.round(s.dy)} · pads ${gamepads().filter(Boolean).length}`;
  }

  /** A thumb is on the stick. */
  get thumb(): boolean {
    return this.stick.id !== NONE;
  }

  /** Once a frame. Also polls the gamepad and fires its buttons. */
  read(cameraYaw: number): Input {
    // On touch the float waits where a thumb would look for it.
    this.base.hidden = !this.enabled || !!this.onReel || !this.stage.classList.contains('is-touch');
    let right = 0, up = 0;
    let boost = this.boostPointer !== NONE || this.keys.has('ShiftLeft') || this.keys.has('ShiftRight');
    for (const code of this.keys) {
      const move = MOVES[code];
      if (move) (right += move[0]), (up += move[1]);
    }
    const { dx, dy } = this.stick, pull = Math.hypot(dx, dy);
    if (pull > SLACK) {
      const power = Math.min(1, 0.35 + (0.65 * (pull - SLACK)) / (FULL - SLACK));
      right += (dx / pull) * power;
      up -= (dy / pull) * power;
    }

    const pad = gamepads().find((p) => p?.connected && p.mapping === 'standard');
    this.padLook.x = this.padLook.y = 0;
    // Some phones list a gamepad that isn't one, so there it has to press something before it may steer.
    if (pad?.buttons.some((b) => b.pressed)) this.padUsed = true;
    if (pad && (this.padUsed || !this.stage.classList.contains('is-touch'))) {
      const axis = (i: number) => {
        const v = pad.axes[i] ?? 0;
        return Math.abs(v) < 0.16 ? 0 : (v - Math.sign(v) * 0.16) / 0.84;
      };
      right += axis(0);
      up -= axis(1);
      this.padLook = { x: axis(2), y: axis(3) };
      const down = pad.buttons.map((b) => b.pressed || b.value > 0.4);
      const pressed = (i: number) => !!down[i] && !this.pad[i];
      boost ||= !!down[PAD.boost];
      if (pressed(PAD.pause)) this.actions.pause();
      if (this.enabled) {
        if (pressed(PAD.interact)) (this.onReel ?? this.actions.interact)();
        if (pressed(PAD.ability)) this.actions.ability();
        if (pressed(PAD.hold)) this.actions.openHold();
      }
      this.pad = down;
    }
    if (!this.enabled) return { moveX: 0, moveZ: 0, boost: false };
    const length = Math.max(1, Math.hypot(right, up));
    return { ...steer(right / length, up / length, cameraYaw), boost };
  }

  /** How far to turn the camera since the last call, in radians: pass it to `ChaseCamera.turn`. */
  lookDelta(): { yaw: number; pitch: number } {
    const now = performance.now(), dt = Math.min(0.1, (now - this.lastLook) / 1000);
    this.lastLook = now;
    const out = this.enabled ? { yaw: this.look.yaw - this.padLook.x * dt * 2.6, pitch: this.look.pitch + this.padLook.y * dt * 1.2 } : { yaw: 0, pitch: 0 };
    this.look = { yaw: 0, pitch: 0 };
    return out;
  }

  /** Let go of everything: call it when a menu or panel opens. */
  reset(): void {
    this.count.reset++;
    this.keys.clear();
    if (this.drag.id !== NONE && this.canvas.hasPointerCapture(this.drag.id)) this.canvas.releasePointerCapture(this.drag.id);
    this.letGo();
    this.base.hidden = true;
    this.look = { yaw: 0, pitch: 0 };
  }
  private letGo(): void {
    this.dropStick();
    this.holdBoost(NONE);
    this.drag.id = this.press.id = NONE;
  }

  private onKey(event: KeyboardEvent): void {
    if (event.metaKey || event.ctrlKey || event.altKey) return;
    const target = event.target as HTMLElement;
    if (target.closest?.('input, select, textarea')) return;
    const { code } = event;
    if (code === 'Escape' && !event.repeat) {
      if (!event.defaultPrevented) this.actions.pause();
      return;
    }
    if (!this.enabled) return;
    const onControl = !!target.closest?.('button, a');
    if (MOVES[code] || code.startsWith('Shift')) {
      this.keys.add(code);
      if (code.startsWith('Arrow')) event.preventDefault();
      return;
    }
    // A focused button keeps its own Space and Tab.
    const isUse = code === 'KeyE' || (code === 'Space' && !onControl);
    const isHold = code === 'KeyI' || (code === 'Tab' && !event.shiftKey && !onControl);
    if (!isUse && !isHold && code !== 'KeyQ') return;
    event.preventDefault();
    if (event.repeat) return;
    if (isUse) (this.onReel ?? this.actions.interact)();
    else if (this.onReel) return;
    else if (isHold) this.actions.openHold();
    else this.actions.ability();
  }
  private dropStick(): void {
    this.stick = { id: NONE, x: 0, y: 0, dx: 0, dy: 0 };
    this.base.style.transform = this.knob.style.transform = '';
    this.base.classList.remove('is-held');
  }
  private holdBoost(id: Id): void {
    this.boostPointer = id;
    this.boostButton.classList.toggle('is-held', id !== NONE);
  }
  private setTouch(touch: boolean): void {
    this.stage.classList.toggle('is-touch', touch);
  }
}
