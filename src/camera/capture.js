/*
 * Taking a photo: from the live camera, the phone's camera app, or the gallery.
 * The stamp is drawn into the full-size image, then shown in the viewer.
 */
import { S } from '../state/settings.js';
import { customById } from '../state/library.js';
import { manualTime } from '../state/clock.js';
import { IN_CLAUDE } from '../core/platform.js';
import { loadImage } from '../core/images.js';
import { withTimeout } from '../core/format.js';
import { currentLoc, reverseGeocode } from '../services/location.js';
import { readExif } from '../stamp/exif.js';
import { fontsReady } from '../stamp/fonts.js';
import { stampData } from '../stamp/data.js';
import { renderStamp } from '../stamp/render.js';
import { assetsReady } from '../stamp/design-render.js';
import { el } from '../ui/elements.js';
import { toast } from '../ui/toast.js';
import { cam } from './viewfinder.js';
import { shots, updateThumb } from './shots.js';
import { openViewer } from './viewer.js';
import { uniqueName, autoSave } from './save.js';
import { emit } from '../core/events.js';
import { currentDivisi } from '../state/divisi.js';
import { enqueue, newUploadId } from '../services/drive-upload.js';

const MAX_SIDE = 4096; // keeps big photos under phone canvas limits

let busy = false;
function setBusy(b) { busy = b; el.busy.hidden = !b; el.shutter.classList.toggle('busy', b); el.shutter.disabled = b; el.galBtn.disabled = b; }
function flash() { el.flash.classList.remove('on'); void el.flash.offsetWidth; el.flash.classList.add('on'); }

/* the active design's fonts and images must be loaded before drawing at full size */
async function ready() {
  await fontsReady;
  const ct = customById(S.tpl);
  if (ct) await assetsReady(ct.spec);
}

function addShot(c, meta) {
  return new Promise((res) => {
    c.toBlob((b) => {
      if (!b) { toast('Gagal membuat gambar. Coba foto dengan resolusi lebih kecil.'); return res(null); }
      const div = currentDivisi();
      const shot = {
        blob: b, url: URL.createObjectURL(b), w: c.width, h: c.height, saved: false,
        name: uniqueName(meta.date, div ? div.name.toUpperCase() : ''), uid: newUploadId(), realAt: new Date(), divisi: div ? div.id : '', ...meta
      };
      shots.push(shot);
      c.width = 0; c.height = 0;
      updateThumb();
      res(shot);
    }, 'image/jpeg', 0.92);
  });
}

async function processFile(file, origin) {
  let exif = {};
  try { exif = readExif(await file.slice(0, 196608).arrayBuffer()); } catch (e) { exif = {}; }
  const img = await loadImage(file);
  const k = Math.min(1, MAX_SIDE / Math.max(img.naturalWidth, img.naturalHeight));
  const w = Math.round(img.naturalWidth * k), h = Math.round(img.naturalHeight * k);
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const ctx = c.getContext('2d');
  ctx.drawImage(img, 0, 0, w, h);
  URL.revokeObjectURL(img.src);

  /* time: typed in by the user, else from the photo itself when it has one */
  let date, timeSrc;
  if (manualTime()) { date = manualTime(); timeSrc = 'Waktu manual'; }
  else if (exif.date) { date = exif.date; timeSrc = origin === 'camera' ? 'Waktu pengambilan foto' : 'Waktu dari data foto (EXIF)'; }
  else if (origin === 'camera') { date = new Date(); timeSrc = 'Waktu saat foto diambil'; }
  else { date = new Date(file.lastModified || Date.now()); timeSrc = 'Waktu dari tanggal file (foto tanpa data EXIF)'; }

  /* place: a gallery photo with GPS data keeps its own position */
  let loc = currentLoc();
  let locSrc = loc.src;
  if (exif.gps && (origin === 'gallery' || loc.lat == null)) {
    loc = { ...loc, lat: exif.gps.lat, lng: exif.gps.lng };
    locSrc = 'exif';
    if (!IN_CLAUDE) { try { const a = await withTimeout(reverseGeocode(exif.gps.lat, exif.gps.lng), 6000); if (a) loc.address = a; } catch (e) { /* keep typed address */ } }
  }
  await ready();
  const sd = stampData(date, loc);
  renderStamp(ctx, w, h, sd, S.tpl);
  return addShot(c, { date, timeSrc, locSrc, address: sd.address, coords: sd.coords });
}

/* after a shot: saved straight to the phone → stay on the camera; otherwise show it to save by hand */
function afterShots(start, stayOnCamera) {
  const added = shots.slice(start);
  if (!added.length) return;
  /* every photo: a copy stays on the phone, and it is queued for Google Drive */
  for (const s of added) enqueue(s, { divisi: s.divisi, manual: s.timeSrc === 'Waktu manual', address: s.address, coords: s.coords }).catch(() => toast('Foto tidak bisa dimasukkan ke antrean kirim'));
  const saved = added.filter((s) => autoSave(s)).length;
  const msg = (added.length > 1 ? `${added.length} foto` : 'Foto') + (saved ? ' tersimpan di HP dan' : '') + ' sedang dikirim ke Drive';
  if (stayOnCamera) { toast(msg, { label: 'Lihat', fn: () => openViewer(start) }); return; }
  openViewer(start);
  toast(msg);
}

async function processFiles(files, origin) {
  if (!files.length || busy) return;
  setBusy(true);
  const start = shots.length;
  for (const f of files) {
    try { await processFile(f, origin); }
    catch (e) { toast('Foto tidak bisa dibaca' + (f.name ? ': ' + f.name : '')); }
  }
  setBusy(false);
  afterShots(start, origin === 'camera');
}

async function captureLive() {
  const v = el.video, vw = v.videoWidth, vh = v.videoHeight;
  if (!vw) return;
  setBusy(true);
  await ready();
  const date = manualTime() || new Date(), loc = currentLoc();
  flash();
  const c = document.createElement('canvas'); c.width = vw; c.height = vh;
  const ctx = c.getContext('2d');
  ctx.drawImage(v, 0, 0, vw, vh);
  const sd = stampData(date, loc);
  renderStamp(ctx, vw, vh, sd, S.tpl);
  const start = shots.length;
  await addShot(c, { date, timeSrc: manualTime() ? 'Waktu manual' : 'Waktu saat foto diambil', locSrc: loc.src, address: sd.address, coords: sd.coords });
  setBusy(false);
  afterShots(start, true);
}

export function initCapture() {
  /* no photo before the team is chosen: the folder in Drive depends on it */
  const needDivisi = () => { if (currentDivisi()) return false; emit('open:divisi', { then: 'shoot' }); return true; };
  el.shutter.addEventListener('click', () => {
    if (busy || needDivisi()) return;
    if (cam.live) captureLive();
    else { el.camInput.value = ''; el.camInput.click(); } // opens the phone's camera app
  });
  el.galBtn.addEventListener('click', () => { if (busy || needDivisi()) return; el.galInput.value = ''; el.galInput.click(); });
  el.camInput.addEventListener('change', () => processFiles([...el.camInput.files], 'camera'));
  el.galInput.addEventListener('change', () => processFiles([...el.galInput.files], 'gallery'));
  el.thumbBtn.addEventListener('click', () => openViewer(shots.length - 1));
}
