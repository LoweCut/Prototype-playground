/** The dock: Marge, the hold to sell from, repairs, gear and a bunk. */
import { Anchor, BedDouble, HandCoins, Hammer, Package, Wrench } from 'lucide';
import { el } from '../../../lib/dom';
import { icon } from '../../../lib/icon';
import { FISH } from '../data/fish';
import { GEAR_NAME } from '../data/world';
import type { GameCommands, GameEvent, GameView, StageId } from '../types';
import { gearSprite } from '../view/sprites';
import { copyPiece, HoldGrid } from './hold';
import { button, price, setPrice, setText, spriteImg } from './kit';

const reduced = matchMedia('(prefers-reduced-motion: reduce)');

// ---------- What Marge says ----------

const HELLO = [
  'You’re back! Both of you.',
  'Mind the third plank. It minds you.',
  'Morning. Or whatever that is out there.',
  'Tie up anywhere. Not there.',
  'I saved you a biscuit. Then I had a long think.',
  'No post for me? No. Good. No.',
  'I’ve been here since the dock was a tree.',
  'You smell of sea. It’s the fish, or it’s the sea.',
  'Take your boots off. Actually, keep them on. Actually, run.',
  'Lovely flat water today. Suspiciously ironed.',
];
const PLACE: Record<StageId, string[]> = {
  shallows: ['Good fishing in the Shallows. Good fish, even. Some of them.', 'If you hear a bell, that’s dinner. Not ours.', 'It rained parcels for a week. We don’t talk about the big one.'],
  stacks: ['The birds left in spring. The nests didn’t.', 'Fog’s only sea that got ideas.', 'That big rock wasn’t there yesterday. Don’t tell it I noticed.'],
  // No dock down there.
  return: [],
  kiln: ['Warm, isn’t it? The engine’s still running. There’s no engine.', 'I boil my tea over the side now. Very handy.', 'Night shift’s due up soon. They’ve been due up for years.'],
  quiet: ['Shh. No, you’re fine. I wasn’t talking to you.', 'I’m not sure I’m at this dock. You carry on.', 'It knows your address now. It’s ever so pleased.'],
};
/** What's under the fourth place. The first of these is the first thing she says there. */
const BELOW = [
  'The Lift here only goes down. Somebody posted all this, love. I’d take a coat.',
  'Return address? Oh, there is one. It’s underneath us.',
];
const DREAD = ['You’ve gone a funny colour. It suits you.', 'Don’t look behind you. I will. Oh. Hm. Don’t.', 'Have a sit down. The chair won’t mind this time.', 'Whatever followed you in, it can wait outside.'];
const HURT = ['That’s not a boat, that’s a list of holes.', 'You’re letting the sea in. It’ll want feeding.', 'I’ve a hammer and I’ve seen it done.'];
const EMPTY = ['No fish? They’ve been asking after you.', 'Nothing to sell. We can just stand here, then. Nice.', 'An empty hold. Very tidy. Very sad.'];
const NIGHT = ['You came in at night. On purpose?', 'Shut the door, there’s a dark in.', 'Something’s been knocking. Politely. I’d stay for the kettle.'];
const LATE = ['Day $! I’ve stopped putting them on the wall.', 'Day $, is it? It was Tuesday when you left.'];
const SOLD = ['Pleasure! I’ll tell them you said goodbye.', 'I’ll put these with the others. The others are restless.', 'Fair price. Don’t ask who eats them.', 'Lovely. That one winked at me.', 'Sold! No returns. They do try.'];
const FIXED = ['Good as new. New was a while ago.', 'All patched. I used some of the dock.', 'There. If it screams, that’s the glue drying.'];
const BOUGHT = ['Good choice. It chose you, but still.', 'Fell off a freighter. We all heard it.', 'No warranty. No refunds. No eye contact with it.'];
const SLEPT = ['Sleep well? You were talking. It was answering.', 'Morning! The sea moved a bit closer. Don’t fuss.', 'I kept watch. So did they.'];
const POKE = ['Mm?', 'That’s my face, love.', 'I’m not a button. I checked.', 'Go on, sell me something.', 'Two eyes, last I counted.'];
const RICH = 'Now that is a catch. I’ll need the big ledger.';

