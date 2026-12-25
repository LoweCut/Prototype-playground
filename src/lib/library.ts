import { ArrowLeft } from 'lucide';
import { el } from './dom';
import { icon } from './icon';

/**
 * The way back to the library. The host shows nothing around a prototype, so each one puts this
 * somewhere it's always reachable: its pause menu, its opening and end screens, or its control bar.
 */
export function libraryLink(className = ''): HTMLAnchorElement {
  return el('a', { className: `btn ${className}`.trim(), href: '#/' }, icon(ArrowLeft), el('span', {}, 'Back to library'));
}
