import {
  ArrowDown, ArrowUp, Backpack, Coins, Flame, FlaskRound, Minus, Navigation2, Pause, Sparkles, Target, Wind, X,
} from 'lucide';
import { el } from '../../../lib/dom';
import { icon } from '../../../lib/icon';
import { FOES } from '../sim/foes';
import { ITEMS } from '../sim/items';
import type { DefId, GameEvent, GameView, Item } from '../types';
import { button, div, gap, KIND, num, RARITY, span, whole } from './dom';
import { Minimap } from './minimap';

const CARD_TIME = 5;
const QUIET_TIME = 8; // seconds without fighting before the way-forward arrow

interface HudActions {
  thumb(def: DefId): HTMLImageElement;
  bag(): void;
  pause(): void;
  equip(uid: number, slot?: 0 | 1 | 2): boolean;
}

/** The always-on layer. It only touches the DOM when a shown value changes. */
export class Hud {
  readonly root = div('hud');
  private readonly cache = new Map<string, unknown>();
  private readonly map = new Minimap();

  private readonly vessel = div('vessel');
  private readonly hpFill = div('vessel-fill');
  private readonly hpText = span('vessel-text');
  private readonly glow = div('glow');
  private readonly glowFill = div('glow-fill');
  private readonly levelText = span('level');
  private readonly xpFill = div('xp-fill');
  private readonly points: HTMLButtonElement;
  private readonly cinders = span('count');
  private readonly lives = span('count');

  private readonly flask: HTMLElement;
  private readonly slots: HTMLElement[] = [];
  private readonly darts = span('count');
  private readonly refill = div('refill');
  private readonly pips = div('pips');

  private readonly centre = div('centre');
  private readonly boss = div('boss');
  private readonly bossName = span('boss-name');
  private readonly bossFill = div('boss-fill');
  private readonly wave = div('wave');
  private readonly room = div('room');
  private readonly toasts = div('toasts');
  private readonly refusal = el('span', { className: 'visually-hidden' });
  private readonly streak = div('streak');
  private readonly arrow = div('arrow');
  private readonly arrowLabel = span('arrow-label', 'Onward');
  private readonly flashLayer = div('flash');
  private readonly card = div('card');
  private readonly cardBody = div('card-body');
  private readonly cardTimer = div('card-timer');
  private readonly wearButton: HTMLButtonElement;

  private view: GameView | null = null;
  private offered: Item | null = null;
  private cardLeft = 0;
  private roomLeft = 0;
  private streakLeft = 0;
  private quiet = 0;
  private live: { node: HTMLElement; left: number }[] = [];

  constructor(private readonly act: HudActions) {
    this.points = button('', Sparkles, 'sootfall__points', () => act.bag());
    this.points.hidden = true;

    this.vessel.setAttribute('role', 'meter');
    this.vessel.setAttribute('aria-label', 'Health');
    this.vessel.append(this.hpFill, this.hpText);
    this.glow.setAttribute('role', 'meter');
    this.glow.setAttribute('aria-label', 'Glow');
    this.glow.append(this.glowFill);
    const purse = div('purse', this.stat(Flame, 'lives', this.lives), this.stat(Coins, 'cinders', this.cinders));
    const status = div(
      'status',
      div('jar', this.vessel, this.glow),
      div('ledger', div('xp', this.levelText, div('xp-track', this.xpFill)), purse, this.points),
    );

    const bag = button('Bag', Backpack, '', () => act.bag());
    const pause = button('', Pause, 'btn--icon sootfall__pause', () => act.pause());
    pause.setAttribute('aria-label', 'Pause');
    const corner = div('corner', this.map.canvas, div('corner-buttons', bag, pause));

    this.flask = this.slot('Flask', 'Q', icon(FlaskRound, 24));
    const bar = div('bar', this.flask);
    for (let i = 0; i < 3; i++) {
      const s = this.slot(`Keepsake ${i + 1}`, `${i + 1}`, icon(Sparkles, 20));
      this.slots.push(s);
      bar.append(s);
    }
    bar.append(div('ammo', this.stat(Target, 'darts', this.darts), this.refill, div('dodge', icon(Wind, 16), this.pips)));

    this.boss.hidden = this.wave.hidden = this.room.hidden = this.card.hidden = this.arrow.hidden = true;
    this.boss.append(this.bossName, div('boss-track', this.bossFill));
    this.toasts.setAttribute('role', 'status');
    this.toasts.setAttribute('aria-live', 'polite');
    this.refusal.setAttribute('role', 'status');

    this.wearButton = button('Wear it', Backpack, 'btn--primary sootfall__wear', () => this.wear());
    this.wearButton.append(el('kbd', {}, 'E'));
    const later = button('', X, 'btn--icon btn--quiet sootfall__card-close', () => this.hideCard());
    later.setAttribute('aria-label', 'Close, keep it in the bag');
    this.card.append(this.cardBody, later, this.wearButton, this.cardTimer);
    this.card.setAttribute('role', 'group');
    this.card.setAttribute('aria-label', 'New find');

    this.centre.append(this.boss, this.wave, this.room, this.toasts, this.card);
    this.arrow.append(icon(Navigation2, 26), this.arrowLabel);
    this.streak.hidden = true;
    this.root.append(this.flashLayer, status, corner, this.centre, bar, this.streak, this.arrow, this.refusal);
  }

