/** Keyboard, mouse, touch and gamepad, all turned into one `Input` for the sim. */
import { Disc3,
  Crosshair, Feather, Flame, FlaskRound, Ghost, Hammer, Hand, Lock, Pause, Shield, Spline, Sword, Wind, type IconNode,
} from 'lucide';
import { el } from '../../../lib/dom';
import { icon, setIcon } from '../../../lib/icon';
import type { GameView, Input, SpiritId, ToolId } from '../types';

export type Device = 'keys' | 'touch' | 'pad';

/** Things that can be pressed; the first four can also be held. */
type Act = 'guard' | 'shoot' | 'heavy' | 'dodge' | 'light' | 'gourd' | 'still' | 'spirit' | 'lock' | 'next' | 'interact';

const STICK = 56; // px: the ring. Push out to it to sprint
const DEAD = 7, FULL = 36; // px: where walking starts and where it's a full run
const FOLLOW = 78; // px: beyond this the ring trails the thumb, so turning back answers at once
const TOUCH_LOOK = 0.0072, MOUSE_LOOK = 0.0026, PAD_YAW = 2.9, PAD_PITCH = 1.7;
export const TOOL_INFO: Record<ToolId, { name: string; cost: number; glyph: IconNode }> = {
  needles: { name: 'Needles', cost: 1, glyph: Feather },
  lance: { name: 'Lance', cost: 2, glyph: Flame },
  thread: { name: 'Thread', cost: 1, glyph: Spline },
  wheel: { name: 'Wheel', cost: 2, glyph: Disc3 },
};
export const SPIRIT_INFO: Record<SpiritId, { name: string; does: string }> = {
  general: { name: 'General', does: 'Rushes ahead with three slashes' },
  abbot: { name: 'Oracle', does: 'A ring of fire beads bursts from you' },
  gaoler: { name: 'Gaoler', does: 'Chains drag light foes in and crack the rest' },
  smith: { name: 'Smith', does: 'A hammer falls ahead and leaves fire' },
  huntress: { name: 'Huntress', does: 'Seven arrows that find their own way' },
};
const MOVES: Record<string, readonly [number, number]> = {
  KeyW: [0, 1], ArrowUp: [0, 1], KeyS: [0, -1], ArrowDown: [0, -1],
  KeyA: [-1, 0], ArrowLeft: [-1, 0], KeyD: [1, 0], ArrowRight: [1, 0],
};
const KEY_ACTS: Record<string, Act> = {
  KeyF: 'heavy', Space: 'dodge', KeyQ: 'shoot', KeyR: 'gourd', KeyC: 'still', KeyV: 'spirit', KeyE: 'interact', Tab: 'lock',
};
const PAD_ACTS: readonly (readonly [number, Act])[] = [
  [0, 'interact'], [1, 'dodge'], [2, 'gourd'], [3, 'still'], [4, 'guard'], [5, 'light'],
  [6, 'shoot'], [7, 'heavy'], [11, 'lock'], [12, 'spirit'], [15, 'next'],
];

/** None where a page isn't allowed to ask, as in some embedded browsers. */
export function standardPad(): Gamepad | null {
  try {
    for (const pad of navigator.getGamepads?.() ?? []) if (pad?.connected && pad.mapping === 'standard') return pad;
  } catch { /* blocked by policy */ }
  return null;
}
const down = (pad: Gamepad, i: number) => {
  const b = pad.buttons[i];
  return !!b && (b.pressed || b.value > 0.4);
};
const dead = (v: number) => (Math.abs(v) < 0.16 ? 0 : (v - Math.sign(v) * 0.16) / 0.84);

interface TouchButton { act: Act; node: HTMLButtonElement; label: HTMLElement; note: HTMLElement; pointer: number | null; x: number; y: number }

export class Controls {
  sensitivity = 1;
  invertY = false;
  private on = true;
  private dev: Device = matchMedia('(pointer: coarse)').matches ? 'touch' : 'keys';
  private listeners: ((device: Device) => void)[] = [];

  private keys = new Set<string>();
  private pressed = new Set<Act>();
  private tool: ToolId | null = null;
  private shift = 0;
  private lookX = 0;
  private lookY = 0;

