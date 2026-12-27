/** Everything drawn over the fight: meters, marks, prompts, teaching hints and cards. It reads the view, never writes. */
import { FlaskRound, Ghost, Hand, X } from 'lucide';
import type * as THREE from 'three';
import { Vector3 } from 'three';
import { el } from '../../../lib/dom';
import { icon, setIcon } from '../../../lib/icon';
import type { FoeView, GameEvent, GameView } from '../types';
import { SPIRIT_INFO, TOOL_INFO, type Device } from './input';
import { Teacher } from './teach';

const KEYS = {
  parry: ['right click', 'LB', 'tap Parry'], strike: ['left click', 'RB', 'tap Strike'], heavy: ['hold F', 'hold RT', 'hold Heavy'],
  dodge: ['Space', 'B', 'tap Dodge'], shoot: ['Q', 'LT', 'tap Shoot'], use: ['E', 'A', 'the button'], lock: ['Tab', 'R3', 'tap Lock'],
  gourd: ['R', 'X', 'tap Gourd'], still: ['C', 'Y', 'tap Still'], spirit: ['V', 'D-pad up', 'tap Spirit'], tool: ['1-4 or scroll', 'D-pad left or right', 'tap the tool'],
  move: ['WASD, mouse to look', 'left stick, right to look', 'thumb on the left, drag right to look'],
} as const;
export type KeyName = keyof typeof KEYS;
export const keyName = (name: KeyName, device: Device): string => KEYS[name][device === 'keys' ? 0 : device === 'pad' ? 1 : 2];

/** A meter with a slower ghost behind it, so a loss can be read after it happens. */
class Meter {
  readonly node = el('div', { className: 'unrung-bell-meter' });
  private trail = el('i', { className: 'unrung-bell-meter__trail' });
  private regain = el('i', { className: 'unrung-bell-meter__regain' });
  private fill = el('i', { className: 'unrung-bell-meter__fill' });
  private at = 1;
  private ghost = 1;
  private hold = 0;
  private drawn = [-1, -1, -1];
  constructor(kind: string) {
    this.node.classList.add(`unrung-bell-meter--${kind}`);
    this.node.append(this.trail, this.regain, this.fill);
  }
  set(value: number, regain: number, dt: number): void {
    if (value < this.at - 0.001) this.hold = 0.55;
    this.at = value;
    this.hold -= dt;
    if (value >= this.ghost) this.ghost = value;
    else if (this.hold <= 0) this.ghost = Math.max(value, this.ghost - dt * 0.7);
    this.clip(0, this.fill, value);
    this.clip(1, this.regain, Math.min(1, value + regain));
    this.clip(2, this.trail, this.ghost);
  }
  private clip(i: number, node: HTMLElement, v: number): void {
    const q = Math.round(Math.max(0, Math.min(1, v)) * 500) / 500;
    if (this.drawn[i] === q) return;
    this.drawn[i] = q;
    node.style.setProperty('--gone', `${Math.round((1 - q) * 1000) / 10}%`);
  }
}

interface FoeTag { node: HTMLDivElement; fill: HTMLElement; id: number; seen: number; health: number }

const text = (node: HTMLElement, value: string) => { if (node.textContent !== value) node.textContent = value; };
const attr = (node: HTMLElement, name: string, value: string) => { if (node.getAttribute(name) !== value) node.setAttribute(name, value); };

export class Hud {
  private layer = el('div', { className: 'unrung-bell-hud' });
  private health = new Meter('health');
  private stamina = new Meter('stamina');
  private qi = el('div', { className: 'unrung-bell-qi' });
  private focus = el('div', { className: 'unrung-bell-focus' });
  private vitals = el('div', { className: 'unrung-bell-vitals' });
  private kit = el('div', { className: 'unrung-bell-kit' });
  private gourd = this.slot(FlaskRound, 'Gourd');
  private tool = this.slot(TOOL_INFO.needles.glyph, 'Needles');
  private still = this.slot(Hand, 'Still');
  private spirit = this.slot(Ghost, 'Spirit');
  private embers = el('div', { className: 'unrung-bell-embers' });
  private embersCount = el('b', {}, '0');
  private embersGain = el('span', {});

  private marks = el('div', { className: 'unrung-bell-marks' });
  private lock = el('div', { className: 'unrung-bell-lock', hidden: true });
  private tags: FoeTag[] = [];
  private reticle = el('div', { className: 'unrung-bell-reticle', hidden: true }, el('i', {}), el('span', {}));

