/**
 * Add a prototype's CSS (`import css from './style.css?inline'`) to the page
 * until `signal` aborts, which the shell does when the prototype closes.
 */
export function useStyles(css: string, signal: AbortSignal): void {
  if (signal.aborted) return;
  const style = document.createElement('style');
  style.textContent = css;
  document.head.append(style);
  signal.addEventListener('abort', () => style.remove(), { once: true });
}
