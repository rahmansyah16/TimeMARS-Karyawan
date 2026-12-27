/*
 * Row-based designs (made by the earlier AI feature). Kept so saved designs keep working;
 * new designs use the free-layout model in design-model.js.
 */
import { S } from '../state/settings.js';
import { col, rgba } from '../core/color.js';
import { clampN, sstr } from '../core/sanitize.js';
import { rr, T, stack, logoSize, drawLogo, timeRow } from './canvas-kit.js';
import { ICON_NAMES, drawIcon } from './icons.js';
import { fillTpl, sanFields, fieldVars } from './placeholders.js';
import { getPlaceholderLogo } from './logo.js';

const wgt = (v, def) => Math.min(800, Math.max(500, Math.round(clampN(v, 300, 900, def) / 100) * 100));

const fnt = (v, def = 'sans') => (['sans', 'condensed', 'mono'].includes(v) ? v : def);
const ico = (v) => (ICON_NAMES.includes(v) ? v : null);
const aln = (v) => (['left', 'right', 'center'].includes(v) ? v : null);

function sanLine(l) {
  if (!l || typeof l !== 'object') return null;
  const text = sstr(l.text, 80);
  if (!text) return null;
  return { text, size: clampN(l.size, 1.4, 10, 3.6), weight: wgt(l.weight, 600), color: col(l.color, '#FFFFFF'), upper: !!l.upper, font: fnt(l.font) };
}
function sanRows(rows, depth) {
  return (Array.isArray(rows) ? rows : []).slice(0, 24).map((r) => sanRow(r, depth)).filter(Boolean);
}
function sanRow(r, depth) {
  if (!r || typeof r !== 'object') return null;
  const align = aln(r.align);
  switch (r.type) {
    case 'header':
      return { type: 'header', align, text: sstr(r.text, 120, '{title}'), bg: col(r.bg, '#FFC21A'), opacity: clampN(r.opacity, 0, 1, 1), color: col(r.color, '#111111'),
        size: clampN(r.size, 1.6, 9, 3.2), weight: wgt(r.weight, 800), upper: !!r.upper, font: fnt(r.font), logo: !!r.logo, logoPlate: r.logoPlate !== false,
        icon: ico(r.icon), padY: clampN(r.padY, 0.3, 5, 1.1) };
    case 'time':
      return { type: 'time', align, size: clampN(r.size, 4, 26, 12), weight: wgt(r.weight, 700), color: col(r.color, '#FFFFFF'), seconds: !!r.seconds,
        bar: r.bar ? col(r.bar, null) : null, gap: clampN(r.gap, 0, 8, 2.2), font: fnt(r.font), logo: ['left', 'right'].includes(r.logo) ? r.logo : null,
        side: (Array.isArray(r.side) ? r.side : []).slice(0, 3).map(sanLine).filter(Boolean) };
    case 'text': {
      const text = sstr(r.text, 160);
      if (!text) return null;
      return { type: 'text', align, text, size: clampN(r.size, 1.4, 12, 3), weight: wgt(r.weight, 500), color: col(r.color, '#FFFFFF'), upper: !!r.upper,
        lines: Math.round(clampN(r.lines, 1, 5, 2)), icon: ico(r.icon), iconColor: col(r.iconColor, null), bg: r.bg ? col(r.bg, null) : null,
        bgOpacity: clampN(r.bgOpacity, 0, 1, 1), radius: clampN(r.radius, 0, 6, 0.6), font: fnt(r.font) };
    }
    case 'kv': {
      const value = sstr(r.value, 160);
      if (!value) return null;
      return { type: 'kv', label: sstr(r.label, 40), value, labelWidth: clampN(r.labelWidth, 6, 45, 18), labelColor: col(r.labelColor, '#B8C0CC'),
        labelSize: clampN(r.labelSize, 1.4, 8, 2.5), labelWeight: wgt(r.labelWeight, 700), labelUpper: !!r.labelUpper, labelFont: fnt(r.labelFont, 'condensed'),
        size: clampN(r.size, 1.4, 10, 3), weight: wgt(r.weight, 500), color: col(r.color, '#FFFFFF'), font: fnt(r.font), lines: Math.round(clampN(r.lines, 1, 5, 3)),
        table: !!r.table, labelBg: r.labelBg ? col(r.labelBg, null) : null, line: r.line ? col(r.line, null) : null, lineOpacity: clampN(r.lineOpacity, 0, 1, 0.25),
        icon: ico(r.icon), iconColor: col(r.iconColor, null) };
    }
    case 'badge': {
      const text = sstr(r.text, 60);
      if (!text) return null;
      return { type: 'badge', align, text, bg: col(r.bg, '#FFC21A'), opacity: clampN(r.opacity, 0, 1, 1), color: col(r.color, '#111111'), size: clampN(r.size, 1.4, 8, 2.8),
        weight: wgt(r.weight, 700), upper: !!r.upper, font: fnt(r.font), radius: r.radius == null ? null : clampN(r.radius, 0, 10, 1) };
    }
    case 'logo':
      return { type: 'logo', align, height: clampN(r.height, 2, 16, 6), text: sstr(r.text, 80, '{instansi}'), size: clampN(r.size, 1.4, 8, 3), weight: wgt(r.weight, 700),
        color: col(r.color, '#FFFFFF'), font: fnt(r.font) };
    case 'divider':
      return { type: 'divider', color: col(r.color, '#FFFFFF'), opacity: clampN(r.opacity, 0, 1, 0.25), thickness: clampN(r.thickness, 0.1, 1.5, 0.2) };
    case 'spacer':
      return { type: 'spacer', size: clampN(r.size, 0, 10, 1) };
    case 'columns': {
      if (depth > 0) return null;
      const cols = (Array.isArray(r.cols) ? r.cols : []).slice(0, 3).map((c) => {
        if (!c || typeof c !== 'object') return null;
        const width = typeof c.width === 'number' ? clampN(c.width, 5, 100, 30) : (c.width === 'auto' ? 'auto' : 'fill');
        const rows = sanRows(c.rows, depth + 1);
        if (!rows.length && !c.bg) return null;
        return { width, rows, bg: c.bg ? col(c.bg, null) : null, opacity: clampN(c.opacity, 0, 1, 1), padding: clampN(c.padding, 0, 8, c.bg ? 2 : 0),
          align: aln(c.align), valign: ['top', 'center', 'bottom'].includes(c.valign) ? c.valign : 'center', gap: clampN(c.gap, 0, 4, 0.8) };
      }).filter(Boolean);
      if (!cols.length) return null;
      return { type: 'columns', align, gap: clampN(r.gap, 0, 8, 2), divider: r.divider ? col(r.divider, null) : null, dividerOpacity: clampN(r.dividerOpacity, 0, 1, 0.35),
        bleed: !!r.bleed, cols };
    }
    default: return null;
  }
}
function sanitizeSpec(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) throw new Error('not an object');
  const P = raw.panel && typeof raw.panel === 'object' ? raw.panel : null;
  const spec = {
    v: 1,
    name: sstr(raw.name, 40).trim() || 'Desain baru',
    anchor: ['bl', 'br', 'tl', 'tr', 'bc', 'tc', 'bottom', 'top'].includes(raw.anchor) ? raw.anchor : 'bl',
    width: clampN(raw.width, 20, 100, 70),
    margin: clampN(raw.margin, 0, 12, 3.5),
    align: aln(raw.align) || 'left',
    fit: raw.fit === 'content' ? 'content' : 'fixed',
    gap: clampN(raw.gap, 0, 5, 1.1),
    shadow: raw.shadow == null ? !P : !!raw.shadow,
    panel: P ? {
      bg: col(P.bg, '#0C0F14'), opacity: clampN(P.opacity, 0, 1, 0.75), radius: clampN(P.radius, 0, 10, 2), padding: clampN(P.padding, 0, 10, 3),
      shadow: P.shadow !== false,
      border: P.border && typeof P.border === 'object' && col(P.border.color, null) ? { color: col(P.border.color, null), width: clampN(P.border.width, 0.05, 2, 0.3), opacity: clampN(P.border.opacity, 0, 1, 1) } : null
    } : null,
    fields: sanFields(raw.fields),
    rows: []
  };
  spec.rows = sanRows(raw.rows, 0);
  if (!spec.rows.length) throw new Error('no rows');
  return spec;
}

