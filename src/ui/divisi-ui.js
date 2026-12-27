/*
 * Choosing the team: the chip on the viewfinder, the quick picker that opens before the
 * first photo, and the buttons in "Isi stempel".
 */
import { $, mkEl } from '../core/dom.js';
import { on } from '../core/events.js';
import { S, changed } from '../state/settings.js';
import { DIVISI, currentDivisi } from '../state/divisi.js';
import { toast } from './toast.js';

let afterPick = null;   // e.g. take the photo the user was about to take
export const isDivPickOpen = () => !$('#divPick').hidden;
export function closeDivPick() { $('#divPick').hidden = true; afterPick = null; }

function choose(id) {
  S.divisi = id;
  changed();
  renderAll();
}

function buttons(box, big) {
  box.textContent = '';
  for (const d of DIVISI) {
    const b = mkEl('button', { type: 'button', class: big ? 'div-item' : 'tog', role: 'radio', 'aria-checked': String(S.divisi === d.id), 'aria-pressed': String(S.divisi === d.id) },
      big ? mkEl('b', { text: d.name }) : d.name,
      big && mkEl('span', { text: `${d.folder} · dicek ${d.check}` }));
    b.addEventListener('click', () => {
      choose(d.id);
      if (big) {
        const then = afterPick;
        closeDivPick();
        toast('Divisi: ' + d.name);
        if (then) then();
      }
    });
    box.append(b);
  }
}

export function renderAll() {
  const d = currentDivisi();
  const chip = $('#divChip');
  chip.dataset.state = d ? 'ok' : 'none';
  $('#divChipText').textContent = d ? 'Divisi ' + d.name : 'Pilih divisi';
  chip.setAttribute('aria-label', d ? `Divisi ${d.name}, ketuk untuk mengganti` : 'Pilih divisi');
  buttons($('#divSeg'), false);
  if (isDivPickOpen()) buttons($('#divList'), true);
}

export function openDivPick(then) {
  afterPick = typeof then === 'function' ? then : null;
  buttons($('#divList'), true);
  $('#divPick').hidden = false;
  const cur = $('#divList [aria-checked="true"]') || $('#divList button');
  if (cur) cur.focus();
}

export function initDivisi() {
  $('#divChip').addEventListener('click', () => openDivPick());
  $('#divPick').querySelectorAll('[data-dclose]').forEach((b) => b.addEventListener('click', closeDivPick));
  on('open:divisi', (p) => openDivPick(p && p.then === 'shoot' ? () => $('#shutter').click() : null));
  on('sheet:fill', renderAll);
  renderAll();
}
