/*
 * "Bagikan template" in the settings sheet, and the dialog that opens when a colleague's
 * link, code or file arrives ("Template dari rekan" → Pakai template ini).
 */
import { $, mkEl } from '../core/dom.js';
import { on } from '../core/events.js';
import { IN_CLAUDE, downloadsP } from '../core/platform.js';
import { S, persist, changed } from '../state/settings.js';
import { addCustom } from '../state/library.js';
import { buildPackage, pack, shareLink, shareCode, tplName, findPacked, readPackage, cleanLogo } from '../state/share.js';
import { TEMPLATES } from '../stamp/builtin-templates.js';
import { previewData } from '../stamp/data.js';
import { renderStamp, drawBackdrop } from '../stamp/render.js';
import { renderCanvasTpl, assetsReady } from '../stamp/design-render.js';
import { renderSpec } from '../stamp/legacy-rows.js';
import { loadLogo } from '../stamp/logo.js';
import { fontsReady } from '../stamp/fonts.js';
import { selectTpl } from './strip.js';
import { retryNow } from '../services/drive-upload.js';
import { toast } from './toast.js';

const INC = [['brand', 'Logo & nama instansi'], ['drive', 'Pengaturan kirim ke Drive'], ['note', 'Catatan'], ['petugas', 'Nama petugas']];
const MAX_LINK_TEXT = 60000;   // longer than this goes as a file (chat apps cut very long messages)

/* ---------- sending ---------- */
function fillShare(pick) {
  const sel = $('#shareTpl');
  const want = pick || sel.value || S.tpl;
  sel.textContent = '';
  for (const t of TEMPLATES) sel.append(mkEl('option', { value: t.id, text: t.name }));
  if (S.custom.length) {
    const g = mkEl('optgroup', { label: 'Template saya' });
    for (const c of S.custom) g.append(mkEl('option', { value: c.id, text: c.spec.name }));
    sel.append(g);
  }
  sel.value = [...sel.options].some((o) => o.value === want) ? want : S.tpl;
  const box = $('#shareInc'); box.textContent = '';
  for (const [k, label] of INC) {
    const b = mkEl('button', { type: 'button', class: 'tog', text: label, 'aria-pressed': String(!!S.shareInc[k]) });
    b.addEventListener('click', () => { S.shareInc[k] = !S.shareInc[k]; b.setAttribute('aria-pressed', String(S.shareInc[k])); persist(); });
    box.append(b);
  }
  $('#shareCopy').textContent = IN_CLAUDE ? 'Salin kode' : 'Salin link';
  $('#shareOut').hidden = true;
}

async function current() {
  const id = $('#shareTpl').value || S.tpl;
  const packed = await pack(await buildPackage(id, S.shareInc));
  const name = tplName(id);
  return { name, packed, link: IN_CLAUDE ? null : shareLink(packed), code: shareCode(packed) };
}

function fileText(x) {
  return [
    `Template stempel TimeMARS Karyawan: ${x.name}`,
    '',
    'Cara memakai:',
    x.link ? '1. Buka link di bawah ini di HP, lalu ketuk "Pakai template ini".' : '1. Salin kode di bawah ini.',
    '2. Atau di TimeMARS Karyawan: ketuk Desain → Impor → Pilih file, lalu pilih file ini.',
    '',
    x.link || '',
    '',
    'Kode:',
    x.code,
    ''
  ].join('\n');
}

function showText(text, msg) {
  const out = $('#shareOut');
  out.value = text; out.hidden = false; out.focus(); out.select();
  toast(msg);
}
async function copy(text, okMsg) {
  try { await navigator.clipboard.writeText(text); $('#shareOut').hidden = true; toast(okMsg); }
  catch (e) { showText(text, 'Salin teks yang sudah terpilih di bawah'); }
}

async function onCopy() {
  try {
    const x = await current();
    if (x.link && x.link.length <= MAX_LINK_TEXT) await copy(x.link, 'Link disalin. Kirim ke rekan lewat WhatsApp atau chat lain.');
    else await copy(x.code, 'Kode disalin. Rekan menempelnya di TimeMARS Karyawan: Desain → Impor.');
  } catch (e) { toast('Template tidak bisa dibagikan: ' + (e.message || e)); }
}

async function onFile(xIn) {
  try {
    const x = xIn || await current();
    const name = 'Template-TimeMARS-' + (x.name.replace(/[^\w\- ]+/g, '').trim().replace(/\s+/g, '-').slice(0, 30) || 'saya') + '.txt';
    const txt = fileText(x);
    const dl = await downloadsP;
    if (dl) {
      try { await dl.save({ filename: name, data: txt }); toast('File template disimpan: ' + name); return; }
      catch (e) { if (e && (e.code === 'declined' || e.code === 'rate_limited')) return; }
    }
    const file = new File([txt], name, { type: 'text/plain' });
    if (!IN_CLAUDE && navigator.canShare && navigator.canShare({ files: [file] })) {
      try { await navigator.share({ files: [file], title: name }); return; }
      catch (e) { if (e && e.name === 'AbortError') return; }
    }
    const a = mkEl('a', { href: URL.createObjectURL(file), download: name });
    document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 5000);
    toast('File template disimpan: ' + name);
  } catch (e) { toast('Template tidak bisa dibagikan: ' + (e.message || e)); }
}

