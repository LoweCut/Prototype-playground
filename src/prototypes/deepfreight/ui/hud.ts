/** Everything on screen while you sail. Reads `GameView` each frame and touches the page only where something changed. */
import { Anchor, Boxes, ChevronDown, ChevronsUp, Heart, LifeBuoy, MapPin, Navigation, Package, Pause, Shield, Sparkles, Waves, Zap } from 'lucide';
import * as THREE from 'three';
import { el } from '../../../lib/dom';
import { icon, setIcon } from '../../../lib/icon';
import { FISH } from '../data/fish';
import { ITEMS, RARITY_COLOR, RARITY_NAME } from '../data/items';
import { BOSS_TITLE, CAPTAIN, ENEMY_NAME, STAGES, THREAT_NAMES } from '../data/world';
import type { AbilityId, DayPhase, GameEvent, GameView, ItemId, Mode } from '../types';
import { itemSprite } from '../view/sprites';
import { Chart } from './chart';
import { button, keycap, lettering, price, setLabel, setPrice, setText, spriteImg, Toasts } from './kit';
import { small, snap } from './pixels';

export interface HudActions { interact(): void; ability(): void; openHold(): void; pause(): void }
export interface HudOptions {
  /** Ids of first-time hints already learned, and what to do when another is. */
  learned?: readonly string[];
  onLearned?(id: string): void;
}

const DREAD = ['Calm', 'Uneasy', 'Watched', 'Seen'] as const;
const DREAD_SAYS = ['', 'Something is off.', 'Something is out here.', 'The lies have teeth now.'] as const;
const PHASE_SAYS: Record<Exclude<DayPhase, 'day'>, readonly [string, string]> = {
  dawn: ['Morning', 'you’re still here. nice'],
  dusk: ['The bell', 'home, or one more?'],
  night: ['It’s dark', 'the good fish are up. so is everything'],
};
const ABILITY_ICON: Record<AbilityId, typeof Zap> = { flare: Sparkles, ram: ChevronsUp, buoys: LifeBuoy };
/** Hours of the clock, and how many real seconds an hour lasts at full speed: 90 s of day, 15 s of dusk, 45 s of night. */
const DUSK = 18, NIGHT = 20, DAWN = 6;
const secondsBetween = (from: number, to: number): number => {
  let left = 0;
  for (const [a, b, rate] of [[DAWN, DUSK, 7.5], [DUSK, NIGHT, 7.5], [NIGHT, 24, 4.5], [24, 24 + DAWN, 4.5]] as const) left += Math.max(0, Math.min(to, b) - Math.max(from, a)) * rate;
  return left;
};
const mmss = (seconds: number): string => `${Math.floor(seconds / 60)}:${String(Math.ceil(seconds % 60) % 60).padStart(2, '0')}`;
export const threatName = (threat: number): string => THREAT_NAMES[Math.min(THREAT_NAMES.length - 1, Math.floor(threat) - 1)] ?? THREAT_NAMES[0]!;

const HINTS: { id: string; key: string; touch: string }[] = [
  { id: 'sail', key: 'WASD to sail. Drag to look about.', touch: 'Drag anywhere to sail. A second thumb looks about.' },
  { id: 'fish', key: 'Stop by a ripple and press E to fish.', touch: 'Stop by a ripple, then tap Fish.' },
  { id: 'sell', key: 'Sell your fish at the dock.', touch: 'Sell your fish at the dock.' },
  { id: 'pod', key: 'Spend scrip on a pod. Finders keepers.', touch: 'Spend scrip on a pod. Finders keepers.' },
  { id: 'lift', key: 'Find the Lift and feed it fish to leave.', touch: 'Find the Lift and feed it fish to leave.' },
];

/** The last arena has no dock and nothing to buy: only what's needed when it happens. */
const SITUATIONS = [
  { id: 'gap', zone: 'wave', icon: Waves, text: () => 'Sail through a gap in the wave.' },
  { id: 'pillar', zone: 'inhale', icon: Shield, text: (home: boolean) => `Get a ${home ? 'pillar' : 'rock'} between you and it.` },
] as const;
/** What the sender writes as it breaks into phase 1 and 2. */
const MISSIVES = [
  ['We regret to inform you', 'that your resistance has been noted.'],
  ['Final notice', 'kindly hold still. we should hate to damage the contents.'],
] as const;

/** A bar that shrinks at once and leaves a pale ghost that catches up. */
class Bar {
  private fill = el('i');
  private ghost = el('b');
  readonly root = el('div', { className: 'deepfreight-bar' }, this.ghost, this.fill);
  private last = -1;
  constructor(className: string) {
    this.root.classList.add(className);
    this.root.setAttribute('aria-hidden', 'true');
  }
  set(value: number): void {
    const v = Math.round(Math.max(0, Math.min(1, value)) * 400) / 400;
    if (v === this.last) return;
    this.last = v;
    this.fill.style.transform = this.ghost.style.transform = `scaleX(${v})`;
  }
}

