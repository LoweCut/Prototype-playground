/** The four reeling instruments. A dial of fat pixels with the fish in the middle, and one big button. */
import { Pickaxe, Waves, X } from 'lucide';
import { el } from '../../../lib/dom';
import { setIcon } from '../../../lib/icon';
import { FISH } from '../data/fish';
import type { FishId, GameCommands, GameEvent, GameView, Minigame, MinigameKind } from '../types';
import { fishSprite } from '../view/sprites';
import { button, setLabel, setText } from './kit';

/** Dial pixels across; each is three to five CSS pixels. */
const N = 72, MID = (N - 1) / 2;
type Rgb = readonly [number, number, number];
const hex = (c: string): Rgb => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16)) as unknown as Rgb;
const CREAM = hex('#ffeed5'), INK = hex('#050b15'), TRACK = hex('#33496f'), TRACK_DARK = hex('#25375a'), GOOD = hex('#8fd67a'), GOOD_DARK = hex('#5a9b58');
const GOLD = hex('#ffc93f'), GOLD_DARK = hex('#c98613'), ROPE = hex('#d5aa73'), BAD = hex('#ff617b'), BAD_DARK = hex('#7a1f35'), WHITE = hex('#ffffff'), SPENT = hex('#4a6a62');

const HINT: Record<MinigameKind, string> = {
  ring: 'Press as the needle crosses green. Gold pulls hardest.',
  pendulum: 'Press as the weight swings over green. Gold pulls hardest.',
  catcher: 'Press as each bead lands on the bar.',
  dredge: 'It runs by itself. Press to hop rings before a gap.',
};
const HINT_KEY = 'deepfreight.hints';
const reduced = matchMedia('(prefers-reduced-motion: reduce)');

interface Spark { x: number; y: number; vx: number; vy: number; left: number; color: Rgb; size: number }

/** Signed distance between two turns, -0.5 to 0.5. */
const turnGap = (a: number, b: number): number => ((((a - b + 0.5) % 1) + 1) % 1) - 0.5;

export class Fishing {
  readonly root: HTMLElement;
  private dial = el('canvas', { className: 'deepfreight-fishing__dial', width: N, height: N });
  private fish = el('canvas', { className: 'deepfreight-fishing__fish', width: 96, height: 64 });
  private line = el('canvas', { className: 'deepfreight-fishing__line', width: 66, height: 12 });
  private face = el('div', { className: 'deepfreight-fishing__face' }, this.fish, this.dial);
  private name = el('p', { className: 'deepfreight-fishing__name' });
  private streak = el('p', { className: 'deepfreight-fishing__streak deepfreight-number' });
  private hint = el('p', { className: 'deepfreight-fishing__hint', hidden: true });
  private reel = button('Reel', { kind: 'primary', icon: Waves, key: 'Space', className: 'deepfreight-fishing__reel' });
  private stop = button('Stop', { kind: 'quiet', icon: X, key: 'Esc', className: 'deepfreight-fishing__stop' });
  private image = new ImageData(N, N);
  private sparks: Spark[] = [];
  private known = '';
  private filled = -1;
  private shown = 0;
  private learned: Partial<Record<MinigameKind, number>> = {};
  private art: { color: HTMLCanvasElement; dark: HTMLCanvasElement } | null = null;

  constructor(private commands: GameCommands) {
    this.root = el('section', { className: 'deepfreight-fishing', hidden: true },
      el('div', { className: 'deepfreight-panel deepfreight-fishing__card' }, this.face,
        el('div', { className: 'deepfreight-fishing__side' }, el('div', { className: 'deepfreight-fishing__head' }, this.name, this.streak), this.line, this.reel, this.stop), this.hint));
    this.root.setAttribute('aria-label', 'Fishing');
    this.dial.setAttribute('aria-hidden', 'true');
    this.fish.setAttribute('aria-hidden', 'true');
    this.line.setAttribute('role', 'progressbar');
    this.line.setAttribute('aria-label', 'Reeled in');
    try { this.learned = JSON.parse(localStorage.getItem(HINT_KEY) ?? '{}'); } catch { /* private mode */ }

    // On the way down, not on the click: timing is everything here.
    this.root.addEventListener('pointerdown', (event) => {
      if (event.button || (event.target as Element).closest('.deepfreight-fishing__stop')) return;
      event.preventDefault();
      this.press();
    });
    this.reel.addEventListener('keydown', (event) => {
      if (event.code !== 'Space' && event.code !== 'Enter') return;
      event.preventDefault();
      event.stopPropagation();
      if (!event.repeat) this.press();
    });
    // Screen readers click without a pointer.
    this.reel.addEventListener('click', (event) => { if (!event.detail) this.press(); });
    this.stop.addEventListener('click', () => this.commands.stopFishing());
  }