  private mouse = 0; // buttons bitmask last seen
  /** Where the pointer is across the canvas, -1 to 1, for when it can't be captured. */
  private mouseX = 0;
  private mouseY = 0;
  /** This browser or frame never gives the mouse up to a page. */
  private lockRefused = false;
  private lockFails = 0;
  private askedAt = 0;
  /** One request at a time: a second one while the first is out makes the browser drop both. */
  private asking = false;
  private wheelAt = 0;

  private stick = { id: null as number | null, x: 0, y: 0, dx: 0, dy: 0 };
  private drag = { id: null as number | null, x: 0, y: 0, fromX: 0, at: 0 };
  private buttons: TouchButton[] = [];

  private padPrev: boolean[] = [];
  private padStale = true;
  private flicked = false;

  // What the last view said, for wheel and labels.
  private owned: ToolId[] = ['needles'];
  private current: ToolId = 'needles';
  private locked = false;
  private shown: Record<string, string> = {};

  private layer: HTMLDivElement;
  private base = el('div', { className: 'unrung-bell-stick' }, el('div', { className: 'unrung-bell-stick__knob' }), el('span', {}, 'Move'));
  private pauseButton: HTMLButtonElement;
  private interact!: TouchButton;

  private root: HTMLElement;
  private canvas: HTMLCanvasElement;
  private actions: { pause(): void };

  constructor(root: HTMLElement, canvas: HTMLCanvasElement, actions: { pause(): void }, signal: AbortSignal) {
    this.root = root;
    this.canvas = canvas;
    this.actions = actions;
    this.layer = el('div', { className: 'unrung-bell-touch' }, this.base);
    this.base.setAttribute('aria-hidden', 'true');

    const cluster = el('div', { className: 'unrung-bell-cluster' });
    const row = el('div', { className: 'unrung-bell-row' });
    cluster.append(
      this.button('light', 'Strike', Sword, 'big strike'),
      this.button('guard', 'Parry', Shield, 'big parry'),
      this.button('heavy', 'Heavy', Hammer, 'mid heavy'),
      this.button('dodge', 'Dodge', Wind, 'mid dodge'),
      this.button('shoot', 'Shoot', Crosshair, 'mid shoot'),
    );
    row.append(
      this.button('lock', 'Lock', Lock, 'small lock'),
      this.button('gourd', 'Gourd', FlaskRound, 'small gourd'),
      this.button('still', 'Still', Hand, 'small still'),
      this.button('spirit', 'Spirit', Ghost, 'small spirit'),
      this.button('next', 'Needles', Feather, 'small tool'),
    );
    const interact = this.button('interact', 'Use', Hand, 'interact');
    this.interact = this.buttons[this.buttons.length - 1]!;
    interact.hidden = true;
    this.layer.append(cluster, row, interact);
    this.pauseButton = el('button', { type: 'button', className: 'unrung-bell-pause' }, icon(Pause, 20));
    this.pauseButton.setAttribute('aria-label', 'Pause');
    this.pauseButton.addEventListener('click', () => this.on && this.askPause(), { signal });
    // A second finger's tap makes no click, so pause answers the press itself.
    this.pauseButton.addEventListener('pointerdown', (e) => { if (e.pointerType !== 'mouse' && this.on) { e.preventDefault(); this.askPause(); } }, { signal });
    root.append(this.layer, this.pauseButton);

    const listen = <K extends keyof HTMLElementEventMap>(target: EventTarget, type: K, fn: (e: HTMLElementEventMap[K]) => void, passive = true) =>
      target.addEventListener(type, fn as EventListener, { signal, passive });

    listen(window, 'keydown', (e) => this.keyDown(e), false);
    listen(window, 'keyup', (e) => this.keys.delete(e.code));
    window.addEventListener('blur', () => this.reset(), { signal });
    window.addEventListener('resize', () => this.dropTouches(), { signal });
    document.documentElement.addEventListener('pointerleave', () => { this.mouseX = this.mouseY = 0; }, { signal });
    document.addEventListener('visibilitychange', () => document.hidden && this.reset(), { signal });
    // Capture phase, so the device is right before anything handles the press.
    window.addEventListener('pointerdown', (e) => {
      this.setDevice(e.pointerType === 'mouse' ? 'keys' : 'touch');
      // The first finger down is the only one: anything still held was lost on the way up.
      if (e.pointerType !== 'mouse' && e.isPrimary) this.dropTouches();
    }, { signal, capture: true });

    listen(canvas, 'pointerdown', (e) => this.canvasDown(e), false);
    listen(window, 'pointermove', (e) => this.pointerMove(e));
    listen(window, 'pointerup', (e) => this.pointerEnd(e));
    listen(window, 'pointercancel', (e) => this.pointerEnd(e));
    listen(canvas, 'lostpointercapture', (e) => e.pointerType !== 'mouse' && this.pointerEnd(e));
    listen(canvas, 'contextmenu', (e) => e.preventDefault(), false);
    listen(canvas, 'wheel', (e) => this.wheel(e), false);
    listen(canvas, 'auxclick', (e) => e.preventDefault(), false);
    // Or some phones scroll, zoom or swipe away mid-drag in spite of `touch-action`.
    const still = (e: Event) => { if (this.on && e.cancelable) e.preventDefault(); };
    for (const target of [canvas, this.layer]) {
      target.addEventListener('touchstart', still, { signal, passive: false });
      target.addEventListener('touchmove', still, { signal, passive: false });
    }
    listen(this.layer, 'contextmenu', (e) => e.preventDefault(), false);

    document.addEventListener('pointerlockchange', () => {
      this.asking = false;
      // A lock asked for just before a menu opened can arrive after it.
      if (document.pointerLockElement === canvas) {
        this.lockFails = 0;
        return this.on ? undefined : this.unlock();
      }
      this.mouse = 0;
      // Esc under pointer lock never reaches the page: losing the lock is the only sign.
      if (this.on && this.dev === 'keys') this.askPause();
    }, { signal });
    // Right after Esc browsers say no for a second or so: `look` asks again. Only a run of refusals means never.
    document.addEventListener('pointerlockerror', () => { this.asking = false; if (++this.lockFails >= 12) this.lockRefused = true; }, { signal });
    signal.addEventListener('abort', () => {
      this.unlock();
      this.layer.remove();
      this.pauseButton.remove();
    }, { once: true });
    this.refresh();
  }

