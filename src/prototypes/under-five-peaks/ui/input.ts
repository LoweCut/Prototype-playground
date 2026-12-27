/** Keyboard and mouse, gamepad and touch, turned into one `Input` per step. */
import { ArrowUp, FlaskRound, Hammer, Pickaxe, Swords, Wind, type IconNode } from 'lucide';
import { ITEMS } from '../data/items';
import type { Input, State, Vec } from '../types';
import { icon } from '../../../lib/icon';
import { el } from '../../../lib/dom';
import { div, span, type Device } from './dom';

export type UiKey = 'bag' | 'craft' | 'map' | 'pause' | 'wear' | 'back' | 'accept' | 'tabLeft' | 'tabRight';
export interface ControlCallbacks { key(key: UiKey): void; device(device: Device): void; wall(on: boolean): void; /** arrows or d-pad in a menu */ nav(dx: number, dy: number): void }

type Act = 'jump' | 'dodge' | 'strike' | 'heavy' | 'dig' | 'interact' | 'sip';
const KEYS: Record<string, Act> = {
  Space: 'jump', ShiftLeft: 'dodge', ShiftRight: 'dodge', KeyL: 'dodge', KeyQ: 'heavy', KeyF: 'heavy', KeyJ: 'strike', KeyK: 'dig', KeyE: 'interact', KeyR: 'sip',
};
const MOVE: Record<string, [number, number]> = {
  KeyA: [-1, 0], ArrowLeft: [-1, 0], KeyD: [1, 0], ArrowRight: [1, 0], KeyW: [0, 1], ArrowUp: [0, 1], KeyS: [0, -1], ArrowDown: [0, -1],
};
const POWERS = ['KeyZ', 'KeyX', 'KeyC'];
const STICK = 52;            // px of travel for full tilt
const DEAD = 0.24;           // pad sticks
const TAP = 220;             // ms: a shorter touch on the world is a tap, not a stick
const LINGER = 260;          // ms a tap keeps digging, so it lands at least one blow
const FAR = 8;               // tiles: how far touch and pad look for a foe to aim at
const PICK_REACH = 2.5;      // the same, with a pick in hand

interface Finger { id: number; x: number; y: number; dx: number; dy: number; at: number; moved: boolean }
interface Tap { x: number; y: number; id: number | null; until: number; does: 'strike' | 'dig' | null }

export class Controls {
  device: Device;
  /** Touch controls: the stick area and the thumb cluster. The HUD shows them only on touch. */
  readonly touch = div('touch');
  readonly cluster = div('cluster');
  readonly buttons = {} as Record<'strike' | 'jump' | 'dodge' | 'heavy' | 'sip' | 'dig', HTMLButtonElement>;
  private on = false;
  private wallOn = false;
  private readonly keys = new Set<string>();
  private readonly held = new Map<Act, Set<number>>();
  private readonly once = new Set<Act>();
  private slot: number | null = null;
  private power: 0 | 1 | 2 | null = null;
  private scroll = 0;
  private scrolled = 0;
  /** From wheel or shoulder buttons: steps to take along the belt at the next read. */
  private turn = 0;
  private readonly mouse = { x: 0, y: 0, left: false };
  private keyAim = false;
  private stick: Finger | null = null;
  private digStick: Finger | null = null;
  private digDir: Vec | null = null;
  private digUntil = 0;
  private tap: Tap | null = null;
  private readonly pad = { x: 0, y: 0, ax: 0, ay: 0, was: [] as boolean[], acts: new Set<Act>(), repeat: 0 };
  private readonly base = div('stick', div('knob'));

  constructor(private readonly canvas: HTMLElement, private readonly call: ControlCallbacks, private readonly signal: AbortSignal) {
    this.device = matchMedia('(pointer: coarse)').matches ? 'touch' : 'mouse';
    this.keyboard();
    this.pointers();
    this.build();
  }

  get enabled(): boolean { return this.on; }
  set enabled(on: boolean) { if (on !== this.on) { this.on = on; this.reset(); } }
  get wall(): boolean { return this.wallOn; }
  /** Something else was pressed that stands for a key: HUD buttons, prompts. */
  press(act: Act): void { this.once.add(act); }
  take(slot: number): void { this.slot = slot; }
  cast(i: 0 | 1 | 2): void { this.power = i; }
  toggleWall(): void { this.wallOn = !this.wallOn; this.call.wall(this.wallOn); }