  private press(): void {
    this.commands.reel();
    this.reel.classList.add('is-down');
    setTimeout(() => this.reel.classList.remove('is-down'), 90);
  }

  show(view: GameView): void {
    const game = view.minigame;
    if (!game) return;
    this.root.hidden = false;
    this.known = '';
    this.sparks = [];
    this.shown = game.progress;
  }
  hide(): void { this.root.hidden = true; }

  handle(event: GameEvent, view: GameView): void {
    if (event.type !== 'reel' || !view.minigame) return;
    const game = view.minigame;
    if (!event.good) return;
    if (game.kind !== 'dredge' || event.streak > 1) {
      const n = (this.learned[game.kind] = (this.learned[game.kind] ?? 0) + 1);
      if (n <= 3) try { localStorage.setItem(HINT_KEY, JSON.stringify(this.learned)); } catch { /* private mode */ }
    }
    if (reduced.matches) return;
    const { x, y } = this.tip(game);
    const count = event.gold ? 22 : 7 + Math.min(event.streak, 6);
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2, v = (event.gold ? 38 : 26) * (0.4 + Math.random());
      this.sparks.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 8, left: 0.18 + Math.random() * (event.gold ? 0.4 : 0.2), color: event.gold ? (i % 3 ? GOLD : WHITE) : i % 3 ? GOOD : CREAM, size: i % 4 ? 1 : 2 });
    }
  }

  /** Where the marker is, in dial pixels. */
  private tip(game: Minigame): { x: number; y: number } {
    if (game.kind === 'catcher') return { x: 57, y: 57 };
    if (game.kind === 'pendulum') {
      const a = (game.needle - 0.5) * 2 * SWING;
      return { x: MID + Math.sin(a) * ARM, y: PIVOT + Math.cos(a) * ARM };
    }
    const a = game.needle * Math.PI * 2, r = game.kind === 'ring' ? 29 : game.lane ? 30.5 : 21.5;
    return { x: MID + Math.sin(a) * r, y: MID - Math.cos(a) * r };
  }

  update(view: GameView, dt: number): void {
    const game = view.minigame;
    if (!game) return;
    const key = `${game.kind}/${game.fish}/${game.aberrant}`;
    if (key !== this.known) this.setUp(game, key);
    this.shown += (game.progress - this.shown) * (1 - Math.exp(-dt / 0.07));
    this.drawFish(game);
    this.drawDial(game, dt);
    this.drawLine(game, view.time);

    const calm = reduced.matches;
    const hit = Math.max(0, 1 - game.sinceHit / 0.2), miss = Math.max(0, 1 - game.sinceMiss / 0.28);
    // Biggest on the first frame, then gone.
    this.face.style.transform = calm || (!hit && !miss) ? '' : `translateX(${Math.sin(game.sinceMiss * 75) * miss * miss * 7}px) scale(${1 + hit * hit * 0.07}, ${1 - hit * hit * 0.07})`;
    this.face.classList.toggle('is-miss', miss > 0);
    setText(this.streak, game.streak > 1 ? `×${game.streak}` : '');
    this.hint.hidden = (this.learned[game.kind] ?? 0) >= 3;
  }

  private setUp(game: Minigame, key: string): void {
    this.known = key;
    this.filled = -1;
    this.root.dataset.kind = game.kind;
    const dredge = game.kind === 'dredge';
    setLabel(this.reel, dredge ? 'Switch' : 'Reel');
    setIcon(this.reel, dredge ? Pickaxe : Waves);
    setText(this.hint, HINT[game.kind]);
    setText(this.name, game.fish ? (game.aberrant ? 'Something odd' : 'A bite') : 'Wreck');
    const color = game.fish ? fishSprite(game.fish, game.aberrant) : crate();
    const dark = document.createElement('canvas');
    dark.width = color.width; dark.height = color.height;
    const c = dark.getContext('2d')!;
    c.drawImage(color, 0, 0);
    c.globalCompositeOperation = 'source-in';
    c.fillStyle = '#566d9a';
    c.fillRect(0, 0, dark.width, dark.height);
    this.fish.width = color.width; this.fish.height = color.height;
    this.art = { color, dark };
  }

  /** A silhouette that fills with colour from the belly up. */
  private drawFish(game: Minigame): void {
    const art = this.art!;
    const w = this.fish.width, h = this.fish.height;
    const row = Math.round(h * (1 - Math.min(1, this.shown)));
    if (row !== this.filled) {
      this.filled = row;
      const c = this.fish.getContext('2d')!;
      c.clearRect(0, 0, w, h);
      c.drawImage(art.dark, 0, 0);
      if (row < h) c.drawImage(art.color, 0, row, w, h - row, 0, row, w, h - row);
    }
    // Tugs away when it slips, thrashes a little less as it tires.
    const wild = reduced.matches ? 0 : 1 - game.progress * 0.6;
    this.fish.style.transform = `rotate(${(Math.sin(performance.now() / 160) * 5 * wild).toFixed(1)}deg)`;
  }

  private drawDial(game: Minigame, dt: number): void {
    const { data } = this.image;
    data.fill(0);
    const put = (x: number, y: number, [r, g, b]: Rgb): void => {
      x = Math.round(x); y = Math.round(y);
      if (x < 0 || y < 0 || x >= N || y >= N) return;
      const i = (y * N + x) * 4;
      data[i] = r; data[i + 1] = g; data[i + 2] = b; data[i + 3] = 255;
    };
    const disc = (cx: number, cy: number, r: number, color: Rgb): void => {
      for (let y = Math.floor(cy - r); y <= cy + r; y++) for (let x = Math.floor(cx - r); x <= cx + r; x++) if ((x - cx) ** 2 + (y - cy) ** 2 <= r * r) put(x, y, color);
    };
    const flash = game.sinceHit < 0.08;
    const zoneColor = (z: Minigame['zones'][number], edge: boolean): Rgb =>
      z.hit ? (flash ? WHITE : SPENT) : z.gold ? (edge ? GOLD_DARK : GOLD) : edge ? GOOD_DARK : GOOD;

    if (game.kind === 'ring' || game.kind === 'dredge') {
      for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
        const dx = x - MID, dy = y - MID, r = Math.hypot(dx, dy);
        if (r < 17 || r > 35.6) continue;
        const turn = (Math.atan2(dx, -dy) / (Math.PI * 2) + 1) % 1;
        if (game.kind === 'ring') {
          const away = turnGap(turn, game.needle), across = Math.abs(away) * Math.PI * 2 * r;
          if (across < 1.7 && r > 20) put(x, y, INK);
          if (across < 1 && r > 21) { put(x, y, CREAM); continue; }
          if (across < 1.7 && r > 20) continue;
          const zone = game.zones.find((z) => Math.abs(turnGap(turn, z.at)) < z.size / 2);
          if (zone && r > (zone.gold ? 22 : 23.5) && r < (zone.gold ? 35.6 : 34)) put(x, y, zoneColor(zone, (Math.abs(turnGap(turn, zone.at)) > zone.size / 2 - 0.006) || r < 25));
          else if (!zone && r > 25 && r < 33) put(x, y, r < 26.5 ? TRACK_DARK : TRACK);
        } else {
          const lane = r >= 26.5 && r <= 34.5 ? 1 : r >= 17.5 && r <= 25.5 ? 0 : -1;
          if (lane < 0) continue;
          const mid = lane ? 30.5 : 21.5, off = Math.abs(r - mid);
          const gap = game.zones.find((z) => z.lane === lane && Math.abs(turnGap(turn, z.at)) < z.size / 2);
          const live = lane === game.lane;
          if (!gap) { if (off < (live ? 2.5 : 1.5)) put(x, y, live ? ROPE : TRACK); continue; }
          // Gaps are striped like something you'd rather not hit.
          if (off < (live ? 3 : 2)) put(x, y, (x + y + 200) % 5 < 3 ? BAD : BAD_DARK);
        }
      }
      if (game.kind === 'dredge') {
        const { x, y } = this.tip(game);
        disc(x, y, 4.6, INK);
        disc(x, y, 3.4, CREAM);
        disc(x, y, 1.2, INK);
      }
    } else if (game.kind === 'pendulum') {
      for (let y = 34; y < N; y++) for (let x = 0; x < N; x++) {
        const dx = x - MID, dy = y - PIVOT, r = Math.hypot(dx, dy), at = Math.atan2(dx, dy) / SWING / 2 + 0.5;
        if (at < -0.01 || at > 1.01) continue;
        const zone = game.zones.find((z) => Math.abs(at - z.at) < z.size / 2);
        if (zone && r > ARM - (zone.gold ? 6.5 : 5) && r < ARM + (zone.gold ? 6.5 : 5)) put(x, y, zoneColor(zone, Math.abs(at - zone.at) > zone.size / 2 - 0.015 || r < ARM - 3.5));
        else if (!zone && Math.abs(r - ARM) < 4) put(x, y, r < ARM - 2.6 ? TRACK_DARK : TRACK);
      }
      const { x, y } = this.tip(game);
      for (let i = 0; i < ARM - 4; i++) put(MID + ((x - MID) * i) / ARM, PIVOT + ((y - PIVOT) * i) / ARM, CREAM);
      disc(MID, PIVOT, 2, CREAM);
      disc(x, y, 5.6, INK);
      disc(x, y, 4.4, CREAM);
      disc(x, y, 1.3, INK);
    } else {
      // Beads down a chute on the right. The bar brightens as one arrives.
      const near = game.balls.some((b) => Math.abs(b.at - 1) < 0.08);
      for (let y = 3; y < N - 3; y++) { put(49, y, TRACK); put(65, y, TRACK); if (y % 6 < 3) put(57, y, TRACK_DARK); }
      for (let x = 45; x < 70; x++) for (let y = 55; y < 60; y++) put(x, y, flash ? WHITE : y === 55 || y === 59 || x === 45 || x === 69 ? (near ? GOOD : GOOD_DARK) : near ? CREAM : GOOD);
      for (const b of game.balls) {
        const y = 2 + b.at * 55;
        if (y > N + 6) continue;
        disc(57, y, b.gold ? 6.2 : 5.4, b.at > 1.1 ? TRACK_DARK : INK);
        disc(57, y, b.gold ? 5 : 4.2, b.at > 1.1 ? TRACK : b.gold ? GOLD : CREAM);
        if (b.at <= 1.1) { put(55, y - 2, WHITE); put(56, y - 2, WHITE); if (b.gold) disc(57, y, 1.5, GOLD_DARK); }
      }
    }

    this.sparks = this.sparks.filter((s) => (s.left -= dt) > 0);
    for (const s of this.sparks) {
      s.x += s.vx * dt; s.y += s.vy * dt; s.vx *= 1 - 3 * dt; s.vy += 60 * dt;
      for (let i = 0; i < s.size; i++) for (let j = 0; j < s.size; j++) put(s.x + i, s.y + j, s.color);
    }
    this.dial.getContext('2d')!.putImageData(this.image, 0, 0);
  }

  /** Progress as the line itself: slack and wavy, then taut on a streak. The float comes in with it. */
  private drawLine(game: Minigame, time: number): void {
    const c = this.line.getContext('2d')!, w = this.line.width, at = Math.round(this.shown * (w - 6)), out = w - at - 6;
    c.clearRect(0, 0, w, 12);
    const missed = game.sinceMiss < 0.4, tight = Math.min(1, game.streak / 4), slack = missed ? 3.4 : 2.6 * (1 - tight);
    c.fillStyle = '#d5aa73';
    c.fillRect(0, 9, w, 2);
    c.fillStyle = '#006d6b';
    c.fillRect(0, 9, at + 3, 2);
    c.fillStyle = missed ? '#b3122d' : '#101c31';
    const buzz = tight === 1 && !reduced.matches ? Math.round(Math.sin(time * 60) * 0.6) : 0;
    for (let x = 0; x < out; x++) c.fillRect(at + 6 + x, Math.round(4 + Math.sin(x * 0.42 + (reduced.matches ? 0 : time * 7)) * slack * Math.sin((x / out) * Math.PI)) + buzz, 1, 1);
    c.fillStyle = '#101c31'; c.fillRect(at, 1, 6, 7);
    c.fillStyle = '#b3122d'; c.fillRect(at + 1, 2, 4, 2);
    c.fillStyle = '#ffeed5'; c.fillRect(at + 1, 4, 4, 3);
    this.line.setAttribute('aria-valuenow', String(Math.round(game.progress * 10) * 10));
  }
}
const SWING = 0.66, ARM = 50, PIVOT = 6;