const NAVY = '#101c31', CREAM = '#ffeed5';
const IRIS = ['#2b8f87', '#c98a12', '#d9552b', '#ff617b'] as const;

class Eye {
  readonly root = el('canvas', { className: 'deepfreight-eye', width: 40, height: 28 });
  private c = small(this.root);
  private last = '';
  constructor() {
    this.root.setAttribute('role', 'img');
  }
  /** `dread` 0-100; it looks along x, y (-1 to 1, down is positive). */
  set(dread: number, band: number, x: number, y: number): void {
    // Shut until something is wrong, then it opens in steps you can notice.
    const open = Math.round((band === 0 ? (dread / 25) * 0.22 : 0.3 + ((dread - 25) / 75) * 0.7) * 25) / 25;
    const lookX = Math.round(x * 4) * 2, lookY = Math.round(y * 2) * 2;
    const key = `${open},${band},${lookX},${lookY}`;
    if (key === this.last) return;
    this.last = key;
    this.root.setAttribute('aria-label', `Dread: ${DREAD[band]}`);
    const { c } = this, iris = IRIS[band]!;
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.clearRect(0, 0, 40, 28);
    c.setTransform(0.5, 0, 0, 0.5, 20, 14);
    c.lineJoin = 'round';
    const dot = (cx: number, cy: number, r: number, color: string) => (c.fillStyle = color, c.beginPath(), c.arc(cx, cy, r, 0, 7), c.fill());
    if (band === 3) for (const [ex, ey, r] of [[-31, -18, 6], [30, -19, 7], [32, 17, 5]] as const) (dot(ex, ey, r, NAVY), dot(ex, ey, r - 2, CREAM), dot(ex, ey, 1.6, NAVY));
    const skin = new Path2D('M-30 1Q0 -36 30 1Q0 34 -30 1Z');
    const lid = new Path2D(`M-28 0Q0 ${10 - open * 41} 28 0Q0 ${10 + open * 20} -28 0Z`);
    c.strokeStyle = NAVY;
    c.lineWidth = 8;
    c.stroke(skin);
    c.fillStyle = '#d5aa73';
    c.fill(skin);
    c.lineWidth = 4;
    c.stroke(lid);
    c.fillStyle = CREAM;
    c.fill(lid);
    if (open < 0.25) c.stroke(new Path2D('M-15 6L-18 11M-5 8L-6 14M5 8L6 14M15 6L18 11'));
    c.save();
    c.clip(lid);
    dot(lookX, lookY, 10, iris);
    dot(lookX, lookY, [7, 6.5, 5, 2.6][band]!, NAVY);
    if (band < 3) (c.fillStyle = CREAM, c.fillRect(lookX - 6, lookY - 6, 4, 4));
    c.restore();
    snap(c, [NAVY, CREAM, '#d5aa73', iris]);
  }
}

class Dial {
  readonly root = el('canvas', { className: 'deepfreight-dial', width: 28, height: 28 });
  private c = small(this.root);
  private last = '';
  constructor() {
    this.root.setAttribute('aria-hidden', 'true');
  }
  /** `slow` while the clock waits for you. */
  set(hour: number, phase: DayPhase, slow: boolean): void {
    const turn = Math.round((hour - 12) * 4) / 4, night = phase === 'night';
    const key = `${turn},${night},${slow}`;
    if (key === this.last) return;
    this.last = key;
    const { c } = this, angle = (h: number) => ((h - 12) / 24) * Math.PI * 2 - Math.PI / 2;
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.clearRect(0, 0, 28, 28);
    c.translate(14, 14);
    const dot = (x: number, y: number, r: number, color: string) => (c.fillStyle = color, c.beginPath(), c.arc(x, y, r, 0, 7), c.fill());
    dot(0, 0, 14, NAVY);
    c.lineWidth = 4;
    for (const [from, to, color] of [[20, 30, '#5f6db5'], [6, 18, '#ffd98f'], [18, 20, '#ff8a4c']] as const) (c.strokeStyle = color, c.beginPath(), c.arc(0, 0, 10.5, angle(from), angle(to)), c.stroke());
    if (night) (dot(0, 0, 5, '#a9b7ea'), dot(2.5, -1.5, 4, NAVY));
    else dot(0, 0, 4.5, '#ffd98f');
    const x = Math.cos(angle(turn)) * 10, y = Math.sin(angle(turn)) * 10;
    dot(x, y, 4, NAVY);
    dot(x, y, 2.6, slow ? '#9fc9c4' : CREAM);
    snap(c, [NAVY, CREAM, '#5f6db5', '#ffd98f', '#ff8a4c', '#a9b7ea', '#9fc9c4']);
  }
}

