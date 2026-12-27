/* Full-screen viewer for the stamped photos: browse, save, share, delete. */
import { $ } from '../core/dom.js';
import { fmtLong } from '../core/format.js';
import { canShareFiles } from '../core/platform.js';
import { el } from '../ui/elements.js';
import { toast } from '../ui/toast.js';
import { shots, updateThumb } from './shots.js';
import { saveShot, autoSaveOn } from './save.js';
import { on } from '../core/events.js';
import { divisiById } from '../state/divisi.js';

const LOC_LABEL = { gps: 'Lokasi GPS', manual: 'Lokasi manual', exif: 'Koordinat dari data foto', wait: 'GPS belum terkunci' };
let vi = 0, delArmed = false, delTimer = 0;

export const isViewerOpen = () => !el.viewer.hidden;

export function openViewer(i) {
  if (!shots.length) return;
  vi = Math.max(0, Math.min(i, shots.length - 1));
  render();
  el.viewer.hidden = false;
  el.vSave.focus();
}
export function closeViewer() { el.viewer.hidden = true; disarmDelete(); }
export const viewerPrev = () => { if (vi > 0) { vi--; render(); } };
export const viewerNext = () => { if (vi < shots.length - 1) { vi++; render(); } };

function render() {
  const s = shots[vi];
  el.vImg.src = s.url;
  el.vCount.textContent = `${vi + 1} / ${shots.length}`;
  const div = divisiById(s.divisi);
  const drive = s.upload === 'terkirim' ? ` · ☁ Terkirim ke Drive: ${s.drivePath}` : s.upload === 'antre' ? ' · ☁ Menunggu dikirim ke Drive' : '';
  el.vMeta.textContent = `${div ? 'Divisi ' + div.name + ' · ' : ''}${fmtLong(s.date)} · ${s.timeSrc} · ${LOC_LABEL[s.locSrc] || 'Lokasi'}` + (s.saved ? ` · ✓ Tersimpan di HP: ${s.name}` : '') + drive;
  el.vPrev.disabled = vi === 0;
  el.vNext.disabled = vi === shots.length - 1;
  /* once on the phone the button turns quiet: saving again is possible, not needed */
  el.vSave.querySelector('span').textContent = s.saved ? 'Simpan lagi' : 'Simpan ke HP';
  el.vSave.classList.toggle('primary', !s.saved);
  el.vTip.textContent = autoSaveOn()
    ? 'Foto otomatis tersimpan ke folder Download di HP dan tampil di Galeri / Google Foto (album "Download").'
    : 'Foto hanya ada di halaman ini sampai Anda menyimpannya. Jika tombol Simpan tidak bekerja, tekan lama foto lalu pilih "Simpan gambar".';
  disarmDelete();
}

/* delete asks for a second tap instead of a dialog */
function disarmDelete() { delArmed = false; clearTimeout(delTimer); el.vDel.querySelector('span').textContent = 'Hapus'; }
function onDelete() {
  if (!delArmed) {
    delArmed = true;
    el.vDel.querySelector('span').textContent = 'Ketuk lagi untuk hapus';
    delTimer = setTimeout(disarmDelete, 3000);
    return;
  }
  const [s] = shots.splice(vi, 1);
  URL.revokeObjectURL(s.url);
  updateThumb();
  toast('Foto dihapus');
  if (!shots.length) { closeViewer(); return; }
  vi = Math.min(vi, shots.length - 1);
  render();
}

async function shareShot(s) {
  const file = new File([s.blob], s.name, { type: 'image/jpeg' });
  try { await navigator.share({ files: [file], title: file.name }); }
  catch (e) { if (e && e.name !== 'AbortError') toast('Tidak bisa membagikan dari browser ini'); }
}

export function initViewer() {
  on('upload', () => { if (isViewerOpen()) render(); });   // "Menunggu" turns into "Terkirim"
  el.vDel.addEventListener('click', onDelete);
  el.vPrev.addEventListener('click', viewerPrev);
  el.vNext.addEventListener('click', viewerNext);
  $('#vClose').addEventListener('click', closeViewer);
  el.vSave.addEventListener('click', async () => { const s = shots[vi]; if (await saveShot(s) && shots[vi] === s) render(); });
  el.vShare.hidden = !canShareFiles;
  el.vShare.addEventListener('click', () => shareShot(shots[vi]));
}