  private boss = el('div', { className: 'unrung-bell-boss', hidden: true });
  private bossName = el('div', { className: 'unrung-bell-boss__name' });
  private bossState = el('span', { className: 'unrung-bell-boss__state' });
  private bossHealth = new Meter('health');
  private bossPoise = new Meter('poise');

  private low = el('div', { className: 'unrung-bell-low' });
  private grab = el('p', { className: 'unrung-bell-grab', hidden: true }, 'Click to lock the mouse');
  private looseFor = 0;
  private hint = el('p', { className: 'unrung-bell-hint' });
  private prompt = el('p', { className: 'unrung-bell-prompt', hidden: true });
  private promptKey = el('kbd', {});
  private promptLabel = el('span', {});

  private chain = el('div', { className: 'unrung-bell-chain' });
  private chainCount = el('b', {});
  private chainNotes = el('div', { className: 'unrung-bell-chain__notes' });
  private chainLeft = 0;

  private banner = el('div', { className: 'unrung-bell-banner' });
  private bannerSmall = el('small', {});
  private bannerBig = el('strong', {});
  private bannerLeft = 0;

  private card = el('div', { className: 'unrung-bell-card', hidden: true });
  private cardTitle = el('h2', {});
  private cardText = el('p', {});
  private cardLeft = 0;
  /** Two can be won at once (a boss leaves a spirit and a tool): the second waits. */
  private cards: [string, string][] = [];

  private said = el('div', { className: 'visually-hidden' });
  private teacher = new Teacher();
  private v = new Vector3();
  private quiet = 0;
  private sum = 0;
  private gain = 0;
  private gainLeft = 0;
  private frame = 0;
  private lastPrompt = '';

  constructor(root: HTMLElement, signal: AbortSignal) {
    const bead = () => el('i', {}, el('b', {}));
    this.focus.append(bead(), bead(), bead());
    this.health.node.setAttribute('role', 'meter');
    this.health.node.setAttribute('aria-label', 'Health');
    this.stamina.node.setAttribute('role', 'meter');
    this.stamina.node.setAttribute('aria-label', 'Stamina');
    this.qi.setAttribute('role', 'img');
    this.focus.setAttribute('role', 'img');
    this.vitals.append(this.health.node, this.stamina.node, el('div', { className: 'unrung-bell-vitals__row' }, this.qi, this.focus));
    this.kit.append(this.gourd.node, this.tool.node, this.still.node, this.spirit.node);
    this.embers.append(el('i', { className: 'unrung-bell-embers__gem' }), this.embersCount, el('span', { className: 'unrung-bell-embers__word' }, 'embers'), this.embersGain);
    this.boss.append(el('div', { className: 'unrung-bell-boss__head' }, this.bossName, this.bossState), this.bossHealth.node, this.bossPoise.node);
    this.prompt.append(this.promptKey, this.promptLabel);
    this.low.append(this.hint, this.prompt, this.boss);
    this.chain.append(this.chainNotes, this.chainCount);
    for (let i = 0; i < 5; i++) this.chainNotes.append(el('i', {}));
    this.banner.append(this.bannerSmall, this.bannerBig);
    const close = el('button', { type: 'button', className: 'unrung-bell-card__close' }, icon(X, 18));
    close.setAttribute('aria-label', 'Close');
    // A second finger's tap makes no click, so touch answers the press; one press must not close two cards.
    close.addEventListener('pointerdown', (e) => { if (e.pointerType !== 'mouse') { e.preventDefault(); this.nextCard(); } }, { signal });
    close.addEventListener('click', (e) => { if ((e as PointerEvent).pointerType !== 'touch') this.nextCard(); }, { signal });
    this.card.append(this.cardTitle, this.cardText, close);
    this.said.setAttribute('role', 'status');
    this.marks.setAttribute('aria-hidden', 'true');
    this.marks.append(this.lock);
    this.layer.append(this.marks, this.vitals, this.kit, this.embers, this.reticle, this.chain, this.banner, this.card, this.grab, this.low, this.said);
    root.append(this.layer);
    signal.addEventListener('abort', () => this.dispose(), { once: true });
  }

  show(on: boolean): void { this.layer.hidden = !on; }
  dispose(): void { this.layer.remove(); }