  private stat(node: typeof Flame, name: string, value: HTMLElement): HTMLElement {
    return span('stat', icon(node, 16), value, span('stat-name', ` ${name}`));
  }

  private slot(name: string, key: string, picture: Node): HTMLElement {
    const node = div('slot', div('slot-picture', picture), div('sweep'), span('key', key), span('slot-name', name), span('cost'));
    node.setAttribute('role', 'img');
    node.setAttribute('aria-label', name);
    return node;
  }

  /** Run `apply` only when `value` differs from last time. */
  private set(key: string, value: unknown, apply: () => void): void {
    if (this.cache.get(key) === value) return;
    this.cache.set(key, value);
    apply();
  }

  reset(): void {
    this.cache.clear();
    this.hideCard();
    this.room.hidden = this.streak.hidden = this.arrow.hidden = true;
    this.toasts.replaceChildren();
    this.live = [];
    this.quiet = this.roomLeft = this.streakLeft = 0;
  }

  update(view: GameView, dt: number, touch: HTMLElement): void {
    this.view = view;
    const h = view.hero;
    const hp = Math.max(0, Math.ceil(h.hp));
    this.set('hp', `${hp}/${Math.ceil(h.maxHp)}`, () => {
      const f = Math.min(1, hp / h.maxHp);
      this.hpFill.style.transform = `scaleY(${f})`;
      this.hpText.textContent = `${hp}`;
      this.vessel.setAttribute('aria-valuenow', `${hp}`);
      this.vessel.setAttribute('aria-valuemax', `${Math.ceil(h.maxHp)}`);
      this.vessel.classList.toggle('sootfall__vessel--low', f < 0.3);
    });
    const glow = Math.round((h.glow / (h.maxGlow || 1)) * 100);
    this.set('glow', glow, () => {
      this.glowFill.style.transform = `scaleY(${glow / 100})`;
      this.glow.setAttribute('aria-valuenow', `${glow}`);
    });
    this.set('level', h.level, () => (this.levelText.textContent = `Level ${h.level}`));
    this.set('xp', Math.round((h.xp / (h.xpNext || 1)) * 100), () => {
      this.xpFill.style.transform = `scaleX(${Math.min(1, h.xp / (h.xpNext || 1))})`;
    });
    this.set('points', h.points, () => {
      this.points.hidden = h.points <= 0;
      this.points.querySelector('span')!.textContent = `${h.points} temper ${h.points === 1 ? 'point' : 'points'}`;
    });
    this.set('lives', h.lives, () => (this.lives.textContent = `${h.lives}`));
    this.set('cinders', h.cinders, () => (this.cinders.textContent = `${h.cinders}`));
    this.set('darts', `${h.darts}/${h.maxDarts}`, () => (this.darts.textContent = `${h.darts}/${h.maxDarts}`));
    const refill = h.darts >= h.maxDarts ? 1 : Math.round(h.dartRefill * 20) / 20;
    this.set('refill', refill, () => {
      for (const bar of [this.refill, touch.querySelector<HTMLElement>('.sootfall__refill')]) bar?.style.setProperty('--refill', `${refill}`);
    });
    this.set('pips', `${h.dodgeCharges}/${h.maxDodgeCharges}`, () => {
      this.pips.replaceChildren(
        ...Array.from({ length: h.maxDodgeCharges }, (_, i) => span(i < h.dodgeCharges ? 'pip sootfall__pip--on' : 'pip')),
      );
      this.pips.setAttribute('role', 'img');
      this.pips.setAttribute('aria-label', `${h.dodgeCharges} of ${h.maxDodgeCharges} dodges ready`);
    });

    this.cooldown('flask', this.flask, h.flaskCooldown, h.flaskTime);
    view.loadout.keepsakes.forEach((item, i) => {
      const node = this.slots[i]!;
      const state = h.keepsakes[i];
      this.set(`ks${i}`, item?.def ?? '', () => this.fillKeepsake(node, item, i));
      this.cooldown(`ks${i}c`, node, state?.cooldown ?? 0, state?.time ?? 1);
      const short = this.shortOfGlow(item, h.glow);
      this.set(`ks${i}g`, short, () => node.classList.toggle('sootfall__slot--short', short));
    });
    this.touchButtons(view, touch);

    const boss = view.boss && view.boss.state !== 'dying' ? view.boss : null;
    this.set('boss', boss ? Math.round((boss.hp / boss.maxHp) * 200) : -1, () => {
      this.boss.hidden = !boss;
      if (boss) this.bossName.textContent = FOES[boss.id].name;
      if (boss) this.bossFill.style.transform = `scaleX(${Math.max(0, boss.hp / boss.maxHp)})`;
    });
    const e = boss ? null : view.encounter;
    this.set('wave', e ? `${e.wave}/${e.of}` : '', () => {
      this.wave.hidden = !e;
      if (e) this.wave.textContent = `Ambush ${Math.min(e.of, Math.max(1, e.wave))} of ${e.of}`;
    });

    this.tick(view, dt);
    this.map.update(view, dt);
  }

