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
  private stick = { id: -1, x: 0, y: 0, dx: 0, dy: 0 };
  private drag = { id: -1, x: 0, y: 0 };
  /** The latest finger down, and the button under it. */
  private press: { id: number; x: number; y: number; button: HTMLButtonElement | null } = { id: -1, x: 0, y: 0, button: null };
  /** A button whose next real click has been dealt with already. */
  private muted: { button: HTMLButtonElement | null; until: number } = { button: null, until: 0 };
  private look = { yaw: 0, pitch: 0 };
  private boostPointer = -1;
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
    // Some phones scroll, zoom or cancel a drag in spite of `touch-action`.
    for (const type of ['touchstart', 'touchmove'] as const) canvas.addEventListener(type, (event) => { if (this.enabled && event.cancelable) event.preventDefault(); }, { signal, passive: false });
    on(stage, 'pointerdown', (event) => {
      if (!this.enabled) return;
      // The first finger down is the only one: whatever was held before got lost (a call, a system swipe).
      if (event.pointerType !== 'mouse' && event.isPrimary) this.letGo();
      const pressed = (event.target as Element).closest?.('button') ?? null;
      this.press = { id: event.pointerId, x: event.clientX, y: event.clientY, button: pressed };
      if (event.target === canvas) this.begin(event);
    });
    on(window, 'pointermove', (event) => {
      const { press } = this;
      // The freight button lies where a thumb rests: dragging from it steers.
      if (this.enabled && !this.onReel && event.pointerId === press.id && press.button?.matches('.deepfreight-traytoggle') && event.pointerType !== 'mouse'
        && this.stick.id < 0 && Math.hypot(event.clientX - press.x, event.clientY - press.y) > 10) {
        this.muted = { button: press.button, until: performance.now() + 1e4 };
        press.button = null;
        this.takeStick(event.pointerId, press.x, press.y);
      }
      if (event.pointerId === this.stick.id) {
        const at = canvas.getBoundingClientRect(), s = this.stick;
        s.dx = event.clientX - at.left - s.x;
        s.dy = event.clientY - at.top - s.y;
        const length = Math.hypot(s.dx, s.dy);
        if (length > STICK) {
          // The ring comes along behind the thumb, so turning back answers at once however far it has wandered.
          const over = 1 - STICK / length;
          s.x += s.dx * over;
          s.y += s.dy * over;
          s.dx -= s.dx * over;
          s.dy -= s.dy * over;
          this.base.style.transform = `translate(${s.x}px, ${s.y}px)`;
        }
        this.knob.style.transform = `translate(${s.dx}px, ${s.dy}px)`;
      } else if (event.pointerId === this.drag.id) {
        const speed = event.pointerType === 'mouse' ? 0.0045 : 0.0075;
        this.look.yaw -= (event.clientX - this.drag.x) * speed;
        this.look.pitch += (event.clientY - this.drag.y) * speed * 0.6;
        this.drag.x = event.clientX;
        this.drag.y = event.clientY;
      }
    });
    for (const type of ['pointerup', 'pointercancel'] as const) {
      on(window, type, (event) => {
        if (event.pointerId === this.stick.id) this.dropStick();
        if (event.pointerId === this.drag.id) this.drag.id = -1;
        if (event.pointerId === this.boostPointer) this.holdBoost(-1);
        if (this.muted.until > performance.now() + 500) this.muted.until = performance.now() + 500;
        // Phones make no click of a second finger's tap, so buttons would be dead while the first one steers.
        const { button } = this.press;
        if (type !== 'pointerup' || event.pointerId !== this.press.id || !button || button === this.boostButton || event.pointerType === 'mouse' || event.isPrimary || !this.enabled) return;
        const box = button.getBoundingClientRect();
        if (event.clientX < box.left || event.clientX > box.right || event.clientY < box.top || event.clientY > box.bottom) return;
        button.click();
        this.muted = { button, until: performance.now() + 500 };
      });
    }
    // The browser's own click after one of the above would press twice.
    stage.addEventListener('click', (event) => {
      if (!event.isTrusted || performance.now() > this.muted.until || !this.muted.button?.contains(event.target as Node)) return;
      event.preventDefault();
      event.stopImmediatePropagation();
    }, { signal, capture: true });
    on(this.boostButton, 'pointerdown', (event) => {
      if (this.boostPointer >= 0) return;
      this.holdBoost(event.pointerId);
    });
    on(this.boostButton, 'contextmenu', (event) => event.preventDefault());
  }

  /** A finger or mouse button on the sea. */
  private begin(event: PointerEvent): void {
    const { stage, canvas, stick, drag } = this;
    if (document.activeElement instanceof HTMLElement && stage.contains(document.activeElement)) document.activeElement.blur();
    if (this.onReel) return this.onReel();
    const id = event.pointerId, x = event.clientX, y = event.clientY, left = (at: number) => at < canvas.clientWidth / 2;
    // The first finger sails, wherever it lands. The next looks about, unless the two came down the wrong way round.
    if (event.pointerType === 'mouse') this.drag = { id, x, y };
    else if (stick.id < 0) this.takeStick(id, x, y);
    else if (drag.id < 0 && left(x) && !left(stick.x)) {
      this.drag = { id: stick.id, x: stick.x + stick.dx, y: stick.y + stick.dy };
      this.takeStick(id, x, y);
    } else if (drag.id < 0) this.drag = { id, x, y };
    // Keeps a mouse drag going outside the window. Touches don't need it, and it throws if the finger is already up.
    if (event.pointerType === 'mouse') canvas.setPointerCapture(id);
  }
  private takeStick(id: number, clientX: number, clientY: number): void {
    const at = this.canvas.getBoundingClientRect(), x = clientX - at.left, y = clientY - at.top;
    this.stick = { id, x, y, dx: 0, dy: 0 };
    this.base.style.transform = `translate(${x}px, ${y}px)`;
    this.knob.style.transform = '';
    this.base.classList.add('is-held');
  }

  /** A thumb is on the stick. */
  get thumb(): boolean {
    return this.stick.id >= 0;
  }

  /** Once a frame. Also polls the gamepad and fires its buttons. */
  read(cameraYaw: number): Input {
    // On touch the float waits where a thumb would look for it.
    this.base.hidden = !this.enabled || !!this.onReel || !this.stage.classList.contains('is-touch');
    let right = 0, up = 0;
    let boost = this.boostPointer >= 0 || this.keys.has('ShiftLeft') || this.keys.has('ShiftRight');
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
    if (pad) {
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
    this.keys.clear();
    if (this.drag.id >= 0 && this.canvas.hasPointerCapture(this.drag.id)) this.canvas.releasePointerCapture(this.drag.id);
    this.letGo();
    this.base.hidden = true;
    this.look = { yaw: 0, pitch: 0 };
  }
  private letGo(): void {
    this.dropStick();
    this.holdBoost(-1);
    this.drag.id = this.press.id = -1;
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
    this.stick = { id: -1, x: 0, y: 0, dx: 0, dy: 0 };
    this.base.style.transform = this.knob.style.transform = '';
    this.base.classList.remove('is-held');
  }
  private holdBoost(id: number): void {
    this.boostPointer = id;
    this.boostButton.classList.toggle('is-held', id >= 0);
  }
  private setTouch(touch: boolean): void {
    this.stage.classList.toggle('is-touch', touch);
  }
}