/** What a wreck gives up: a sealed crate, in fish-sprite size. */
function crate(): HTMLCanvasElement {
  const canvas = el('canvas', { width: 96, height: 64 }), c = canvas.getContext('2d')!;
  const box = (color: string, x: number, y: number, w: number, h: number) => { c.fillStyle = color; c.fillRect(x, y, w, h); };
  box('#432904', 22, 10, 52, 46); box('#b5814f', 24, 12, 48, 42); box('#d5aa73', 24, 12, 48, 12); box('#8a5a30', 24, 24, 48, 2);
  box('#ac0029', 44, 12, 8, 42); box('#d8452e', 44, 12, 8, 12); box('#ffeed5', 28, 32, 13, 10); box('#101c31', 30, 35, 9, 1); box('#101c31', 30, 38, 6, 1);
  return canvas;
}

/** What you just caught. Never in the way: it floats over the sea, or heads the hold while the catch waits for a place. */
export class CatchCard {
  readonly root = el('div', { className: 'deepfreight-catch', hidden: true });
  private sprite = el('div', { className: 'deepfreight-catch__sprite' });
  private name = el('p', { className: 'deepfreight-catch__name' });
  private worth = el('p', { className: 'deepfreight-catch__worth' });
  private quip = el('p', { className: 'deepfreight-catch__quip' });
  private text = '';
  private age = 0;
  private life = 0;