  private shortOfGlow(item: Item | null, glow: number): boolean {
    const def = item ? ITEMS[item.def] : null;
    return def?.kind === 'keepsake' && def.glow > glow;
  }

  private tick(view: GameView, dt: number): void {
    // The find waits while someone is pointing at it or has it focused.
    if (this.cardLeft > 0 && !this.card.matches('.sootfall__card:hover, :focus-within')) {
      this.cardLeft -= dt;
      this.cardTimer.style.transform = `scaleX(${Math.max(0, this.cardLeft / CARD_TIME)})`;
      if (this.cardLeft <= 0) this.hideCard();
    }
    if (this.roomLeft > 0 && (this.roomLeft -= dt) <= 0) this.room.hidden = true;
    if (this.streakLeft > 0 && (this.streakLeft -= dt) <= 0) this.streak.hidden = true;
    for (const t of this.live) if ((t.left -= dt) <= 0) t.node.remove();
    this.live = this.live.filter((t) => t.left > 0);
    this.pointOnward(view, dt);
  }

  private pointOnward(view: GameView, dt: number): void {
    const { hero, level, wayOut } = view;
    const fighting =
      !!view.encounter || view.foes.some((f) => f.state !== 'dying' && (f.at.x - hero.at.x) ** 2 + (f.at.z - hero.at.z) ** 2 < 144);
    // Nothing to be sent on to while you're shopping.
    this.quiet = fighting || level.stations || view.over ? 0 : this.quiet + dt;
    let angle: number | null = null;
    // Once there's a way out, point to it whenever it's off to one side; no waiting about.
    const out = wayOut && !view.over ? Math.hypot(wayOut.x - hero.at.x, wayOut.z - hero.at.z) : null;
    this.set('arrow-label', out === null, () => (this.arrowLabel.textContent = out === null ? 'Onward' : 'Way down'));
    if ((out === null ? this.quiet > QUIET_TIME : out > 7) && level.path.length) {
      let near = 0;
      let best = Infinity;
      level.path.forEach((p, i) => {
        const d = (p.x - hero.at.x) ** 2 + (p.z - hero.at.z) ** 2;
        if (d < best) [best, near] = [d, i];
      });
      let target = wayOut ?? level.exit;
      // Close by, head straight for it; from further off, follow the path back round.
      for (let i = near; i < level.path.length && !(out !== null && out < 20); i++) {
        const p = level.path[i]!;
        if (Math.hypot(p.x - hero.at.x, p.z - hero.at.z) > 6) {
          target = p;
          break;
        }
      }
      const dx = target.x - hero.at.x;
      const dz = target.z - hero.at.z;
      // Screen right is (+x, -z), screen down is (+x, +z), foreshortened by the camera pitch.
      angle = Math.round((Math.atan2((dx + dz) * 0.77, dx - dz) * 180) / Math.PI / 5) * 5;
    }
    this.set('arrow', angle, () => {
      this.arrow.hidden = angle === null;
      if (angle !== null) this.arrow.style.setProperty('--angle', `${angle}deg`);
    });
  }

