/*
 * "Isi stempel" sheet: activity, organisation & logo, location & saved places,
 * look of the stamp, the active design's extra fields, and saved designs.
 */
import { $, mkEl, TRASH_SVG } from '../core/dom.js';
import { emit, on } from '../core/events.js';
import { num } from '../core/format.js';
import { IN_CLAUDE } from '../core/platform.js';
import { DAYS, MON_S, p2 } from '../core/format.js';
import { loadImage } from '../core/images.js';
import { S, persist, changed, ACCENTS, POS, DATEF, SHOW } from '../state/settings.js';
import { manualTime, toLocalValue } from '../state/clock.js';
import { customById, removeCustom } from '../state/library.js';
import { gps, gpsBlocked, effMode, currentLoc, maybeGeocode } from '../services/location.js';
import { loadLogo } from '../stamp/logo.js';
import { el } from './elements.js';
import { toast } from './toast.js';

export const isSheetOpen = () => !el.sheet.hidden;

/* section: 'loc' | 'time' | 'share' to jump straight to that part (true = 'loc') */
const SECTIONS = { loc: '#locGroup', time: '#timeGroup', share: '#shareGroup', drive: '#driveGroup' };
export function openSheet(section) {
  fillSettings();
  el.sheet.hidden = false;
  const target = SECTIONS[section === true ? 'loc' : section];
  if (target) $(target).scrollIntoView({ block: 'start' });
  else el.sheet.querySelector('.sheet-body').scrollTop = 0;
  $('#setDone').focus();
}
export function closeSheet() {
  el.sheet.hidden = true;
  if (!el.tip.hidden && S.divisi) hideTip();   // the tip has done its job
}

function segButtons(box, items, current, onPick) {
  box.textContent = '';
  for (const [val, label] of items) {
    const b = mkEl('button', { type: 'button', text: label, 'aria-pressed': String(val === current) });
    b.addEventListener('click', () => { box.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', 'false')); b.setAttribute('aria-pressed', 'true'); onPick(val); });
    box.append(b);
  }
}

function fillSettings() {
  el.f.petugas.value = S.petugas; el.f.note.value = S.note; el.f.instansi.value = S.instansi;
  el.f.scale.value = Math.round(S.scale * 100); $('#scaleVal').textContent = Math.round(S.scale * 100) + '%';
  renderLogoPrev();
  const sw = $('#swatches'); sw.textContent = '';
  for (const [hex, name] of ACCENTS) {
    const b = mkEl('button', { type: 'button', class: 'swatch', 'aria-label': 'Warna ' + name, 'aria-pressed': String(S.accent.toUpperCase() === hex) });
    b.style.background = hex;
    b.addEventListener('click', () => { S.accent = hex; sw.querySelectorAll('.swatch').forEach((x) => x.setAttribute('aria-pressed', String(x === b))); changed(); });
    sw.append(b);
  }
  segButtons($('#posSeg'), POS, S.pos, (v) => { S.pos = v; changed(); });
  segButtons($('#dateSeg'), DATEF, S.dateFmt, (v) => { S.dateFmt = v; changed(); });
  const tg = $('#toggles'); tg.textContent = '';
  for (const [key, label] of SHOW) {
    const b = mkEl('button', { type: 'button', class: 'tog', text: label, 'aria-pressed': String(!!S.show[key]) });
    b.addEventListener('click', () => { S.show[key] = !S.show[key]; b.setAttribute('aria-pressed', String(S.show[key])); changed(); });
    tg.append(b);
  }
  fillTime();
  fillSave();
  emit('sheet:fill');
  fillLocFields();
  renderPlaces();
  renderTplFields();
  renderMyTpls();
}

/* ---------- time: phone clock or typed in ---------- */
function fillTime() {
  const manual = S.timeMode === 'manual';
  $('#timeSeg').querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.mode === S.timeMode)));
  $('#timeFields').hidden = $('#timeNow').hidden = !manual;
  const [dv, tv] = (S.manualAt || '').split('T');
  if (document.activeElement !== el.f.date) el.f.date.value = dv || '';
  if (document.activeElement !== el.f.time) el.f.time.value = tv || '';
  const note = $('#timeNote');
  note.className = 'note' + (manual ? ' warn' : '');
  note.textContent = !manual ? 'Stempel memakai jam dan tanggal HP saat foto diambil.'
    : manualTime() ? 'Semua foto memakai tanggal dan jam ini (juga foto dari galeri) sampai Anda kembali ke Otomatis.'
      : 'Isi tanggal dan jam. Selama belum lengkap, stempel memakai jam HP.';
}
function setManualFromInputs() {
  const dv = el.f.date.value, tv = (el.f.time.value || '').slice(0, 5);
  S.manualAt = dv && tv ? dv + 'T' + tv : '';
  changed(); fillTime();
}