export class Hud {
  private hud = el('div', { className: 'deepfreight-hud' });
  private dial = new Dial();
  private dayText = el('strong');
  private darkText = el('span', { className: 'deepfreight-number' });
  private threatText = el('strong');
  private threatBar = new Bar('deepfreight-bar--threat');
  private threat = el('div', { className: 'deepfreight-chip deepfreight-threat' }, icon(Waves, 16), el('div', {}, this.threatText, this.threatBar.root));
  private eye = new Eye();
  private dreadText = el('span', { className: 'deepfreight-dread__text' });
  private chart = new Chart();

  private bossName = el('strong');
  private bossTitle = el('span');
  private bossBar = new Bar('deepfreight-bar--boss');
  /** The sender's three phases, as wax seals under the bar: one over each third, cracked as it's spent. */
  private seals = el('div', { className: 'deepfreight-seals', hidden: true }, el('i'), el('i'), el('i'));
  private boss = el('div', { className: 'deepfreight-boss', hidden: true }, el('div', {}, this.bossName, this.bossTitle), this.bossBar.root, this.seals);
  private cracked = 0;
  private situation = '';
  private ringText = el('strong');
  private ringCount = el('span', { className: 'deepfreight-number' });
  private ringBar = new Bar('deepfreight-bar--ring');
  private ring = el('div', { className: 'deepfreight-chip deepfreight-ring', hidden: true }, el('div', {}, this.ringText, this.ringCount), this.ringBar.root);
  private banner = el('div', { className: 'deepfreight-banner' });
  private banners: { node: HTMLElement; left: number }[] = [];
  private hint = el('div', { className: 'deepfreight-hint', hidden: true });
  private toasts = new Toasts(2);

  private hullText = el('span', { className: 'deepfreight-number' });
  private hullBar = new Bar('deepfreight-bar--hull');
  private hull = el('div', { className: 'deepfreight-chip deepfreight-hull' }, icon(Heart, 18), this.hullBar.root, this.hullText);
  private heatText = el('span');
  private heatBar = new Bar('deepfreight-bar--heat');
  private heat = el('div', { className: 'deepfreight-chip deepfreight-heat' }, icon(Zap, 16), this.heatText, this.heatBar.root);
  private scrip = price(0, 18);
  private trayId = 'deepfreight-tray';
  private tray = el('div', { className: 'deepfreight-tray', id: this.trayId });
  private trayToggle: HTMLButtonElement;
  private trayWrap: HTMLElement;
  private trayOpen = false;
  private card = el('div', { className: 'deepfreight-panel deepfreight-card', hidden: true });
  private cardItem: ItemId | null = null;
  private slots = new Map<ItemId, HTMLElement>();

  private hold: HTMLButtonElement;
  private holdCount = el('span', { className: 'deepfreight-number' });
  private ability: HTMLButtonElement;
  private abilityLeft = el('span', { className: 'deepfreight-number deepfreight-ability__left' });
  private abilityCharges = el('span', { className: 'deepfreight-number deepfreight-ability__charges' });
  private prompt: HTMLButtonElement;
  private promptPrice = price(0);
  private marker = el('div', { className: 'deepfreight-marker', hidden: true }, icon(ChevronDown, 24));
  private arrow = el('div', { className: 'deepfreight-arrow', hidden: true }, icon(Navigation, 22), el('span'));

  private abort = new AbortController();
  private learned: Set<string>;
  private hintShown = '';
  private sailed = 0;
  private lastBoat = { x: 0, z: 0 };
  private lastTime = performance.now();
  private lastScrip = -1;
  private sweep = -1;
  private abilityId: AbilityId | null = null;
  private size = { w: 1, h: 1 };
  private observer: ResizeObserver;
  private point = new THREE.Vector3();
  private small = matchMedia('(max-width: 640px), (max-height: 500px)');

