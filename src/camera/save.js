/* Putting a stamped photo on the phone: automatically right after each shot, or with the Simpan button. */
import { fileName } from '../core/format.js';
import { IN_CLAUDE, downloadsP } from '../core/platform.js';
import { toast } from '../ui/toast.js';
import { shots } from './shots.js';
import { APP_ID } from '../core/app-id.js';

/*
 * Names already given, kept across sessions: the Download folder still holds yesterday's files,
 * and reusing a name makes Chrome ask "Download file lagi?".
 */
const NAMES_KEY = APP_ID + '.names.v1';
function usedNames() {
  try { const a = JSON.parse(localStorage.getItem(NAMES_KEY) || '[]'); return Array.isArray(a) ? a : []; }
  catch (e) { return []; }
}
function remember(name) {
  const list = usedNames();
  list.push(name);
  try { localStorage.setItem(NAMES_KEY, JSON.stringify(list.slice(-3000))); } catch (e) { /* storage full or blocked */ }
}

/* TimeMARS_20261015_183900.jpg, then _2, _3… when that time was used before (e.g. a typed-in time) */
export function uniqueName(date, tag) {
  const taken = new Set(usedNames());
  for (const s of shots) taken.add(s.name);
  const base = fileName(date, tag).replace(/\.jpg$/, '');
  let name = base + '.jpg', n = 1;
  while (taken.has(name)) name = `${base}_${++n}.jpg`;
  remember(name);
  return name;
}

/*
 * A browser download is the only way a web app can put a file on the phone without asking each time.
 * On Android it lands in Download/ and shows up in the gallery (Google Photos: Library → Download).
 */
function download(s) {
  const a = document.createElement('a');
  a.href = s.url; a.download = s.name; a.rel = 'noopener';
  document.body.append(a); a.click(); a.remove();
}

/* TimeMARS Karyawan always keeps a copy on the phone as well as sending it to Drive
   (not inside Claude: there every save is a dialog) */
export const autoSaveOn = () => !IN_CLAUDE;

/* right after a photo is taken; returns true when it went to the phone */
export function autoSave(s) {
  if (!autoSaveOn()) return false;
  try { download(s); s.saved = true; s.auto = true; return true; }
  catch (e) { return false; }
}

/* the Simpan button: Claude's save dialog inside Claude, a normal download elsewhere */
export async function saveShot(s) {
  const dl = await downloadsP;
  if (dl) {
    try {
      await dl.save({ filename: s.name, data: s.blob });
      s.saved = true; toast('Foto disimpan: ' + s.name);
      return true;
    } catch (e) {
      const code = e && e.code;
      if (code === 'declined') { toast('Penyimpanan dibatalkan'); return false; }
      if (code === 'rate_limited') { toast('Tunggu sebentar, lalu coba lagi'); return false; }
      if (code === 'too_large') { toast('Foto terlalu besar untuk disimpan di sini'); return false; }
      /* other codes: fall through to the plain link */
    }
  }
  download(s);
  s.saved = true;
  toast(IN_CLAUDE ? 'Jika unduhan tidak mulai, tekan lama foto lalu pilih Simpan gambar.' : 'Disimpan ke HP: ' + s.name);
  return true;
}