  get enabled(): boolean { return this.on; }
  set enabled(value: boolean) {
    if (value === this.on) return;
    this.on = value;
    if (value) {
      // A button held to close a menu must not count again in the game.
      this.padStale = true;
      this.pressed.clear();
      if (this.dev === 'keys' && navigator.userActivation?.isActive) this.lock();
    } else {
      this.reset();
      this.unlock();
    }
    this.refresh();
  }

  get device(): Device { return this.dev; }
  /** Playing with a mouse that isn't captured (Esc, P, a browser cooldown): the screen should say how to get it back. */
  get loose(): boolean { return this.on && this.dev === 'keys' && !this.lockRefused && document.pointerLockElement !== this.canvas; }
  onDevice(listener: (device: Device) => void): void {
    this.listeners.push(listener);
    listener(this.dev);
  }
  private setDevice(device: Device): void {
    if (device === this.dev) return;
    this.dev = device;
    if (device !== 'touch') this.dropTouches();
    this.refresh();
    for (const listener of this.listeners) listener(device);
  }
  private refresh(): void {
    this.layer.hidden = !this.on || this.dev !== 'touch';
    this.pauseButton.hidden = !this.on;
  }

  look(dt: number): { yaw: number; pitch: number } {
    // Take the mouse back as soon as the browser allows, without waiting for a click.
    if (this.loose && navigator.userActivation?.isActive && performance.now() - this.askedAt > (this.asking ? 3000 : 250)) this.lock();
    if (this.on && this.dev === 'keys' && this.lockRefused) {
      // It can't be captured here, so at the edge of the view the camera keeps turning.
      const push = (v: number) => Math.sign(v) * Math.max(0, Math.abs(v) - 0.85) / 0.15;
      this.lookX -= push(this.mouseX) * 2.6 * dt;
      this.lookY -= push(this.mouseY) * 1.2 * dt;
    }
    let yaw = this.lookX, pitch = this.lookY;
    this.lookX = this.lookY = 0;
    const pad = standardPad();
    if (pad && this.on) {
      const x = dead(pad.axes[2] ?? 0), y = dead(pad.axes[3] ?? 0);
      if (this.locked) {
        // Locked, a flick of the stick moves the lock instead of the camera.
        if (Math.abs(x) > 0.7 && !this.flicked) { this.shift = Math.sign(x); this.flicked = true; }
        if (Math.abs(x) < 0.3) this.flicked = false;
      }
      yaw -= x * Math.abs(x) * PAD_YAW * dt;
      pitch -= y * Math.abs(y) * PAD_PITCH * dt;
      if (x || y) this.setDevice('pad');
    }
    if (!this.on) return { yaw: 0, pitch: 0 };
    return { yaw: yaw * this.sensitivity, pitch: pitch * this.sensitivity * (this.invertY ? -1 : 1) };
  }

