/* Photos taken in this session (kept in memory until the user saves them). */
import { el } from '../ui/elements.js';

export const shots = [];

/* the small preview next to the shutter */
export function updateThumb() {
  const last = shots[shots.length - 1];
  el.thumbBtn.disabled = !last;
  el.thumbImg.hidden = !last;
  el.thumbCount.hidden = !last;
  if (last) { el.thumbImg.src = last.url; el.thumbCount.textContent = String(shots.length); }
}