  private cooldown(key: string, node: HTMLElement, left: number, time: number): void {
    const f = time > 0 ? Math.ceil(Math.max(0, left / time) * 50) / 50 : 0;
    this.set(key, f, () => node.style.setProperty('--cool', `${f}`));
  }

  private fillKeepsake(node: HTMLElement, item: Item | null, i: number): void {
    const def = item ? ITEMS[item.def] : null;
    node.querySelector('.sootfall__slot-picture')!.replaceChildren(item ? this.act.thumb(item.def) : icon(Sparkles, 20));
    node.querySelector('.sootfall__slot-name')!.textContent = def?.name ?? 'Empty';
    const cost = def?.kind === 'keepsake' && def.glow > 0 ? `${def.glow}` : '';
    node.querySelector('.sootfall__cost')!.textContent = cost;
    node.classList.toggle('sootfall__slot--empty', !item);
    node.setAttribute('aria-label', def ? `${def.name}${cost ? `, costs ${cost} glow` : ''}` : `Keepsake ${i + 1}, empty`);
  }

  /** On touch the buttons themselves carry the cooldowns, so the bar is hidden there. */
  private touchButtons(view: GameView, touch: HTMLElement): void {
    const h = view.hero;
    const find = (act: string) => touch.querySelector<HTMLElement>(`[data-act="${act}"]`);
    const flask = find('flask');
    const dodge = find('dodge');
    const shoot = find('shoot');
    if (!flask || !dodge || !shoot) return;
    this.cooldown('tflask', flask, h.flaskCooldown, h.flaskTime);
    this.cooldown('tdodge', dodge, h.dodgeCharges > 0 ? 0 : 1, 1);
    this.set('tpips', h.dodgeCharges, () => (dodge.querySelector('.sootfall__badge')!.textContent = `${h.dodgeCharges}`));
    this.set('tdarts', h.darts, () => {
      shoot.querySelector('.sootfall__badge')!.textContent = `${h.darts}`;
      shoot.classList.toggle('sootfall__slot--short', h.darts <= 0);
    });
    view.loadout.keepsakes.forEach((item, i) => {
      const node = find(`keepsake${i}`)!;
      this.set(`tks${i}`, item?.def ?? '', () => {
        node.hidden = !item;
        if (!item) return;
        node.querySelector('.sootfall__touch-picture')!.replaceChildren(this.act.thumb(item.def));
        node.querySelector('.sootfall__touch-label')!.textContent = ITEMS[item.def].name;
      });
      const state = h.keepsakes[i];
      this.cooldown(`tks${i}c`, node, state?.cooldown ?? 0, state?.time ?? 1);
      const short = this.shortOfGlow(item, h.glow);
      this.set(`tks${i}g`, short, () => node.classList.toggle('sootfall__slot--short', short));
    });
  }

  toast(text: string, seconds = 2.4): void {
    // A repeated refusal (mashing a cooling button) refreshes instead of stacking.
    const same = this.live.find((t) => t.node.textContent === text);
    if (same) {
      same.left = seconds;
      return;
    }
    const node = div('toast', text);
    this.toasts.append(node);
    this.live.push({ node, left: seconds });
    while (this.live.length > 2) this.live.shift()!.node.remove();
  }

  /** "Not ready" is shown on the thing that refused; running short of glow still says so. */
  private deny(why: string, view: GameView, touch: HTMLElement): void {
    const keepsake = view.loadout.keepsakes.findIndex((k) => k && why.startsWith(ITEMS[k.def].name));
    const flask = why.startsWith('Flask') || why === 'Already warm';
    if (/glow/i.test(why) || (!flask && keepsake < 0)) {
      this.toast(why);
      return;
    }
    const slot = flask ? this.flask : this.slots[keepsake]!;
    const button = touch.querySelector<HTMLElement>(`[data-act="${flask ? 'flask' : `keepsake${keepsake}`}"]`);
    for (const node of [slot, button]) {
      if (!node) continue;
      node.classList.remove('sootfall__deny');
      void node.offsetWidth;
      node.classList.add('sootfall__deny');
    }
    this.refusal.textContent = why;
  }

