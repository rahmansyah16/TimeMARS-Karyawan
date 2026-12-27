/*
 * A shareable template "package": the template (built-in id or a saved design) plus what the
 * colleague should get with it (look, organisation & logo, title…). Never the location.
 *
 * It travels as a link   …/#t=z<base64url>
 *         or a code      CAPWAKTU3:z<base64url>
 *         or a .txt file containing both.
 * "z" = deflate-compressed JSON, "j" = plain JSON (browsers without CompressionStream).
 */
import { S, POS, DATEF, SHOW } from './settings.js';
import { customById } from './library.js';
import { clampN, sstr } from '../core/sanitize.js';
import { TEMPLATES } from '../stamp/builtin-templates.js';
import { sanitizeAny } from '../stamp/design-model.js';
import { defaultCorner } from '../stamp/legacy-rows.js';

const MAX_JSON = 3 * 1024 * 1024;   // refuse anything that unpacks bigger than this
const LIMITS = { instansi: 120, title: 160, note: 500, petugas: 80 };

/* ---------- bytes ⇄ text ---------- */
const b64url = (bytes) => {
  let bin = '';
  for (let i = 0; i < bytes.length; i += 8192) bin += String.fromCharCode.apply(null, bytes.subarray(i, i + 8192));
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
};
const fromB64url = (s) => {
  const t = s.replace(/-/g, '+').replace(/_/g, '/');
  return Uint8Array.from(atob(t + '='.repeat((4 - (t.length % 4)) % 4)), (c) => c.charCodeAt(0));
};
async function readAll(stream) {
  const reader = stream.getReader(), parts = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.length;
    if (size > MAX_JSON) { reader.cancel(); throw new Error('too big'); }
    parts.push(value);
  }
  const out = new Uint8Array(size);
  let o = 0;
  for (const p of parts) { out.set(p, o); o += p.length; }
  return out;
}

