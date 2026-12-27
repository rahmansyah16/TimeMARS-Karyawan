/* Short status messages at the bottom, optionally with one action (e.g. Urungkan). */
import { $ } from '../core/dom.js';

let timer = 0;

export function toast(msg, action) {
  const box = $('#toast'), act = $('#toastAct');
  $('#toastMsg').textContent = msg;
  act.hidden = !action;
  if (action) { act.textContent = action.label; act.onclick = () => { action.fn(); box.hidden = true; }; }
  box.hidden = false;
  clearTimeout(timer);
  timer = setTimeout(() => { box.hidden = true; }, action ? 5000 : 2800);
}