  read(cameraYaw: number, cameraPitch: number): Input {
    const pad = standardPad();
    let right = 0, up = 0, sprint = false;
    let guard = this.keyHeld('guard') || !!(this.mouse & 2);
    let heavy = this.keyHeld('heavy');
    let shoot = this.keyHeld('shoot');
    for (const button of this.buttons) {
      if (button.pointer === null) continue;
      if (button.act === 'guard') guard = true;
      else if (button.act === 'heavy') heavy = true;
      else if (button.act === 'shoot') shoot = true;
      else if (button.act === 'dodge') sprint = true;
    }

    if (pad) {
      const now = pad.buttons.map((_, i) => down(pad, i));
      if (this.padStale) { this.padPrev = now; this.padStale = false; }
      const pressed = (i: number) => !!now[i] && !this.padPrev[i];
      if (now.some((b, i) => b && !this.padPrev[i])) this.setDevice('pad');
      if (this.on) {
        for (const [i, act] of PAD_ACTS) if (pressed(i)) this.pressed.add(act);
        if (pressed(14)) this.stepTool(-1);
        right += dead(pad.axes[0] ?? 0);
        up -= dead(pad.axes[1] ?? 0);
        guard ||= !!now[4];
        heavy ||= !!now[7];
        shoot ||= !!now[6];
        sprint ||= !!now[1] || !!now[10];
      }
      const start = pressed(9);
      this.padPrev = now;
      if (this.on && start) this.askPause();
    }

    for (const code of this.keys) {
      const move = MOVES[code];
      if (move) { right += move[0]; up += move[1]; }
    }
    sprint ||= this.keys.has('Space') || this.keys.has('ShiftLeft') || this.keys.has('ShiftRight');

    const { dx, dy } = this.stick, pull = Math.hypot(dx, dy);
    if (this.stick.id !== null && pull > DEAD) {
      const power = Math.min(1, 0.3 + (0.7 * (pull - DEAD)) / (FULL - DEAD));
      right += (dx / pull) * power;
      up -= (dy / pull) * power;
      sprint ||= pull >= STICK - 1;
    }
    this.base.classList.toggle('is-sprint', this.stick.id !== null && pull >= STICK - 1);

    const length = Math.max(1, Math.hypot(right, up));
    right /= length;
    up /= length;
    const s = Math.sin(cameraYaw), c = Math.cos(cameraYaw);
    const p = this.pressed;
    // A press that was also released since the last frame still counts as held for this one.
    const input: Input = {
      moveX: up * s - right * c,
      moveZ: up * c + right * s,
      sprintHeld: sprint,
      dodgePressed: p.has('dodge'),
      lightPressed: p.has('light'),
      heavyPressed: p.has('heavy'), heavyHeld: heavy || p.has('heavy'),
      guardPressed: p.has('guard'), guardHeld: guard || p.has('guard'),
      shootPressed: p.has('shoot'), shootHeld: shoot || p.has('shoot'),
      tool: this.tool,
      nextTool: p.has('next'),
      lockPressed: p.has('lock'),
      lockShift: this.shift,
      gourdPressed: p.has('gourd'),
      stillPressed: p.has('still'),
      spiritPressed: p.has('spirit'),
      interactPressed: p.has('interact'),
      aimYaw: cameraYaw,
      aimPitch: cameraPitch,
    };
    this.pressed.clear();
    this.tool = null;
    this.shift = 0;
    if (!this.on) {
      input.moveX = input.moveZ = 0;
      input.sprintHeld = input.heavyHeld = input.guardHeld = input.shootHeld = false;
    }
    return input;
  }

