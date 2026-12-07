// Redraws the whole screen: top bar, map, toolbar and side panel.
import { D, STORY_VIEW } from './state.js';
import { renderMap } from './render-map.js';
import { renderToolbar, renderTop } from './render-bars.js';
import { renderPanel } from './render-panel.js';

// The story window has no map, so only its top bar and panel are drawn.
export function render() {
  if (!D()) return;
  if (STORY_VIEW) { renderTop(); renderPanel(); return; }
  renderTop(); renderMap(); renderToolbar(); renderPanel();
}