const S = 56;
type Mood = 'fine' | 'odd';
/** A tired otter in a sou’wester. */
function drawMarge(c: CanvasRenderingContext2D, mouth: boolean, blink: number, mood: Mood): void {
  const blob = (color: string, cx: number, cy: number, rx: number, ry: number) => {
    c.fillStyle = color;
    for (let y = Math.floor(cy - ry); y <= cy + ry; y++) for (let x = Math.floor(cx - rx); x <= cx + rx; x++) if (((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1) c.fillRect(x, y, 1, 1);
  };
  const box = (color: string, x: number, y: number, w: number, h: number) => { c.fillStyle = color; c.fillRect(x, y, w, h); };
  const odd = mood === 'odd';
  c.clearRect(0, 0, S, S);
  // The sea behind her. Sometimes something's in it.
  box(odd ? '#4a2c4a' : '#3ea392', 0, 0, S, S);
  box(odd ? '#361f3a' : '#227c75', 0, 38, S, S); box('#ffeed5', 3, 40, 9, 1); box('#ffeed5', 44, 43, 8, 1);
  if (odd) { box('#ffeed5', 48, 34, 2, 2); box('#ffeed5', 52, 34, 2, 2); }
  // Coat, scarf
  blob('#b87a00', 28, 60, 23, 14); blob('#e69d00', 28, 61, 21, 14); box('#b87a00', 27, 50, 2, 6);
  blob('#ac0029', 28, 47, 13, 5); blob('#d8452e', 28, 46, 12, 3.5);
  // Head
  for (const x of [11, 45]) { blob('#432904', x, 27, 4.6, 4.6); blob('#a4756a', x, 27, 2.2, 2.2); }
  blob('#432904', 28, 32, 18.6, 15.4); blob('#7a5130', 28, 32, 17.4, 14.2);
  blob('#e6c894', 28, 39, 11.4, 7.6); blob('#ffeed5', 23.5, 38, 5.4, 4.6); blob('#ffeed5', 32.5, 38, 5.4, 4.6);
  // Hat
  blob('#b87a00', 28, 20, 24, 4.6); blob('#f2b63c', 28, 13, 15, 11); blob('#e69d00', 28, 19, 23, 3.4); box('#b87a00', 14, 15, 28, 1); blob('#ffd98a', 22, 8, 4, 2);
  // Heavy-lidded, usually. When it's bad out: wide, small-pupilled and not quite in step.
  for (const [x, shut] of [[19, blink > 0], [37, odd ? blink > 1 : blink > 0]] as const) {
    if (shut) { box('#101c31', x - 3, 30, 7, 1); continue; }
    blob('#101c31', x, 29, 4.4, 4.4);
    if (odd) { blob('#ffeed5', x, 29, 3.5, 3.5); box('#101c31', x, 28, 1, 2); }
    else { box('#ffeed5', x - 2, 29, 2, 2); box('#7a5130', x - 5, 24, 10, 4); box('#432904', x - 5, 28, 10, 1); box('#7a5130', x < S / 2 ? x - 5 : x + 2, 28, 3, 1); box('#432904', x < S / 2 ? x - 5 : x + 2, 29, 3, 1); }
    box('#a4756a', x - 3, 34, 6, 1);
  }
  blob('#101c31', 28, 33.6, 3.6, 2.4); box('#ffeed5', 26, 32, 2, 1); box('#101c31', 28, 36, 1, 3);
  if (mouth) { blob('#5b1819', 28, 42, 4, 3); box('#ff617b', 26, 43, 5, 2); box('#ffeed5', 27, 39, 3, 2); }
  else { box('#101c31', 23, 40, 5, 1); box('#101c31', 29, 40, 5, 1); box('#101c31', 22, 39, 1, 1); box('#101c31', 34, 39, 1, 1); box('#ffeed5', 27, 41, 3, 1); }
  for (const [x, y] of [[4, 36], [3, 40], [44, 36], [45, 40]] as const) box('#432904', x, y, 8, 1);
}

type Tab = 'hold' | 'shop';

export class Dock {
  readonly root = el('section', { className: 'deepfreight-dock deepfreight-modal', hidden: true });
  readonly hold: HoldGrid;
  private purse = price(0, 20);
  private face = el('canvas', { width: S, height: S });
  private marge = el('button', { type: 'button', className: 'deepfreight-dock__marge' }, this.face);
  private bubble = el('p', { className: 'deepfreight-dock__bubble' });
  private tabs = {} as Record<Tab, HTMLButtonElement>;
  private pages: Record<Tab, HTMLElement>;
  private offers = el('div', { className: 'deepfreight-dock__list' });
  private hullText = el('p', { className: 'deepfreight-dock__detail' });
  private meter = el('div', { className: 'deepfreight-dock__meter' }, el('div', {}));
  private repairCost = price(0);
  private repair = button('Repair', { icon: Hammer, onClick: () => this.commands.repair() });
  private rest = button('Rest until morning', { icon: BedDouble, onClick: () => this.commands.sleep() });
  private sell = button('Sell all', { icon: HandCoins, className: 'deepfreight-dock__sell', onClick: () => this.sellAll() });
  private sellPrice = price(0);
  private leave = button('Cast off', { icon: Anchor, className: 'deepfreight-dock__leave', onClick: () => this.commands.leaveDock() });
  private drawn = '';
  private shown = 0;
  private from = 0;
  /** 0 to 1 while the purse counts up. */
  private counting = 1;
  private line = '';
  private age = 0;
  private time = 0;
  private said = new Map<readonly string[], number>();
  private lastFace = '';
  private view: GameView | null = null;

  constructor(private commands: GameCommands, private announce: (text: string) => void, signal: AbortSignal) {
    this.hold = new HoldGrid(commands, { announce }, signal);
    this.sell.append(this.sellPrice);
    this.repair.append(this.repairCost);
    this.marge.setAttribute('aria-label', 'Talk to Marge');
    this.marge.addEventListener('click', () => this.say(POKE));
    const heading = (text: string, node: typeof Wrench) => el('h3', { className: 'deepfreight-dock__heading' }, icon(node, 16), text);
    this.meter.setAttribute('aria-hidden', 'true');
    this.pages = {
      hold: el('div', { className: 'deepfreight-dock__page deepfreight-dock__hold deepfreight-panel' }, this.hold.root),
      shop: el('div', { className: 'deepfreight-dock__page deepfreight-dock__shop deepfreight-panel' },
        heading('Hull', Hammer), el('div', { className: 'deepfreight-dock__row' }, el('div', {}, this.meter, this.hullText), this.repair),
        heading('Gear', Wrench), this.offers,
        heading('Bunk', BedDouble), el('div', { className: 'deepfreight-dock__row' }, el('p', { className: 'deepfreight-dock__detail' }, 'Sleep to 06:00. The danger keeps rising while you do.'), this.rest)),
    };
    const list = el('div', { className: 'deepfreight-dock__tabs' });
    list.setAttribute('role', 'tablist');
    for (const [id, label, node] of [['hold', 'Hold', Package], ['shop', 'Repairs and gear', Wrench]] as const) {
      const tab = (this.tabs[id] = button(label, { icon: node, onClick: () => this.open(id) }));
      tab.setAttribute('role', 'tab');
      tab.addEventListener('keydown', (e) => {
        if (e.code !== 'ArrowLeft' && e.code !== 'ArrowRight') return;
        const other = id === 'hold' ? 'shop' : 'hold';
        this.open(other);
        this.tabs[other].focus();
      });
      this.pages[id].id = `deepfreight-page-${id}`;
      this.pages[id].setAttribute('role', 'group');
      this.pages[id].setAttribute('aria-label', label);
      tab.setAttribute('aria-controls', this.pages[id].id);
      list.append(tab);
    }
    this.root.setAttribute('aria-label', 'Dock');
    this.root.append(
      el('div', { className: 'deepfreight-dock__keeper' }, this.marge,
        el('div', { className: 'deepfreight-dock__talk deepfreight-panel' }, el('p', { className: 'deepfreight-dock__who' }, 'Marge', el('span', { className: 'deepfreight-dock__purse' }, this.purse)), this.bubble)),
      list, this.pages.hold, this.pages.shop,
      el('div', { className: 'deepfreight-dock__actions' }, this.sell, this.leave));
    this.open('hold');
  }

  /** What Enter should do first. */
  get main(): HTMLButtonElement { return this.sell.disabled ? this.leave : this.sell; }

  private open(tab: Tab): void {
    for (const id of ['hold', 'shop'] as const) {
      this.tabs[id].setAttribute('aria-selected', String(id === tab));
      this.tabs[id].tabIndex = id === tab ? 0 : -1;
      this.pages[id].classList.toggle('is-open', id === tab);
    }
    if (tab === 'hold' && this.view) this.hold.open(this.view);
  }

  show(view: GameView): void {
    this.view = view;
    this.root.hidden = false;
    this.drawn = '';
    this.counting = 1;
    this.open('hold');
    this.greet(view);
    this.update(view, 0);
  }
  hide(): void { this.root.hidden = true; }

  // ---------- Talk ----------

  private greet(view: GameView): void {
    const { boat, hold } = view, best = hold.pieces.filter((p) => p.fish).sort((a, b) => this.commands.sellValue(b.id) - this.commands.sellValue(a.id))[0];
    const roll = Math.random();
    if (view.dread > 50) this.say(DREAD);
    else if (boat.hull < boat.maxHull * 0.4 || hold.cells.filter((c) => c === 'broken').length > 2) this.say(HURT);
    else if (best?.aberrant) this.speak(`Is that ${FISH[best.fish!].aberrant.name}? Don’t let it see me.`);
    else if (view.dark > 0.6) this.say(NIGHT);
    else if (!best && roll < 0.5) this.say(EMPTY);
    else if (best && roll < 0.35) this.speak(`Ooh, ${FISH[best.fish!].name}. My mother was one. Was married to one. One of those.`);
    else if (view.stage.id === 'quiet' && (!this.said.has(BELOW) || roll > 0.85)) this.say(BELOW);
    else if (view.day > 3 && roll < 0.55) this.say(LATE);
    else this.say(roll < 0.8 ? PLACE[view.stage.id] : HELLO);
  }
  /** One of a list, never the same twice running. */
  private say(list: readonly string[]): void {
    const last = this.said.get(list) ?? -1;
    let i = list === BELOW && last < 0 ? 0 : Math.floor(Math.random() * list.length);
    if (i === last) i = (i + 1) % list.length;
    this.said.set(list, i);
    this.speak(list[i]!.replace('$', String(this.view?.day ?? 1)));
  }
  private speak(text: string): void {
    this.line = text;
    this.age = 0;
    this.bubble.replaceChildren(el('span'), el('span', { className: 'deepfreight-unsaid' }, text));
    this.announce(`Marge: ${text}`);
  }

  handle(event: GameEvent): void {
    if (event.type === 'sold') { if (event.total >= 150) this.speak(RICH); else this.say(SOLD); }
    else if (event.type === 'repaired') { this.say(FIXED); this.pop(this.meter); }
    else if (event.type === 'bought') this.say(BOUGHT);
    else if (event.type === 'denied') this.speak(event.reason);
    else if (event.type === 'phase' && event.phase === 'dawn') this.say(SLEPT);
  }
  private pop(node: HTMLElement): void {
    if (!reduced.matches) node.animate([{ scale: '1.12' }, { scale: '1' }], { duration: 200, easing: 'ease-out' });
  }

  // ---------- Money ----------

  private sellAll(): void {
    const fish = this.hold.fishNodes().map((node) => ({ node: copyPiece(node), box: node.getBoundingClientRect() }));
    const from = this.shown, total = this.commands.sellAll();
    if (!total) return;
    this.from = from;
    this.counting = 0;
    const to = this.purse.getBoundingClientRect(), home = this.root.getBoundingClientRect();
    const sum = el('span', { className: 'deepfreight-dock__sum deepfreight-number' }, `+${Math.round(total)}`);
    this.purse.parentElement!.append(sum);
    const gone = (node: Element) => () => node.remove();
    sum.animate(reduced.matches ? [{ opacity: 1 }, { opacity: 1 }] : [{ transform: 'scale(1.5)' }, { transform: 'scale(1)', offset: 0.12 }, { transform: 'none', opacity: 1, offset: 0.8 }, { transform: 'translateY(-6px)', opacity: 0 }], { duration: 1500 }).finished.then(gone(sum), gone(sum));
    if (reduced.matches) return;
    // The selling's done. This is only the fish leaving for the purse, each on its own bent line.
    fish.filter((f) => f.box.width).forEach(({ node, box }, i) => {
      node.className = 'deepfreight-piece is-flying';
      node.style.setProperty('--cell', `${box.width / Number(node.style.getPropertyValue('--bw'))}px`);
      node.style.left = `${box.left - home.left}px`;
      node.style.top = `${box.top - home.top}px`;
      this.root.append(node);
      const dx = to.left - box.left - box.width / 2, dy = to.top - box.top - box.height / 2;
      node.animate([
        { transform: 'none', opacity: 1, easing: 'ease-out' },
        { transform: `translate(${dx * 0.15 - 20 + Math.random() * 40}px, ${-26 - Math.random() * 26}px) rotate(${Math.random() * 50 - 25}deg)`, opacity: 1, offset: 0.38, easing: 'ease-in' },
        { transform: `translate(${dx}px, ${dy}px) rotate(120deg) scale(.25)`, opacity: 0.9 },
      ], { duration: 480, delay: Math.min(i * 35, 200), fill: 'backwards' }).finished.then(() => { node.remove(); this.pop(this.purse); }, gone(node));
    });
  }

  update(view: GameView, dt: number): void {
    this.view = view;
    this.hold.update(view);
    this.age += dt;
    this.time += dt;
    this.animate(view);

    this.counting = reduced.matches ? 1 : Math.min(1, this.counting + dt / 0.7);
    this.shown = this.counting < 1 ? this.from + (view.scrip - this.from) * (1 - (1 - this.counting) ** 2) : view.scrip;
    setPrice(this.purse, this.shown);

    const { boat, hold } = view, holes = hold.cells.filter((c) => c === 'broken').length, fish = hold.pieces.some((p) => p.fish);
    const key = [view.scrip, Math.ceil(boat.hull), boat.maxHull, holes, hold.pieces.map((p) => `${p.id}.${p.tier ?? ''}`), view.repairCost, view.offers.map((o) => `${o.gear}${o.tier}:${o.cost}`)].join('|');
    if (key === this.drawn) return;
    this.drawn = key;

    // Focus moves on before its button goes dead.
    if (!fish && document.activeElement === this.sell) this.leave.focus({ preventScroll: true });
    this.sell.disabled = !fish;
    this.sellPrice.hidden = !fish;
    setPrice(this.sellPrice, this.commands.sellValue());
    // One main thing to do: sell if you can, otherwise go.
    for (const [node, main] of [[this.sell, fish], [this.leave, !fish]] as const) {
      node.classList.toggle('btn--primary', main);
      node.classList.toggle('btn--secondary', !main);
    }

    const whole = view.repairCost <= 0, more = (cost: number) => `You need ${Math.ceil(cost - view.scrip)} more.`;
    (this.meter.firstElementChild as HTMLElement).style.transform = `scaleX(${Math.max(0, boat.hull / boat.maxHull)})`;
    setText(this.hullText, `${Math.ceil(boat.hull)} of ${Math.round(boat.maxHull)}${holes ? `, ${holes} ${holes > 1 ? 'cells' : 'cell'} holed` : ''}. ${whole ? 'Nothing to mend.' : view.scrip < view.repairCost ? more(view.repairCost) : 'Mends hull and holes.'}`);
    this.repair.disabled = whole || view.scrip < view.repairCost;
    this.repairCost.hidden = whole;
    setPrice(this.repairCost, view.repairCost, view.scrip >= view.repairCost);

    const focused = this.offers.contains(document.activeElement);
    this.offers.replaceChildren(...view.offers.map((offer, i) => {
      // The offer's text starts with the name, which is already the title here.
      const gain = offer.text.replace(/^[^:]*: /, '');
      const old = hold.pieces.find((p) => p.gear === offer.gear), can = view.scrip >= offer.cost, name = GEAR_NAME[offer.gear][offer.tier - 1]!;
      const buy = button('Buy', { onClick: () => this.commands.buyGear(i) }), tag = price(offer.cost);
      setPrice(tag, offer.cost, can);
      buy.append(tag);
      buy.disabled = !can;
      buy.setAttribute('aria-label', `Buy ${name} for ${offer.cost} scrip`);
      return el('div', { className: 'deepfreight-dock__row' }, spriteImg(gearSprite(offer.gear, offer.tier), 48),
        el('div', {}, el('strong', {}, name), el('p', { className: 'deepfreight-dock__detail' }, `${gain}. ${can ? (old ? `Replaces your ${GEAR_NAME[offer.gear][(old.tier ?? 1) - 1]}.` : '') : more(offer.cost)}`)), buy);
    }));
    if (!view.offers.length) this.offers.append(el('p', { className: 'deepfreight-dock__detail' }, 'Nothing better in stock.'));
    if (focused || !document.activeElement || document.activeElement === document.body) (this.offers.querySelector<HTMLElement>('button:not(:disabled)') ?? this.main).focus({ preventScroll: true });
  }

  private animate(view: GameView): void {
    const n = reduced.matches ? this.line.length : Math.min(this.line.length, Math.floor(this.age / 0.028));
    const [said, rest] = this.bubble.children;
    if (said && rest && said.textContent!.length !== n) { said.textContent = this.line.slice(0, n); rest.textContent = this.line.slice(n); }
    const talking = n < this.line.length && Math.floor(this.age * 9) % 2 === 0;
    const t = this.time % 4.3, blink = reduced.matches ? 0 : t > 4.18 ? 2 : t > 4 ? 1 : 0;
    const mood: Mood = view.dread > 50 || view.stage.id === 'quiet' ? 'odd' : 'fine', key = `${talking}${blink}${mood}`;
    if (key === this.lastFace) return;
    this.lastFace = key;
    drawMarge(this.face.getContext('2d')!, talking, blink, mood);
  }
}