  /** Never while a menu is already up: the host may treat a second ask as "resume". */
  private askPause(): void {
    if (!document.hidden && !this.root.classList.contains('unrung-bell--menu')) this.actions.pause();
  }

  /** Once a frame: keeps the touch buttons saying what they'd do. */
  setView(view: GameView): void {
    const hero = view.hero;
    this.owned = hero.tools;
    this.current = hero.tool;
    this.locked = hero.lock !== null;
    if (this.layer.hidden) return;
    for (const b of this.buttons) {
      switch (b.act) {
        case 'lock':
          if (this.changed('lock', String(this.locked))) b.node.setAttribute('aria-pressed', String(this.locked));
          break;
        case 'gourd':
          if (this.changed('gourd', `${hero.gourd}`)) { b.note.textContent = `${hero.gourd}`; b.node.classList.toggle('is-spent', hero.gourd === 0); }
          break;
        case 'still': this.cooldown(b, 'still', hero.stillCooldown, hero.stillMax); break;
        case 'spirit':
          if (this.changed('has-spirit', `${hero.spirit}`)) {
            b.node.hidden = hero.spirit === null;
            if (hero.spirit) {
              b.label.textContent = SPIRIT_INFO[hero.spirit].name;
              b.node.setAttribute('aria-label', `Call the ${SPIRIT_INFO[hero.spirit].name}`);
            }
          }
          this.cooldown(b, 'spirit', hero.spiritCooldown, hero.spiritMax);
          break;
        case 'next': {
          const info = TOOL_INFO[hero.tool];
          if (this.changed('tool', hero.tool)) { b.label.textContent = info.name; setIcon(b.node, info.glyph); b.note.textContent = `${info.cost} qi`; }
          if (this.changed('tools', `${hero.tools.length}`)) b.node.setAttribute('aria-label', hero.tools.length > 1 ? `Next tool, now ${info.name}` : info.name);
          break;
        }
        case 'shoot':
          if (this.changed('qi', `${hero.qi}|${hero.tool}`)) b.node.classList.toggle('is-spent', hero.qi < TOOL_INFO[hero.tool].cost);
          break;
      }
    }
    const prompt = view.mode === 'play' ? view.prompt : null;
    if (this.changed('prompt', prompt ? prompt.label : '')) {
      this.interact.node.hidden = !prompt;
      if (prompt) this.interact.label.textContent = prompt.label;
      else this.release(this.interact);
    }
  }

  reset(): void {
    this.mouseX = this.mouseY = 0;
    this.keys.clear();
    this.pressed.clear();
    this.tool = null;
    this.shift = 0;
    this.lookX = this.lookY = 0;
    this.mouse = 0;
    this.padStale = true;
    this.dropTouches();
  }

  // ------------------------------------------------------------ internals

  private changed(key: string, value: string): boolean {
    if (this.shown[key] === value) return false;
    this.shown[key] = value;
    return true;
  }
  private cooldown(b: TouchButton, key: string, left: number, max: number): void {
    const seconds = Math.ceil(left);
    if (!this.changed(key, `${seconds}`)) return;
    b.note.textContent = seconds > 0 ? `${seconds} s` : '';
    b.node.classList.toggle('is-spent', seconds > 0);
    b.node.style.setProperty('--wait', String(max > 0 ? Math.min(1, left / max) : 0));
  }