  reset(): void {
    this.keys.clear(); this.held.clear(); this.once.clear(); this.pad.acts.clear();
    this.slot = this.power = null; this.turn = 0;
    this.mouse.left = false;
    this.stick = this.digStick = null; this.tap = null; this.digUntil = 0;
    this.pad.x = this.pad.y = this.pad.ax = this.pad.ay = 0;
    this.base.hidden = true;
    for (const b of Object.values(this.buttons)) b.classList.remove('ufp-down');
  }

  private setDevice(d: Device): void { if (d !== this.device) { this.device = d; this.call.device(d); } }
  private listen<K extends keyof WindowEventMap>(type: K, fn: (e: WindowEventMap[K]) => void, options: AddEventListenerOptions = {}): void {
    window.addEventListener(type, fn, { ...options, signal: this.signal });
  }

  // ---------------------------------------------------------------- keyboard
  private keyboard(): void {
    this.listen('keydown', (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const target = e.target instanceof HTMLElement ? e.target : null;
      const code = e.code;
      if (code === 'Escape' || code === 'KeyP') { e.preventDefault(); if (!e.repeat) this.call.key(code === 'Escape' ? 'back' : 'pause'); return; }
      if (code === 'KeyI' || (code === 'Tab' && this.on && !e.shiftKey)) { e.preventDefault(); if (!e.repeat) { this.setDevice('mouse'); this.call.key('bag'); } return; }
      if (code === 'KeyM' || code === 'KeyG' || code === 'KeyB') { if (!e.repeat) this.call.key(code === 'KeyM' ? 'map' : code === 'KeyG' ? 'wear' : 'craft'); return; }
      const move = MOVE[code];
      if (!this.on) {
        if (move && code.startsWith('Arrow')) { e.preventDefault(); this.call.nav(move[0], -move[1]); }
        return;
      }
      // Someone tabbing round the HUD gets to press what they've focused.
      if ((code === 'Space' || code === 'Enter') && target?.matches(':is(button, a):focus-visible')) return;
      const act = KEYS[code];
      if (act || move) { e.preventDefault(); this.setDevice('mouse'); }
      if (e.repeat) return;
      this.keys.add(code);
      if (act) this.once.add(act);
      if (code === 'KeyJ' || code === 'KeyK') this.keyAim = true;
      const p = POWERS.indexOf(code);
      if (p >= 0) this.power = p as 0 | 1 | 2;
      if (code === 'KeyV') this.toggleWall();
      const digit = /^(?:Digit|Numpad)([1-8])$/.exec(code);
      if (digit) this.slot = Number(digit[1]) - 1;
    });
    this.listen('keyup', (e) => this.keys.delete(e.code));
    this.listen('blur', () => this.reset());
    document.addEventListener('visibilitychange', () => document.hidden && this.reset(), { signal: this.signal });
  }

  // ---------------------------------------------------------------- mouse, and touches on the world
  private pointers(): void {
    const { canvas, signal } = this;
    const track = (e: PointerEvent) => { const b = canvas.getBoundingClientRect(); this.mouse.x = e.clientX - b.left; this.mouse.y = e.clientY - b.top; this.keyAim = false; };
    // Only the left button means anything: the right one is the browser's, and does nothing here.
    const press = () => {
      if (!this.mouse.left) this.once.add('strike');                // a click shorter than a frame still swings once
      this.mouse.left = true;
    };
    this.listen('pointerdown', (e) => this.setDevice(e.pointerType === 'mouse' ? 'mouse' : 'touch'), { capture: true });
    this.listen('pointermove', (e) => {
      if (e.pointerType !== 'mouse') return;
      // A button that changes while another is held arrives as a move, not a down or up, and maybe without moving.
      if (e.button === 0) { if (!(e.buttons & 1)) this.mouse.left = false; else if (this.on && e.target === canvas) press(); }
      if (!e.movementX && !e.movementY) return;
      this.setDevice('mouse');
      track(e);
    });
    this.listen('pointerup', (e) => { if (e.pointerType === 'mouse') this.mouse.left = (e.buttons & 1) !== 0; });
    canvas.addEventListener('pointerdown', (e) => {
      if (!this.on) return;
      e.preventDefault();
      (document.activeElement as HTMLElement | null)?.blur();       // so Space jumps instead of pressing the last button
      if (e.pointerType !== 'mouse') this.worldDown(e); else { track(e); if (e.button === 0) press(); }
    }, { signal });
    canvas.addEventListener('pointermove', (e) => { if (e.pointerType !== 'mouse' && this.tap?.id === e.pointerId) this.aimTap(e); }, { signal });
    for (const type of ['pointerup', 'pointercancel'] as const) canvas.addEventListener(type, (e) => this.worldUp(e.pointerId), { signal });
    // Clicking the belt or a HUD button mustn't leave it focused, or the next Space presses it again instead of jumping.
    canvas.parentElement!.addEventListener('mousedown', (e) => { if (this.on) e.preventDefault(); }, { signal });
    // On the stage, not the interface's root: over the world the wheel lands on the canvas beside it.
    canvas.parentElement!.addEventListener('wheel', (e) => {
      if (!this.on) return;
      this.scroll += e.deltaMode ? e.deltaY * 30 : e.deltaY;
      if (Math.abs(this.scroll) < 30 || e.timeStamp - this.scrolled < 70) return;
      this.turn += Math.sign(this.scroll);
      this.scroll = 0; this.scrolled = e.timeStamp;
    }, { signal, passive: true });
  }
  private worldDown(e: PointerEvent): void {
    if (this.tap?.id != null) return;
    this.canvas.setPointerCapture(e.pointerId);
    this.tap = { x: 0, y: 0, id: e.pointerId, until: performance.now() + LINGER, does: null };
    this.aimTap(e);
  }
  private aimTap(e: { clientX: number; clientY: number }): void {
    const b = this.canvas.getBoundingClientRect();
    if (this.tap) { this.tap.x = e.clientX - b.left; this.tap.y = e.clientY - b.top; }
  }
  private worldUp(id: number): void { if (this.tap?.id === id) this.tap.id = null; }

