/*
 * Design generator: 12 layout styles ("archetypes") × palettes × font pairs.
 * Each archetype returns a free-layout design (see stamp/design-model.js).
 */
import { mix } from '../core/color.js';
import { fontStr } from '../stamp/fonts.js';
import { mk, sanCanvas } from '../stamp/design-model.js';

const FONT_SETS = [
  { d: 'bebas', dw: 400, b: 'barlow', m: 'mono' },
  { d: 'oswald', dw: 600, b: 'jakarta', m: 'barlowc' },
  { d: 'barlow', dw: 800, b: 'barlow', m: 'barlowc' },
  { d: 'teko', dw: 600, b: 'barlow', m: 'mono' },
  { d: 'montserrat', dw: 800, b: 'montserrat', m: 'mono' },
  { d: 'oswald', dw: 500, b: 'barlow', m: 'mono' }
];
const measureCtx = document.createElement('canvas').getContext('2d');
function measureU(font, weight, sizeU, text) {
  measureCtx.font = fontStr(font, weight, sizeU * 10);
  if ('letterSpacing' in measureCtx) measureCtx.letterSpacing = '0px';
  return measureCtx.measureText(text).width / 10;
}
const gx = (x, y, w, h, text, o) => mk('text', x, y, w, h, { text, ...(o || {}) });
const gr = (x, y, w, h, o) => mk('rect', x, y, w, h, o);
const go = (x, y, w, h, o) => mk('ellipse', x, y, w, h, o);
const gi = (x, y, s, name, o) => mk('icon', x, y, s, s, { name, ...(o || {}) });
const gl = (x, y, w, h, o) => mk('logo', x, y, w, h, o);
const timeW = (F, size, cap) => Math.min(cap, measureU(F.d, F.dw, size, '08:48') * 1.05 + 0.4);

