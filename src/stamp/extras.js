/*
 * TAMBAHAN DI FOTO, di luar kartu template (berlaku untuk SEMUA template).
 * ------------------------------------------------------------------------
 * Ubah isi EXTRAS di bawah. Teks kosong ('') berarti tidak digambar.
 *
 * where   : 'top' (tengah atas)  'topLeft'  'topRight'  'bottomRight'
 *           'left'  (tegak di tepi kiri, dibaca dari bawah ke atas)
 *           'right' (tegak di tepi kanan, dibaca dari atas ke bawah)
 * text    : boleh memakai isian otomatis:
 *           {time} {date} {dateLong} {dateShort} {day} {year} {tz}
 *           {title} {instansi} {petugas} {note} {address} {coords} {lat} {lng}
 *           Contoh: 'Dokumentasi {title} · {dateLong}'
 * size    : ukuran huruf dalam u (1u = 1% sisi pendek foto; 2.5 = kecil, 4 = sedang)
 * weight  : 400 biasa, 700 tebal
 * color   : warna teks, mis. '#FFFFFF' atau '#FCEC5C' (kuning)
 * bg      : latar di belakang teks, mis. 'rgba(0,0,0,0.45)', atau null tanpa latar
 *
 * Setelah diubah: npm run dev untuk melihat langsung, lalu npm run build dan unggah ulang.
 */
import { fillTpl } from './placeholders.js';
import { ellipsize } from './canvas-kit.js';

export const EXTRAS = [
  { where: 'top', text: '', size: 3.2, weight: 700, color: '#FFFFFF', bg: 'rgba(0,0,0,0.45)' },
  { where: 'left', text: '', size: 2.4, weight: 400, color: '#FFFFFF', bg: null },
  { where: 'right', text: '', size: 2.4, weight: 400, color: '#FFFFFF', bg: null }
];

const FONT = '"Roboto Condensed", "Barlow Condensed", "Arial Narrow", sans-serif';
const MARGIN = 2;   // jarak dari tepi foto, dalam u

/* one piece of text: x, y = its centre; angle in radians */
function drawPiece(ctx, text, x, y, angle, maxLen, o, u) {
  const size = o.size * u;
  ctx.save();
  ctx.font = `${o.weight || 400} ${size}px ${FONT}`;
  const t = ellipsize(ctx, text, maxLen);
  const w = ctx.measureText(t).width;
  ctx.translate(x, y);
  ctx.rotate(angle);
  if (o.bg) {
    const px = 0.9 * size * 0.6, h = size * 1.45;
    ctx.fillStyle = o.bg;
    ctx.beginPath();
    ctx.roundRect(-w / 2 - px, -h / 2, w + 2 * px, h, h / 2);
    ctx.fill();
  } else {
    ctx.shadowColor = 'rgba(0,0,0,.65)'; ctx.shadowBlur = size * 0.25; ctx.shadowOffsetY = size * 0.05;
  }
  ctx.fillStyle = o.color || '#FFFFFF';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(t, 0, size * 0.04);
  ctx.restore();
  return w;
}

export function drawExtras(ctx, W, H, d, u) {
  for (const o of EXTRAS) {
    const text = o.text ? fillTpl(o.text, d.vars || {}) : '';
    if (!text) continue;
    const size = o.size * u, m = MARGIN * u, half = size * 0.75;
    ctx.save();
    ctx.font = `${o.weight || 400} ${size}px ${FONT}`;
    const w = Math.min(ctx.measureText(text).width, W - 2 * m - size);
    ctx.restore();
    const pad = o.bg ? size * 0.55 : 0;
    switch (o.where) {
      case 'top': drawPiece(ctx, text, W / 2, m + half, 0, W - 2 * m - size, o, u); break;
      case 'topLeft': drawPiece(ctx, text, m + pad + w / 2, m + half, 0, W / 2 - m, o, u); break;
      case 'topRight': drawPiece(ctx, text, W - m - pad - w / 2, m + half, 0, W / 2 - m, o, u); break;
      case 'bottomRight': drawPiece(ctx, text, W - m - pad - w / 2, H - m - half, 0, W / 2 - m, o, u); break;
      case 'left': drawPiece(ctx, text, m + half, H / 2, -Math.PI / 2, H - 2 * m - size, o, u); break;
      case 'right': drawPiece(ctx, text, W - m - half, H / 2, Math.PI / 2, H - 2 * m - size, o, u); break;
    }
  }
}