/* badge on the viewfinder so a typed-in time is never forgotten */
export function updateTimeBadge() {
  const b = $('#timeBadge');
  b.hidden = S.timeMode !== 'manual';
  if (b.hidden) return;
  const t = manualTime();
  b.classList.toggle('warn', !t);
  $('#timeBadgeText').textContent = t
    ? `Manual · ${DAYS[t.getDay()].slice(0, 3)} ${t.getDate()} ${MON_S[t.getMonth()]} ${t.getFullYear()} ${p2(t.getHours())}:${p2(t.getMinutes())}`
    : 'Waktu manual belum diisi';
}

/* ---------- saving each photo straight to the phone ---------- */
function fillSave() {
  $('#saveNote').textContent = IN_CLAUDE
    ? 'Di dalam Claude setiap foto disimpan lewat dialog Claude.'
    : 'Selain dikirim ke Google Drive, setiap foto juga tersimpan di HP: folder Download, tampil di Galeri / Google Foto (album "Download").';
}

/* ---------- location ---------- */
function fillLocFields() {
  const mode = effMode();
  $('#modeSeg').querySelectorAll('button').forEach((b) => {
    b.setAttribute('aria-pressed', String(b.dataset.mode === mode));
    if (b.dataset.mode === 'auto') b.disabled = gpsBlocked();
  });
  const auto = mode === 'auto';
  if (document.activeElement !== el.f.address) el.f.address.value = S.address;
  if (auto) {
    el.f.lat.value = gps.status === 'ok' ? gps.lat.toFixed(6) : '';
    el.f.lng.value = gps.status === 'ok' ? gps.lng.toFixed(6) : '';
    el.f.lat.placeholder = el.f.lng.placeholder = 'Menunggu GPS…';
  } else {
    if (document.activeElement !== el.f.lat) el.f.lat.value = S.lat;
    if (document.activeElement !== el.f.lng) el.f.lng.value = S.lng;
    el.f.lat.placeholder = '-6.200000'; el.f.lng.placeholder = '106.816666';
  }
  el.f.lat.disabled = el.f.lng.disabled = auto;
  validateCoords();
  $('#coordHint').hidden = auto;
  $('#geoBtn').hidden = !(auto && gps.status === 'ok' && !IN_CLAUDE);
  const note = $('#gpsNote');
  note.className = 'note';
  if (gps.status === 'blocked') { note.classList.add('warn'); note.textContent = 'GPS dan kamera langsung tidak bisa diakses dari dalam Claude. Tulis alamat (dan koordinat bila perlu), lalu simpan sebagai tempat agar tinggal pilih lain kali.'; }
  else if (gps.status === 'denied') { note.classList.add('warn'); note.textContent = 'Izin lokasi ditolak. Aktifkan izin lokasi untuk situs ini di browser, atau isi alamat secara manual.'; }
  else if (gps.status === 'unavailable') { note.classList.add('warn'); note.textContent = 'GPS tidak tersedia di perangkat atau browser ini. Isi alamat secara manual.'; }
  else if (!auto) note.textContent = 'Lokasi manual dipakai untuk semua foto sampai Anda menggantinya.';
  else if (gps.status === 'ok') {
    note.classList.add('ok');
    note.textContent = `GPS aktif, akurasi ±${Math.max(1, Math.round(gps.acc || 0))} m.` + (S.addrDirty ? ' Alamat memakai tulisan Anda.'
      : !currentLoc().address && S.address ? ' Alamat belum bisa diperbarui (tidak ada internet), stempel memakai koordinat saja.'
        : gps.geoFail ? ' Alamat otomatis tidak tersedia, tulis alamat di bawah.' : ' Alamat diisi otomatis.');
  }
  else note.textContent = gps.status === 'timeout' ? 'Sinyal GPS lemah. Coba di tempat terbuka.' : 'Menunggu sinyal GPS…';
}
function validateCoords() {
  const bad = (v, lim) => v.trim() !== '' && (num(v) == null || Math.abs(num(v)) > lim);
  el.f.lat.setAttribute('aria-invalid', String(!el.f.lat.disabled && bad(el.f.lat.value, 90)));
  el.f.lng.setAttribute('aria-invalid', String(!el.f.lng.disabled && bad(el.f.lng.value, 180)));
}