  // ---------------------------------------------------------------- touch
  private build(): void {
    const { signal } = this, zone = div('zone'), knob = this.base.firstElementChild as HTMLElement;
    this.base.hidden = true;
    zone.append(this.base);
    zone.addEventListener('pointerdown', (e) => {
      if (this.stick || !this.on) return;
      e.preventDefault();
      if (e.pointerType === 'mouse') return;
      zone.setPointerCapture(e.pointerId);
      const box = zone.getBoundingClientRect();
      this.stick = { id: e.pointerId, x: e.clientX, y: e.clientY, dx: 0, dy: 0, at: performance.now(), moved: false };
      this.base.style.transform = `translate(${e.clientX - box.left}px, ${e.clientY - box.top}px)`;
      knob.style.transform = '';
      this.base.hidden = false;
    }, { signal });
    zone.addEventListener('pointermove', (e) => { if (this.stick?.id === e.pointerId) drag(this.stick, e, knob); }, { signal });
    const lift = (e: PointerEvent) => {
      const s = this.stick;
      if (s?.id !== e.pointerId) return;
      this.stick = null; this.base.hidden = true;
      // Too short and still to be steering: it was a tap on the world under the stick's corner.
      if (e.type === 'pointerup' && !s.moved && performance.now() - s.at < TAP) { this.tap = { x: 0, y: 0, id: null, until: performance.now() + LINGER, does: null }; this.aimTap(e); }
    };
    for (const type of ['pointerup', 'pointercancel', 'lostpointercapture'] as const) zone.addEventListener(type, lift, { signal });

    const make = (act: keyof Controls['buttons'], label: string, node: IconNode, size = 22) => {
      const b = el('button', { type: 'button', className: `ufp-thumb ufp-thumb-${act}` }, icon(node, size), span('thumb-label', label), span('thumb-badge'), span('sweep'));
      b.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        if (e.button !== 0) return;
        b.setPointerCapture(e.pointerId);
        b.classList.add('ufp-down');
        this.once.add(act); this.holders(act).add(e.pointerId);
        if (act === 'dig') { this.digStick = { id: e.pointerId, x: e.clientX, y: e.clientY, dx: 0, dy: 0, at: performance.now(), moved: false }; this.digUntil = performance.now() + LINGER; }
      }, { signal });
      const up = (e: PointerEvent) => {
        b.classList.remove('ufp-down');
        this.holders(act).delete(e.pointerId);
        if (act === 'dig' && this.digStick?.id === e.pointerId) { this.digStick = null; this.digDir = null; b.style.removeProperty('--dx'); b.style.removeProperty('--dy'); b.classList.remove('ufp-aiming'); }
      };
      for (const type of ['pointerup', 'pointercancel', 'lostpointercapture'] as const) b.addEventListener(type, up, { signal });
      // Enter or Space on a focused button: a click with no pointer behind it.
      b.addEventListener('click', (e) => { if (e.detail === 0) this.once.add(act); }, { signal });
      this.buttons[act] = b;
      this.cluster.append(b);
      return b;
    };
    make('strike', 'Strike', Swords, 28);
    make('jump', 'Jump', ArrowUp, 26);
    const dig = make('dig', 'Dig', Pickaxe, 26);
    make('dodge', 'Dodge', Wind);
    make('heavy', 'Heavy', Hammer);
    make('sip', 'Sip', FlaskRound);
    dig.append(span('dig-arrow'));
    dig.addEventListener('pointermove', (e) => {
      const s = this.digStick;
      if (s?.id !== e.pointerId) return;
      drag(s, e, null);
      if (Math.hypot(s.dx, s.dy) > 0.25) { const d = Math.hypot(s.dx, s.dy); this.digDir = { x: s.dx / d, y: -s.dy / d }; dig.classList.add('ufp-aiming'); }
      dig.style.setProperty('--dx', `${s.dx * 18}px`); dig.style.setProperty('--dy', `${s.dy * 18}px`);
    }, { signal });
    this.touch.append(zone);
  }
  private holders(act: Act): Set<number> { let s = this.held.get(act); if (!s) this.held.set(act, (s = new Set())); return s; }

  // ---------------------------------------------------------------- gamepad
  /** Look at the pad. Called every frame, menus included; presses wait for the next `read`. */
  poll(): void {
    const gp = navigator.getGamepads?.().find((p) => p?.mapping === 'standard');
    if (!gp) return;
    const pad = this.pad, was = pad.was, down = gp.buttons.map((b) => b.pressed || b.value > 0.4);
    const hit = (i: number) => down[i] === true && !was[i];
    const [x, y] = round(gp.axes[0] ?? 0, gp.axes[1] ?? 0), [ax, ay] = round(gp.axes[2] ?? 0, gp.axes[3] ?? 0);
    if (x || y || ax || ay || down.some(Boolean)) this.setDevice('pad');
    pad.was = down;
    if (hit(9)) this.call.key('pause');
    if (hit(8)) this.call.key('bag');
    if (!this.on) {
      const nx = (down[15] || x > 0.6 ? 1 : 0) - (down[14] || x < -0.6 ? 1 : 0), ny = (down[13] || y > 0.6 ? 1 : 0) - (down[12] || y < -0.6 ? 1 : 0), now = performance.now();
      if (!nx && !ny) pad.repeat = 0;
      else if (now > pad.repeat) { pad.repeat = now + (pad.repeat ? 130 : 340); this.call.nav(nx, nx ? 0 : ny); }
      if (hit(0)) this.call.key('accept');
      if (hit(1)) this.call.key('back');
      if (hit(4)) this.call.key('tabLeft');
      if (hit(5)) this.call.key('tabRight');
      return;
    }
    pad.x = x; pad.y = -y; pad.ax = ax; pad.ay = -ay;
    const shift = down[6];                                         // left trigger turns the face buttons into powers
    const face: [number, Act][] = [[0, 'jump'], [1, 'dodge'], [2, 'strike'], [3, 'interact'], [4, 'sip'], [5, 'heavy'], [7, 'dig']];
    pad.acts.clear();
    for (const [i, act] of face) {
      if (shift && i > 0 && i < 4) { if (hit(i)) this.power = ({ 2: 0, 3: 1, 1: 2 } as const)[i as 1 | 2 | 3]; continue; }
      if (down[i]) pad.acts.add(act);
      if (hit(i)) this.once.add(act);
    }
    if (hit(14)) this.turn--;
    if (hit(15)) this.turn++;
    if (hit(12)) this.call.key('wear');
    if (hit(13)) this.toggleWall();
    if (hit(11)) this.call.key('map');
  }

  // ---------------------------------------------------------------- one step of intent
  read(pick: (px: number, py: number) => Vec, state: State): Input {
    this.poll();
    const h = state.hero, now = performance.now(), chest = h.y + h.h * 0.55;
    let x = this.pad.x, y = this.pad.y;
    for (const code of this.keys) { const m = MOVE[code]; if (m) { x += m[0]; y += m[1]; } }
    const s = this.stick;
    if (s && Math.hypot(s.dx, s.dy) > 0.2) { x += Math.abs(s.dx) > 0.28 ? s.dx * 1.25 : 0; y -= Math.abs(s.dy) > 0.45 ? s.dy : 0; }
    x = clamp(x); y = clamp(y);

    const once = new Set(this.once);
    const holds = (act: Act) => once.has(act) || (this.held.get(act)?.size ?? 0) > 0 || this.pad.acts.has(act)
      || (act === 'strike' && this.mouse.left) || (act === 'dig' && now < this.digUntil) || [...this.keys].some((k) => KEYS[k] === act);
    let strike = holds('strike'), dig = holds('dig'), strikePressed = once.has('strike');
    const inHand = h.hand >= 0 ? state.bag.slots[h.hand] : null, kind = inHand ? ITEMS[inHand.id].kind : 'weapon', placing = kind === 'block' || kind === 'wall' || kind === 'thing';

    let precise = false, aim: Vec;
    const tap = this.tap;
    if (tap) {
      aim = pick(tap.x, tap.y); precise = true;
      if (!tap.does) {
        const foe = state.foes.some((f) => f.state !== 'dying' && Math.abs(f.x - aim.x) < f.w / 2 + 0.9 && aim.y > f.y - 0.8 && aim.y < f.y + f.h + 0.8);
        tap.does = foe || placing ? 'strike' : 'dig';
        strikePressed ||= tap.does === 'strike';
      }
      if (tap.does === 'strike') strike = true; else dig = true;
      if (tap.id === null && now > tap.until) this.tap = null;
    } else if (this.device === 'mouse' && !this.keyAim) {
      aim = pick(this.mouse.x, this.mouse.y); precise = true;
    } else {
      // Only a direction: whatever steers hardest, else the nearest foe, else ahead.
      const right = Math.hypot(this.pad.ax, this.pad.ay) > 0.1, far = 4;
      const dir = this.digDir ?? (right ? { x: this.pad.ax, y: this.pad.ay } : null);
      if (dir) aim = { x: h.x + dir.x * far, y: chest + dir.y * far };
      else {
        // A pick in hand aims where you steer, like digging, unless somebody is within its swing.
        const foe = dig || placing ? null : kind !== 'pick' ? nearest(state) : Math.hypot(x, y) > 0.3 ? null : nearest(state, PICK_REACH);
        const steer = Math.hypot(x, y) > 0.3 ? { x, y } : { x: h.facing, y: 0 };
        aim = foe ? { x: foe.x, y: foe.y + foe.h * 0.5 } : { x: h.x + steer.x * far, y: chest + steer.y * far };
      }
    }

    let hotbar = this.slot;
    if (hotbar === null && this.turn) {
      const belt = [-1]; for (let i = 0; i < 8; i++) if (state.bag.slots[i]) belt.push(i);
      const at = Math.max(0, belt.indexOf(h.hand));
      const next = belt[(((at + this.turn) % belt.length) + belt.length) % belt.length]!;
      hotbar = next === h.hand ? null : next;
    }
    const input: Input = {
      moveX: x, moveY: y, jumpPressed: once.has('jump'), jumpHeld: holds('jump'), dodgePressed: once.has('dodge'),
      strikePressed, strikeHeld: strike, heavyPressed: once.has('heavy'), heavyHeld: holds('heavy'), digHeld: dig, wall: this.wallOn,
      aimX: aim.x, aimY: aim.y, precise, hotbar, sipPressed: once.has('sip'), power: this.power, interactPressed: once.has('interact'),
    };
    this.once.clear(); this.slot = this.power = null; this.turn = 0;
    return input;
  }
}

