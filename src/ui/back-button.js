/*
 * The phone's back button / back gesture closes the screen on top (photo viewer, settings,
 * studio, editor…) instead of leaving the app.
 *
 * While at least one of those screens is open, the page keeps one extra history entry
 * (the "guard"). Pressing back uses up the guard → we close the top screen, and put a new
 * guard back if another screen is still open. Closing the last screen with an on-screen
 * button removes the guard again, so the history never piles up.
 */
import { IN_CLAUDE } from '../core/platform.js';

const layers = [];     // { el, close }
let open = [];         // elements currently shown, oldest first (last = top)
let guard = false;     // our extra history entry is in place
let ignoreNext = false;

function arm() {
  if (guard) return;
  try { history.pushState({ cwGuard: true }, ''); guard = true; } catch (e) { /* history unavailable */ }
}
function disarm() {
  if (!guard) return;
  guard = false; ignoreNext = true;
  history.back();
}

/* keep the list of open screens and the guard in step with what is visible */
function sync() {
  open = open.filter((el) => !el.hidden);
  for (const l of layers) if (!l.el.hidden && !open.includes(l.el)) open.push(l.el);
  if (open.length) arm(); else disarm();
}

function onBack() {
  if (ignoreNext) { ignoreNext = false; return; }   // our own disarm()
  if (!guard) return;
  guard = false;                                    // the back press used it up
  const top = layers.find((l) => l.el === open[open.length - 1]);
  if (top) top.close();
  setTimeout(sync, 0);   // re-arms if a screen is still open (or refused to close, e.g. unsaved editor)
}

/* list: [[element, closeFunction], …] */
export function initBackButton(list) {
  if (IN_CLAUDE) return;   // inside Claude the page lives in a frame; leave Claude's navigation alone
  for (const [el, close] of list) if (el) layers.push({ el, close });
  const mo = new MutationObserver(sync);
  for (const l of layers) mo.observe(l.el, { attributes: true, attributeFilter: ['hidden'] });
  window.addEventListener('popstate', onBack);
  sync();
}