  private button(act: Act, text: string, glyph: IconNode, kind: string): HTMLButtonElement {
    const label = el('span', { className: 'unrung-bell-btn__label' }, text);
    const note = el('span', { className: 'unrung-bell-btn__note' });
    const node = el('button', { type: 'button', className: `unrung-bell-btn ${kind.split(' ').map((k) => `unrung-bell-btn--${k}`).join(' ')}` }, icon(glyph, kind.startsWith('big') ? 26 : 18), label, note);
    const b: TouchButton = { act, node, label, note, pointer: null, x: 0, y: 0 };
    this.buttons.push(b);
    node.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      if (!this.on || e.button > 0) return;
      this.pressed.add(act);
      b.pointer = e.pointerId;
      b.x = e.clientX;
      b.y = e.clientY;
      node.classList.add('is-held');
      try { node.setPointerCapture(e.pointerId); } catch { /* already gone */ }
    });
    const end = (e: PointerEvent) => { if (e.pointerId === b.pointer) this.release(b); };
    node.addEventListener('pointerup', end);
    node.addEventListener('pointercancel', end);
    node.addEventListener('lostpointercapture', end);
    // Enter or Space on a focused button (a pointer press has a detail above 0).
    node.addEventListener('click', (e) => { if (e.detail === 0 && this.on) this.pressed.add(act); });
    return node;
  }
  private release(b: TouchButton): void {
    b.pointer = null;
    b.node.classList.remove('is-held');
  }
  private dropTouches(): void {
    for (const b of this.buttons) this.release(b);
    this.dropStick();
    this.drag.id = null;
  }
  private dropStick(): void {
    this.stick.id = null;
    this.stick.dx = this.stick.dy = 0;
    this.base.style.transform = '';
    (this.base.firstElementChild as HTMLElement).style.transform = '';
    this.base.classList.remove('is-held', 'is-sprint');
  }

  private keyDown(e: KeyboardEvent): void {
    if (e.ctrlKey || e.metaKey || e.altKey || e.defaultPrevented) return;
    const target = e.target as HTMLElement;
    if (target.closest?.('input, select, textarea')) return;
    const { code } = e;
    this.setDevice('keys');
    if (!this.on) return;
    if (code === 'Escape' || code === 'KeyP') {
      e.preventDefault();
      if (!e.repeat) this.askPause();
      return;
    }
    // A focused button keeps its own Space and Enter.
    if (code === 'Space' && target.closest?.('button, a')) return;
    const known = MOVES[code] || KEY_ACTS[code] || code.startsWith('Shift') || /^(Digit[123]|KeyZ|KeyX)$/.test(code);
    if (!known) return;
    e.preventDefault();
    if (e.repeat) return;
    this.keys.add(code);
    const act = KEY_ACTS[code];
    if (act) this.pressed.add(act);
    else if (code === 'KeyZ') this.shift = -1;
    else if (code === 'KeyX') this.shift = 1;
    // By place among those found, so the numbers never have gaps.
    else if (code.startsWith('Digit')) this.tool = this.owned[Number(code.slice(5)) - 1] ?? null;
  }
  private keyHeld(act: Act): boolean {
    for (const code of this.keys) if (KEY_ACTS[code] === act) return true;
    return false;
  }

  private lock(): void {
    if (this.lockRefused || document.pointerLockElement === this.canvas) return;
    if (this.asking && performance.now() - this.askedAt < 3000) return;
    this.askedAt = performance.now();
    this.asking = true;
    try {
      // A promise in newer browsers; nothing in older ones.
      const asked = this.canvas.requestPointerLock() as unknown as Promise<void> | undefined;
      asked?.catch((error: DOMException) => {
        this.asking = false;
        // "Not allowed just yet" (soon after Esc) is worth asking again; anything else isn't.
        if (error.name === 'NotSupportedError' || error.name === 'WrongDocumentError' || (error.name === 'SecurityError' && /sandbox/i.test(error.message))) this.lockRefused = true;
      });
    } catch {
      this.lockRefused = true;
    }
  }
  private unlock(): void {
    if (document.pointerLockElement === this.canvas) document.exitPointerLock();
  }

  private canvasDown(e: PointerEvent): void {
    e.preventDefault();
    if (!this.on) return;
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
    if (e.pointerType === 'mouse') {
      const lockable = !this.lockRefused && document.pointerLockElement !== this.canvas;
      if (lockable) this.lock();
      else try { this.canvas.setPointerCapture(e.pointerId); } catch { /* locked */ }
      // The click that takes the mouse doesn't also swing; middle and right still do.
      this.mouseButtons(e.buttons, lockable);
      return;
    }
    const box = this.canvas.getBoundingClientRect();
    const x = e.clientX - box.left, y = e.clientY - box.top;
    try { this.canvas.setPointerCapture(e.pointerId); } catch { /* already gone */ }
    if (this.stick.id === null && x < box.width * 0.5) {
      this.stick = { id: e.pointerId, x, y, dx: 0, dy: 0 };
      this.base.classList.add('is-held');
      this.base.style.transform = `translate(${x}px, ${y}px)`;
    } else if (this.drag.id === null) {
      this.drag = { id: e.pointerId, x: e.clientX, y: e.clientY, fromX: e.clientX, at: e.timeStamp };
    }
  }

  private mouseButtons(buttons: number, takingLock = false): void {
    const fresh = buttons & ~this.mouse;
    this.mouse = buttons;
    if (fresh & 1 && !takingLock) this.pressed.add('light');
    if (fresh & 2) this.pressed.add('guard');
    if (fresh & 4) this.pressed.add('lock');
  }

  private pointerMove(e: PointerEvent): void {
    if (!this.on) return;
    if (e.pointerType === 'mouse') {
      const locked = document.pointerLockElement === this.canvas;
      // A second mouse button arrives as a move, not another pointerdown.
      if (locked || this.mouse) this.mouseButtons(e.buttons);
      // Captured or not, moving the mouse turns the camera.
      this.addLook(e.movementX, e.movementY, MOUSE_LOOK);
      if (!locked) {
        const box = this.canvas.getBoundingClientRect(), across = (v: number) => Math.min(1, Math.max(-1, v * 2 - 1));
        this.mouseX = across((e.clientX - box.left) / box.width);
        this.mouseY = across((e.clientY - box.top) / box.height);
      }
      return;
    }
    const s = this.stick;
    if (e.pointerId === s.id) {
      const box = this.canvas.getBoundingClientRect();
      s.dx = e.clientX - box.left - s.x;
      s.dy = e.clientY - box.top - s.y;
      const length = Math.hypot(s.dx, s.dy);
      if (length > FOLLOW) {
        const over = 1 - FOLLOW / length;
        s.x += s.dx * over;
        s.y += s.dy * over;
        s.dx -= s.dx * over;
        s.dy -= s.dy * over;
      }
      const reach = Math.min(1, STICK / Math.max(1, Math.hypot(s.dx, s.dy)));
      this.base.style.transform = `translate(${s.x}px, ${s.y}px)`;
      (this.base.firstElementChild as HTMLElement).style.transform = `translate(${s.dx * reach}px, ${s.dy * reach}px)`;
    } else if (e.pointerId === this.drag.id) {
      const d = this.drag;
      this.addLook(e.clientX - d.x, e.clientY - d.y, TOUCH_LOOK);
      d.x = e.clientX;
      d.y = e.clientY;
    } else {
      // Dragging from Shoot aims.
      for (const b of this.buttons) {
        if (b.act !== 'shoot' || b.pointer !== e.pointerId) continue;
        this.addLook(e.clientX - b.x, e.clientY - b.y, TOUCH_LOOK);
        b.x = e.clientX;
        b.y = e.clientY;
      }
    }
  }
  private addLook(dx: number, dy: number, speed: number): void {
    this.lookX -= dx * speed;
    this.lookY -= dy * speed * 0.7;
  }

  private pointerEnd(e: PointerEvent): void {
    if (e.pointerType === 'mouse') {
      this.mouse = e.type === 'pointerup' ? e.buttons : 0;
      return;
    }
    if (e.pointerId === this.stick.id) this.dropStick();
    if (e.pointerId === this.drag.id) {
      // Locked, a quick sideways flick moves the lock along.
      const moved = e.clientX - this.drag.fromX;
      if (this.locked && e.type === 'pointerup' && e.timeStamp - this.drag.at < 250 && Math.abs(moved) > 60) this.shift = Math.sign(moved);
      this.drag.id = null;
    }
  }

  private wheel(e: WheelEvent): void {
    e.preventDefault();
    const way = Math.sign(e.deltaY || e.deltaX);
    if (!this.on || !way || e.timeStamp - this.wheelAt < 140) return;
    this.wheelAt = e.timeStamp;
    if (e.shiftKey && this.locked) this.shift = way;
    else this.stepTool(way);
  }
  private stepTool(way: number): void {
    if (way > 0) { this.pressed.add('next'); return; }
    const owned = this.owned, i = owned.indexOf(this.current);
    if (owned.length > 1) this.tool = owned[(i - 1 + owned.length) % owned.length] ?? null;
  }
}
