/* Editor state and undo history. */
import { $ } from '../../core/dom.js';

/*
 * spec: the design being edited · editId: id of the saved design (null for a new one)
 * sel: selected layer id · scale/ox/oy: artboard placement on screen (css px per u, offsets)
 * hooks: callbacks the panels register so the canvas can tell them about changes
 */
export const ed = {
  spec: null, editId: null, sel: null, tab: 'add', scale: 6, ox: 0, oy: 0, dpr: 1, cw: 0, ch: 0,
  hist: [], hi: -1, dirty: false, histTimer: 0,
  drag: null, snap: null, pick: null,
  guideImg: null, guidePal: [], guideData: null,
  hooks: { selectionChanged() {}, syncNumbers() {}, renderPanel() {}, undo() {}, remove() {} }
};

export const r1 = (v) => Math.round(v * 10) / 10;
export const edLayer = (id) => (id ? ed.spec.layers.find((l) => l.id === id) || null : null);

/* history snapshots keep big image data only once (§n references) */
const srcStore = [];
function snapshot() {
  return JSON.stringify(ed.spec, (k, v) => {
    if ((k === 'src' || k === 'guide') && typeof v === 'string' && v.length > 200) {
      let i = srcStore.indexOf(v);
      if (i < 0) { srcStore.push(v); i = srcStore.length - 1; }
      return '§' + i;
    }
    return v;
  });
}
function restore(s) {
  return JSON.parse(s, (k, v) => ((k === 'src' || k === 'guide') && typeof v === 'string' && v[0] === '§' ? srcStore[+v.slice(1)] : v));
}

export function resetHistory() { ed.hist = []; ed.hi = -1; pushHist(); }

export function pushHist() {
  clearTimeout(ed.histTimer);
  const s = snapshot();
  if (ed.hist[ed.hi] === s) return;
  ed.hist = ed.hist.slice(0, ed.hi + 1); ed.hist.push(s);
  if (ed.hist.length > 60) ed.hist.shift();
  ed.hi = ed.hist.length - 1;
  updateUndoButtons();
}

/* for typing and sliders: record once the user pauses */
export function histSoon() { ed.dirty = true; clearTimeout(ed.histTimer); ed.histTimer = setTimeout(pushHist, 400); }

/* move through history; returns true when the design changed */
export function stepHistory(dir) {
  clearTimeout(ed.histTimer);
  if (dir < 0 && ed.hist[ed.hi] !== snapshot()) pushHist();
  const ni = ed.hi + dir;
  if (ni < 0 || ni >= ed.hist.length) return false;
  ed.hi = ni; ed.spec = restore(ed.hist[ni]); ed.dirty = true;
  if (!edLayer(ed.sel)) ed.sel = null;
  updateUndoButtons();
  return true;
}

export function updateUndoButtons() { $('#edUndo').disabled = ed.hi <= 0; $('#edRedo').disabled = ed.hi >= ed.hist.length - 1; }
