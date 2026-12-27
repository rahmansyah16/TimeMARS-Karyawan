/*
 * Editor canvas: draws the artboard over a sample photo, the guide picture,
 * selection handles and snap lines; handles dragging, resizing, keyboard nudges
 * and picking colors.
 */
import { $ } from '../../core/dom.js';
import { rgbHex } from '../../core/color.js';
import { previewData } from '../../stamp/data.js';
import { drawBackdrop } from '../../stamp/render.js';
import { drawLayers } from '../../stamp/design-render.js';
import { fieldVars } from '../../stamp/placeholders.js';
import { getLogo, getPlaceholderLogo } from '../../stamp/logo.js';
import { extractColors } from '../palettes.js';
import { ed, r1, edLayer, pushHist, histSoon } from './state.js';

const stage = () => $('#edStage');
const canvas = () => $('#edCanvas');
export const isEditorVisible = () => !$('#editor').hidden;

/* fit the artboard into the free space */
export function edLayout() {
  if (!isEditorVisible()) return;
  const r = stage().getBoundingClientRect();
  if (!r.width || !r.height) return;
  const c = canvas();
  ed.dpr = Math.min(window.devicePixelRatio || 1, 3);
  c.width = Math.round(r.width * ed.dpr); c.height = Math.round(r.height * ed.dpr);
  ed.cw = r.width; ed.ch = r.height;
  const A = ed.spec, pad = 18;
  ed.scale = Math.max(1, Math.min((r.width - 2 * pad) / A.w, (r.height - 2 * pad) / A.h));
  ed.ox = (r.width - A.w * ed.scale) / 2; ed.oy = (r.height - A.h * ed.scale) / 2;
  edDraw();
}

const edVars = () => ({ ...previewData().vars, ...fieldVars(ed.spec, '__ed', true) });

export function edDraw() {
  if (!isEditorVisible() || !ed.cw) return;
  const c = canvas(), g = c.getContext('2d'), A = ed.spec, s = ed.scale, ox = ed.ox, oy = ed.oy;
  g.setTransform(1, 0, 0, 1, 0, 0);
  drawBackdrop(g, c.width, c.height);
  g.setTransform(ed.dpr, 0, 0, ed.dpr, 0, 0);
  /* dim everything outside the artboard */
  g.fillStyle = 'rgba(6,8,10,.5)';
  g.fillRect(0, 0, ed.cw, oy); g.fillRect(0, oy + A.h * s, ed.cw, ed.ch - oy - A.h * s);
  g.fillRect(0, oy, ox, A.h * s); g.fillRect(ox + A.w * s, oy, ed.cw - ox - A.w * s, A.h * s);
  if (ed.guideImg) { g.save(); g.globalAlpha = A.guideOpacity; g.drawImage(ed.guideImg, ox, oy, A.w * s, A.h * s); g.restore(); }
  drawLayers(g, A.layers, ox, oy, s, 0, edVars(), getLogo() || getPlaceholderLogo(), null);
  g.save(); g.setLineDash([5, 4]); g.strokeStyle = 'rgba(255,255,255,.6)'; g.lineWidth = 1; g.strokeRect(ox - 0.5, oy - 0.5, A.w * s + 1, A.h * s + 1); g.restore();
  if (ed.snap) {
    g.strokeStyle = '#FF3EA5'; g.lineWidth = 1;
    for (const ln of ed.snap) {
      g.beginPath();
      if (ln.v != null) { g.moveTo(ox + ln.v * s, oy - 10); g.lineTo(ox + ln.v * s, oy + A.h * s + 10); }
      else { g.moveTo(ox - 10, oy + ln.h * s); g.lineTo(ox + A.w * s + 10, oy + ln.h * s); }
      g.stroke();
    }
  }
  edPlaceSel();
}

export function edPlaceSel() {
  const l = edLayer(ed.sel), box = $('#edSel');
  if (!l) { box.hidden = true; return; }
  box.hidden = false;
  const s = ed.scale;
  Object.assign(box.style, { left: ed.ox + l.x * s + 'px', top: ed.oy + l.y * s + 'px', width: Math.max(6, l.w * s) + 'px', height: Math.max(6, l.h * s) + 'px' });
  box.classList.toggle('locked', !!l.lock);
}