function kvTableBlk(ctx, r, lab, val, u, width) {
  const px = 1.4 * u, py = 0.9 * u, lw = Math.min(r.labelWidth * u, width * 0.5);
  const lt = lab ? T(ctx, lab, { size: r.labelSize * u, weight: r.labelWeight, color: r.labelColor, maxW: lw - 2 * px, maxLines: 2, upper: r.labelUpper, font: r.labelFont }) : null;
  const vt = T(ctx, val, { size: r.size * u, weight: r.weight, color: r.color, maxW: width - lw - 2 * px, maxLines: r.lines, font: r.font });
  const h = Math.max(lt ? lt.h : 0, vt.h) + 2 * py;
  const rule = Math.max(1, 0.15 * u);
  return {
    h, minW: lw + vt.w + 2 * px,
    drawAt(x, y, w) {
      ctx.save(); ctx.shadowColor = 'transparent';
      if (r.labelBg) { ctx.fillStyle = r.labelBg; ctx.fillRect(x, y, lw, h); }
      if (r.line) { ctx.fillStyle = rgba(r.line, r.lineOpacity); ctx.fillRect(x, y, w, rule); ctx.fillRect(x + lw, y, rule, h); }
      ctx.restore();
      if (lt) lt.draw(x + px, y + (h - lt.h) / 2);
      vt.draw(x + lw + px, y + (h - vt.h) / 2);
    }
  };
}
function headerBlk(ctx, r, d, u, width, hpad) {
  const txt = fillTpl(r.text, d.vars);
  const s = r.size * u, padY = r.padY * u;
  const lh = s * 1.7, lw = r.logo ? logoSize(d.logo, lh, 3) : 0;
  const ic = r.icon ? s * 1.15 : 0, icG = r.icon ? s * 0.45 : 0;
  const logoSpace = lw ? lw + 1.8 * u : 0;
  const t = txt ? T(ctx, txt, { size: s, weight: r.weight, color: r.color, maxW: width - 2 * hpad - ic - icG - logoSpace, maxLines: 2, upper: r.upper, font: r.font }) : null;
  if (!t && !lw) return null;
  const h = Math.max(t ? t.h : 0, lw ? lh : 0, ic) + 2 * padY;
  const contentW = (t ? t.w : 0) + ic + icG;
  return {
    h, minW: contentW + logoSpace + 2 * hpad,
    drawAt(x, y, w) {
      ctx.save(); ctx.shadowColor = 'transparent'; ctx.fillStyle = rgba(r.bg, r.opacity); ctx.fillRect(x, y, w, h); ctx.restore();
      let cx = r.align === 'center' ? x + (w - contentW) / 2 : r.align === 'right' ? x + w - hpad - logoSpace - contentW : x + hpad;
      if (r.icon) { drawIcon(ctx, r.icon, cx, y + (h - ic) / 2, ic, r.color); cx += ic + icG; }
      if (t) t.draw(cx, y + (h - t.h) / 2, 'left', t.w);
      if (lw) drawLogo(ctx, d.logo, x + w - hpad - lw, y + (h - lh) / 2, lw, lh, r.logoPlate, u);
    }
  };
}
function buildItem(ctx, r, d, u, maxW, ci) {
  const V = d.vars;
  switch (r.type) {
    case 'spacer': return { w: 0, h: r.size * u, draw() {} };
    case 'divider': {
      const h = Math.max(1, r.thickness * u);
      return { w: maxW, h, draw(x, y) { ctx.save(); ctx.shadowColor = 'transparent'; ctx.fillStyle = rgba(r.color, r.opacity); ctx.fillRect(x, y, maxW, h); ctx.restore(); } };
    }
    case 'text': {
      const txt = fillTpl(r.text, V);
      if (!txt) return null;
      const s = r.size * u, ic = r.icon ? s * 1.15 : 0, icG = r.icon ? s * 0.4 : 0;
      const px = r.bg ? s * 0.5 : 0, py = r.bg ? s * 0.25 : 0;
      const t = T(ctx, txt, { size: s, weight: r.weight, color: r.color, maxW: maxW - ic - icG - 2 * px, maxLines: r.lines, upper: r.upper, font: r.font });
      const w = t.w + ic + icG + 2 * px, h = Math.max(t.h, ic) + 2 * py;
      return {
        w, h, align: r.align,
        draw(x, y, align) {
          if (r.bg) { ctx.save(); ctx.shadowColor = 'transparent'; rr(ctx, x, y, w, h, r.radius * u); ctx.fillStyle = rgba(r.bg, r.bgOpacity); ctx.fill(); ctx.restore(); }
          if (r.icon) drawIcon(ctx, r.icon, x + px, y + py + (Math.min(s * 1.24, t.h) - ic) / 2, ic, r.iconColor || r.color);
          t.draw(x + px + ic + icG, y + py + (h - 2 * py - t.h) / 2, r.icon ? 'left' : align, t.w);
        }
      };
    }
    case 'badge': {
      const txt = fillTpl(r.text, V);
      if (!txt) return null;
      const s = r.size * u;
      const t = T(ctx, txt, { size: s, weight: r.weight, color: r.color, maxW: maxW - 1.4 * s, maxLines: 1, upper: r.upper, font: r.font });
      const ph = t.h + s * 0.5, pw = t.w + s * 1.4;
      return {
        w: pw, h: ph, align: r.align,
        draw(x, y) {
          ctx.save(); ctx.shadowColor = 'transparent'; rr(ctx, x, y, pw, ph, r.radius == null ? ph / 2 : r.radius * u); ctx.fillStyle = rgba(r.bg, r.opacity); ctx.fill(); ctx.restore();
          t.draw(x + s * 0.7, y + s * 0.25);
        }
      };
    }
    case 'logo': {
      const lh = r.height * u, lw = logoSize(d.logo, lh, 3);
      const txt = fillTpl(r.text, V);
      const t = txt ? T(ctx, txt, { size: r.size * u, weight: r.weight, color: r.color, maxW: maxW - (lw ? lw + 1.4 * u : 0), maxLines: 2, font: r.font }) : null;
      if (!lw && !t) return null;
      const h = Math.max(lw ? lh : 0, t ? t.h : 0), w = lw + (lw && t ? 1.4 * u : 0) + (t ? t.w : 0);
      return { w, h, align: r.align, draw(x, y) { let cx = x; if (lw) { ctx.drawImage(d.logo, cx, y + (h - lh) / 2, lw, lh); cx += lw + 1.4 * u; } if (t) t.draw(cx, y + (h - t.h) / 2); } };
    }
    case 'time': {
      const lines = r.side.map((l) => ({ text: fillTpl(l.text, V), size: l.size * u, weight: l.weight, color: l.color, upper: l.upper, font: l.font })).filter((l) => l.text);
      const td = { time: d.time, sec: r.seconds || d.sec ? d.secRaw : '' };
      const lh = r.size * u * 0.8, lw = r.logo ? logoSize(d.logo, lh, 3) : 0;
      const tr = timeRow(ctx, td, u, { size: r.size * u, weight: r.weight, color: r.color, gap: r.gap * u, bar: r.bar, lines, font: r.font,
        maxSub: Math.max(10 * u, maxW - r.size * u * 2.6 - (lw ? lw + 2 * u : 0)) });
      if (!lw) return { w: tr.w, h: tr.h, align: r.align, draw: tr.draw };
      const h = Math.max(tr.h, lh);
      return {
        w: maxW, h,
        draw(x, y) {
          if (r.logo === 'left') { ctx.drawImage(d.logo, x, y + (h - lh) / 2, lw, lh); tr.draw(x + lw + 2 * u, y + (h - tr.h) / 2); }
          else { tr.draw(x, y + (h - tr.h) / 2); ctx.drawImage(d.logo, x + maxW - lw, y + (h - lh) / 2, lw, lh); }
        }
      };
    }
    case 'kv': {
      const val = fillTpl(r.value, V);
      if (!val) return null;
      const lab = fillTpl(r.label, V);
      if (r.table) {
        const width = ci.inColumn || !ci.panelW ? maxW : ci.panelW;
        const blk = kvTableBlk(ctx, r, lab, val, u, width);
        if (ci.inColumn || !ci.panelW) return { w: maxW, h: blk.h, draw(x, y) { blk.drawAt(x, y, maxW); } };
        return { bleed: true, h: blk.h, minW: blk.minW, drawAt: blk.drawAt };
      }
      const ls = r.labelSize * u, vs = r.size * u;
      const lw = Math.min(r.labelWidth * u, maxW * 0.55);
      const ic = r.icon ? ls * 1.25 : 0, icG = r.icon ? ls * 0.45 : 0;
      const lt = lab ? T(ctx, lab, { size: ls, weight: r.labelWeight, color: r.labelColor, maxW: lw - u - ic - icG, maxLines: 2, upper: r.labelUpper, font: r.labelFont }) : null;
      const vt = T(ctx, val, { size: vs, weight: r.weight, color: r.color, maxW: maxW - lw, maxLines: r.lines, font: r.font });
      const off = Math.max(0, (vs - ls) * 1.24 / 2);
      const h = Math.max((lt ? lt.h : ic) + off, vt.h);
      return {
        w: lw + vt.w, h,
        draw(x, y) {
          if (r.icon) drawIcon(ctx, r.icon, x, y + off + (ls * 1.24 - ic) / 2, ic, r.iconColor || r.labelColor);
          if (lt) lt.draw(x + ic + icG, y + off);
          vt.draw(x + lw, y);
        }
      };
    }
    case 'header': {
      const width = ci.inColumn || !ci.panelW ? maxW : ci.panelW;
      const blk = headerBlk(ctx, r, d, u, width, ci.inColumn || !ci.panelW ? 1.2 * u : Math.max(ci.pad, 1.6 * u));
      if (!blk) return null;
      if (ci.inColumn || !ci.panelW) return { w: maxW, h: blk.h, draw(x, y) { blk.drawAt(x, y, maxW); } };
      return { bleed: true, h: blk.h, minW: blk.minW, drawAt: blk.drawAt };
    }
    case 'columns': {
      if (ci.inColumn) return null;
      const bleed = r.bleed && !!ci.panelW;
      const total = bleed ? ci.panelW : maxW;
      const g = r.gap * u, dv = r.divider ? Math.max(1, 0.2 * u) : 0, n = r.cols.length;
      const between = (n - 1) * (r.divider ? 2 * g + dv : g);
      const avail = Math.max(10 * u, total - between);
      const cci = { inColumn: true };
      const colStack = (c, mw) => stack(ctx, c.rows.map((x) => buildItem(ctx, x, d, u, Math.max(5 * u, mw), cci)).filter(Boolean), c.gap * u, u, false);
      const ws = r.cols.map((c) => (typeof c.width === 'number' ? Math.min(c.width * u, avail) : 0));
      r.cols.forEach((c, i) => { if (c.width === 'auto') ws[i] = colStack(c, avail * 0.65 - 2 * c.padding * u).w + 2 * c.padding * u; });
      const fills = r.cols.map((c, i) => (c.width === 'fill' ? i : -1)).filter((i) => i >= 0);
      if (fills.length) { const rest = Math.max(8 * u, (avail - ws.reduce((a, b) => a + b, 0)) / fills.length); fills.forEach((i) => { ws[i] = rest; }); }
      const stacks = r.cols.map((c, i) => colStack(c, ws[i] - 2 * c.padding * u));
      const h = Math.max(...stacks.map((st, i) => st.h + 2 * r.cols[i].padding * u));
      const w = ws.reduce((a, b) => a + b, 0) + between;
      const drawAt = (x, y) => {
        let cx = x;
        r.cols.forEach((c, i) => {
          const p = c.padding * u, st = stacks[i];
          if (c.bg) { ctx.save(); ctx.shadowColor = 'transparent'; ctx.fillStyle = rgba(c.bg, c.opacity); ctx.fillRect(cx, y, ws[i], h); ctx.restore(); }
          const oy = c.valign === 'top' ? p : c.valign === 'bottom' ? h - p - st.h : (h - st.h) / 2;
          st.draw(cx + p, y + oy, c.align || 'left', ws[i] - 2 * p);
          cx += ws[i];
          if (i < n - 1) {
            if (r.divider) { cx += g; ctx.save(); ctx.shadowColor = 'transparent'; ctx.fillStyle = rgba(r.divider, r.dividerOpacity); ctx.fillRect(cx, y, dv, h); ctx.restore(); cx += dv + g; }
            else cx += g;
          }
        });
      };
      if (bleed) return { bleed: true, h, minW: w, drawAt: (x, y) => drawAt(x, y) };
      return { w, h, align: r.align, draw: (x, y) => drawAt(x, y) };
    }
    default: return null;
  }
}
function layoutSpec(ctx, W, H, d, spec, u) {
  const full = spec.anchor === 'top' || spec.anchor === 'bottom';
  const P = spec.panel;
  const pad = P ? P.padding * u : 0;
  const m = spec.margin * u;
  const maxBW = full ? W : Math.max(20 * u, Math.min(spec.width * u, W - 2 * m));
  const innerW = Math.max(10 * u, maxBW - 2 * pad);
  const ci = { panelW: maxBW, pad, inColumn: false };
  const segs = [];
  let cur = [];
  for (const r of spec.rows) {
    const it = buildItem(ctx, r, d, u, innerW, ci);
    if (!it) continue;
    if (it.bleed) { if (cur.length) { segs.push({ items: cur }); cur = []; } segs.push({ bleed: it }); }
    else cur.push(it);
  }
  if (cur.length) segs.push({ items: cur });
  segs.forEach((s) => { if (s.items) s.st = stack(ctx, s.items, spec.gap * u, u, spec.shadow); });
  const fixedW = full || (P && spec.fit !== 'content');
  const natW = Math.max(0, ...segs.map((s) => (s.st ? s.st.w + 2 * pad : s.bleed.minW || 0)));
  const bw = fixedW ? maxBW : Math.min(maxBW, natW);
  const h = segs.reduce((a, s) => a + (s.st ? s.st.h + 2 * pad : s.bleed.h), 0);
  return {
    w: bw, h, full,
    draw(x, y, align) {
      const rad = P ? Math.min(P.radius * u, h / 2) : 0;
      if (P) {
        ctx.save();
        if (P.shadow) { ctx.shadowColor = 'rgba(0,0,0,.3)'; ctx.shadowBlur = 2.2 * u; ctx.shadowOffsetY = 0.4 * u; }
        rr(ctx, x, y, bw, h, rad); ctx.fillStyle = rgba(P.bg, P.opacity); ctx.fill();
        ctx.restore();
      }
      ctx.save();
      if (P) { rr(ctx, x, y, bw, h, rad); ctx.clip(); }
      let cy = y;
      for (const s of segs) {
        if (s.bleed) { s.bleed.drawAt(x, cy, bw); cy += s.bleed.h; }
        else { cy += pad; s.st.draw(x + pad, cy, align, bw - 2 * pad); cy += s.st.h + pad; }
      }
      ctx.restore();
      if (P && P.border) {
        ctx.save(); rr(ctx, x, y, bw, h, rad); ctx.lineWidth = Math.max(1, P.border.width * u); ctx.strokeStyle = rgba(P.border.color, P.border.opacity); ctx.stroke(); ctx.restore();
      }
    }
  };
}
function defaultCorner(spec) {
  if (['bl', 'br', 'tl', 'tr'].includes(spec.anchor)) return spec.anchor;
  return spec.anchor === 'top' || spec.anchor === 'tc' || spec.anchor === 'band-t' ? 'tl' : 'bl';
}
function renderSpec(ctx, W, H, d, spec, u, id) {
  const logo = d.logo || (d.preview && S.show.brand ? getPlaceholderLogo() : null);
  const dd = { ...d, logo, vars: { ...d.vars, ...fieldVars(spec, id, d.preview) } };
  ctx.save();
  ctx.textAlign = 'left';
  const blk = layoutSpec(ctx, W, H, dd, spec, u);
  const top = d.pos[0] === 't';
  const center = spec.anchor === 'bc' || spec.anchor === 'tc';
  const right = !center && d.pos[1] === 'r';
  const m = spec.margin * u;
  let x = 0, y;
  if (blk.full) y = top ? 0 : H - blk.h;
  else { x = center ? (W - blk.w) / 2 : right ? W - m - blk.w : m; y = top ? m : H - m - blk.h; }
  /* text that sits straight on the photo follows the side it was moved to */
  const align = !spec.panel && spec.align !== 'center' && !blk.full && !center ? (right ? 'right' : 'left') : spec.align;
  blk.draw(x, y, align);
  ctx.restore();
}

export { sanitizeSpec, renderSpec, defaultCorner };