  constructor(private root: HTMLElement, actions: HudActions, private options: HudOptions = {}) {
    this.learned = new Set(options.learned);
    // A clicked button would otherwise keep focus, and the next Space would press it again.
    const press = (act: () => void) => (event?: MouseEvent) => {
      if (event && event.detail > 0) (event.currentTarget as HTMLElement).blur();
      act();
    };
    const wire = (node: HTMLButtonElement, act: () => void) => (node.addEventListener('click', press(act)), node);

    const pause = wire(el('button', { type: 'button', className: 'btn btn--icon deepfreight-pause' }, icon(Pause, 20)), actions.pause);
    pause.setAttribute('aria-label', 'Pause');
    this.hold = wire(el('button', { type: 'button', className: 'btn deepfreight-round deepfreight-holdbutton' }, icon(Package, 22), el('span', {}, 'Hold'), this.holdCount, keycap('Tab')), actions.openHold);
    this.ability = wire(el('button', { type: 'button', className: 'btn deepfreight-round deepfreight-ability' }, icon(Zap, 22), el('span', { className: 'deepfreight-label' }), this.abilityLeft, this.abilityCharges, keycap('Q')), actions.ability);
    this.prompt = wire(button('', { kind: 'primary', className: 'deepfreight-prompt' }), actions.interact);
    this.prompt.append(this.promptPrice, keycap('E'));
    this.prompt.hidden = true;

    this.trayToggle = button('Freight', { icon: Boxes, className: 'deepfreight-traytoggle' });
    const chevron = icon(ChevronDown, 16);
    chevron.classList.add('deepfreight-chevron');
    this.trayToggle.append(el('span', { className: 'deepfreight-number' }, '0'), chevron);
    this.trayToggle.setAttribute('aria-controls', this.trayId);
    this.trayToggle.addEventListener('click', () => this.setTray(!this.trayOpen));
    this.trayWrap = el('div', { className: 'deepfreight-traywrap' }, this.tray);
    this.small.addEventListener('change', () => this.setTray(false), { signal: this.abort.signal });
    root.addEventListener('pointerdown', (event) => {
      if (!(event.target as HTMLElement).closest('.deepfreight-tray, .deepfreight-card, .deepfreight-traytoggle')) {
        this.read(null);
        if (this.small.matches) this.setTray(false);
      }
    }, { signal: this.abort.signal });
    this.hud.addEventListener('keydown', (event) => {
      if (event.key !== 'Escape' || !(this.cardItem || (this.trayOpen && this.small.matches))) return;
      event.preventDefault();
      event.stopPropagation();
      this.read(null);
      if (this.small.matches) (this.setTray(false), this.trayToggle.focus());
    });

    const clock = el('div', { className: 'deepfreight-chip deepfreight-clock' }, this.dial.root, el('div', {}, this.dayText, this.darkText));
    const pocket = el('div', { className: 'deepfreight-hud__pocket' }, el('div', { className: 'deepfreight-chip deepfreight-scrip' }, this.scrip), this.trayToggle);
    this.hud.append(
      el('div', { className: 'deepfreight-hud__top' },
        el('div', { className: 'deepfreight-hud__left' }, clock, this.threat),
        el('div', { className: 'deepfreight-dread' }, this.eye.root, this.dreadText),
        el('div', { className: 'deepfreight-hud__right' }, pause, this.chart.root),
        // What's said has its own box: no box at all, except in the last arena, where it moves off the sender's face.
        el('div', { className: 'deepfreight-hud__news' }, this.boss, this.ring, el('div', { className: 'deepfreight-hud__said' }, this.banner, this.hint)),
        this.toasts.root),
      el('div', { className: 'deepfreight-hud__status' }, this.card, this.trayWrap, pocket, this.heat, this.hull),
      el('div', { className: 'deepfreight-hud__actions' }, this.prompt, el('div', { className: 'deepfreight-hud__buttons' }, this.hold, this.ability)),
    );
    for (const node of [this.banner, this.hint, this.ring]) node.setAttribute('role', 'status');
    this.seals.setAttribute('role', 'img');
    for (const node of [this.marker, this.arrow]) node.setAttribute('aria-hidden', 'true');
    root.append(this.marker, this.arrow, this.hud);
    this.setTray(false);
    this.observer = new ResizeObserver(() => (this.size = { w: root.clientWidth, h: root.clientHeight }));
    this.observer.observe(root);
  }

  update(view: GameView, camera: THREE.Camera): void {
    const now = performance.now(), dt = Math.min(0.1, (now - this.lastTime) / 1000);
    this.lastTime = now;
    const away: Mode[] = ['stow', 'dock', 'choice', 'over'];
    const shown = !away.includes(view.mode);
    if (this.hud.dataset.mode !== view.mode) {
      this.hud.dataset.mode = view.mode;
      this.root.dataset.mode = view.mode;
      this.hud.classList.toggle('is-away', !shown);
      this.hud.inert = !shown;
      if (view.mode !== 'sail') this.read(null);
    }
    if (!shown) {
      this.marker.hidden = this.arrow.hidden = true;
      return;
    }
    this.hud.dataset.place = view.world.stage;
    this.tick(dt);
    this.status(view);
    this.goals(view, camera);
    this.buttons(view, camera);
    this.hints(view);
    this.chart.update(view, camera, now);
  }