  events(events: GameEvent[], view: GameView, touch: HTMLElement): void {
    this.view = view;
    for (const e of events) {
      switch (e.type) {
        case 'room':
          this.room.replaceChildren(
            // The first room also says where you've come out.
            ...(e.room.kind === 'start' ? [span('room-place', `Depth ${view.threat}: ${view.level.name}`)] : []),
            span('room-name', e.room.name),
          );
          this.replay(this.room);
          this.roomLeft = 2.6;
          break;
        case 'gates':
          if (!view.won) this.toast(e.shut ? 'Gate’s shut' : 'Gate’s open');
          break;
        case 'clear':
          this.toast('Ambush seen off');
          break;
        case 'lamp':
          this.toast('Lamp relit. You’ll wake here.');
          break;
        case 'level-up':
          this.toast(`Level ${e.level}. A temper point to spend.`);
          break;
        case 'denied':
          this.deny(e.why, view, touch);
          break;
        case 'empty':
          this.toast('Quiver’s empty. It fills back up by itself.');
          break;
        case 'death':
          this.toast(e.lives > 0 ? `Snuffed out. ${e.lives} ${e.lives === 1 ? 'life' : 'lives'} left.` : 'Snuffed out');
          break;
        case 'boss':
          if (e.what === 'dead') this.toast('Gather what fell. The way down is open.', 4.5);
          else this.toast(FOES[view.boss?.id ?? 'samovar'].boss![e.what === 'arrive' ? 'wakes' : 'turns']);
          break;
        case 'kill':
          if (e.streak >= 5) {
            this.streak.replaceChildren(el('strong', {}, `${e.streak}`), ' in a row');
            this.replay(this.streak);
            this.streakLeft = 2.2;
          }
          break;
        case 'hurt':
          this.quiet = 0;
          this.flashLayer.style.setProperty('--hit', `${Math.min(1, 0.4 + e.weight)}`);
          this.replay(this.flashLayer);
          break;
        case 'hit':
          this.quiet = 0;
          break;
        case 'pickup':
          if (e.kind === 'item' && e.item) this.offer(e.item, view);
          break;
      }
    }
  }

  /** Show a node and replay its entrance animation. */
  private replay(node: HTMLElement): void {
    node.hidden = false;
    node.classList.remove('sootfall__go');
    void node.offsetWidth;
    node.classList.add('sootfall__go');
  }

  private slotFor(item: Item, view: GameView): 0 | 1 | 2 | undefined {
    if (item.kind !== 'keepsake') return undefined;
    const free = view.loadout.keepsakes.indexOf(null);
    return (free < 0 ? 0 : free) as 0 | 1 | 2;
  }

  private offer(item: Item, view: GameView): void {
    this.offered = item;
    const slot = this.slotFor(item, view);
    const worn = item.kind === 'keepsake' ? view.loadout.keepsakes[slot!] : view.loadout[item.kind];
    const compare = span('compare');
    if (worn) {
      const diff = gap(item.power, worn.power);
      compare.append(
        icon(diff > 0 ? ArrowUp : diff < 0 ? ArrowDown : Minus, 16),
        diff === 0 ? 'Same power' : `${diff > 0 ? '+' : ''}${whole(diff)} power`,
      );
      compare.classList.add(`sootfall__compare--${diff > 0 ? 'up' : diff < 0 ? 'down' : 'same'}`);
    } else compare.append(`Goes in empty slot ${slot! + 1}`);
    this.cardBody.className = `sootfall__card-body sootfall__rarity--${item.rarity}`;
    this.cardBody.replaceChildren(
      this.act.thumb(item.def),
      div(
        'card-text',
        span('tag', `${RARITY[item.rarity]} ${KIND[item.kind].toLowerCase()}`),
        el('strong', {}, ITEMS[item.def].name),
        span('power', `Power ${num(item.power)}`),
        compare,
      ),
    );
    this.cardLeft = CARD_TIME;
    this.cardTimer.style.transform = 'scaleX(1)';
    this.replay(this.card);
  }

  hideCard(): void {
    this.offered = null;
    this.cardLeft = 0;
    this.card.hidden = true;
  }

  /** Put on whatever the card is offering. */
  wear(): boolean {
    const item = this.offered;
    if (!item || !this.view) return false;
    const ok = this.act.equip(item.uid, this.slotFor(item, this.view));
    this.hideCard();
    this.toast(ok ? `Wearing the ${ITEMS[item.def].name}` : 'Couldn’t wear that. It’s in your bag.');
    return ok;
  }
}