/* the guide picture (traced example), plus its colors for the swatches */
export function loadGuide() {
  ed.guideImg = null; ed.guidePal = []; ed.guideData = null;
  if (!ed.spec.guide) return;
  const im = new Image();
  im.onload = () => {
    ed.guideImg = im;
    ed.guidePal = extractColors(im, 8).map((c) => c.hex);
    const c = document.createElement('canvas'); c.width = im.naturalWidth; c.height = im.naturalHeight;
    const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(im, 0, 0);
    ed.guideData = { w: c.width, h: c.height, d: g.getImageData(0, 0, c.width, c.height).data };
    edDraw();
    if (ed.tab !== 'layers') ed.hooks.renderPanel();
  };
  im.src = ed.spec.guide;
}

/* ask the user to tap the canvas; fn receives the color there */
export function startColorPick(fn, hint) {
  ed.pick = fn;
  const h = $('#edHint'); h.textContent = hint || 'Ketuk kanvas untuk mengambil warna'; h.hidden = false;
}

/* ---------- pointer ---------- */
function toArtboard(e) {
  const r = stage().getBoundingClientRect();
  return { x: (e.clientX - r.left - ed.ox) / ed.scale, y: (e.clientY - r.top - ed.oy) / ed.scale, px: e.clientX - r.left, py: e.clientY - r.top };
}
/* topmost visible layer under the finger; tiny layers get a bigger target */
function hitTest(p) {
  const min = 14 / ed.scale;
  for (let i = ed.spec.layers.length - 1; i >= 0; i--) {
    const l = ed.spec.layers[i];
    if (l.hidden) continue;
    const padX = Math.max(0, (min - l.w) / 2), padY = Math.max(0, (min - l.h) / 2);
    if (p.x >= l.x - padX && p.x <= l.x + l.w + padX && p.y >= l.y - padY && p.y <= l.y + l.h + padY) return l;
  }
  return null;
}
/* colors come straight from the guide picture when tapping on it */
function pickColorAt(p) {
  let hex;
  const A = ed.spec;
  if (ed.guideData && p.x >= 0 && p.y >= 0 && p.x <= A.w && p.y <= A.h) {
    const gd = ed.guideData;
    const ix = Math.min(gd.w - 1, Math.floor(p.x / A.w * gd.w)), iy = Math.min(gd.h - 1, Math.floor(p.y / A.h * gd.h)), i = (iy * gd.w + ix) * 4;
    hex = rgbHex(gd.d[i], gd.d[i + 1], gd.d[i + 2]);
  } else {
    const px = canvas().getContext('2d').getImageData(Math.round(p.px * ed.dpr), Math.round(p.py * ed.dpr), 1, 1).data;
    hex = rgbHex(px[0], px[1], px[2]);
  }
  const fn = ed.pick; ed.pick = null; $('#edHint').hidden = true;
  if (fn) fn(hex);
}
/* snap edges and centers to the artboard and to other layers */
function snap(l, nx, ny, mode) {
  const A = ed.spec, th = 7 / ed.scale, lines = [];
  const xs = [0, A.w / 2, A.w], ys = [0, A.h / 2, A.h];
  for (const o of A.layers) if (o !== l && !o.hidden) { xs.push(o.x, o.x + o.w / 2, o.x + o.w); ys.push(o.y, o.y + o.h / 2, o.y + o.h); }
  const best = (cands, vals) => {
    let b = null;
    for (const v of vals) for (const c of cands) { const dd = v - c; if (Math.abs(dd) < th && (!b || Math.abs(dd) < Math.abs(b.d))) b = { d: dd, at: v }; }
    return b;
  };
  const bx = mode === 'move' ? best([nx, nx + l.w / 2, nx + l.w], xs) : best([l.x + nx], xs);
  const by = mode === 'move' ? best([ny, ny + l.h / 2, ny + l.h], ys) : best([l.y + ny], ys);
  if (bx) { nx += bx.d; lines.push({ v: bx.at }); }
  if (by) { ny += by.d; lines.push({ h: by.at }); }
  ed.snap = lines.length ? lines : null;
  return [nx, ny];
}