const ARCHETYPES = [
  { id: 'jam', name: 'Jam Besar', fn: (P, F) => {
    const tw = timeW(F, 13, 36), bx = tw + 1.4, rx = bx + 2.4;
    return { w: 80, h: 32, anchor: 'bl', margin: 4, layers: [
      gx(0, 0, tw, 13.4, '{time}', { font: F.d, weight: F.dw, size: 13, shadow: true, valign: 'middle' }),
      gr(bx, 1.6, 0.8, 10.2, { fill: P.solid }),
      gx(rx, 1.3, 80 - rx, 5, '{date}', { font: F.b, weight: 700, size: 4.2, shadow: true }),
      gx(rx, 6.7, 80 - rx, 4.6, '{day} · {tz}', { font: F.b, weight: 500, size: 3.6, shadow: true }),
      gx(0, 15.1, 78, 4.6, '{title}', { font: F.b, weight: 700, size: 3.6, color: P.solid, shadow: true, collapse: 5 }),
      gi(0, 20.6, 3.2, 'pin', { color: P.solid, showIf: 'address' }),
      gx(4.4, 20.2, 74, 7.6, '{address}', { font: F.b, weight: 500, size: 3.1, lines: 2, shadow: true, collapse: 8 }),
      gi(0, 28.5, 3, 'globe', { color: P.solid, showIf: 'coords' }),
      gx(4.4, 28.2, 60, 3.8, '{coords}', { font: F.m, weight: 500, size: 2.7, shadow: true, collapse: 4 })
    ] };
  } },
  { id: 'kaca', name: 'Kartu Kaca', fn: (P, F) => {
    const tw = timeW(F, 11, 30), rx = 3 + tw + 2.4;
    return { w: 72, h: 37, anchor: 'bl', margin: 3.5, layers: [
      gr(0, 0, 72, 37, { fill: P.bg, opacity: 0.76, radius: 2.4 }),
      gr(3, 3, 38, 5.4, { fill: P.solid, radius: 2.7, showIf: 'title' }),
      gx(4.6, 3, 34.8, 5.4, '{title}', { font: F.b, weight: 700, size: 2.8, color: P.onSolid, upper: true, valign: 'middle', align: 'center', spacing: 0.04, collapse: 6.6 }),
      gl(63.6, 2.4, 6, 6, { round: true, showIf: 'logo' }),
      gx(3, 10, tw, 12, '{time}', { font: F.d, weight: F.dw, size: 11, color: P.ink, valign: 'middle' }),
      gx(rx, 11, 69 - rx, 4.6, '{day}', { font: F.b, weight: 700, size: 3.6, color: P.ink }),
      gx(rx, 15.8, 69 - rx, 4.2, '{date} {tz}', { font: F.b, weight: 500, size: 3.1, color: P.muted }),
      gr(3, 23.4, 66, 0.2, { fill: P.ink, opacity: 0.22 }),
      gi(3, 25.4, 2.9, 'pin', { color: P.accPanel, showIf: 'address' }),
      gx(7, 25, 62, 6.4, '{address}', { font: F.b, weight: 500, size: 2.8, color: P.ink, lines: 2 }),
      gi(3, 32, 2.7, 'globe', { color: P.accPanel, showIf: 'coords' }),
      gx(6.8, 31.6, 35, 3.6, '{coords}', { font: F.m, weight: 500, size: 2.4, color: P.muted }),
      gi(43.4, 32, 2.7, 'user', { color: P.accPanel, showIf: 'petugas' }),
      gx(47, 31.6, 22, 3.6, '{petugas}', { font: F.b, weight: 600, size: 2.5, color: P.muted })
    ] };
  } },
  { id: 'terang', name: 'Kartu Terang', fn: (P, F) => {
    const tw = timeW(F, 11.5, 30), rx = 3 + tw + 2.4;
    const lab = (y, t, k) => gx(3, y, 14, 3.4, t, { font: 'barlowc', weight: 700, size: 2.3, color: '#6B7280', spacing: 0.06, valign: 'middle', showIf: k });
    return { w: 70, h: 38.4, anchor: 'bl', margin: 3.5, layers: [
      gr(0, 0, 70, 38.4, { fill: '#FFFFFF', opacity: 0.96, radius: 1.8 }),
      gr(0, 0, 70, 7, { fill: P.solid, radius: 1.8 }), gr(0, 3.5, 70, 3.5, { fill: P.solid }),
      gx(3, 0.8, 55, 5.4, '{title|DOKUMENTASI}', { font: F.b, weight: 800, size: 3.1, color: P.onSolid, upper: true, valign: 'middle', spacing: 0.04 }),
      gl(62.6, 0.9, 5.2, 5.2, { round: true, showIf: 'logo' }),
      gx(3, 9.2, tw, 12, '{time}', { font: F.d, weight: F.dw, size: 11.5, color: '#12161C', valign: 'middle' }),
      gx(rx, 10.2, 67 - rx, 4.6, '{day}', { font: F.b, weight: 700, size: 3.6, color: '#12161C' }),
      gx(rx, 15, 67 - rx, 4.2, '{date} {tz}', { font: F.b, weight: 500, size: 3.1, color: '#5B6472' }),
      gr(3, 22.6, 64, 0.18, { fill: '#000000', opacity: 0.12 }),
      lab(24.4, 'LOKASI', 'address'), gx(17, 24, 50, 6.2, '{address}', { font: F.b, weight: 600, size: 2.7, color: '#12161C', lines: 2, collapse: 6.8 }),
      lab(31, 'KOORDINAT', 'coords'), gx(17, 30.8, 50, 3.6, '{coords}', { font: F.m, weight: 500, size: 2.5, color: '#12161C', valign: 'middle', collapse: 3.8 }),
      lab(34.6, 'PETUGAS', 'petugas'), gx(17, 34.6, 50, 3.4, '{petugas}', { font: F.b, weight: 600, size: 2.6, color: '#12161C', valign: 'middle', collapse: 3.8 })
    ] };
  } },
  { id: 'blok', name: 'Blok Samping', fn: (P, F) => ({ w: 80, h: 26, anchor: 'bl', margin: 3.5, layers: [
    gr(0, 0, 80, 26, { fill: P.bg, opacity: 0.94, radius: 1.8 }),
    gr(0, 0, 25, 26, { fill: P.solid, radius: 1.8 }), gr(12.5, 0, 12.5, 26, { fill: P.solid }),
    gx(1, 2.4, 23, 10.6, '{time}', { font: F.d, weight: F.dw, size: 9.8, color: P.onSolid, align: 'center', valign: 'middle' }),
    gx(1, 13.6, 23, 4, '{dateShort}', { font: F.b, weight: 700, size: 3.1, color: P.onSolid, align: 'center' }),
    gx(1, 17.8, 23, 4, '{day} · {tz}', { font: F.b, weight: 500, size: 2.8, color: P.onSolid, align: 'center', opacity: 0.9 }),
    gx(28, 2.4, 49, 5, '{title|DOKUMENTASI}', { font: F.b, weight: 800, size: 3.5, color: P.ink, upper: true, valign: 'middle' }),
    gi(28, 8.6, 2.8, 'pin', { color: P.accPanel, showIf: 'address' }), gx(31.8, 8.2, 45.4, 6.6, '{address}', { font: F.b, weight: 500, size: 2.7, color: P.ink, lines: 2 }),
    gi(28, 15.6, 2.6, 'globe', { color: P.accPanel, showIf: 'coords' }), gx(31.8, 15.3, 45.4, 3.4, '{coords}', { font: F.m, weight: 500, size: 2.4, color: P.muted, valign: 'middle' }),
    gi(28, 19.7, 2.6, 'user', { color: P.accPanel, showIf: 'petugas' }), gx(31.8, 19.4, 45.4, 3.4, '{petugas}', { font: F.b, weight: 600, size: 2.5, color: P.muted, valign: 'middle' })
  ] }) },
  { id: 'pita', name: 'Pita Bawah', fn: (P, F) => ({ w: 100, h: 17, anchor: 'band-b', margin: 0, layers: [
    gr(0, 0, 100, 17, { fill: P.bg, fill2: P.bg2, grad: 'h', opacity: 0.88, ax: 's' }),
    gr(0, 0, 100, 0.6, { fill: P.solid, ax: 's' }),
    gx(4, 2.4, 24, 9, '{time}', { font: F.d, weight: F.dw, size: 9, color: P.ink, valign: 'middle' }),
    gx(4, 11.4, 25, 3.6, '{day}, {date}', { font: F.b, weight: 600, size: 2.8, color: P.muted }),
    gr(30, 3, 0.2, 11, { fill: P.ink, opacity: 0.25 }),
    gx(33, 2.4, 47, 4, '{title}', { font: F.b, weight: 700, size: 3.1, color: P.accPanel, ax: 's' }),
    gx(33, 6.6, 47, 5.6, '{address}', { font: F.b, weight: 500, size: 2.6, color: P.ink, lines: 2, ax: 's' }),
    gx(33, 12.4, 47, 3, '{coords}  {tz}', { font: F.m, weight: 500, size: 2.3, color: P.muted, ax: 's' }),
    gl(88, 2.6, 8, 8, { round: true, ax: 'r', showIf: 'logo' }),
    gx(80, 11.6, 16, 3, '{instansi}', { font: F.b, weight: 600, size: 2.2, color: P.muted, align: 'right', ax: 'r' })
  ] }) },
  { id: 'tiket', name: 'Tiket', fn: (P, F) => ({ w: 74, h: 30, anchor: 'bl', margin: 3.5, layers: [
    gr(0, 0, 74, 30, { fill: P.bg, opacity: 0.92, radius: 2.2 }),
    gr(22, 2.2, 0.3, 25.6, { fill: P.muted, dash: true, opacity: 0.7 }),
    gx(1.5, 3.2, 19, 3.6, '{day}', { font: F.b, weight: 700, size: 2.9, color: P.accPanel, upper: true, align: 'center', spacing: 0.08 }),
    gx(1.5, 7.6, 19, 6.6, '{dateShort}', { font: F.d, weight: F.dw, size: 4.6, color: P.ink, align: 'center', valign: 'middle', lines: 2, lh: 1.05 }),
    gr(5.5, 17, 11, 4.6, { fill: P.solid, radius: 2.3 }),
    gx(5.5, 17, 11, 4.6, '{tz}', { font: F.b, weight: 800, size: 2.5, color: P.onSolid, align: 'center', valign: 'middle' }),
    gx(1.5, 23.4, 19, 3.6, '{year}', { font: F.m, weight: 500, size: 2.4, color: P.muted, align: 'center' }),
    gx(25, 2.6, 30, 3, 'WAKTU', { font: 'barlowc', weight: 700, size: 2.2, color: P.muted, spacing: 0.12 }),
    gx(25, 5.2, 36, 10.4, '{time}', { font: F.d, weight: F.dw, size: 9.6, color: P.ink, valign: 'middle' }),
    gl(64, 3, 7, 7, { round: true, showIf: 'logo' }),
    gx(25, 16.4, 30, 3, 'LOKASI', { font: 'barlowc', weight: 700, size: 2.2, color: P.muted, spacing: 0.12, showIf: 'address' }),
    gx(25, 19.2, 46, 6, '{address}', { font: F.b, weight: 500, size: 2.6, color: P.ink, lines: 2 }),
    gx(25, 25.6, 46, 3, '{coords}', { font: F.m, weight: 500, size: 2.3, color: P.muted })
  ] }) },
  { id: 'tabel', name: 'Laporan Tabel', fn: (P, F) => {
    const rows = [['WAKTU', '{day}, {date} {time} {tz}', 5, 'time'], ['LOKASI', '{address}', 7.4, 'address'], ['KOORDINAT', '{coords}', 5, 'coords'], ['PETUGAS', '{petugas}', 5, 'petugas'], ['CATATAN', '{note}', 6, 'note']];
    const L = [gr(0, 0, 72, 35, { fill: '#FFFFFF', opacity: 0.96, radius: 1.2 }), gr(0, 6.5, 17, 28.5, { fill: '#EEF1F5', radius: 1.2 }), gr(0, 6.5, 17, 4, { fill: '#EEF1F5' }), gr(8.5, 6.5, 8.5, 28.5, { fill: '#EEF1F5' }),
      gr(0, 0, 72, 6.5, { fill: P.solid, radius: 1.2 }), gr(0, 3.25, 72, 3.25, { fill: P.solid }),
      gx(2.5, 0.6, 58, 5.3, '{title|LAPORAN KEGIATAN}', { font: F.b, weight: 800, size: 3.1, color: P.onSolid, upper: true, valign: 'middle' }),
      gl(64.6, 0.6, 5.3, 5.3, { plate: true, showIf: 'logo' }),
      gr(17, 6.5, 0.15, 28.5, { fill: '#000000', opacity: 0.12 })];
    let y = 6.5;
    for (const [k, v, hh, key] of rows) {
      if (y > 6.5) L.push(gr(0, y, 72, 0.15, { fill: '#000000', opacity: 0.12, showIf: key === 'time' ? '' : key }));
      L.push(gx(1.6, y, 14.4, hh, k, { font: 'barlowc', weight: 700, size: 2.3, color: '#3B4552', valign: 'middle', spacing: 0.04, showIf: key === 'time' ? '' : key }));
      L.push(gx(19, y + 0.4, 51, hh - 0.8, v, { font: F.b, weight: 600, size: 2.6, color: '#11151B', valign: 'middle', lines: hh > 6 ? 2 : 1, collapse: key === 'time' ? 0 : hh }));
      y += hh;
    }
    return { w: 72, h: 35, anchor: 'bl', margin: 3.5, layers: L };
  } },
  { id: 'garis', name: 'Garis Minimal', fn: (P, F) => ({ w: 72, h: 25, anchor: 'bl', margin: 4, layers: [
    gr(0, 0, 0.7, 25, { fill: P.solid }),
    gx(2.8, 0, 66, 4.6, '{day}, {dateLong} · {tz}', { font: F.b, weight: 600, size: 3.5, shadow: true, upper: true, spacing: 0.06 }),
    gx(2.8, 4.6, 50, 11, '{time}', { font: F.d, weight: F.d === 'barlow' ? 600 : F.dw, size: 10.5, shadow: true, valign: 'middle' }),
    gx(2.8, 16.2, 68, 4.4, '{address}', { font: F.b, weight: 500, size: 2.9, shadow: true, collapse: 4.6 }),
    gx(2.8, 20.8, 68, 3.6, '{coords}', { font: F.m, weight: 500, size: 2.5, color: '#E8EAED', shadow: true, collapse: 3.8 })
  ] }) },
  { id: 'lencana', name: 'Lencana', fn: (P, F) => ({ w: 68, h: 22, anchor: 'bl', margin: 4, layers: [
    gr(0, 0, 48, 11, { fill: P.bg, opacity: 0.9, radius: 5.5 }),
    go(1.2, 1.2, 8.6, 8.6, { fill: P.solid }),
    gi(3.2, 3.2, 4.6, 'clock', { color: P.onSolid }),
    gx(11.6, 0.6, 20, 9.8, '{time}', { font: F.d, weight: F.dw, size: 8, color: P.ink, valign: 'middle' }),
    gx(32, 1.8, 14.5, 3.8, '{day}', { font: F.b, weight: 700, size: 2.8, color: P.ink }),
    gx(32, 5.6, 14.5, 3.6, '{date}', { font: F.b, weight: 500, size: 2.5, color: P.muted }),
    gr(0, 12.6, 68, 9.2, { fill: P.bg, opacity: 0.84, radius: 4.6 }),
    gi(2.4, 14.6, 3.1, 'pin', { color: P.accPanel }),
    gx(6.6, 13.4, 59, 4.2, '{address|Lokasi belum diatur}', { font: F.b, weight: 600, size: 2.7, color: P.ink }),
    gx(6.6, 17.3, 59, 3.6, '{coords}', { font: F.m, weight: 500, size: 2.3, color: P.muted })
  ] }) },
  { id: 'editorial', name: 'Editorial', fn: (P) => ({ w: 70, h: 30, anchor: 'bl', margin: 4, layers: [
    gr(0, 0, 70, 30, { fill: P.bg, opacity: 0.62, radius: 1.5 }),
    gx(3, 2.4, 44, 4, '{day}', { font: 'jakarta', weight: 600, size: 2.9, color: P.accPanel, upper: true, spacing: 0.22 }),
    gx(3, 6.2, 64, 8.4, '{dateLong}', { font: 'playfair', weight: 700, size: 6.4, color: P.ink, valign: 'middle' }),
    gr(3, 15.4, 12, 0.3, { fill: P.solid }),
    gx(3, 16.8, 30, 5, '{time} {tz}', { font: 'jakarta', weight: 600, size: 3.8, color: P.ink, valign: 'middle' }),
    gx(35, 17.4, 32, 4, '{coords}', { font: 'mono', weight: 500, size: 2.2, color: P.muted, align: 'right', valign: 'middle' }),
    gx(3, 22.4, 64, 5.6, '{address}', { font: 'jakarta', weight: 500, size: 2.5, color: P.muted, lines: 2 })
  ] }) },
  { id: 'proyek', name: 'Proyek', fn: (P, F) => ({ w: 74, h: 34, anchor: 'bl', margin: 3.5, layers: [
    gr(0, 0, 74, 34, { fill: P.light ? '#15181D' : P.bg, opacity: 0.92 }),
    gr(0, 0, 74, 3, { fill: P.solid, fill2: '#111111', pattern: 'stripes' }),
    gx(3, 4.6, 52, 5, '{title|PROYEK}', { font: 'barlowc', weight: 700, size: 3.7, color: P.solid, upper: true, valign: 'middle', spacing: 0.03 }),
    gl(64.5, 4.4, 6.6, 6.6, { plate: true, showIf: 'logo' }),
    gx(3, 10.4, 30, 11, '{time}', { font: F.d, weight: F.dw, size: 10, color: '#FFFFFF', valign: 'middle' }),
    gx(34, 11.4, 37, 4.4, '{date}', { font: F.b, weight: 700, size: 3.4, color: '#FFFFFF' }),
    gx(34, 16, 37, 4, '{day} · {tz}', { font: F.b, weight: 500, size: 3, color: '#B9C0CA' }),
    gr(3, 22.4, 68, 0.2, { fill: '#FFFFFF', opacity: 0.2 }),
    gi(3, 24.2, 2.8, 'pin', { color: P.solid, showIf: 'address' }), gx(7, 23.8, 64, 6, '{address}', { font: F.b, weight: 500, size: 2.6, color: '#FFFFFF', lines: 2 }),
    gi(3, 30.4, 2.5, 'globe', { color: P.solid, showIf: 'coords' }), gx(6.6, 30.1, 38, 3, '{coords}', { font: F.m, weight: 500, size: 2.2, color: '#B9C0CA', valign: 'middle' }),
    gx(46, 30.1, 25, 3, '{petugas}', { font: F.b, weight: 600, size: 2.3, color: '#B9C0CA', align: 'right', valign: 'middle' })
  ] }) },
  { id: 'gradien', name: 'Gradien', fn: (P, F) => ({ w: 70, h: 30, anchor: 'bl', margin: 3.5, layers: [
    gr(0, 0, 70, 30, { fill: P.bg, fill2: mix(P.bg, P.solid, 0.45), grad: 'd', opacity: 0.93, radius: 3 }),
    gx(3, 2.6, 38, 13, '{time}', { font: F.d, weight: F.dw, size: 12, color: P.ink, valign: 'middle' }),
    gx(40, 3.6, 27, 4.4, '{day}', { font: F.b, weight: 700, size: 3.4, color: P.ink, align: 'right' }),
    gx(40, 8, 27, 4, '{date}', { font: F.b, weight: 500, size: 3, color: P.muted, align: 'right' }),
    gr(57, 12.6, 10, 4.2, { fill: P.solid, radius: 2.1 }),
    gx(57, 12.6, 10, 4.2, '{tz}', { font: F.b, weight: 800, size: 2.4, color: P.onSolid, align: 'center', valign: 'middle' }),
    gr(3, 18, 64, 0.2, { fill: P.ink, opacity: 0.25 }),
    gi(3, 19.8, 2.8, 'pin', { color: P.ink, showIf: 'address' }), gx(7, 19.4, 60, 6, '{address}', { font: F.b, weight: 500, size: 2.6, color: P.ink, lines: 2 }),
    gi(3, 26, 2.5, 'globe', { color: P.ink, showIf: 'coords' }), gx(6.6, 25.7, 60, 3, '{coords}', { font: F.m, weight: 500, size: 2.3, color: P.muted, valign: 'middle' })
  ] }) }
];
const pick = (a) => a[Math.floor(Math.random() * a.length)];
function shuffled(a) { const b = a.slice(); for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; } return b; }
function generateDesign(arch, P, F) {
  const s = arch.fn(P, F);
  return sanCanvas({ ...s, name: arch.name + ' ' + P.name });
}

export { FONT_SETS, ARCHETYPES, generateDesign, measureU, pick, shuffled };
