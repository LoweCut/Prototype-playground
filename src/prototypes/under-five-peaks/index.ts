import { el } from '../../lib/dom';
import { libraryLink } from '../../lib/library';
import { useStyles } from '../../lib/styles';
import type { MountContext } from '../../shell/types';
import css from './style.css?inline';

export function mount(stage: HTMLElement, { signal }: MountContext): void {
  useStyles(css, signal);
  stage.append(el('div', { className: 'under-five-peaks' }, el('p', {}, 'Start here.'), libraryLink()));
}