function onPointerDown(e) {
  if (e.target.closest('#edHandle')) return;
  const p = toArtboard(e);
  if (ed.pick) { pickColorAt(p); return; }
  const hit = hitTest(p);
  const prev = ed.sel;
  ed.sel = hit ? hit.id : null;
  if (hit && !hit.lock) { ed.drag = { kind: 'move', id: hit.id, sx: p.x, sy: p.y, ox: hit.x, oy: hit.y, moved: false }; stage().setPointerCapture(e.pointerId); }
  edDraw();
  if (ed.sel !== prev) ed.hooks.selectionChanged();
}
function onHandleDown(e) {
  e.stopPropagation();
  const l = edLayer(ed.sel);
  if (!l || l.lock) return;
  const p = toArtboard(e);
  ed.drag = { kind: 'size', id: l.id, sx: p.x, sy: p.y, ow: l.w, oh: l.h, moved: false, ratio: l.w / l.h };
  $('#edHandle').setPointerCapture(e.pointerId);
}
function onPointerMove(e) {
  const dr = ed.drag;
  if (!dr) return;
  const l = edLayer(dr.id);
  if (!l) return;
  const p = toArtboard(e), dx = p.x - dr.sx, dy = p.y - dr.sy;
  if (!dr.moved && Math.hypot(dx, dy) * ed.scale < 3) return;
  dr.moved = true;
  if (dr.kind === 'move') {
    const [nx, ny] = snap(l, dr.ox + dx, dr.oy + dy, 'move');
    l.x = r1(nx); l.y = r1(ny);
  } else {
    let nw = Math.max(0.4, dr.ow + dx), nh = Math.max(0.4, dr.oh + dy);
    if (l.t === 'icon' || (l.t === 'logo' && l.round) || e.shiftKey) { const m = Math.max(nw / dr.ratio, nh); nh = m; nw = m * dr.ratio; }
    const [sw, sh] = snap(l, nw, nh, 'size');
    l.w = r1(Math.max(0.4, sw)); l.h = r1(Math.max(0.4, sh));
  }
  edDraw();
  ed.hooks.syncNumbers();
}
function onPointerUp() {
  if (ed.drag && ed.drag.moved) { ed.dirty = true; pushHist(); }
  ed.drag = null;
  if (ed.snap) { ed.snap = null; edDraw(); }
}
/* arrows nudge, Delete removes, Ctrl+Z / Ctrl+Y undo and redo (desktop) */
function onKey(e) {
  if (!isEditorVisible() || e.target.closest('input, textarea, select')) return;
  const k = e.key.toLowerCase();
  if ((e.ctrlKey || e.metaKey) && k === 'z') { e.preventDefault(); ed.hooks.undo(e.shiftKey ? 1 : -1); return; }
  if ((e.ctrlKey || e.metaKey) && k === 'y') { e.preventDefault(); ed.hooks.undo(1); return; }
  const l = edLayer(ed.sel);
  if (!l) return;
  const st = e.shiftKey ? 2 : 0.5;
  const mv = { ArrowLeft: [-st, 0], ArrowRight: [st, 0], ArrowUp: [0, -st], ArrowDown: [0, st] }[e.key];
  if (mv && !l.lock) { e.preventDefault(); l.x = r1(l.x + mv[0]); l.y = r1(l.y + mv[1]); edDraw(); ed.hooks.syncNumbers(); histSoon(); }
  if (e.key === 'Delete' || e.key === 'Backspace') { e.preventDefault(); ed.hooks.remove(); }
}

export function initEditorCanvas() {
  new ResizeObserver(() => edLayout()).observe(stage());
  stage().addEventListener('pointerdown', onPointerDown);
  $('#edHandle').addEventListener('pointerdown', onHandleDown);
  for (const n of [stage(), $('#edHandle')]) {
    n.addEventListener('pointermove', onPointerMove);
    n.addEventListener('pointerup', onPointerUp);
    n.addEventListener('pointercancel', onPointerUp);
  }
  document.addEventListener('keydown', onKey);
}