async function onShare() {
  try {
    const x = await current();
    if (!x.link) { await copy(x.code, 'Kode disalin. Rekan menempelnya di TimeMARS Karyawan: Desain → Impor.'); return; }
    if (x.link.length > MAX_LINK_TEXT) { toast('Template ini besar, jadi dibagikan sebagai file'); await onFile(x); return; }
    const text = `Template stempel TimeMARS Karyawan "${x.name}". Buka link ini di HP lalu ketuk "Pakai template ini":\n${x.link}`;
    if (navigator.share) {
      try { await navigator.share({ title: 'Template TimeMARS Karyawan: ' + x.name, text }); return; }
      catch (e) { if (e && e.name === 'AbortError') return; }
    }
    await copy(x.link, 'Link disalin. Kirim ke rekan lewat WhatsApp atau chat lain.');
  } catch (e) { toast('Template tidak bisa dibagikan: ' + (e.message || e)); }
}

/* ---------- receiving ---------- */
let incoming = null;
export const isIncomingOpen = () => !$('#shareIn').hidden;
export function closeIncoming() { $('#shareIn').hidden = true; incoming = null; }

/* draw the colleague's template with their look, without changing anything here yet */
function drawIncoming(p, logoImg) {
  const c = $('#inPrev'), ctx = c.getContext('2d'), W = c.width, H = c.height;
  const keys = ['accent', 'pos', 'scale', 'dateFmt', 'show', 'instansi', 'title', 'note', 'petugas'];
  const keep = Object.fromEntries(keys.map((k) => [k, S[k]]));
  try {
    const { show, ...look } = p.look;
    Object.assign(S, look, p.content);
    if (show) S.show = { ...S.show, ...show };
    if (p.vals) S.fieldVals.__in = p.vals;
    const d = previewData();
    if (logoImg && S.show.brand) d.logo = logoImg;
    drawBackdrop(ctx, W, H);
    if (p.spec) (p.spec.kind === 'canvas' ? renderCanvasTpl : renderSpec)(ctx, W, H, d, p.spec, Math.min(W, H) / 100 * S.scale, '__in');
    else renderStamp(ctx, W, H, d, p.tpl, S.scale);
  } finally {
    Object.assign(S, keep);
    delete S.fieldVals.__in;
  }
}

export async function openIncoming(packed) {
  let p;
  try { p = await readPackage(packed); }
  catch (e) { toast(e.message && e.message.startsWith('Browser') ? e.message : 'Link atau kode template tidak valid. Pastikan tersalin utuh.'); return; }
  let logoImg = null;
  if (p.logo) { try { logoImg = (await cleanLogo(p.logo)).img; } catch (e) { delete p.logo; } }
  await fontsReady;
  if (p.spec) await assetsReady(p.spec);
  incoming = p;
  const parts = [];
  if (p.content.instansi !== undefined || p.logo) parts.push('logo & nama instansi' + (p.content.instansi ? ` (${p.content.instansi})` : ''));
  if (p.drive) parts.push('pengaturan kirim ke Google Drive');
  if (p.content.note !== undefined) parts.push('catatan');
  if (p.content.petugas !== undefined) parts.push('nama petugas');
  $('#inTitle').textContent = 'Template dari rekan: ' + p.name;
  $('#inInfo').textContent = 'Berisi desain, warna dan tampilan' + (parts.length ? ', ' + parts.join(', ') : '') +
    '. Isian Anda yang sama akan diganti; lokasi dan foto Anda tidak berubah.';
  $('#shareIn').hidden = false;
  drawIncoming(p, logoImg);
  $('#inUse').focus();
}

async function applyIncoming() {
  const p = incoming;
  if (!p) return;
  if (p.logo) { try { S.logo = (await cleanLogo(p.logo)).url; } catch (e) { /* keep own logo */ } }
  Object.assign(S, p.content);
  const { show, pos, ...look } = p.look;
  Object.assign(S, look);
  if (show) S.show = { ...S.show, ...show };
  if (p.drive) { S.drive = { ...p.drive }; retryNow(); }
  const id = p.spec ? addCustom(p.spec, p.vals) : p.tpl;
  selectTpl(id);
  if (pos) S.pos = pos;
  await loadLogo();
  closeIncoming();
  changed();
  toast(`Template "${p.name}" dipakai`);
}

/* a link opened in the browser or the installed app: …/#t=… */
export function openFromHash() {
  const packed = findPacked(location.hash);
  if (!packed) return;
  history.replaceState(null, '', location.pathname + location.search);
  openIncoming(packed);
}

/* text pasted or a file chosen in the studio: true when it was a shared template */
export function importShared(text) {
  const packed = findPacked(text);
  if (!packed) return false;
  openIncoming(packed);
  return true;
}

export function initShare() {
  on('sheet:fill', () => fillShare());
  on('share:pick', (id) => { fillShare(id); $('#shareGroup').scrollIntoView({ block: 'start', behavior: 'smooth' }); });
  $('#shareGo').addEventListener('click', onShare);
  $('#shareCopy').addEventListener('click', onCopy);
  $('#shareFile').addEventListener('click', () => onFile());
  $('#shareIn').querySelectorAll('[data-iclose]').forEach((b) => b.addEventListener('click', closeIncoming));
  $('#inUse').addEventListener('click', applyIncoming);
  window.addEventListener('hashchange', openFromHash);
}
