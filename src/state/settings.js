/* The user's stamp settings, kept in this browser (localStorage). */
import { emit } from '../core/events.js';
import { APP_ID } from '../core/app-id.js';
import { DRIVE, DEFAULTS as START } from '../config.js';

const STORE_KEY = APP_ID + '.settings.v1';

export const ACCENTS = [['#FFC21A', 'Kuning'], ['#FF8A1F', 'Oranye'], ['#16A34A', 'Hijau'], ['#2F6FED', 'Biru'], ['#E5483B', 'Merah'], ['#FFFFFF', 'Putih']];
export const POS = [['bl', 'Kiri bawah'], ['br', 'Kanan bawah'], ['tl', 'Kiri atas'], ['tr', 'Kanan atas']];
export const DATEF = [['num', '29/10/2026'], ['text', '29 Okt 2026']];
export const SHOW = [['day', 'Hari'], ['sec', 'Detik'], ['title', 'Divisi'], ['address', 'Alamat'], ['coords', 'Koordinat'], ['petugas', 'Petugas'], ['note', 'Catatan'], ['brand', 'Logo & instansi']];

const DEFAULTS = {
  tpl: START.tpl, title: '', divisi: '', petugas: '', note: '', instansi: START.instansi, logo: null,
  locMode: 'auto', address: '', addrDirty: false, addrAt: null, lat: '', lng: '', places: [], activePlace: null,
  accent: '#FFC21A', pos: 'bl', scale: 1, dateFmt: 'num', facing: 'environment', tipSeen: false, custom: [], fieldVals: {},
  show: { day: true, sec: false, title: true, address: true, coords: true, petugas: true, note: true, brand: true },
  timeMode: 'auto', manualAt: '',      // manualAt: "2026-10-15T18:39" (local time)
  autoSave: true,                      // save each photo to the phone right after taking it
  shareInc: { brand: true, drive: true, note: false, petugas: false },  // what "Bagikan template" sends along
  drive: { url: DRIVE.url, key: DRIVE.key }                            // where photos are sent (Apps Script web app)
};

function load() {
  let s = {};
  try { s = JSON.parse(localStorage.getItem(STORE_KEY) || '{}') || {}; } catch (e) { s = {}; }
  return {
    ...DEFAULTS, ...s, show: { ...DEFAULTS.show, ...(s.show || {}) }, shareInc: { ...DEFAULTS.shareInc, ...(s.shareInc || {}) },
    drive: { ...DEFAULTS.drive, ...(s.drive || {}) },
    places: Array.isArray(s.places) ? s.places : [],
    custom: Array.isArray(s.custom) ? s.custom : [], // older versions kept designs here; moved to IndexedDB on load
    fieldVals: s.fieldVals && typeof s.fieldVals === 'object' ? s.fieldVals : {}
  };
}

/* the one settings object; modules read and write its fields directly */
export const S = load();

let saveTimer = 0;
function writeNow() {
  clearTimeout(saveTimer);
  try { localStorage.setItem(STORE_KEY, JSON.stringify({ ...S, custom: undefined })); } catch (e) { /* storage unavailable */ }
}
/* batched: typing in a field saves once the user pauses */
export function persist() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(writeNow, 250);
}
/* never lose the last change when the app is closed or reloaded */
window.addEventListener('pagehide', writeNow);

/* save and tell everyone that the stamp may look different now */
export function changed() {
  persist();
  emit('change');
}
