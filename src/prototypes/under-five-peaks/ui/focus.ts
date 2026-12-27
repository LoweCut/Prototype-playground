/** Moving focus about a menu with arrow keys or a d-pad, by where things are on screen. */
const CAN = 'button:not(:disabled), a[href], input:not(:disabled), select, [tabindex="0"]';

export function focusables(root: HTMLElement): HTMLElement[] {
  return [...root.querySelectorAll<HTMLElement>(CAN)].filter((e) => !e.closest('[inert], [hidden]') && e.checkVisibility({ visibilityProperty: true }));
}

export function moveFocus(root: HTMLElement, dx: number, dy: number): void {
  const all = focusables(root), now = document.activeElement as HTMLElement | null;
  if (!now || !root.contains(now) || now === root) { all[0]?.focus({ focusVisible: true } as FocusOptions); return; }
  const a = now.getBoundingClientRect(), ax = a.x + a.width / 2, ay = a.y + a.height / 2;
  let best: HTMLElement | null = null, least = Infinity;
  for (const e of all) {
    if (e === now) continue;
    const b = e.getBoundingClientRect();
    // Distance along the way we're going counts once, straying sideways three times.
    const gapX = Math.max(b.left - a.right, a.left - b.right, 0), gapY = Math.max(b.top - a.bottom, a.top - b.bottom, 0);
    const along = dx ? (b.x + b.width / 2 - ax) * dx : (b.y + b.height / 2 - ay) * dy;
    if (along <= 4 || (dx ? gapX === 0 && gapY > 0 : gapY === 0 && gapX > 0)) continue;
    const aside = dx ? gapY : gapX, off = dx ? Math.abs(b.y + b.height / 2 - ay) : Math.abs(b.x + b.width / 2 - ax);
    const cost = along + aside * 3 + off * 0.1;
    if (cost < least) { least = cost; best = e; }
  }
  best?.focus({ focusVisible: true } as FocusOptions);
  best?.scrollIntoView({ block: 'nearest' });
}

/** Keeps Tab inside an open panel. */
export function trap(root: HTMLElement, e: KeyboardEvent): void {
  if (e.key !== 'Tab') return;
  const all = focusables(root), first = all[0], last = all.at(-1), now = document.activeElement;
  if (!first || !last) return;
  if (e.shiftKey ? now === first || !root.contains(now) || now === root : now === last || !root.contains(now)) {
    e.preventDefault();
    (e.shiftKey ? last : first).focus();
  }
}