const clamp = (n: number): number => Math.max(-1, Math.min(1, n));
function round(x: number, y: number): [number, number] {
  const l = Math.hypot(x, y);
  if (l < DEAD) return [0, 0];
  const k = Math.min(1, (l - DEAD) / (1 - DEAD)) / l;
  return [x * k, y * k];
}
function drag(s: Finger, e: PointerEvent, knob: HTMLElement | null): void {
  let dx = (e.clientX - s.x) / STICK, dy = (e.clientY - s.y) / STICK;
  const l = Math.hypot(dx, dy);
  if (l > 1) { dx /= l; dy /= l; }
  if (l * STICK > 10) s.moved = true;
  s.dx = dx; s.dy = dy;
  if (knob) knob.style.transform = `translate(${dx * STICK}px, ${dy * STICK}px)`;
}
/** The closest foe worth hitting, with a lean towards the way the hero faces. */
function nearest(state: State, far = FAR): State['foes'][number] | null {
  const h = state.hero;
  let best = null, least = far;
  for (const f of state.foes) {
    if (f.state === 'dying' || f.state === 'burrow') continue;
    const dx = f.x - h.x, d = Math.hypot(dx, f.y + f.h / 2 - h.y - 1) - f.w / 2 + (dx * h.facing < 0 ? 2.5 : 0);
    if (d < least) { least = d; best = f; }
  }
  return best;
}
