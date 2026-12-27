/* Draws free-layout designs (see design-model.js) onto a canvas. */
import { emit } from '../core/events.js';
import { S } from '../state/settings.js';
import { rr, ellipsize } from './canvas-kit.js';
import { fontStr, needFont } from './fonts.js';
import { drawIcon } from './icons.js';
import { fillTpl, fieldVars } from './placeholders.js';
import { getPlaceholderLogo } from './logo.js';

/* decoded images of design layers, shared by every view */

const imgCache = new Map();
function getImg(src) {
  let im = imgCache.get(src);
  if (!im) { im = new Image(); im.onload = () => emit('assets'); im.src = src; imgCache.set(src, im); }
  return im.complete && im.naturalWidth ? im : null;
}
function assetsReady(spec) {
  if (!spec || spec.kind !== 'canvas') return Promise.resolve();
  const ps = [];
  for (const l of spec.layers) {
    if (l.t === 'text') ps.push(needFont(l.font, l.weight));
    if (l.t === 'image') {
      getImg(l.src);
      const im = imgCache.get(l.src);
      if (!(im.complete && im.naturalWidth)) ps.push(new Promise((r) => { im.addEventListener('load', r, { once: true }); im.addEventListener('error', r, { once: true }); }));
    }
  }
  return Promise.race([Promise.all(ps), new Promise((r) => setTimeout(r, 3000))]);
}