  handle(events: readonly GameEvent[], view: GameView): void {
    for (const e of events) {
      if (e.type === 'stage') {
        const s = STAGES[e.index]!;
        this.clearNews();
        this.say(el('div', { className: 'deepfreight-title' }, lettering(s.name), el('p', {}, s.subtitle)), 3.6);
        this.sailed = 0;
        this.situation = '';
        this.lastBoat = { x: view.boat.x, z: view.boat.z };
      } else if (e.type === 'boss' && e.kind === 'sender') {
        this.clearNews();
        this.say(el('div', { className: 'deepfreight-arrival' }, lettering(e.name), el('p', {}, BOSS_TITLE.sender!.toLowerCase())), 4.2);
      } else if (e.type === 'boss-phase') this.missive(MISSIVES[e.phase > 1 ? 1 : 0][0], MISSIVES[e.phase > 1 ? 1 : 0][1]);
      else if (e.type === 'killed' && e.kind === 'sender') this.missive('Delivery complete', 'no further action is required.');
      else if (e.type === 'phase' && e.phase !== 'day') this.sayText(...PHASE_SAYS[e.phase], `is-${e.phase}`);
      else if (e.type === 'dread' && e.up && e.band > 0) this.toast('Dread', DREAD_SAYS[e.band], 'is-danger');
      else if (e.type === 'threat') {
        this.pop(this.threat);
        this.toast(threatName(view.threat), 'the sea is getting ideas');
      } else if (e.type === 'item') this.gained(e.item, e.count);
      else if (e.type === 'breach') {
        this.pop(this.hold);
        this.toast('Hold breached!', e.lost ? `Lost: ${e.lost}. It’s floating, go go` : view.world.stage === 'return' ? 'Nowhere to mend it down here.' : 'Mend it at the dock.', 'is-danger');
      } else if (e.type === 'boat-hit' || e.type === 'blocked') this.pop(this.hull);
      else if (e.type === 'board') this.toast('Something climbed on', 'boost to shake it off', 'is-danger');
      else if (e.type === 'overheat') this.toast('Engine too hot', 'it needs a minute. so do you');
      else if (e.type === 'denied') this.toast(e.reason, '', '', 2);
      else if (e.type === 'boss') this.sayText(e.name, BOSS_TITLE[e.kind]?.toLowerCase() ?? '', 'is-danger');
      else if (e.type === 'ring' && e.phase === 'charging') (this.sayText('Stay in the circle', 'the Lift is thinking about it'), this.learn('lift'));
      else if (e.type === 'ring' && e.phase === 'open') {
        if (view.world.stage === 'return') this.sayText('The Lift is up', 'it only goes home');
        else this.sayText('The Lift is open', 'get in. don’t look down');
      }
      else if (e.type === 'revive') this.sayText('You sank', 'then you didn’t. letter’s gone though');
      else if (e.type === 'caught') this.learn('fish');
      else if (e.type === 'sold') this.learn('sell');
      else if (e.type === 'poi' && (e.kind === 'pod' || e.kind === 'bigpod')) this.learn('pod');
    }
  }

  dispose(): void {
    this.abort.abort();
    this.observer.disconnect();
    for (const node of [this.hud, this.marker, this.arrow]) node.remove();
    delete this.root.dataset.mode;
  }

  // ---------- Parts ----------

  private status(view: GameView): void {
    const { boat, hour, phase } = view;
    this.dial.set(hour, phase, !view.clockRunning);
    // Nothing to count down to in the last arena: it stays late until the sender is dead.
    if (view.world.stage === 'return') {
      const morning = phase !== 'night';
      setText(this.dayText, morning ? 'Morning' : 'Late');
      setText(this.darkText, morning ? 'at last' : 'no dawn yet');
    } else {
      setText(this.dayText, view.clockRunning ? `Day ${view.day}` : 'Adrift');
      const lit = hour >= DAWN && hour < NIGHT;
      const left = lit ? secondsBetween(hour, NIGHT) : secondsBetween(hour < DAWN ? hour + 24 : hour, 24 + DAWN);
      setText(this.darkText, `${lit ? 'dark' : 'dawn'} in ${mmss(left)}`);
    }
    this.darkText.classList.toggle('is-late', phase === 'dusk');

    setText(this.threatText, threatName(view.threat));
    this.threatBar.set(view.threat >= THREAT_NAMES.length ? 1 : view.threat % 1);
    this.threat.dataset.level = String(Math.min(6, Math.floor(view.threat) - 1));

    const band = view.dread >= 75 ? 3 : view.dread >= 50 ? 2 : view.dread >= 25 ? 1 : 0;
    const t = Math.floor(view.time * 1.4);
    this.eye.set(view.dread, band, band === 3 ? 0 : Math.sin(t * 2.3), band === 3 ? 0 : Math.sin(t * 1.7));
    setText(this.dreadText, DREAD[band]);

    const hull = Math.max(0, Math.ceil(boat.hull));
    this.hullBar.set(boat.hull / boat.maxHull);
    setText(this.hullText, `${hull}/${Math.round(boat.maxHull)}`);
    this.hull.classList.toggle('is-low', boat.hull < boat.maxHull * 0.3);
    this.heat.classList.toggle('is-on', boat.heat > 0.01);
    this.heat.classList.toggle('is-hot', boat.overheated);
    this.heatBar.set(boat.heat);
    setText(this.heatText, boat.overheated ? 'Too hot' : 'Boost');

    if (view.scrip !== this.lastScrip) {
      setPrice(this.scrip, view.scrip);
      if (this.lastScrip >= 0 && view.scrip > this.lastScrip) this.pop(this.scrip);
      this.lastScrip = view.scrip;
    }
    this.items(view.items);
  }