  update(view: GameView, camera: THREE.PerspectiveCamera, dt: number, device: Device, loose = false): void {
    const hero = view.hero;
    this.layer.classList.toggle('is-over', view.mode === 'dead' || view.mode === 'won');
    // A capture asked for by a click takes a moment: don't flash the words.
    this.looseFor = loose && view.mode === 'play' ? this.looseFor + dt : 0;
    this.grab.hidden = this.looseFor < 0.4;
    attr(this.layer, 'data-device', device);
    this.health.set(hero.health / hero.maxHealth, hero.regain / hero.maxHealth, dt);
    this.stamina.set(hero.stamina / hero.maxStamina, 0, dt);
    attr(this.health.node, 'aria-valuenow', String(Math.round((100 * hero.health) / hero.maxHealth)));
    attr(this.stamina.node, 'aria-valuenow', String(Math.round((100 * hero.stamina) / hero.maxStamina)));
    this.health.node.classList.toggle('is-low', hero.health < hero.maxHealth * 0.3);

    while (this.qi.childElementCount < hero.maxQi) this.qi.append(el('i', {}));
    while (this.qi.childElementCount > hero.maxQi) this.qi.lastElementChild!.remove();
    for (let i = 0; i < hero.maxQi; i++) this.qi.children[i]!.classList.toggle('is-full', i < Math.floor(hero.qi));
    attr(this.qi, 'aria-label', `Qi ${Math.floor(hero.qi)} of ${hero.maxQi}`);
    for (let i = 0; i < 3; i++) {
      const bead = this.focus.children[i] as HTMLElement;
      const part = Math.round(Math.max(0, Math.min(1, hero.focus - i)) * 20) / 20;
      if (bead.dataset.part !== String(part)) {
        bead.dataset.part = String(part);
        (bead.firstElementChild as HTMLElement).style.setProperty('--gone', `${Math.round((1 - part) * 100)}%`);
      }
      bead.classList.toggle('is-full', part >= 1);
    }
    attr(this.focus, 'aria-label', `Focus ${Math.floor(hero.focus)} of 3`);

    this.drawKit(view, device);
    text(this.embersCount, String(hero.embers));
    this.gainLeft -= dt;
    if (this.gainLeft <= 0) { this.gain = 0; text(this.embersGain, ''); }

    // Meters fade back when nothing is happening.
    const sum = hero.health + hero.stamina + hero.qi * 100 + hero.focus * 100 + hero.gourd * 1000 + hero.embers;
    let busy = hero.health < hero.maxHealth || view.boss !== null;
    for (const foe of view.foes) if (foe.awake && foe.state !== 'dead') { busy = true; break; }
    this.quiet = busy || Math.abs(sum - this.sum) > 0.5 ? 0 : this.quiet + dt;
    this.sum = sum;
    this.layer.classList.toggle('is-quiet', this.quiet > 4);

    this.drawMarks(view, camera);
    this.drawBoss(view, dt);

    this.reticle.hidden = !hero.aiming;
    if (hero.aiming) {
      this.reticle.style.setProperty('--charge', String(Math.round(hero.shotCharge * 100) / 100));
      this.reticle.classList.toggle('is-full', hero.shotCharge >= 0.999);
      text(this.reticle.lastElementChild as HTMLElement, `${TOOL_INFO[hero.tool].name}${hero.qi < TOOL_INFO[hero.tool].cost ? ', no qi' : ''}`);
    }

    // On touch the contextual button is the prompt.
    const prompt = view.mode === 'play' && device !== 'touch' ? view.prompt : null;
    this.prompt.hidden = !prompt;
    if (prompt) {
      text(this.promptKey, keyName('use', device));
      text(this.promptLabel, prompt.label);
      if (this.lastPrompt !== prompt.label) this.say(`${keyName('use', device)}: ${prompt.label}`);
    }
    this.lastPrompt = prompt?.label ?? '';

    const hint = this.teacher.update(view, dt, device);
    if (hint) {
      if (this.hint.textContent !== hint) { this.say(hint); this.hint.textContent = hint; }
      this.hint.classList.add('is-on');
    } else this.hint.classList.remove('is-on');

    if (this.chainLeft > 0 && (this.chainLeft -= dt) <= 0) this.chain.classList.remove('is-on');
    if (this.bannerLeft > 0 && (this.bannerLeft -= dt) <= 0) this.banner.classList.remove('is-on');
    if (this.cardLeft > 0 && (this.cardLeft -= dt) <= 0) this.nextCard();
    this.card.classList.toggle('is-going', this.cardLeft < 0.35);
    this.card.classList.toggle('is-clickable', device === 'touch' || loose);
  }