const stripeCache = new Map();
function stripePattern(ctx, c1, c2, u) {
  const s = Math.max(4, Math.round(u * 2.2));
  const key = c1 + c2 + s;
  let tile = stripeCache.get(key);
  if (!tile) {
    tile = document.createElement('canvas'); tile.width = tile.height = s * 2;
    const g = tile.getContext('2d');
    g.fillStyle = c2; g.fillRect(0, 0, s * 2, s * 2);
    g.fillStyle = c1;
    for (let k = -2; k < 3; k++) { g.beginPath(); g.moveTo(k * s * 2, s * 2); g.lineTo(k * s * 2 + s, s * 2); g.lineTo(k * s * 2 + s * 3, 0); g.lineTo(k * s * 2 + s * 2, 0); g.closePath(); g.fill(); }
    stripeCache.set(key, tile);
  }
  return ctx.createPattern(tile, 'repeat');
}
function shapePath(ctx, l, X, Y, W, H, u) {
  ctx.beginPath();
  if (l.t === 'ellipse') ctx.ellipse(X + W / 2, Y + H / 2, W / 2, H / 2, 0, 0, Math.PI * 2);
  else rr(ctx, X, Y, W, H, Math.min(l.radius * u, W / 2, H / 2));
}
function drawShape(ctx, l, X, Y, W, H, u) {
  if (l.dash && !l.noFill && l.t === 'rect') {
    ctx.fillStyle = l.fill;
    const horiz = W >= H, thick = horiz ? H : W, len = horiz ? W : H;
    const dash = Math.max(thick * 3, 0.9 * u), gap = dash * 0.75;
    for (let p = 0; p < len; p += dash + gap) { const n = Math.min(dash, len - p); if (horiz) ctx.fillRect(X + p, Y, n, H); else ctx.fillRect(X, Y + p, W, n); }
    return;
  }
  if (!l.noFill) {
    let fs = l.fill;
    if (l.pattern === 'stripes') fs = stripePattern(ctx, l.fill, l.fill2 || '#111111', u);
    else if (l.fill2) {
      const g = l.grad === 'v' ? ctx.createLinearGradient(X, Y, X, Y + H) : l.grad === 'd' ? ctx.createLinearGradient(X, Y, X + W, Y + H) : ctx.createLinearGradient(X, Y, X + W, Y);
      g.addColorStop(0, l.fill); g.addColorStop(1, l.fill2); fs = g;
    }
    shapePath(ctx, l, X, Y, W, H, u); ctx.fillStyle = fs; ctx.fill();
  }
  if (l.stroke && l.strokeW > 0) {
    shapePath(ctx, l, X, Y, W, H, u);
    ctx.lineWidth = Math.max(1, l.strokeW * u); ctx.strokeStyle = l.stroke;
    if (l.dash) ctx.setLineDash([l.strokeW * u * 3, l.strokeW * u * 2]);
    ctx.stroke();
  }
}
function wrapRaw(ctx, text, maxW) {
  const out = [];
  for (const para of String(text).split(/\n/)) {
    let line = '';
    for (const w of para.split(/\s+/).filter(Boolean)) {
      const t = line ? line + ' ' + w : w;
      if (!line || ctx.measureText(t).width <= maxW) line = t;
      else { out.push(line); line = w; }
    }
    if (line) out.push(line);
  }
  return out;
}
function drawTextLayer(ctx, l, X, Y, W, H, u, vars) {
  let txt = fillTpl(l.text, vars);
  if (!txt) return;
  if (l.upper) txt = txt.toUpperCase();
  needFont(l.font, l.weight);
  let size = l.size * u;
  const minSize = size * 0.4;
  const setF = (s) => { ctx.font = fontStr(l.font, l.weight, s, l.italic); if ('letterSpacing' in ctx) ctx.letterSpacing = (l.spacing * s).toFixed(2) + 'px'; };
  let lines = [];
  for (let i = 0; i < 16; i++) {
    setF(size);
    lines = wrapRaw(ctx, txt, W);
    const fits = lines.length <= l.lines && lines.length * size * l.lh <= H * 1.04 + 1 && lines.every((t) => ctx.measureText(t).width <= W + 0.5);
    if (fits || !l.fit || size <= minSize) break;
    size *= 0.92;
  }
  if (lines.length > l.lines) { lines = lines.slice(0, l.lines); lines[l.lines - 1] += '…'; }
  lines = lines.map((t) => ellipsize(ctx, t, W));
  const lhp = size * l.lh, total = lines.length * lhp;
  const ty = l.valign === 'middle' ? Y + (H - total) / 2 : l.valign === 'bottom' ? Y + H - total : Y;
  const tx = l.align === 'center' ? X + W / 2 : l.align === 'right' ? X + W : X;
  ctx.textBaseline = 'middle'; ctx.textAlign = l.align;
  if (l.shadow) { ctx.shadowColor = 'rgba(0,0,0,.6)'; ctx.shadowBlur = 0.8 * u; ctx.shadowOffsetY = 0.15 * u; }
  lines.forEach((t, i) => {
    const yy = ty + lhp * (i + 0.5);
    if (l.outline && l.outlineW > 0) { ctx.lineJoin = 'round'; ctx.lineWidth = l.outlineW * u; ctx.strokeStyle = l.outline; ctx.strokeText(t, tx, yy); }
    ctx.fillStyle = l.color; ctx.fillText(t, tx, yy);
  });
}
function drawLogoBox(ctx, l, X, Y, W, H, logo) {
  const iw = logo.naturalWidth || logo.width, ih = logo.naturalHeight || logo.height;
  if (!iw || !ih) return;
  ctx.save();
  if (l.round) {
    ctx.beginPath(); ctx.ellipse(X + W / 2, Y + H / 2, W / 2, H / 2, 0, 0, Math.PI * 2); ctx.fillStyle = '#FFFFFF'; ctx.fill(); ctx.clip();
  } else if (l.plate) {
    rr(ctx, X, Y, W, H, Math.min(W, H) * 0.18); ctx.fillStyle = '#FFFFFF'; ctx.fill();
  }
  const pad = l.round ? 0.14 : l.plate ? 0.1 : 0;
  const bw = W * (1 - 2 * pad), bh = H * (1 - 2 * pad), k = Math.min(bw / iw, bh / ih);
  ctx.drawImage(logo, X + (W - iw * k) / 2, Y + (H - ih * k) / 2, iw * k, ih * k);
  ctx.restore();
}
function drawImageLayer(ctx, l, X, Y, W, H, u) {
  const im = getImg(l.src);
  if (!im) return;
  ctx.save();
  if (l.radius > 0) { rr(ctx, X, Y, W, H, Math.min(l.radius * u, W / 2, H / 2)); ctx.clip(); }
  const iw = im.naturalWidth, ih = im.naturalHeight;
  if (l.fit === 'stretch') ctx.drawImage(im, X, Y, W, H);
  else {
    const k = l.fit === 'cover' ? Math.max(W / iw, H / ih) : Math.min(W / iw, H / ih);
    if (l.fit === 'cover') { rr(ctx, X, Y, W, H, Math.min(l.radius * u, W / 2, H / 2)); ctx.clip(); }
    ctx.drawImage(im, X + (W - iw * k) / 2, Y + (H - ih * k) / 2, iw * k, ih * k);
  }
  ctx.restore();
}
function layerShown(l, vars, logo) {
  if (l.hidden) return false;
  if (l.showIf) { if (l.showIf === 'logo') { if (!logo) return false; } else if (!String(vars[l.showIf] || '').trim()) return false; }
  if (l.t === 'logo' && !logo) return false;
  if (l.t === 'text' && !fillTpl(l.text, vars)) return false;
  return true;
}
/* rows marked "collapse" close up when their value is empty; the edge the stamp is anchored to stays put */
function collapseShifts(layers, vars, logo, bottom) {
  const bands = layers.filter((l) => l.t === 'text' && l.collapse > 0 && !l.hidden && !layerShown(l, vars, logo)).map((l) => ({ y0: l.y, amt: l.collapse }));
  if (!bands.length) return null;
  const map = new Map();
  for (const l of layers) {
    let dy = 0, dh = 0;
    for (const b of bands) {
      if (l.y < b.y0 - 0.05 && l.y + l.h > b.y0 + b.amt - 0.05) { dh -= b.amt; if (bottom) dy += b.amt; }
      else if (l.y + l.h / 2 > b.y0) { if (!bottom) dy -= b.amt; }
      else if (bottom) dy += b.amt;
    }
    if (dy || dh) map.set(l.id, { dy, dh });
  }
  return map;
}
function layerRect(l, dx) {
  let x = l.x, w = l.w;
  if (dx) { if (l.ax === 's') w += dx; else if (l.ax === 'r') x += dx; else if (l.ax === 'c') x += dx / 2; }
  return { x, y: l.y, w: Math.max(0.1, w), h: l.h };
}
function drawLayers(ctx, layers, ox, oy, u, dx, vars, logo, shifts) {
  for (const l of layers) {
    if (!layerShown(l, vars, logo)) continue;
    const r = layerRect(l, dx);
    const s = shifts && shifts.get(l.id);
    if (s) { r.y += s.dy; r.h = Math.max(0.1, r.h + s.dh); }
    const X = ox + r.x * u, Y = oy + r.y * u, W = r.w * u, H = r.h * u;
    ctx.save();
    ctx.globalAlpha = l.opacity;
    if (l.t === 'rect' || l.t === 'ellipse') drawShape(ctx, l, X, Y, W, H, u);
    else if (l.t === 'text') drawTextLayer(ctx, l, X, Y, W, H, u, vars);
    else if (l.t === 'icon') { const s2 = Math.min(W, H); drawIcon(ctx, l.name, X + (W - s2) / 2, Y + (H - s2) / 2, s2, l.color, l.lw); }
    else if (l.t === 'logo') drawLogoBox(ctx, l, X, Y, W, H, logo);
    else if (l.t === 'image') drawImageLayer(ctx, l, X, Y, W, H, u);
    ctx.restore();
  }
}
function canvasBox(spec, W, H, u, pos) {
  const band = spec.anchor === 'band-b' || spec.anchor === 'band-t';
  const aw = band ? W / u : spec.w, ah = spec.h, m = spec.margin * u;
  const top = pos[0] === 't';
  const center = spec.anchor === 'bc' || spec.anchor === 'tc';
  const right = !center && pos[1] === 'r';
  const x = band ? 0 : center ? (W - aw * u) / 2 : right ? W - m - aw * u : m;
  const y = band ? (top ? 0 : H - ah * u) : top ? m : H - m - ah * u;
  return { x, y, dx: aw - spec.w, bottom: !top };
}
function renderCanvasTpl(ctx, W, H, d, spec, u, id) {
  const vars = { ...d.vars, ...fieldVars(spec, id, d.preview) };
  const logo = d.logo || (d.preview && S.show.brand ? getPlaceholderLogo() : null);
  const b = canvasBox(spec, W, H, u, d.pos);
  ctx.save();
  drawLayers(ctx, spec.layers, b.x, b.y, u, b.dx, vars, logo, d.preview ? null : collapseShifts(spec.layers, vars, logo, b.bottom));
  ctx.restore();
}

export { getImg, assetsReady, drawLayers, layerRect, layerShown, collapseShifts, canvasBox, renderCanvasTpl };