  private goals(view: GameView, camera: THREE.Camera): void {
    const { boat, ring } = view;
    // The sender's bar stays while it comes apart, every seal broken.
    const boss = view.enemies.find((e) => e.boss && (e.state !== 'dying' || e.kind === 'sender'));
    const home = view.world.stage === 'return';
    this.boss.hidden = !boss;
    // While there's a face in the middle of the last arena, the HUD gets out of its way.
    this.hud.classList.toggle('is-facing', home && !!boss);
    if (boss) {
      setText(this.bossName, ENEMY_NAME[boss.kind]);
      setText(this.bossTitle, BOSS_TITLE[boss.kind]?.toLowerCase() ?? '');
      this.bossBar.set(boss.hp / boss.maxHp);
      this.sealed(boss);
    }
    const lift = view.pois.find((p) => p.kind === 'ring');
    const away = lift ? Math.hypot(lift.x - boat.x, lift.z - boat.z) : 0;
    const out = ring.phase === 'charging' && away > ring.radius;
    // The last arena's Lift takes no feeding: the banner says it's up and the arrow says where.
    this.ring.hidden = home || !(ring.phase !== 'cold' || (ring.fed > 0 && away < 40));
    this.ring.classList.toggle('is-out', out);
    if (ring.phase === 'cold') {
      setText(this.ringText, 'The Lift is hungry');
      setText(this.ringCount, `${ring.fed}/${ring.need}`);
      this.ringBar.set(ring.fed / ring.need);
    } else {
      const percent = Math.floor(ring.charge * 20) * 5;
      setText(this.ringText, ring.phase === 'open' ? 'The Lift is open' : out ? 'Get back in the circle' : ring.charge >= 1 ? 'Now deal with that' : 'Stay in the circle');
      setText(this.ringCount, ring.phase === 'open' ? '' : `${percent}%`);
      this.ringBar.set(ring.phase === 'open' ? 1 : ring.charge);
    }
    // Point at the circle first, then the boss.
    const wantRing = lift && (out || (ring.phase === 'open' && away > (home ? 8 : ring.radius)));
    const goal = wantRing ? lift : ring.phase === 'charging' ? boss : undefined;
    this.pointAt(goal, wantRing ? 'Lift' : 'Boss', camera);
  }

  private sealed(boss: GameView['enemies'][number]): void {
    const sender = boss.kind === 'sender';
    this.boss.classList.toggle('is-sender', sender);
    this.seals.hidden = !sender;
    if (!sender) return;
    const cracked = boss.state === 'dying' ? 3 : (boss.phase ?? 0);
    if (cracked === this.cracked && this.seals.hasAttribute('aria-label')) return;
    // The bar empties from the right, so the seals break from the right.
    [...this.seals.children].forEach((seal, i) => {
      const broken = 2 - i < cracked;
      if (broken && !seal.classList.contains('is-cracked')) this.pop(seal as HTMLElement);
      seal.classList.toggle('is-cracked', broken);
    });
    this.cracked = cracked;
    this.seals.setAttribute('aria-label', `${3 - cracked} of 3 seals unbroken`);
  }

  private pointAt(goal: { x: number; z: number } | undefined, label: string, camera: THREE.Camera): void {
    if (!goal) return void (this.arrow.hidden = true);
    const p = this.point.set(goal.x, 1, goal.z).project(camera);
    const behind = p.z > 1 ? -1 : 1;
    const x = p.x * behind, y = behind < 0 ? -Math.abs(p.y) - 1 : p.y;
    this.arrow.hidden = behind > 0 && Math.abs(x) < 0.86 && Math.abs(y) < 0.72;
    if (this.arrow.hidden) return;
    // Slide in from the edges until clear of the chrome.
    const { w, h } = this.size;
    const inX = 1 - 68 / w, inY = h > w ? 0.38 : h < 500 ? 0.04 : 0.3;
    const k = Math.min(inX / Math.max(Math.abs(x), 0.001), inY / Math.max(Math.abs(y), 0.001));
    // A short screen has no room above or below the boat, only beside it.
    const atX = h < 500 ? Math.sign(x || 1) * inX : x * k;
    this.arrow.style.transform = `translate(${((atX + 1) / 2) * w}px, ${((1 - y * k) / 2) * h}px)`;
    (this.arrow.firstElementChild as SVGElement).style.transform = `rotate(${Math.atan2(x * w, y * h) - Math.PI / 4}rad)`;
    setText(this.arrow.lastElementChild!, label);
  }

