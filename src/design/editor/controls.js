/* Form controls for the editor panels. Each returns a DOM node. */
import { mkEl } from '../../core/dom.js';
import { ed, r1 } from './state.js';
import { startColorPick } from './canvas.js';

/* titled group */
export function grp(title, ...kids) {
  return mkEl('div', { class: 'pgrp' }, title && mkEl('div', { class: 'lbl', text: title }), ...kids);
}

/* row of small buttons: [[label, onClick], …] */
export function chips(items) {
  return mkEl('div', { class: 'chips' }, ...items.map(([label, fn]) => mkEl('button', { type: 'button', class: 'chip-btn', text: label, onclick: fn })));
}

export function numIn(label, val, step, onv, id) {
  const i = mkEl('input', { type: 'number', inputmode: 'decimal', step, value: String(r1(val)), id });
  i.addEventListener('input', () => { const v = parseFloat(i.value); if (Number.isFinite(v)) onv(v); });
  return mkEl('label', { class: 'num' }, label, i);
}

export function rangeIn(label, min, max, step, val, onv, fmt) {
  const out = mkEl('span', { text: fmt ? fmt(val) : String(val) });
  const i = mkEl('input', { type: 'range', min, max, step, value: String(val), 'aria-label': label });
  i.addEventListener('input', () => { const v = parseFloat(i.value); out.textContent = fmt ? fmt(v) : String(v); onv(v); });
  return mkEl('div', { class: 'rng' }, mkEl('div', { class: 'lbl' }, label, out), i);
}

/* segmented choice: [[value, label], …] */
export function segIn(opts, val, onv) {
  const box = mkEl('div', { class: 'seg' });
  for (const [v, label] of opts) {
    box.append(mkEl('button', {
      type: 'button', text: label, 'aria-pressed': String(v === val), 'data-v': v,
      onclick: (e) => { box.querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', 'false')); e.currentTarget.setAttribute('aria-pressed', 'true'); onv(v); }
    }));
  }
  return box;
}

export function togIn(label, val, onv) {
  const b = mkEl('button', { type: 'button', class: 'tog', text: label, 'aria-pressed': String(!!val) });
  b.addEventListener('click', () => { const nv = b.getAttribute('aria-pressed') !== 'true'; b.setAttribute('aria-pressed', String(nv)); onv(nv); });
  return b;
}

/* colors already in the design, from the guide picture, and a few basics */
function designColors() {
  const set = [];
  const add = (c) => { if (c && !set.includes(c)) set.push(c); };
  for (const l of ed.spec.layers) { add(l.fill); add(l.fill2); add(l.color); add(l.stroke); }
  ed.guidePal.forEach(add);
  ['#FFFFFF', '#000000', '#FFC21A'].forEach(add);
  return set.slice(0, 14);
}

export function colorIn(label, val, onv, allowNone) {
  const inp = mkEl('input', { type: 'color', value: (val || '#000000').toLowerCase(), 'aria-label': label });
  inp.addEventListener('input', () => onv(inp.value.toUpperCase()));
  const swatches = designColors().map((c) => {
    const b = mkEl('button', { type: 'button', class: 'sw', 'aria-label': 'Warna ' + c, title: c, onclick: () => { inp.value = c.toLowerCase(); onv(c); } });
    b.style.background = c;
    return b;
  });
  const pickBtn = mkEl('button', {
    type: 'button', class: 'chip-btn', text: ed.guideImg ? 'Ambil dari contoh' : 'Ambil dari kanvas',
    onclick: () => startColorPick((hex) => { inp.value = hex.toLowerCase(); onv(hex); ed.hooks.renderPanel(); })
  });
  return grp(label, mkEl('div', { class: 'swatch-row' }, inp, allowNone && mkEl('button', { type: 'button', class: 'chip-btn', text: 'Tidak ada', onclick: () => onv(null) }), ...swatches), pickBtn);
}