  handle(events: readonly GameEvent[], view: GameView): void {
    for (const event of events) {
      this.teacher.event(event, view);
      switch (event.type) {
        case 'area': this.announce('', event.name, 1.9, 'area'); break;
        case 'boss':
          if (event.stage === 'enter') this.announce(event.title, event.name, 2, 'boss');
          else if (event.stage === 'shift') this.announce(event.name, event.title, 1.7, 'boss');
          else this.announce(event.name, 'Falls silent', 2.2, 'boss');
          break;
        case 'death': this.closeCard(); this.announce(event.lost > 0 ? `${event.lost} embers left where you fell` : '', 'The bell is silent', 6, 'death'); break;
        case 'won': this.announce('', 'The bell rings', 5, 'area'); break;
        case 'shrine': if (event.first) this.announce('Shrine', 'A brazier wakes', 1.7, 'area'); break;
        case 'pickup': this.openCard(event.title, event.text); break;
        case 'spiritgained': {
          const { name, does } = SPIRIT_INFO[event.spirit];
          const choose = view.hero.spirits.length > 1 ? ' Choose who follows at any shrine.' : '';
          this.openCard(`The ${name} follows you`, `Call once in a while: ${does.charAt(0).toLowerCase()}${does.slice(1)}.${choose}`);
          break;
        }
        case 'parry':
          this.chainLeft = 2.6;
          if (event.chain >= 2) {
            text(this.chainCount, `${event.chain}`);
            const note = (event.chain - 1) % 5;
            for (let i = 0; i < 5; i++) this.chainNotes.children[i]!.classList.toggle('is-rung', i <= note);
            this.chain.classList.add('is-on');
            this.pop(this.chain);
            attr(this.chain, 'aria-label', `${event.chain} parries in a row`);
          }
          break;
        case 'hurt': case 'guardbreak':
          this.chainLeft = 0;
          this.chain.classList.remove('is-on');
          break;
        case 'empty': {
          const hero = view.hero;
          const what = hero.qi < TOOL_INFO[hero.tool].cost ? this.qi : hero.stamina < hero.maxStamina * 0.2 ? this.stamina.node : this.kit;
          this.pop(what, 'is-empty');
          break;
        }
        case 'focus': this.pop(this.focus); break;
        case 'embers':
          this.gain += event.amount;
          this.gainLeft = 2;
          text(this.embersGain, `+${this.gain}`);
          break;
        case 'kill':
          if (event.embers > 0) { this.gain += event.embers; this.gainLeft = 2; text(this.embersGain, `+${this.gain}`); }
          break;
      }
    }
  }

  // ------------------------------------------------------------ parts

  private slot(glyph: Parameters<typeof icon>[0], name: string) {
    const label = el('span', {}, name), key = el('kbd', {}), note = el('b', {});
    const node = el('div', { className: 'unrung-bell-slot' }, icon(glyph, 16), label, note, key);
    return { node, label, key, note };
  }

  private drawKit(view: GameView, device: Device): void {
    const hero = view.hero;
    if (device === 'touch') return; // the thumb buttons say all of this
    const key = (slot: { key: HTMLElement }, name: KeyName) => text(slot.key, keyName(name, device));
    key(this.gourd, 'gourd');
    text(this.gourd.note, `${hero.gourd}/${hero.maxGourd}`);
    this.gourd.node.classList.toggle('is-spent', hero.gourd === 0);

    const info = TOOL_INFO[hero.tool];
    if (this.tool.label.textContent !== info.name) { this.tool.label.textContent = info.name; setIcon(this.tool.node, info.glyph); }
    text(this.tool.note, `${info.cost} qi`);
    // The keys that do something now: one per tool found.
    const owned = hero.tools.length;
    this.tool.key.hidden = owned < 2;
    text(this.tool.key, device === 'keys' ? `1-${owned}` : 'D-pad');
    this.tool.node.classList.toggle('is-spent', hero.qi < info.cost);

    this.cool(this.still, hero.stillCooldown, hero.stillMax);
    key(this.still, 'still');
    this.spirit.node.hidden = hero.spirit === null;
    this.cool(this.spirit, hero.spiritCooldown, hero.spiritMax);
    if (hero.spirit) text(this.spirit.label, SPIRIT_INFO[hero.spirit].name);
    key(this.spirit, 'spirit');
  }
  private cool(slot: { node: HTMLElement; note: HTMLElement }, left: number, max: number): void {
    text(slot.note, left > 0 ? `${Math.ceil(left)} s` : 'ready');
    slot.node.classList.toggle('is-spent', left > 0);
    slot.node.style.setProperty('--wait', String(max > 0 ? Math.round(Math.min(1, left / max) * 100) / 100 : 0));
  }

