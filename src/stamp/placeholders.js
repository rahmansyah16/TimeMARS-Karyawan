/* {placeholders} in stamp text, and the extra fields a design can ask for (Cuaca, No. SPK, …). */
import { S } from '../state/settings.js';
import { sstr } from '../core/sanitize.js';

export const RESERVED_VARS = new Set(['time', 'tz', 'date', 'dateLong', 'dateShort', 'dateNum', 'day', 'year', 'title', 'address', 'coords', 'lat', 'lng', 'petugas', 'note', 'instansi']);

/*
 * Fill "{key}" and "{key|fallback}". A text whose placeholders are all empty becomes '',
 * so its row disappears; separators next to an empty value go with it ("{day}, {date}" → "29/10/2026").
 */
export function fillTpl(str, vars) {
  const parts = String(str || '').split(/(\{[A-Za-z_][A-Za-z0-9_]*(?:\|[^{}]*)?\})/);
  let hasVar = false, anyVal = false;
  const seg = parts.map((p) => {
    const m = p.match(/^\{([A-Za-z_][A-Za-z0-9_]*)(?:\|([^{}]*))?\}$/);
    if (!m) return { lit: true, t: p };
    hasVar = true;
    const v = String(vars[m[1]] || '').trim() || (m[2] || '').trim();
    if (v) anyVal = true;
    return { lit: false, t: v };
  });
  if (hasVar && !anyVal) return '';
  const SEP_END = /\s*[,·•|/–—-]\s*$/, SEP_START = /^\s*[,·•|/–—-]\s*/;
  for (let i = 0; i < seg.length; i++) {
    if (seg[i].lit || seg[i].t) continue;
    const prev = seg[i - 1], next = seg[i + 1];
    const valueBefore = seg.slice(0, i - 1).some((x) => !x.lit && x.t);
    if (prev && prev.lit && valueBefore && SEP_END.test(prev.t)) prev.t = prev.t.replace(SEP_END, '');
    else if (next && next.lit && SEP_START.test(next.t)) next.t = next.t.replace(SEP_START, ' ');
  }
  return seg.map((x) => x.t).join('').replace(/\s{2,}/g, ' ').trim();
}

/* extra input fields declared by a design: [{ id, label, example }] */
export function sanFields(f) {
  const out = [];
  for (const x of Array.isArray(f) ? f : []) {
    if (!x || typeof x !== 'object') continue;
    let id = String(x.id || '').toLowerCase().replace(/[^a-z0-9_]/g, '').slice(0, 16);
    if (!/^[a-z]/.test(id)) id = 'f' + id;
    if (RESERVED_VARS.has(id) || out.some((o) => o.id === id) || id.length < 2) continue;
    out.push({ id, label: sstr(x.label, 24) || id, example: sstr(x.example, 40) });
    if (out.length >= 6) break;
  }
  return out;
}

/* values the user typed for a design's extra fields (examples when previewing) */
export function fieldVars(spec, id, preview) {
  const out = {};
  const vals = (S.fieldVals && S.fieldVals[id]) || {};
  for (const f of spec.fields || []) out[f.id] = String(vals[f.id] || '').trim() || (preview ? f.example || f.label : '');
  return out;
}