/* ---------- saved places ---------- */
function renderPlaces() {
  const box = $('#places');
  box.textContent = '';
  if (!S.places.length) { box.append(mkEl('p', { class: 'note', text: 'Belum ada tempat tersimpan. Tempat yang disimpan bisa dipilih dengan sekali ketuk.' })); return; }
  for (const pl of S.places) {
    box.append(mkEl('div', { class: 'place' + (S.activePlace === pl.id && effMode() === 'manual' ? ' on' : '') },
      mkEl('button', { type: 'button', class: 'p-main', onclick: () => usePlace(pl) },
        mkEl('span', { class: 'p-name', text: pl.name }),
        mkEl('span', { class: 'p-addr', text: pl.address || (pl.lat != null ? `${pl.lat}, ${pl.lng}` : '—') })),
      mkEl('button', { type: 'button', class: 'icon-btn sm', 'aria-label': 'Hapus tempat ' + pl.name, html: TRASH_SVG, onclick: () => removePlace(pl) })));
  }
}
function usePlace(pl) {
  S.locMode = 'manual'; S.address = pl.address || ''; S.lat = pl.lat != null ? String(pl.lat) : ''; S.lng = pl.lng != null ? String(pl.lng) : '';
  S.activePlace = pl.id; S.addrAt = null;
  el.f.address.value = S.address;
  changed(); fillLocFields(); renderPlaces();
  toast('Memakai lokasi: ' + pl.name);
}
function removePlace(pl) {
  const i = S.places.indexOf(pl);
  if (i < 0) return;
  S.places.splice(i, 1);
  if (S.activePlace === pl.id) S.activePlace = null;
  changed(); renderPlaces();
  toast('Tempat dihapus', { label: 'Urungkan', fn: () => { S.places.splice(i, 0, pl); changed(); renderPlaces(); } });
}
function savePlace() {
  const loc = currentLoc();
  if (!String(loc.address || '').trim() && loc.lat == null) { toast('Isi alamat atau koordinat dulu'); return; }
  const name = el.f.placeName.value.trim() || 'Tempat ' + (S.places.length + 1);
  S.places.unshift({ id: Date.now().toString(36), name, address: String(loc.address || '').trim(), lat: loc.lat != null ? +loc.lat.toFixed(6) : null, lng: loc.lng != null ? +loc.lng.toFixed(6) : null });
  if (effMode() === 'manual') S.activePlace = S.places[0].id;
  el.f.placeName.value = '';
  changed(); renderPlaces();
  toast('Tempat disimpan: ' + name);
}

/* ---------- logo ---------- */
function renderLogoPrev() {
  const box = $('#logoPrev');
  box.textContent = '';
  if (S.logo) box.append(mkEl('img', { src: S.logo, alt: 'Logo instansi' }));
  else box.textContent = 'Logo';
  $('#logoDel').hidden = !S.logo;
  $('#logoBtn').textContent = S.logo ? 'Ganti logo' : 'Unggah logo';
}
async function setLogoFromFile(f) {
  try {
    const im = await loadImage(f);
    const k = Math.min(1, 320 / Math.max(im.naturalWidth, im.naturalHeight));
    const c = mkEl('canvas', { width: Math.max(1, Math.round(im.naturalWidth * k)), height: Math.max(1, Math.round(im.naturalHeight * k)) });
    c.getContext('2d').drawImage(im, 0, 0, c.width, c.height);
    URL.revokeObjectURL(im.src);
    S.logo = c.toDataURL('image/png');
    await loadLogo(); renderLogoPrev(); changed();
    toast('Logo dipasang');
  } catch (e) { toast('Logo tidak bisa dibaca. Coba file PNG atau JPG.'); }
}

/* ---------- the active design's extra fields ---------- */
function renderTplFields() {
  const ct = customById(S.tpl), g = $('#tplFieldsGroup');
  if (!ct || !ct.spec.fields.length) { g.hidden = true; return; }
  g.hidden = false;
  $('#tplFieldsTitle').textContent = 'Isian desain: ' + ct.spec.name;
  const box = $('#tplFields'); box.textContent = '';
  const vals = S.fieldVals[ct.id] || (S.fieldVals[ct.id] = {});
  for (const f of ct.spec.fields) {
    const inp = mkEl('input', { type: 'text', id: 'tf_' + f.id, autocomplete: 'off', placeholder: f.example ? 'mis. ' + f.example : '', value: vals[f.id] || '' });
    inp.addEventListener('input', () => { vals[f.id] = inp.value; changed(); });
    box.append(mkEl('label', { class: 'field' }, f.label, inp));
  }
}

/* ---------- saved designs ---------- */
function renderMyTpls() {
  const box = $('#myTpls'); box.textContent = '';
  if (!S.custom.length) { box.append(mkEl('p', { class: 'note', text: 'Belum ada. Ketuk "Desain" di ujung daftar template untuk membuat desain sendiri.' })); return; }
  for (const ct of S.custom) {
    box.append(mkEl('div', { class: 'mytpl' + (S.tpl === ct.id ? ' on' : '') },
      mkEl('span', { class: 'n', text: ct.spec.name }),
      mkEl('div', { class: 'mytpl-act' },
        ct.spec.kind === 'canvas' && mkEl('button', { type: 'button', class: 'btn sm', text: 'Edit', onclick: () => { closeSheet(); emit('open:editor', { spec: ct.spec, id: ct.id }); } }),
        mkEl('button', { type: 'button', class: 'btn sm', text: 'Bagikan', onclick: () => emit('share:pick', ct.id) }),
        mkEl('button', { type: 'button', class: 'icon-btn sm', 'aria-label': 'Hapus desain ' + ct.spec.name, html: TRASH_SVG, onclick: () => deleteDesign(ct) }))));
  }
}
function deleteDesign(ct) {
  const undo = removeCustom(ct);
  emit('change'); renderMyTpls(); renderTplFields();
  toast('Desain dihapus', { label: 'Urungkan', fn: () => { undo(); emit('change'); if (isSheetOpen()) { renderMyTpls(); renderTplFields(); } } });
}

