/** The pixel face, added by hand because a URL inside inlined CSS doesn't survive the build. */
import { useStyles } from '../../../lib/styles';
import fontUrl from './jersey-20.woff2?url';
import bagCss from './bag.css?inline';
import hudCss from './hud.css?inline';
import menuCss from './menus.css?inline';

export function dress(signal: AbortSignal): void {
  useStyles(`@font-face { font-family: 'Five Peaks'; src: url(${fontUrl}) format('woff2'); font-weight: 100 900; font-display: swap; }\n${hudCss}\n${bagCss}\n${menuCss}`, signal);
}