  private buttons(view: GameView, camera: THREE.Camera): void {
    const { hold, boat, prompt } = view;
    let used = 0, open = 0;
    for (const p of hold.pieces) for (const row of p.shape) for (const c of row) if (c === '#') used++;
    for (const c of hold.cells) if (c === 'open') open++;
    setText(this.holdCount, `${used}/${open}`);
    this.hold.classList.toggle('is-full', used >= open);

    const a = boat.ability;
    if (this.abilityId !== a.id) {
      this.abilityId = a.id;
      setIcon(this.ability, ABILITY_ICON[a.id]);
      setLabel(this.ability, CAPTAIN[view.captain].abilityName);
    }
    const ready = a.charges > 0;
    const sweep = a.left > 0 ? Math.ceil((a.left / Math.max(a.cooldown, 0.01)) * 60) / 60 : 0;
    if (sweep !== this.sweep) {
      // It just came back: say so.
      if (this.sweep > 0 && sweep === 0) this.pop(this.ability);
      this.ability.style.setProperty('--sweep', `${sweep}turn`);
      this.sweep = sweep;
    }
    this.ability.setAttribute('aria-disabled', String(!ready));
    setText(this.abilityLeft, ready ? '' : String(Math.ceil(a.left)));
    setText(this.abilityCharges, a.charges > 1 || view.items.has('glove') ? `×${a.charges}` : '');

    this.prompt.hidden = !prompt || view.mode !== 'sail';
    this.marker.hidden = this.prompt.hidden;
    if (!prompt || view.mode !== 'sail') return;
    setLabel(this.prompt, prompt.text);
    this.promptPrice.hidden = prompt.cost <= 0;
    setPrice(this.promptPrice, prompt.cost, prompt.affordable);
    this.prompt.setAttribute('aria-disabled', String(!prompt.affordable));
    const at = (prompt.kind === 'spot' ? view.spots : view.pois).find((s) => s.id === prompt.id);
    if (!at) return void (this.marker.hidden = true);
    const p = this.point.set(at.x, prompt.kind === 'spot' ? 1.2 : 3.4, at.z).project(camera);
    this.marker.hidden = p.z > 1;
    this.marker.style.transform = `translate(${((p.x + 1) / 2) * this.size.w}px, ${((1 - p.y) / 2) * this.size.h}px)`;
  }

  // ---------- Freight ----------

  private items(items: ReadonlyMap<ItemId, number>): void {
    let total = 0;
    for (const [id, n] of items) {
      if (n > 0) total += n;
      let slot = this.slots.get(id);
      if (n <= 0) {
        slot?.remove();
        this.slots.delete(id);
        continue;
      }
      if (!slot) {
        slot = itemButton(id);
        slot.addEventListener('click', () => this.read(this.cardItem === id ? null : id));
        slot.addEventListener('focus', () => slot!.matches(':focus-visible') && this.read(id));
        this.slots.set(id, slot);
        this.tray.append(slot);
      }
      if (slot.dataset.count !== String(n)) {
        slot.dataset.count = String(n);
        setText(slot.querySelector('.deepfreight-number')!, n > 1 ? `×${n}` : '');
        slot.setAttribute('aria-label', `${ITEMS[id].name}, ${n}. ${ITEMS[id].text}`);
      }
    }
    for (const [id, slot] of this.slots) if (!items.has(id)) (slot.remove(), this.slots.delete(id));
    setText(this.trayToggle.querySelector('.deepfreight-number')!, String(total));
    this.trayToggle.disabled = total === 0;
  }
  private read(id: ItemId | null): void {
    if (this.cardItem === id) return;
    if (this.cardItem) this.slots.get(this.cardItem)?.setAttribute('aria-pressed', 'false');
    this.cardItem = id;
    this.card.hidden = !id;
    if (!id) return;
    this.slots.get(id)?.setAttribute('aria-pressed', 'true');
    this.card.replaceChildren(...itemWords(id));
  }
  private setTray(open: boolean): void {
    this.trayOpen = open;
    this.trayToggle.setAttribute('aria-expanded', String(open));
    this.trayWrap.classList.toggle('is-open', open);
    this.tray.inert = this.small.matches && !open;
    if (!open) this.read(null);
  }

