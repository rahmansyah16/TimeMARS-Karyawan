/* Everything a stamp shows for one moment and place, already formatted. */
import { S } from '../state/settings.js';
import { stampNow } from '../state/clock.js';
import { currentDivisi } from '../state/divisi.js';
import { DAYS, MON_S, MON_L, p2, tzLabel } from '../core/format.js';
import { inkOn } from '../core/color.js';
import { currentLoc } from '../services/location.js';
import { getLogo } from './logo.js';

export function stampData(date, loc) {
  const sh = S.show;
  const hasC = loc && loc.lat != null && loc.lng != null;
  const dateStr = S.dateFmt === 'text'
    ? `${date.getDate()} ${MON_S[date.getMonth()]} ${date.getFullYear()}`
    : `${p2(date.getDate())}/${p2(date.getMonth() + 1)}/${date.getFullYear()}`;
  const time = `${p2(date.getHours())}:${p2(date.getMinutes())}`;
  const secRaw = ':' + p2(date.getSeconds());
  const d = {
    time,
    sec: sh.sec ? secRaw : '',
    secRaw,
    tz: tzLabel(date),
    day: sh.day ? DAYS[date.getDay()] : '',
    dateStr,
    title: sh.title && currentDivisi() ? 'Divisi ' + currentDivisi().name : '',   // the team takes the title's place
    address: sh.address && loc ? String(loc.address || '').trim() : '',
    coords: sh.coords && hasC ? `${loc.lat.toFixed(6)}, ${loc.lng.toFixed(6)}` : '',
    petugas: sh.petugas ? S.petugas.trim() : '',
    note: sh.note ? S.note.trim() : '',
    instansi: sh.brand ? S.instansi.trim() : '',
    logo: sh.brand ? getLogo() : null,
    accent: S.accent, ink: inkOn(S.accent), pos: S.pos
  };
  /* values for {placeholders} in designs */
  d.vars = {
    time: time + d.sec, tz: d.tz, date: dateStr, day: d.day, year: String(date.getFullYear()),
    dateLong: `${date.getDate()} ${MON_L[date.getMonth()]} ${date.getFullYear()}`,
    dateShort: `${date.getDate()} ${MON_S[date.getMonth()]} ${date.getFullYear()}`,
    dateNum: `${p2(date.getDate())}/${p2(date.getMonth() + 1)}/${date.getFullYear()}`,
    title: d.title, address: d.address, coords: d.coords,
    lat: d.coords ? loc.lat.toFixed(6) : '', lng: d.coords ? loc.lng.toFixed(6) : '',
    petugas: d.petugas, note: d.note, instansi: d.instansi
  };
  return d;
}

/* the same, with sample values so every slot shows in thumbnails, the studio and the editor */
export function previewData() {
  const d = stampData(stampNow(), currentLoc());
  const sh = S.show, v = { ...d.vars };
  const fb = (key, on, val) => { if (on && !v[key]) v[key] = val; };
  fb('title', sh.title, 'Divisi (belum dipilih)');
  fb('address', sh.address, 'Jl. Merdeka No. 1, Sukamaju, Cianjur');
  fb('coords', sh.coords, '-6.817200, 107.142300'); fb('lat', sh.coords, '-6.817200'); fb('lng', sh.coords, '107.142300');
  fb('petugas', sh.petugas, 'Nama Petugas');
  fb('note', sh.note, 'Catatan kegiatan');
  fb('instansi', sh.brand, 'Nama Instansi');
  return { ...d, title: v.title, address: v.address, coords: v.coords, petugas: v.petugas, note: v.note, instansi: v.instansi, vars: v, preview: true };
}
