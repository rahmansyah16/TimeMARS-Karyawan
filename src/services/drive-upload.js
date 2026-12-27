/*
 * Sending photos to Google Drive (through the Apps Script web app in apps-script/Code.gs).
 *
 * Every photo first goes into a queue on the phone (IndexedDB), then is sent one at a time.
 * Without signal the queue waits; it is sent as soon as the phone is online again, and also
 * after the app was closed and opened again. The script decides the folder
 * (tahun / periode / M?H? / divisi) from the time on the stamp, so manual times are respected.
 */
import { S } from '../state/settings.js';
import { kv } from '../core/storage.js';
import { emit } from '../core/events.js';
import { p2 } from '../core/format.js';

const PREFIX = 'up:';
const RETRY_MS = 30000;
const TIMEOUT_MS = 120000;

/* status for the screen: pending = photos still on the phone only */
export const up = { pending: 0, sending: false, error: '', blocked: false, lastPath: '', lastAt: 0 };

const byId = new Map();   // photos of this session, to show "Terkirim" in the viewer

export const driveReady = () => /^https:\/\/script\.google\.com\/macros\/s\/[\w-]+\/exec$/.test(S.drive.url || '') && !!S.drive.key;

/* the wall-clock time as on the stamp: "2026-12-14T06:00:00" */
const wall = (d) => `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}T${p2(d.getHours())}:${p2(d.getMinutes())}:${p2(d.getSeconds())}`;

export const newUploadId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);

/* put a photo in the queue and start sending; info: { divisi, manual, address, coords } */
export async function enqueue(shot, info) {
  const item = {
    id: shot.uid, name: shot.name, blob: shot.blob, tries: 0, added: Date.now(),
    meta: {
      divisi: info.divisi, stamp: wall(shot.date), manual: !!info.manual, real: wall(shot.realAt || new Date()),
      tz: -shot.date.getTimezoneOffset(), sumber: shot.timeSrc || '',
      petugas: (S.petugas || '').trim(), instansi: (S.instansi || '').trim(),
      lokasi: info.address || '', koordinat: info.coords || '',
      perangkat: (navigator.userAgent || '').slice(0, 160)
    }
  };
  byId.set(shot.uid, shot);
  shot.upload = 'antre';
  await kv.set(PREFIX + Date.now().toString(36).padStart(9, '0') + '_' + shot.uid, item);
  up.pending++;
  emit('upload');
  kick();
}

function toBase64(blob) {
  return new Promise((res, rej) => {
    const r = new FileReader();
    r.onload = () => res(String(r.result).split(',')[1] || '');
    r.onerror = () => rej(r.error);
    r.readAsDataURL(blob);
  });
}

/* one photo to the script; returns { ok, path, url } or { ok: false, error, fatal } */
async function send(item) {
  const body = JSON.stringify({ key: S.drive.key, id: item.id, name: item.name, mime: 'image/jpeg', data: await toBase64(item.blob), ...item.meta });
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), TIMEOUT_MS);
  try {
    /* text/plain keeps it a "simple" request: Apps Script cannot answer CORS preflights */
    const r = await fetch(S.drive.url, { method: 'POST', body, headers: { 'Content-Type': 'text/plain;charset=utf-8' }, redirect: 'follow', signal: ctl.signal });
    let j = null;
    try { j = await r.json(); } catch (e) { return { ok: false, error: 'Jawaban skrip tidak terbaca (HTTP ' + r.status + ')' }; }
    if (j && j.ok) return { ok: true, path: String(j.path || ''), url: String(j.url || '') };
    const code = j && j.code;
    return { ok: false, error: (j && j.error) || 'Ditolak skrip', fatal: code === 'kunci' || code === 'data' };
  } catch (e) {
    return { ok: false, error: e.name === 'AbortError' ? 'Waktu kirim habis (sinyal lemah)' : 'Tidak tersambung ke Google' };
  } finally { clearTimeout(t); }
}

let running = false, timer = 0;
export function kick(delay = 0) { clearTimeout(timer); timer = setTimeout(run, delay); }

async function run() {
  if (running) return;
  running = true;
  let keys = [];
  try {
    keys = await kv.keys(PREFIX);
    up.pending = keys.length;
    while (keys.length) {
      if (!driveReady()) { up.error = 'Alamat Google Drive belum diatur (Atur → Kirim ke Google Drive).'; break; }
      if (up.blocked) break;
      if (navigator.onLine === false) { up.error = 'Tidak ada sinyal. Foto dikirim otomatis saat online.'; break; }
      const k = keys[0];
      const item = await kv.get(k);
      if (!item) { keys.shift(); continue; }
      up.sending = true; emit('upload');
      const r = await send(item);
      if (r.ok) {
        await kv.del(k);
        keys.shift();
        up.pending = keys.length; up.error = ''; up.lastPath = r.path; up.lastAt = Date.now();
        const shot = byId.get(item.id);
        if (shot) { shot.upload = 'terkirim'; shot.drivePath = r.path; shot.driveUrl = r.url; }
        emit('upload');
      } else {
        item.tries = (item.tries || 0) + 1;
        await kv.set(k, item);
        up.error = r.error;
        if (r.fatal) up.blocked = true;
        break;
      }
    }
  } catch (e) {
    up.error = 'Antrean tidak bisa dibaca: ' + (e && e.message);
  } finally {
    up.sending = false; running = false;
    up.pending = keys.length;
    emit('upload');
    if (up.pending && !up.blocked) kick(RETRY_MS);
  }
}

/* after the address or key changed: try again at once */
export function retryNow() { up.blocked = false; up.error = ''; kick(); }

/* the "Tes sambungan" button: asks the script whether the key is right */
export async function testConnection() {
  if (!driveReady()) return { ok: false, error: 'Isi alamat skrip (…/exec) dan kuncinya dulu.' };
  try {
    const u = S.drive.url + '?aksi=tes&key=' + encodeURIComponent(S.drive.key);
    const j = await (await fetch(u, { redirect: 'follow' })).json();
    return j && j.ok ? { ok: true, info: String(j.info || '') } : { ok: false, error: (j && j.error) || 'Ditolak skrip' };
  } catch (e) { return { ok: false, error: 'Tidak tersambung ke skrip. Periksa alamatnya dan sinyal.' }; }
}

export function initDriveUpload() {
  window.addEventListener('online', () => kick(500));
  document.addEventListener('visibilitychange', () => { if (!document.hidden) kick(300); });
  kick(1500);   // photos left from last time
}
