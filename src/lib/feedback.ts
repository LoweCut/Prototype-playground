import { LoaderCircle } from 'lucide';
import { icon } from './icon';

const restore = new WeakMap<HTMLElement, () => void>();

/**
 * Show that a control's action is running: a spinner replaces its icon, its
 * size stays put, and it can't be triggered again until `setBusy(el, false)`.
 * It keeps focus and isn't styled as disabled.
 */
export function setBusy(control: HTMLElement, busy: boolean): void {
  if (!busy) {
    restore.get(control)?.();
    restore.delete(control);
    return;
  }
  if (restore.has(control)) return;

  const old = control.querySelector<SVGElement>('svg.icon');
  const spinner = icon(LoaderCircle, old ? Number(old.getAttribute('width')) : undefined);
  spinner.classList.add('spinner');

  // Without an icon, the spinner covers the label. Wrap it so CSS can hide it.
  let label: HTMLSpanElement | undefined;
  if (old) {
    old.replaceWith(spinner);
  } else {
    label = document.createElement('span');
    label.append(...control.childNodes);
    spinner.classList.add('spinner--overlay');
    control.append(label, spinner);
  }

  const name = control.getAttribute('aria-label');
  if (label && name === null) control.setAttribute('aria-label', label.textContent ?? '');

  // Submitting a form with Enter clicks its submit button, so this covers that too.
  const block = (event: Event) => {
    event.preventDefault();
    event.stopImmediatePropagation();
  };
  control.addEventListener('click', block, true);
  control.setAttribute('aria-busy', 'true');

  restore.set(control, () => {
    control.removeEventListener('click', block, true);
    control.removeAttribute('aria-busy');
    if (old) {
      spinner.replaceWith(old);
    } else if (label) {
      spinner.remove();
      label.replaceWith(...label.childNodes);
      if (name === null) control.removeAttribute('aria-label');
    }
  });
}
