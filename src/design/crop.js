/* Full-screen crop: pick the stamp area on an example picture. */
import { $, mkEl } from '../core/dom.js';
import { encodeImage } from '../core/images.js';

const crop = { img: null, cb: null, box: { x: 0.04, y: 0.6, w: 0.62, h: 0.34 }, k: 1, ix: 0, iy: 0, drag: null };

/* cb receives { src, w, h } of the cropped area */
export function openCrop(im, cb) {
  crop.img = im; crop.cb = cb; crop.box = { x: 0.04, y: 0.6, w: 0.62, h: 0.34 };
  $('#cropImg').src = im.src;
  $('#crop').hidden = false;
  requestAnimationFrame(layout);
}
export const closeCrop = () => { $('#crop').hidden = true; };
export const isCropOpen = () => !$('#crop').hidden;

const size = () => ({ iw: crop.img.naturalWidth || 1000, ih: crop.img.naturalHeight || 1000 });

function layout() {
  const st = $('#cropStage').getBoundingClientRect();
  const { iw, ih } = size();
  crop.k = Math.min((st.width - 24) / iw, (st.height - 24) / ih);
  crop.ix = (st.width - iw * crop.k) / 2; crop.iy = (st.height - ih * crop.k) / 2;
  Object.assign($('#cropImg').style, { left: crop.ix + 'px', top: crop.iy + 'px', width: iw * crop.k + 'px', height: ih * crop.k + 'px' });
  place();
}
function place() {
  const { iw, ih } = size(), W = iw * crop.k, H = ih * crop.k, b = crop.box;
  Object.assign($('#cropBox').style, { left: crop.ix + b.x * W + 'px', top: crop.iy + b.y * H + 'px', width: b.w * W + 'px', height: b.h * H + 'px' });
}
function startDrag(e, kind) {
  e.preventDefault(); e.stopPropagation();
  const { iw, ih } = size();
  crop.drag = { kind, sx: e.clientX, sy: e.clientY, b: { ...crop.box }, W: iw * crop.k, H: ih * crop.k };
  e.target.setPointerCapture(e.pointerId);
}
function moveDrag(e) {
  const dr = crop.drag;
  if (!dr) return;
  const dx = (e.clientX - dr.sx) / dr.W, dy = (e.clientY - dr.sy) / dr.H, b = crop.box;
  if (dr.kind === 'move') { b.x = Math.max(0, Math.min(1 - b.w, dr.b.x + dx)); b.y = Math.max(0, Math.min(1 - b.h, dr.b.y + dy)); }
  else { b.w = Math.max(0.05, Math.min(1 - b.x, dr.b.w + dx)); b.h = Math.max(0.03, Math.min(1 - b.y, dr.b.h + dy)); }
  place();
}
function finish() {
  const { iw, ih } = size(), b = crop.box;
  const sw = Math.max(1, Math.round(b.w * iw)), sh = Math.max(1, Math.round(b.h * ih));
  const k = Math.min(1, 1200 / Math.max(sw, sh));
  const c = mkEl('canvas', { width: Math.round(sw * k), height: Math.round(sh * k) });
  c.getContext('2d').drawImage(crop.img, Math.round(b.x * iw), Math.round(b.y * ih), sw, sh, 0, 0, c.width, c.height);
  closeCrop();
  const cb = crop.cb; crop.cb = null;
  if (cb) cb({ src: encodeImage(c, false), w: c.width, h: c.height });
}

export function initCrop() {
  $('#cropBox').addEventListener('pointerdown', (e) => { if (!e.target.classList.contains('ed-handle')) startDrag(e, 'move'); });
  $('#cropHandle').addEventListener('pointerdown', (e) => startDrag(e, 'size'));
  for (const node of [$('#cropBox'), $('#cropHandle')]) {
    node.addEventListener('pointermove', moveDrag);
    node.addEventListener('pointerup', () => { crop.drag = null; });
    node.addEventListener('pointercancel', () => { crop.drag = null; });
  }
  $('#cropBack').addEventListener('click', closeCrop);
  $('#cropAll').addEventListener('click', () => { crop.box = { x: 0, y: 0, w: 1, h: 1 }; place(); });
  $('#cropOk').addEventListener('click', finish);
}
