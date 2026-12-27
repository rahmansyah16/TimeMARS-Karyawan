/*
 * Free-layout designs ("kind: canvas"): an artboard with layers (text, rect, ellipse, icon, logo, image).
 * Sizes are in u = 1% of the photo's shorter side, so a design looks the same on any photo.
 */
import { clampN, sstr } from '../core/sanitize.js';
import { col } from '../core/color.js';
import { FONTS } from './fonts.js';
import { ICON_NAMES } from './icons.js';
import { sanFields } from './placeholders.js';
import { sanitizeSpec } from './legacy-rows.js';

let uidN = 0;
const uid = () => 'l' + Date.now().toString(36).slice(-5) + (uidN++).toString(36);
const LAYER_DEFAULTS = {
  text: { text: '', font: 'barlow', weight: 600, size: 3, color: '#FFFFFF', align: 'left', valign: 'top', lines: 1, fit: true, upper: false, italic: false, shadow: false, spacing: 0, lh: 1.18, outline: null, outlineW: 0.3, collapse: 0 },
  rect: { fill: '#000000', fill2: null, grad: 'h', pattern: null, radius: 0, stroke: null, strokeW: 0.3, dash: false, noFill: false },
  ellipse: { fill: '#000000', fill2: null, grad: 'h', pattern: null, radius: 0, stroke: null, strokeW: 0.3, dash: false, noFill: false },
  icon: { name: 'pin', color: '#FFFFFF', lw: 2.2 },
  logo: { plate: false, round: false },
  image: { src: '', fit: 'stretch', radius: 0 }
};
function mk(t, x, y, w, h, o) {
  return { id: uid(), t, x, y, w, h, opacity: 1, ax: 'l', showIf: '', hidden: false, lock: false, ...JSON.parse(JSON.stringify(LAYER_DEFAULTS[t])), ...(o || {}) };
}
const isImgData = (s) => typeof s === 'string' && /^data:image\/(png|jpeg|webp);base64,/.test(s);
function sanLayer(l) {
  if (!l || typeof l !== 'object' || !LAYER_DEFAULTS[l.t]) return null;
  const b = {
    id: typeof l.id === 'string' && l.id ? l.id.slice(0, 24) : uid(), t: l.t,
    x: clampN(l.x, -100, 300, 0), y: clampN(l.y, -100, 300, 0), w: clampN(l.w, 0.1, 300, 10), h: clampN(l.h, 0.1, 300, 5),
    opacity: clampN(l.opacity, 0, 1, 1), ax: ['l', 'r', 'c', 's'].includes(l.ax) ? l.ax : 'l',
    showIf: typeof l.showIf === 'string' ? l.showIf.replace(/[^a-z0-9_]/gi, '').slice(0, 20) : '', hidden: !!l.hidden, lock: !!l.lock
  };
  switch (l.t) {
    case 'text':
      return { ...b, text: sstr(l.text, 400), font: FONTS[l.font] ? l.font : 'barlow', weight: clampN(l.weight, 100, 900, 600), size: clampN(l.size, 0.5, 60, 3),
        color: col(l.color, '#FFFFFF'), align: ['left', 'center', 'right'].includes(l.align) ? l.align : 'left', valign: ['top', 'middle', 'bottom'].includes(l.valign) ? l.valign : 'top',
        lines: Math.round(clampN(l.lines, 1, 10, 1)), fit: l.fit !== false, upper: !!l.upper, italic: !!l.italic, shadow: !!l.shadow, spacing: clampN(l.spacing, -0.1, 0.6, 0),
        lh: clampN(l.lh, 0.7, 2.2, 1.18), outline: l.outline ? col(l.outline, null) : null, outlineW: clampN(l.outlineW, 0, 3, 0.3), collapse: clampN(l.collapse, 0, 100, 0) };
    case 'rect': case 'ellipse':
      return { ...b, fill: col(l.fill, '#000000'), fill2: l.fill2 ? col(l.fill2, null) : null, grad: ['h', 'v', 'd'].includes(l.grad) ? l.grad : 'h',
        pattern: l.pattern === 'stripes' ? 'stripes' : null, radius: clampN(l.radius, 0, 100, 0), stroke: l.stroke ? col(l.stroke, null) : null,
        strokeW: clampN(l.strokeW, 0, 6, 0.3), dash: !!l.dash, noFill: !!l.noFill };
    case 'icon':
      return { ...b, name: ICON_NAMES.includes(l.name) ? l.name : 'pin', color: col(l.color, '#FFFFFF'), lw: clampN(l.lw, 0.8, 5, 2.2) };
    case 'logo':
      return { ...b, plate: !!l.plate, round: !!l.round };
    case 'image':
      return isImgData(l.src) ? { ...b, src: l.src, fit: ['contain', 'cover', 'stretch'].includes(l.fit) ? l.fit : 'stretch', radius: clampN(l.radius, 0, 100, 0) } : null;
  }
  return null;
}
const ANCHORS = ['bl', 'br', 'tl', 'tr', 'bc', 'tc', 'band-b', 'band-t'];
function sanCanvas(raw) {
  if (!raw || typeof raw !== 'object') throw new Error('not an object');
  const layers = (Array.isArray(raw.layers) ? raw.layers : []).slice(0, 120).map(sanLayer).filter(Boolean);
  const band = raw.anchor === 'band-b' || raw.anchor === 'band-t';
  return {
    kind: 'canvas', v: 2, name: sstr(raw.name, 40).trim() || 'Desain saya',
    w: band ? 100 : clampN(raw.w, 8, 100, 70), h: clampN(raw.h, 3, 100, 30),
    anchor: ANCHORS.includes(raw.anchor) ? raw.anchor : 'bl', margin: clampN(raw.margin, 0, 20, 3.5),
    fields: sanFields(raw.fields),
    guide: isImgData(raw.guide) ? raw.guide : null, guideOpacity: clampN(raw.guideOpacity, 0.05, 1, 0.55),
    layers
  };
}
function sanitizeAny(obj) {
  if (obj && obj.capwaktu && obj.spec) obj = obj.spec;
  if (obj && (obj.kind === 'canvas' || Array.isArray(obj.layers))) return sanCanvas(obj);
  return sanitizeSpec(obj);
}

export { uid, LAYER_DEFAULTS, mk, isImgData, sanLayer, ANCHORS, sanCanvas, sanitizeAny };
