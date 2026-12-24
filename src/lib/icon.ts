import { createElement, type IconNode } from 'lucide';

/** A decorative Lucide icon. Icon-only controls still need their own `aria-label`. */
export function icon(node: IconNode, size = 18): SVGElement {
  const svg = createElement(node, {
    width: size,
    height: size,
    'stroke-width': size <= 14 ? 2.5 : 2,
    'aria-hidden': 'true',
  });
  svg.setAttribute('class', 'icon');
  return svg;
}

/** Swap a control's icon in place, keeping its size and classes. Adds one if it has none. */
export function setIcon(control: Element, node: IconNode): void {
  const old = control.querySelector('svg.icon');
  const next = icon(node, old ? Number(old.getAttribute('width')) : undefined);
  if (old) {
    next.setAttribute('class', old.getAttribute('class') ?? 'icon');
    next.classList.add('icon--swap');
    old.replaceWith(next);
  } else {
    control.prepend(next);
  }
}