export async function pack(obj) {
  const bytes = new TextEncoder().encode(JSON.stringify(obj));
  if (typeof CompressionStream === 'function') {
    const z = await readAll(new Blob([bytes]).stream().pipeThrough(new CompressionStream('deflate')));
    return 'z' + b64url(z);
  }
  return 'j' + b64url(bytes);
}
async function unpack(s) {
  let bytes = fromB64url(s.slice(1));
  if (s[0] === 'z') {
    if (typeof DecompressionStream !== 'function') throw new Error('Browser ini terlalu lama untuk membuka template ini.');
    bytes = await readAll(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate')));
  } else if (s[0] !== 'j' || bytes.length > MAX_JSON) throw new Error('format');
  return JSON.parse(new TextDecoder().decode(bytes));
}

/* find a package in a link, a code, or the text of a shared file */
export function findPacked(text) {
  const m = String(text || '').match(/(?:CAPWAKTU3:|[#&]t=)([zj][A-Za-z0-9_-]{8,})/);
  return m ? m[1] : null;
}

/* ---------- building ---------- */
/* the logo, smaller, in whichever format is shorter (WebP where the browser can write it) */
async function shrinkLogo(src, max = 256) {
  const im = new Image();
  im.src = src;
  await im.decode();
  const k = Math.min(1, max / Math.max(im.naturalWidth, im.naturalHeight));
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(im.naturalWidth * k)); c.height = Math.max(1, Math.round(im.naturalHeight * k));
  c.getContext('2d').drawImage(im, 0, 0, c.width, c.height);
  const webp = c.toDataURL('image/webp', 0.9), png = c.toDataURL('image/png');
  return webp.startsWith('data:image/webp') && webp.length < png.length ? webp : png;
}

export const tplName = (id) => { const ct = customById(id); return ct ? ct.spec.name : (TEMPLATES.find((t) => t.id === id) || {}).name || 'Template'; };

/* inc: which content goes along { brand, drive, note, petugas } */
export async function buildPackage(tplId, inc) {
  const ct = customById(tplId);
  const p = {
    v: 3, name: tplName(tplId), tpl: ct ? null : tplId,
    look: { accent: S.accent, pos: ct && tplId !== S.tpl ? defaultCorner(ct.spec) : S.pos, scale: S.scale, dateFmt: S.dateFmt, show: { ...S.show } },
    content: {}
  };
  if (ct) { p.spec = ct.spec; if (S.fieldVals[ct.id]) p.vals = { ...S.fieldVals[ct.id] }; }
  if (inc.brand) { p.content.instansi = S.instansi; if (S.logo) p.logo = await shrinkLogo(S.logo).catch(() => undefined); }
  if (inc.drive && S.drive.url && S.drive.key) p.drive = { url: S.drive.url, key: S.drive.key };   // where photos go
  if (inc.note) p.content.note = S.note;
  if (inc.petugas) p.content.petugas = S.petugas;
  return p;
}

export const shareLink = (packed) => `${location.origin}${location.pathname}#t=${packed}`;
export const shareCode = (packed) => 'CAPWAKTU3:' + packed;

/* ---------- receiving: everything from outside is checked before use ---------- */
const LOGO_RE = /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/]+={0,2}$/;

export function sanitizePackage(raw) {
  if (!raw || typeof raw !== 'object' || raw.v !== 3) throw new Error('format');
  const builtin = typeof raw.tpl === 'string' && TEMPLATES.some((t) => t.id === raw.tpl) ? raw.tpl : null;
  const spec = builtin ? null : sanitizeAny(raw.spec);            // throws when it is not a design
  const out = { tpl: builtin, spec, look: {}, content: {} };
  out.name = (spec ? spec.name : TEMPLATES.find((t) => t.id === builtin).name);
  if (spec && raw.vals && typeof raw.vals === 'object') {
    out.vals = {};
    for (const f of spec.fields) if (typeof raw.vals[f.id] === 'string') out.vals[f.id] = sstr(raw.vals[f.id], 200);
  }
  const lk = raw.look && typeof raw.look === 'object' ? raw.look : {};
  if (typeof lk.accent === 'string' && /^#[0-9a-f]{6}$/i.test(lk.accent)) out.look.accent = lk.accent.toUpperCase();
  if (POS.some(([k]) => k === lk.pos)) out.look.pos = lk.pos;
  if (DATEF.some(([k]) => k === lk.dateFmt)) out.look.dateFmt = lk.dateFmt;
  if (lk.scale != null) out.look.scale = clampN(lk.scale, 0.7, 1.5, 1);
  if (lk.show && typeof lk.show === 'object') {
    out.look.show = {};
    for (const [k] of SHOW) if (typeof lk.show[k] === 'boolean') out.look.show[k] = lk.show[k];
  }
  const ct = raw.content && typeof raw.content === 'object' ? raw.content : {};
  for (const [k, max] of Object.entries(LIMITS)) if (typeof ct[k] === 'string') out.content[k] = sstr(ct[k], max);
  if (typeof raw.logo === 'string' && raw.logo.length < 800000 && LOGO_RE.test(raw.logo)) out.logo = raw.logo;
  const dr = raw.drive && typeof raw.drive === 'object' ? raw.drive : null;
  if (dr && typeof dr.url === 'string' && /^https:\/\/script\.google\.com\/macros\/s\/[\w-]{10,120}\/exec$/.test(dr.url) &&
      typeof dr.key === 'string' && /^[\w-]{8,64}$/.test(dr.key)) out.drive = { url: dr.url, key: dr.key };
  return out;
}

export async function readPackage(packed) {
  return sanitizePackage(await unpack(packed));
}

/* a shared logo is redrawn into a fresh PNG (at most 320 px) before it is kept */
export async function cleanLogo(src) {
  const im = new Image();
  im.src = src;
  await im.decode();
  const k = Math.min(1, 320 / Math.max(im.naturalWidth, im.naturalHeight));
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(im.naturalWidth * k)); c.height = Math.max(1, Math.round(im.naturalHeight * k));
  c.getContext('2d').drawImage(im, 0, 0, c.width, c.height);
  return { url: c.toDataURL('image/png'), img: im };
}