  /** Screen position of a point; false when it's behind the camera or well off screen. */
  private place(node: HTMLElement, camera: THREE.PerspectiveCamera, x: number, y: number, z: number): boolean {
    const v = this.v.set(x, y, z).project(camera);
    if (v.z > 1 || Math.abs(v.x) > 1.1 || Math.abs(v.y) > 1.1) return false;
    node.style.transform = `translate(${((v.x + 1) / 2) * this.layer.clientWidth}px, ${((1 - v.y) / 2) * this.layer.clientHeight}px)`;
    return true;
  }

  private drawMarks(view: GameView, camera: THREE.PerspectiveCamera): void {
    const frame = ++this.frame;
    camera.updateMatrixWorld();
    let target: FoeView | undefined;
    for (const foe of view.foes) {
      if (foe.id === view.hero.lock && foe.state !== 'dead') target = foe;
      if (foe.boss || foe.state === 'dead' || foe.state === 'dying') continue;
      if (foe.health >= foe.maxHealth && !foe.open && !foe.fatal) continue;
      let tag = this.tags.find((t) => t.id === foe.id);
      if (!tag) {
        tag = this.tags.find((t) => t.seen < frame - 1);
        if (!tag) {
          if (this.tags.length >= 10) continue;
          const fill = el('i', {});
          const node = el('div', { className: 'unrung-bell-tag' }, el('div', {}, fill), el('b', {}));
          this.marks.append(node);
          tag = { node, fill, id: foe.id, seen: 0, health: -1 };
          this.tags.push(tag);
        }
        tag.id = foe.id;
        tag.health = -1;
      }
      const p = foe.pos;
      if (!this.place(tag.node, camera, p.x, p.y + foe.height + 0.25, p.z)) continue;
      tag.seen = frame;
      tag.node.hidden = false;
      const health = Math.round((foe.health / foe.maxHealth) * 100) / 100;
      if (health !== tag.health) { tag.health = health; tag.fill.style.transform = `scaleX(${health})`; }
      tag.node.classList.toggle('is-open', foe.open);
      tag.node.classList.toggle('is-fatal', foe.fatal);
      text(tag.node.lastElementChild as HTMLElement, foe.fatal ? 'Down' : foe.open ? 'Open' : '');
    }
    for (const tag of this.tags) if (tag.seen !== frame) tag.node.hidden = true;
    this.lock.hidden = !target || !this.place(this.lock, camera, target.pos.x, target.pos.y + target.height * 0.62, target.pos.z);
    if (target) this.lock.classList.toggle('is-open', target.open || target.fatal);
  }

  private drawBoss(view: GameView, dt: number): void {
    let boss: FoeView | undefined;
    if (view.boss !== null) for (const foe of view.foes) if (foe.id === view.boss && foe.state !== 'dead') boss = foe;
    this.boss.hidden = !boss;
    if (!boss) return;
    text(this.bossName, boss.name);
    text(this.bossState, boss.fatal ? 'Down: strike now' : boss.open ? 'Reeling: charge a heavy' : boss.phase > 1 ? 'Second phase' : '');
    this.bossHealth.set(boss.health / boss.maxHealth, 0, dt);
    this.bossPoise.set(boss.open || boss.fatal ? 1 : boss.poise, 0, dt);
    this.boss.classList.toggle('is-open', boss.open);
    this.boss.classList.toggle('is-fatal', boss.fatal);
  }

  private announce(small: string, big: string, seconds: number, kind: string): void {
    this.bannerSmall.textContent = small;
    this.bannerBig.textContent = big;
    this.banner.dataset.kind = kind;
    this.banner.classList.add('is-on');
    this.bannerLeft = seconds;
    this.say(small ? `${big}. ${small}` : big);
  }
  /** Up for as long as it takes to read once: with the mouse captured there's no closing it early. */
  private openCard(title: string, body: string): void {
    if (!this.card.hidden) { this.cards.push([title, body]); return; }
    this.cardTitle.textContent = title;
    this.cardText.textContent = body;
    this.card.hidden = false;
    this.card.classList.remove('is-going');
    this.cardLeft = Math.min(7, 1.5 + `${title} ${body}`.split(' ').length * 0.17);
    this.say(`${title}. ${body}`);
  }
  private nextCard(): void {
    this.card.hidden = true;
    this.cardLeft = 0;
    const next = this.cards.shift();
    if (next) this.openCard(...next);
  }
  private closeCard(): void {
    this.cards.length = 0;
    this.card.hidden = true;
    this.cardLeft = 0;
  }
  private say(words: string): void { this.said.textContent = words; }
  /** Restart a short CSS animation. */
  private pop(node: HTMLElement, name = 'is-pop'): void {
    node.classList.remove(name);
    void node.offsetWidth;
    node.classList.add(name);
  }
}