/* ---------- first-run tip on the viewfinder ---------- */
function hideTip() { el.tip.hidden = true; S.tipSeen = true; persist(); }

export function initSettingsSheet() {
  el.sheet.querySelectorAll('[data-close]').forEach((b) => b.addEventListener('click', closeSheet));
  $('#openSet').addEventListener('click', () => openSheet(false));
  el.locChip.addEventListener('click', () => openSheet(true));
  $('#toStudio').addEventListener('click', () => { closeSheet(); emit('open:studio'); });
  $('#toShare').addEventListener('click', () => $('#shareGroup').scrollIntoView({ block: 'start', behavior: 'smooth' }));

  $('#timeSeg').querySelectorAll('button').forEach((b) => b.addEventListener('click', () => {
    S.timeMode = b.dataset.mode;
    if (S.timeMode === 'manual' && !manualTime()) S.manualAt = toLocalValue(new Date());
    changed(); fillTime();
  }));
  el.f.date.addEventListener('change', setManualFromInputs);
  el.f.time.addEventListener('change', setManualFromInputs);
  el.f.date.addEventListener('input', setManualFromInputs);
  el.f.time.addEventListener('input', setManualFromInputs);
  $('#timeNow').addEventListener('click', () => { S.manualAt = toLocalValue(new Date()); changed(); fillTime(); });
  $('#timeBadge').addEventListener('click', () => openSheet('time'));

  const bindText = (input, key) => input.addEventListener('input', () => { S[key] = input.value; changed(); });
  bindText(el.f.petugas, 'petugas'); bindText(el.f.note, 'note'); bindText(el.f.instansi, 'instansi');
  el.f.scale.addEventListener('input', () => { S.scale = el.f.scale.value / 100; $('#scaleVal').textContent = el.f.scale.value + '%'; changed(); });

  $('#modeSeg').querySelectorAll('button').forEach((b) => b.addEventListener('click', () => {
    if (b.dataset.mode === 'auto' && gpsBlocked()) return;
    S.locMode = b.dataset.mode;
    if (S.locMode === 'auto') { S.activePlace = null; maybeGeocode(false); }
    changed(); fillLocFields(); renderPlaces();
  }));
  el.f.address.addEventListener('input', () => {
    S.address = el.f.address.value;
    if (effMode() === 'auto') S.addrDirty = true; else S.addrAt = null;
    S.activePlace = null;
    changed(); renderPlaces();
  });
  /* pasting "-6.17, 106.82" from Google Maps into Latitude fills both fields */
  el.f.lat.addEventListener('input', () => {
    const m = el.f.lat.value.match(/^\s*(-?\d{1,2}(?:\.\d+)?)\s*[,;\s]\s*(-?\d{1,3}(?:\.\d+)?)\s*$/);
    if (m) { el.f.lat.value = m[1]; el.f.lng.value = m[2]; S.lng = m[2]; }
    S.lat = el.f.lat.value; S.activePlace = null; validateCoords(); changed(); renderPlaces();
  });
  el.f.lng.addEventListener('input', () => { S.lng = el.f.lng.value; S.activePlace = null; validateCoords(); changed(); renderPlaces(); });
  $('#geoBtn').addEventListener('click', () => { S.addrDirty = false; gps.geoFail = false; maybeGeocode(true); fillLocFields(); });
  $('#savePlace').addEventListener('click', savePlace);

  $('#logoBtn').addEventListener('click', () => { el.logoInput.value = ''; el.logoInput.click(); });
  $('#logoDel').addEventListener('click', async () => { S.logo = null; await loadLogo(); renderLogoPrev(); changed(); });
  el.logoInput.addEventListener('change', () => { const f = el.logoInput.files[0]; if (f) setLogoFromFile(f); });

  el.tip.hidden = !!S.tipSeen || !!S.divisi;
  $('#tipX').addEventListener('click', hideTip);
  $('#tipGo').addEventListener('click', () => { hideTip(); openSheet(false); });

  on('location', () => { if (isSheetOpen()) fillLocFields(); });
  on('open:settings', (p) => openSheet(p && (p.section || (p.focusLoc && 'loc'))));
}
