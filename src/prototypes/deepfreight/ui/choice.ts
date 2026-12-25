/** Three parcels on the deck. Open one. */
import { el } from '../../../lib/dom';
import { ITEMS, RARITY_COLOR, RARITY_NAME } from '../data/items';
import type { GameCommands, GameView } from '../types';
import { itemSprite } from '../view/sprites';
import { keycap, lettering, spriteImg } from './kit';

export class Choice {
  readonly root = el('section', { className: 'deepfreight-choice deepfreight-modal', hidden: true });
  private list = el('div', { className: 'deepfreight-choice__list' });
  readonly title = el('h2', { className: 'deepfreight-choice__title', tabIndex: -1 }, lettering('Open one'));
  private opened = 0;
  private drawn = '';

  constructor(private commands: GameCommands) {
    this.root.append(this.title, this.list);
    this.root.setAttribute('aria-label', 'Open one parcel');
  }

  show(view: GameView): string {
    this.root.hidden = false;
    this.opened = performance.now();
    this.drawn = '';
    this.update(view);
    return `Open one of ${view.choice?.length ?? 0} parcels.`;
  }
  hide(): void { this.root.hidden = true; }

  update(view: GameView): void {
    const choice = view.choice ?? [], key = choice.join();
    if (key === this.drawn) return;
    this.drawn = key;
    this.list.replaceChildren(...choice.map((id, i) => {
      const item = ITEMS[id], have = view.items.get(id) ?? 0;
      const card = el('button', { type: 'button', className: 'deepfreight-parcel' },
        el('span', { className: 'deepfreight-parcel__art' }, spriteImg(itemSprite(id), 72)),
        el('span', { className: 'deepfreight-parcel__text' },
          el('span', { className: 'deepfreight-parcel__rarity' }, RARITY_NAME[item.rarity]),
          el('strong', { className: 'deepfreight-parcel__name' }, item.name),
          el('span', { className: 'deepfreight-parcel__effect' }, item.text),
          el('span', { className: 'deepfreight-parcel__have' }, have ? `You have ${have}. One more: ${item.more}.` : 'You don’t have one yet.')),
        el('span', { className: 'deepfreight-parcel__label' }, el('span', {}, el('b', {}, 'To: '), item.to), el('i', {}, item.note)));
      card.append(keycap(String(i + 1)));
      card.dataset.rarity = item.rarity;
      card.style.setProperty('--rarity', RARITY_COLOR[item.rarity]);
      card.style.setProperty('--i', String(i));
      card.addEventListener('click', () => this.choose(i));
      return card;
    }));
  }
  /** The press that opened the pod mustn't also pick, so the first moment doesn't count. */
  private choose(index: number): void {
    if (performance.now() - this.opened < 250 || !this.list.children[index]) return;
    this.commands.choose(index);
  }
  onKey(e: KeyboardEvent): boolean {
    const n = /^(?:Digit|Numpad)([1-9])$/.exec(e.code);
    if (!n || e.repeat) return false;
    this.choose(Number(n[1]) - 1);
    return true;
  }
}