  constructor() {
    this.root.append(this.sprite, el('div', { className: 'deepfreight-catch__text' }, this.name, this.quip, this.worth));
    this.quip.setAttribute('aria-hidden', 'true');
  }
  get busy(): boolean { return this.age < this.life; }

  show(fish: FishId, aberrant: boolean, value: number): string {
    const def = FISH[fish], { name, quip } = aberrant ? def.aberrant : def;
    const art = fishSprite(fish, aberrant), copy = el('canvas', { width: art.width, height: art.height });
    copy.getContext('2d')!.drawImage(art, 0, 0);
    this.sprite.replaceChildren(copy);
    setText(this.name, name);
    this.worth.replaceChildren(...(aberrant ? [el('strong', { className: 'deepfreight-catch__tag' }, 'Aberrant')] : []), `Worth ${Math.round(value)}`);
    this.text = quip || '…';
    this.age = 0;
    this.life = 2.6 + this.text.length * 0.035;
    this.root.hidden = false;
    this.root.classList.toggle('is-aberrant', aberrant);
    // Start the entrance again if one was still up.
    this.root.classList.remove('is-in');
    void this.root.offsetWidth;
    this.root.classList.add('is-in');
    this.type();
    return `${aberrant ? 'Aberrant catch' : 'Caught'}: ${name}. ${quip}`;
  }
  private type(): void {
    const n = reduced.matches ? this.text.length : Math.min(this.text.length, Math.floor(this.age / 0.035));
    if (this.quip.childElementCount && this.quip.dataset.n === String(n)) return;
    this.quip.dataset.n = String(n);
    // The rest is there but unseen, so nothing reflows.
    this.quip.replaceChildren(el('span', {}, this.text.slice(0, n)), el('span', { className: 'deepfreight-unsaid' }, this.text.slice(n)));
  }
  /** `keep` holds it up past its time, for the hold's header. */
  update(dt: number, keep: boolean): void {
    if (this.root.hidden) return;
    this.age += dt;
    this.type();
    if (!keep && !this.busy) this.root.hidden = true;
  }
  hide(): void { this.root.hidden = true; this.life = 0; }
}