  // ---------- News ----------

  private tick(dt: number): void {
    this.toasts.tick(dt);
    const now = this.banners[0];
    if (!now) return;
    if (!now.node.isConnected) this.banner.replaceChildren(now.node);
    if ((now.left -= dt) > 0) return;
    this.banners.shift();
    now.node.remove();
  }
  private say(node: HTMLElement, seconds: number): void {
    node.classList.add('enter');
    this.banners.push({ node, left: seconds });
  }
  private sayText(title: string, sub: string, className = ''): void {
    this.say(el('div', { className: `deepfreight-say ${className}`.trim() }, el('strong', {}, title), sub ? el('span', {}, sub) : ''), 3);
  }
  /** A line from the sender itself, on its own paper. It doesn't wait its turn. */
  private missive(title: string, text: string): void {
    this.banners = [];
    this.banner.replaceChildren();
    this.say(el('div', { className: 'deepfreight-missive' }, el('strong', {}, title), el('span', {}, text)), 4);
  }
  private toast(title: string, text = '', className = '', seconds = 3.5): void {
    this.toasts.add(el('div', { className }, el('div', {}, el('strong', {}, title), text ? el('p', {}, text) : '')), seconds);
  }
  private gained(id: ItemId, count: number): void {
    this.toasts.add(el('div', { className: 'is-item' }, spriteImg(itemSprite(id), 48), el('div', {}, ...itemWords(id, count > 1 ? ` ×${count}` : ''))), 5.5);
  }
  private clearNews(): void {
    this.banners = [];
    this.banner.replaceChildren();
    this.toasts.clear();
  }
  private pop(node: HTMLElement): void {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    node.animate([{ transform: 'scale(1.12)' }, { transform: 'scale(1)' }], { duration: 160, easing: 'cubic-bezier(0.2, 0, 0, 1)' });
  }

  private hints(view: GameView): void {
    if (!this.learned.has('sail')) {
      this.sailed += Math.min(2, Math.hypot(view.boat.x - this.lastBoat.x, view.boat.z - this.lastBoat.z));
      this.lastBoat = { x: view.boat.x, z: view.boat.z };
      if (this.sailed > 14) this.learn('sail');
    }
    // Something to dodge comes first, over a boss bar or a banner. Seeing it through once is learning it.
    const home = view.world.stage === 'return', sailing = view.mode === 'sail';
    const now = sailing ? SITUATIONS.find((s) => !this.learned.has(s.id) && view.zones.some((z) => z.kind === s.zone)) : undefined;
    if (this.situation && this.situation !== now?.id && sailing) this.learn(this.situation);
    this.situation = now?.id ?? '';
    const next = !now && !home && sailing && !this.banners.length && this.boss.hidden ? HINTS.find((h) => !this.learned.has(h.id)) : undefined;
    const text = now ? now.text(home) : next ? (this.root.classList.contains('is-touch') ? next.touch : next.key) : '';
    if (text === this.hintShown) return;
    this.hintShown = text;
    this.hint.hidden = !text;
    if (!text) return;
    const mark = now?.icon ?? (next!.id === 'lift' || next!.id === 'sell' ? MapPin : Anchor);
    this.hint.replaceChildren(icon(mark, 16), el('span', { className: 'enter' }, text));
  }
  private learn(id: string): void {
    if (this.learned.has(id)) return;
    this.learned.add(id);
    this.options.onLearned?.(id);
  }
}

/** A 40 px tile with an item's sprite and count. */
export function itemButton(id: ItemId): HTMLButtonElement {
  const node = el('button', { type: 'button', className: 'deepfreight-item' }, spriteImg(itemSprite(id), 32), el('span', { className: 'deepfreight-number' }));
  node.style.setProperty('--rarity', RARITY_COLOR[ITEMS[id].rarity]);
  node.setAttribute('aria-pressed', 'false');
  return node;
}
/** Name, class, what it does, and its freight label. */
export function itemWords(id: ItemId, after = ''): HTMLElement[] {
  const item = ITEMS[id];
  const tag = el('span', { className: 'deepfreight-tag' }, RARITY_NAME[item.rarity]);
  tag.style.setProperty('--rarity', RARITY_COLOR[item.rarity]);
  return [el('strong', {}, item.name + after), tag, el('p', {}, item.text), el('p', { className: 'deepfreight-freight' }, `To: ${item.to}`, el('br'), item.note)];
}
export const fishName = (fish: keyof typeof FISH, aberrant: boolean): string => (aberrant ? FISH[fish].aberrant.name : FISH[fish].name);
