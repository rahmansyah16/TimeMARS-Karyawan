/* Drawing helpers: rounded rects, wrapped text blocks, vertical stacks, time rows. */
import { setFont } from './fonts.js';

function rr(ctx, x, y, w, h, r) {
  r = Math.max(0, Math.min(r, w / 2, h / 2));
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
function ellipsize(ctx, s, maxW) {
  if (ctx.measureText(s).width <= maxW) return s;
  let t = s.replace(/…$/, '');
  while (t.length > 1 && ctx.measureText(t + '…').width > maxW) t = t.slice(0, -1);
  return t.trimEnd() + '…';
}
function wrap(ctx, text, maxW, maxLines) {
  const out = [];
  for (const para of String(text).split(/\n/)) {
    const words = para.split(/\s+/).filter(Boolean);
    let line = '';
    for (const w of words) {
      const t = line ? line + ' ' + w : w;
      if (!line || ctx.measureText(t).width <= maxW) line = t;
      else { out.push(line); line = w; }
    }
    if (line) out.push(line);
  }
  if (out.length > maxLines) { out.length = maxLines; out[maxLines - 1] = out[maxLines - 1] + '…'; }
  return out.map((l) => ellipsize(ctx, l, maxW));
}
/* text block: wraps, measures, draws with middle baseline */
function T(ctx, text, o) {
  const size = o.size, weight = o.weight || 500, lh = o.lh || 1.24;
  const fam = o.font || o.cond;
  setFont(ctx, weight, size, fam);
  const lines = wrap(ctx, o.upper ? String(text).toUpperCase() : text, Math.max(1, o.maxW), o.maxLines || 2);
  const widths = lines.map((l) => ctx.measureText(l).width);
  const w = widths.length ? Math.max(...widths) : 0;
  return {
    w, h: lines.length * size * lh,
    draw(x, y, align, boxW) {
      setFont(ctx, weight, size, fam);
      ctx.fillStyle = o.color || '#fff';
      ctx.textBaseline = 'middle';
      ctx.textAlign = 'left';
      lines.forEach((l, i) => {
        const lx = align === 'right' ? x + (boxW || w) - widths[i] : align === 'center' ? x + ((boxW || w) - widths[i]) / 2 : x;
        ctx.fillText(l, lx, y + size * lh * (i + 0.5));
      });
    }
  };
}
function spacer(h) { return { w: 0, h, draw() {} }; }
function stack(ctx, items, gap, u, shadow) {
  items = items.filter(Boolean);
  const w = items.length ? Math.max(...items.map((i) => i.w)) : 0;
  const h = items.reduce((a, i) => a + i.h, 0) + gap * Math.max(0, items.length - 1);
  return {
    w, h,
    draw(x, y, align, boxW) {
      const bw = boxW || w;
      ctx.save();
      if (shadow) { ctx.shadowColor = 'rgba(0,0,0,.6)'; ctx.shadowBlur = u * 0.9; ctx.shadowOffsetX = 0; ctx.shadowOffsetY = u * 0.18; }
      let cy = y;
      for (const it of items) {
        const a = it.align || align;
        const ix = a === 'right' ? x + bw - it.w : a === 'center' ? x + (bw - it.w) / 2 : x;
        it.draw(ix, cy, a, it.w);
        cy += it.h + gap;
      }
      ctx.restore();
    }
  };
}
function divider(ctx, w, u, color) {
  const h = Math.max(1, 0.16 * u);
  return { w, h, draw(x, y) { ctx.fillStyle = color; ctx.fillRect(x, y, w, h); } };
}
function logoSize(img, lh, maxRatio) {
  const iw = img ? img.naturalWidth || img.width : 0, ih = img ? img.naturalHeight || img.height : 0;
  if (!iw || !ih) return 0;
  return Math.min(lh * iw / ih, lh * maxRatio);
}
function drawLogo(ctx, img, x, y, w, h, plate, u) {
  if (plate) {
    const p = 0.6 * u;
    ctx.save(); ctx.shadowColor = 'transparent';
    rr(ctx, x - p, y - p, w + 2 * p, h + 2 * p, 0.9 * u); ctx.fillStyle = '#ffffff'; ctx.fill();
    ctx.restore();
  }
  ctx.drawImage(img, x, y, w, h);
}
function logoLine(ctx, d, u, lh, maxW, o) {
  const lw = logoSize(d.logo, lh, 3);
  const t = d.instansi ? T(ctx, d.instansi, { size: o.size, weight: o.weight || 700, color: o.color, maxW: maxW - (lw ? lw + 1.4 * u : 0), maxLines: 2 }) : null;
  if (!lw && !t) return null;
  const h = Math.max(lw ? lh : 0, t ? t.h : 0);
  const w = lw + (lw && t ? 1.4 * u : 0) + (t ? t.w : 0);
  return {
    w, h,
    draw(x, y) {
      let cx = x;
      if (lw) { ctx.drawImage(d.logo, cx, y + (h - lh) / 2, lw, lh); cx += lw + 1.4 * u; }
      if (t) t.draw(cx, y + (h - t.h) / 2);
    }
  };
}
/* big time + stacked side lines */
function timeRow(ctx, d, u, o) {
  setFont(ctx, o.weight, o.size, o.font);
  const tm = ctx.measureText(d.time);
  const asc = tm.actualBoundingBoxAscent || o.size * 0.7;
  const secSize = o.size * 0.42;
  let secW = 0;
  if (d.sec) { setFont(ctx, o.weight, secSize, o.font); secW = ctx.measureText(d.sec).width + 0.3 * u; }
  const subs = (o.lines || []).filter((l) => l.text).map((l) => T(ctx, l.text, { size: l.size, weight: l.weight, color: l.color, maxW: o.maxSub || 40 * u, maxLines: 1, upper: l.upper, font: l.font }));
  const subH = subs.reduce((a, s) => a + s.h, 0);
  const subW = subs.length ? Math.max(...subs.map((s) => s.w)) : 0;
  const h = Math.max(asc, subH);
  const barW = o.bar ? 0.7 * u : 0;
  const leftW = tm.width + secW;
  const w = leftW + (subs.length ? o.gap * (o.bar ? 2 : 1) + barW + subW : 0);
  return {
    w, h,
    draw(x, y) {
      setFont(ctx, o.weight, o.size, o.font);
      ctx.fillStyle = o.color; ctx.textBaseline = 'alphabetic'; ctx.textAlign = 'left';
      const by = y + (h + asc) / 2;
      ctx.fillText(d.time, x, by);
      if (d.sec) { setFont(ctx, o.weight, secSize, o.font); ctx.fillText(d.sec, x + tm.width + 0.3 * u, by); }
      if (!subs.length) return;
      let cx = x + leftW + o.gap;
      if (o.bar) { ctx.fillStyle = o.bar; ctx.fillRect(cx, y + h * 0.05, barW, h * 0.9); cx += barW + o.gap; }
      let sy = y + (h - subH) / 2;
      subs.forEach((s) => { s.draw(cx, sy); sy += s.h; });
    }
  };
}
/* label / value pairs in two columns */
function kvRows(ctx, pairs, width, labelW, u, st) {
  return pairs.filter((p) => p[1]).map(([k, v, lines]) => {
    const lt = T(ctx, k, { size: st.lsize, weight: 700, cond: true, color: st.lcolor, maxW: labelW - u, maxLines: 1, upper: true });
    const vt = T(ctx, v, { size: st.vsize, weight: st.vweight || 500, color: st.vcolor, maxW: width - labelW, maxLines: lines || 3 });
    const off = (st.vsize - st.lsize) * 1.24 / 2;
    return { w: width, h: Math.max(lt.h + off, vt.h), draw(x, y) { lt.draw(x, y + off); vt.draw(x + labelW, y); } };
  });
}

export { rr, ellipsize, wrap, T, spacer, stack, divider, logoSize, drawLogo, logoLine, timeRow, kvRows };
