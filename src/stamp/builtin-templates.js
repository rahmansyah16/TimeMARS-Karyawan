/* The seven built-in stamp templates. Each returns a block { w, h, draw(x, y, align) } in pixels. */
import { rr, wrap, T, spacer, stack, divider, logoSize, drawLogo, logoLine, timeRow, kvRows } from './canvas-kit.js';

function tplKlasik(ctx, W, H, d, u) {
  const maxW = Math.min(W - 8 * u, 92 * u);
  const items = [];
  items.push(logoLine(ctx, d, u, 6 * u, maxW, { size: 3.3 * u, color: '#fff' }));
  items.push(timeRow(ctx, d, u, {
    size: 13 * u, weight: 700, color: '#fff', gap: 2.2 * u, bar: d.accent, maxSub: 40 * u,
    lines: [
      { text: d.dateStr, size: 4 * u, weight: 700, color: '#fff' },
      { text: [d.day, d.tz].filter(Boolean).join(' · '), size: 3.6 * u, weight: 500, color: 'rgba(255,255,255,.92)' }
    ]
  }));
  if (d.title) items.push(T(ctx, d.title, { size: 3.8 * u, weight: 700, color: d.accent, maxW, maxLines: 2 }));
  if (d.address) items.push(T(ctx, d.address, { size: 3.2 * u, weight: 500, maxW, maxLines: 3 }));
  if (d.coords) items.push(T(ctx, d.coords, { size: 3 * u, weight: 500, color: 'rgba(255,255,255,.9)', maxW, maxLines: 1 }));
  if (d.petugas) items.push(T(ctx, 'Petugas: ' + d.petugas, { size: 3 * u, weight: 600, maxW, maxLines: 1 }));
  if (d.note) items.push(T(ctx, d.note, { size: 3 * u, weight: 500, color: 'rgba(255,255,255,.92)', maxW, maxLines: 3 }));
  return stack(ctx, items, 1.1 * u, u, true);
}

function tplKartu(ctx, W, H, d, u) {
  const cw = Math.min(W - 7 * u, 72 * u), pad = 3 * u, iw = cw - 2 * pad;
  const items = [];
  const lh = 5.5 * u, lw = logoSize(d.logo, lh, 3);
  if (d.title || lw) {
    const pillT = d.title ? T(ctx, d.title, { size: 2.9 * u, weight: 700, color: d.ink, maxW: iw - (lw ? lw + 2 * u : 0) - 3 * u, maxLines: 1, upper: true }) : null;
    const ph = pillT ? pillT.h + 1.4 * u : 0;
    const h = Math.max(ph, lw ? lh : 0);
    items.push({
      w: iw, h,
      draw(x, y) {
        if (pillT) { rr(ctx, x, y + (h - ph) / 2, pillT.w + 3 * u, ph, ph / 2); ctx.fillStyle = d.accent; ctx.fill(); pillT.draw(x + 1.5 * u, y + (h - ph) / 2 + 0.7 * u); }
        if (lw) ctx.drawImage(d.logo, x + iw - lw, y + (h - lh) / 2, lw, lh);
      }
    });
  }
  items.push(timeRow(ctx, d, u, {
    size: 10.5 * u, weight: 700, color: '#fff', gap: 2.4 * u, bar: null, maxSub: iw - 30 * u,
    lines: [
      { text: d.day, size: 3.4 * u, weight: 700, color: '#fff' },
      { text: d.dateStr + ' ' + d.tz, size: 3.1 * u, weight: 500, color: 'rgba(255,255,255,.75)' }
    ]
  }));
  const kv = kvRows(ctx, [['Lokasi', d.address, 3], ['Koordinat', d.coords, 1], ['Petugas', d.petugas, 1], ['Catatan', d.note, 3]], iw, 17 * u, u,
    { lsize: 2.4 * u, lcolor: d.accent, vsize: 3 * u, vcolor: '#fff', vweight: 500 });
  if (kv.length) { items.push(divider(ctx, iw, u, 'rgba(255,255,255,.16)')); items.push(...kv); }
  if (d.instansi) items.push(T(ctx, d.instansi, { size: 2.6 * u, weight: 600, color: 'rgba(255,255,255,.6)', maxW: iw, maxLines: 1 }));
  const inner = stack(ctx, items, 1.5 * u, u, false);
  const ch = inner.h + 2 * pad;
  return {
    w: cw, h: ch,
    draw(x, y) {
      ctx.save();
      ctx.shadowColor = 'rgba(0,0,0,.35)'; ctx.shadowBlur = 2.5 * u; ctx.shadowOffsetY = 0.5 * u;
      rr(ctx, x, y, cw, ch, 2.2 * u); ctx.fillStyle = 'rgba(12,15,20,.8)'; ctx.fill();
      ctx.restore();
      inner.draw(x + pad, y + pad);
    }
  };
}

function tplPita(ctx, W, H, d, u) {
  const padX = 4 * u, padY = 2.6 * u, colGap = 3 * u, divW = Math.max(1, 0.2 * u);
  const top = d.pos[0] === 't';
  const left = stack(ctx, [
    timeRow(ctx, d, u, { size: 9.5 * u, weight: 700, color: '#fff', gap: 0, lines: [] }),
    spacer(0.6 * u),
    T(ctx, [d.day, d.dateStr].filter(Boolean).join(', '), { size: 3 * u, weight: 600, color: '#fff', maxW: 34 * u, maxLines: 1 }),
    T(ctx, d.tz, { size: 2.7 * u, weight: 700, color: d.accent, maxW: 30 * u, maxLines: 1 })
  ], 0, u, false);
  const lh = 7 * u, lw = logoSize(d.logo, lh, 2.6);
  const instT = d.instansi ? T(ctx, d.instansi, { size: 2.5 * u, weight: 600, color: 'rgba(255,255,255,.8)', maxW: 24 * u, maxLines: 2 }) : null;
  const rightW = Math.max(lw, instT ? instT.w : 0);
  const rightH = (lw ? lh : 0) + (lw && instT ? 0.8 * u : 0) + (instT ? instT.h : 0);
  const midW = Math.max(20 * u, W - 2 * padX - left.w - 2 * colGap - divW - (rightW ? rightW + colGap : 0));
  const extra = [d.petugas && 'Petugas: ' + d.petugas, d.note].filter(Boolean).join(' · ');
  const mid = stack(ctx, [
    d.title && T(ctx, d.title, { size: 3.2 * u, weight: 700, color: d.accent, maxW: midW, maxLines: 1 }),
    d.address && T(ctx, d.address, { size: 3 * u, weight: 500, color: '#fff', maxW: midW, maxLines: 2 }),
    d.coords && T(ctx, d.coords, { size: 2.7 * u, weight: 500, color: 'rgba(255,255,255,.85)', maxW: midW, maxLines: 1 }),
    extra && T(ctx, extra, { size: 2.7 * u, weight: 500, color: 'rgba(255,255,255,.85)', maxW: midW, maxLines: 2 })
  ], 0.6 * u, u, false);
  const innerH = Math.max(left.h, mid.h, rightH);
  const h = innerH + 2 * padY;
  return {
    full: true, w: W, h,
    draw(x, y) {
      ctx.save();
      ctx.fillStyle = 'rgba(9,11,15,.8)'; ctx.fillRect(0, y, W, h);
      ctx.fillStyle = d.accent; ctx.fillRect(0, top ? y + h - 0.6 * u : y, W, 0.6 * u);
      const cy = y + padY;
      let cx = padX;
      left.draw(cx, cy + (innerH - left.h) / 2); cx += left.w + colGap;
      ctx.fillStyle = 'rgba(255,255,255,.22)'; ctx.fillRect(cx, cy, divW, innerH); cx += divW + colGap;
      if (mid.h) mid.draw(cx, cy + (innerH - mid.h) / 2);
      if (rightW) {
        const rx = W - padX - rightW;
        let ry = cy + (innerH - rightH) / 2;
        if (lw) { ctx.drawImage(d.logo, rx + rightW - lw, ry, lw, lh); ry += lh + 0.8 * u; }
        if (instT) instT.draw(rx, ry, 'right', rightW);
      }
      ctx.restore();
    }
  };
}

function tplAbsensi(ctx, W, H, d, u) {
  const pw = Math.min(W - 7 * u, 68 * u), px = 2.8 * u, py = 2.2 * u, iw = pw - 2 * px;
  const headT = T(ctx, d.title || 'Absensi', { size: 3.3 * u, weight: 800, color: d.ink, maxW: iw, maxLines: 1, upper: true });
  const hh = headT.h + 2.2 * u;
  const lh = 6.5 * u, lw = logoSize(d.logo, lh, 2.4);
  const tr = timeRow(ctx, d, u, {
    size: 12 * u, weight: 800, color: '#12161c', gap: 2.4 * u, bar: null, maxSub: Math.max(10 * u, iw - 32 * u - (lw ? lw + 2 * u : 0)),
    lines: [
      { text: d.day, size: 3.4 * u, weight: 700, color: '#12161c' },
      { text: d.dateStr + ' ' + d.tz, size: 3 * u, weight: 600, color: '#4b5563' }
    ]
  });
  const r1h = Math.max(tr.h, lw ? lh : 0);
  const row1 = { w: iw, h: r1h, draw(x, y) { tr.draw(x, y + (r1h - tr.h) / 2); if (lw) ctx.drawImage(d.logo, x + iw - lw, y + (r1h - lh) / 2, lw, lh); } };
  const kv = kvRows(ctx, [['Nama', d.petugas, 1], ['Instansi', d.instansi, 2], ['Lokasi', d.address, 3], ['Koordinat', d.coords, 1], ['Catatan', d.note, 2]], iw, 16 * u, u,
    { lsize: 2.4 * u, lcolor: '#6b7280', vsize: 2.9 * u, vcolor: '#12161c', vweight: 600 });
  const body = stack(ctx, [row1, kv.length && divider(ctx, iw, u, 'rgba(18,22,28,.14)'), ...kv], 1.3 * u, u, false);
  const ph = hh + body.h + 2 * py;
  return {
    w: pw, h: ph,
    draw(x, y) {
      ctx.save();
      ctx.shadowColor = 'rgba(0,0,0,.35)'; ctx.shadowBlur = 2.5 * u; ctx.shadowOffsetY = 0.5 * u;
      rr(ctx, x, y, pw, ph, 1.8 * u); ctx.fillStyle = 'rgba(255,255,255,.95)'; ctx.fill();
      ctx.restore();
      ctx.save();
      rr(ctx, x, y, pw, ph, 1.8 * u); ctx.clip();
      ctx.fillStyle = d.accent; ctx.fillRect(x, y, pw, hh);
      if (d.accent.toUpperCase() === '#FFFFFF') { ctx.fillStyle = 'rgba(18,22,28,.12)'; ctx.fillRect(x, y + hh - Math.max(1, .16 * u), pw, Math.max(1, .16 * u)); }
      headT.draw(x + px, y + 1.1 * u);
      body.draw(x + px, y + hh + py);
      ctx.restore();
    }
  };
}

function tplLaporan(ctx, W, H, d, u) {
  const tw = Math.min(W - 7 * u, 74 * u), lc = 19 * u, px = 1.5 * u, py = 1.1 * u, vc = tw - lc;
  const waktu = `${d.day ? d.day + ', ' : ''}${d.dateStr} ${d.time}${d.sec} ${d.tz}`;
  const rows = [['Waktu', waktu, 2], ['Lokasi', d.address, 3], ['Koordinat', d.coords, 1], ['Petugas', d.petugas, 1], ['Instansi', d.instansi, 2], ['Catatan', d.note, 3]].filter((r) => r[1]);
  const cells = rows.map(([k, v, n]) => {
    const lt = T(ctx, k, { size: 2.6 * u, weight: 700, cond: true, color: '#3b4552', maxW: lc - 2 * px, maxLines: 1, upper: true });
    const vt = T(ctx, v, { size: 2.9 * u, weight: 600, color: '#11151b', maxW: vc - 2 * px, maxLines: n });
    return { lt, vt, h: Math.max(lt.h, vt.h) + 2 * py };
  });
  const lh = 5.6 * u, lw = logoSize(d.logo, lh, 2.6);
  const ht = T(ctx, d.title || 'Laporan Kegiatan', { size: 3.3 * u, weight: 800, color: d.ink, maxW: tw - 2 * px - (lw ? lw + 2.5 * u : 0), maxLines: 2, upper: true });
  const hh = Math.max(ht.h, lw ? lh + 1.2 * u : 0) + 2 * py;
  const th = hh + cells.reduce((a, c) => a + c.h, 0);
  const rule = Math.max(1, 0.15 * u);
  return {
    w: tw, h: th,
    draw(x, y) {
      ctx.save();
      ctx.shadowColor = 'rgba(0,0,0,.35)'; ctx.shadowBlur = 2 * u; ctx.shadowOffsetY = 0.4 * u;
      rr(ctx, x, y, tw, th, 1.2 * u); ctx.fillStyle = 'rgba(255,255,255,.95)'; ctx.fill();
      ctx.restore();
      ctx.save();
      rr(ctx, x, y, tw, th, 1.2 * u); ctx.clip();
      ctx.fillStyle = d.accent; ctx.fillRect(x, y, tw, hh);
      ht.draw(x + px, y + (hh - ht.h) / 2);
      if (lw) drawLogo(ctx, d.logo, x + tw - px - lw - 0.6 * u, y + (hh - lh) / 2, lw, lh, true, u);
      let cy = y + hh;
      ctx.fillStyle = '#eceff3'; ctx.fillRect(x, cy, lc, th - hh);
      cells.forEach((c, i) => {
        ctx.fillStyle = 'rgba(17,21,27,.16)'; ctx.fillRect(x, cy, tw, rule);
        c.lt.draw(x + px, cy + (c.h - c.lt.h) / 2);
        c.vt.draw(x + lc + px, cy + (c.h - c.vt.h) / 2);
        cy += c.h;
      });
      ctx.fillStyle = 'rgba(17,21,27,.16)'; ctx.fillRect(x + lc, y + hh, rule, th - hh);
      ctx.restore();
    }
  };
}

function tplMinimal(ctx, W, H, d, u) {
  const maxW = Math.min(W - 8 * u, 84 * u);
  const l1 = `${d.dateStr} ${d.time}${d.sec} ${d.tz}${d.day ? ' · ' + d.day : ''}`;
  const extra = [d.petugas && 'Petugas: ' + d.petugas, d.note].filter(Boolean).join(' · ');
  return stack(ctx, [
    logoLine(ctx, d, u, 4.2 * u, maxW, { size: 2.7 * u, color: '#fff' }),
    d.title && T(ctx, d.title, { size: 2.9 * u, weight: 700, color: d.accent, maxW, maxLines: 1 }),
    T(ctx, l1, { size: 3.5 * u, weight: 700, color: '#fff', maxW, maxLines: 1 }),
    d.address && T(ctx, d.address, { size: 2.8 * u, weight: 500, color: '#fff', maxW, maxLines: 2 }),
    d.coords && T(ctx, d.coords, { size: 2.6 * u, weight: 500, color: 'rgba(255,255,255,.88)', maxW, maxLines: 1 }),
    extra && T(ctx, extra, { size: 2.6 * u, weight: 500, color: 'rgba(255,255,255,.88)', maxW, maxLines: 2 })
  ], 0.5 * u, u, true);
}

/*
 * Catatan: kartu dua warna seperti stempel "Catatan Kerja" di Timemark.
 * Ukuran diambil dari foto asli (u = 1% sisi pendek foto; di foto 1600×1200, 1u = 12 px).
 *
 *   ┌──────────────────────────────┐  header biru tua, 60% tembus pandang
 *   │ [logo]  NAMA INSTANSI        │  instansi: kuning, huruf besar, maks 2 baris
 *   │         Judul kegiatan       │  judul: putih
 *   ├══════════════════════════════┤  garis kuning
 *   │ >>>>>>>>>>>>>>>>>>>>>>>>>>>> │  deretan panah
 *   │ 18:39  Kamis                 │  badan biru, 65% tembus pandang
 *   │        15 Oktober 2026       │
 *   │ ▮  Alamat … maks 3 baris     │  penanda merah
 *   └──────────────────────────────┘
 */
const CAT = {
  // warna (ubah di sini). Angka terakhir rgba = kepekatan: 1 = padat, 0 = bening
  head: 'rgba(8, 22, 114, 0.6)',
  body: 'rgba(26, 56, 227, 0.65)',
  yellow: '#FCEC5C',
  white: '#FFFFFF',
  chevron: 'rgba(205, 200, 160, 0.9)',
  marker: '#E20A1A',
  plate: '#FFFFFF',
  // huruf (dibundel di aplikasi, lihat styles/fonts.css)
  text: '"Roboto Condensed", "Barlow Condensed", "Arial Narrow", sans-serif',
  time: '"Saira Extra Condensed", "Roboto Condensed", "Arial Narrow", sans-serif'
};

function tplCatatan(ctx, W, H, d, u) {
  const font = (w, s, fam) => { ctx.font = `${w} ${s}px ${fam || CAT.text}`; };
  const CAP = 0.711;                           // tinggi huruf kapital Roboto Condensed per ukuran huruf
  const side = 1.75 * u;                       // jarak teks ke tepi kanan
  const sInst = 4.08 * u, sText = 3.6 * u;     // ukuran huruf instansi / teks lain

  /* ---------- jam + hari/tanggal (diukur dulu: menentukan lebar kartu) ---------- */
  const sTime = 10.6 * u;
  font(400, sTime, CAT.time);
  const TX = 0.95;                             // angka jam sedikit dipadatkan, seperti aslinya
  const tm = ctx.measureText(d.time);
  const digitH = tm.actualBoundingBoxAscent || sTime * 0.7;
  const timeX = 2 * u + (tm.actualBoundingBoxLeft || 0) * TX;   // tinta angka mulai 2u dari kiri
  let timeR = timeX + (tm.actualBoundingBoxRight || tm.width) * TX;
  let secW = 0;
  if (d.sec) { font(400, sTime * 0.42, CAT.time); secW = ctx.measureText(d.sec).width * TX; timeR += 0.3 * u + secW; }
  const digitTop = 4.75 * u;                   // dari atas badan
  const timeBase = digitTop + digitH;
  const sideX = timeR + 2.15 * u;
  const dateText = ((d.vars && d.vars.dateLong) || d.dateStr || '').replace(/^(\d)\s/, '0$1 ');   // "06 Juni 2026"
  font(400, sText);
  const sideNeed = Math.max(ctx.measureText(dateText).width, d.day ? ctx.measureText(d.day).width : 0);

  // lebar kartu: 47.8u seperti aslinya, melebar sedikit bila tanggal panjang ("30 September 2026")
  const pw = Math.min(W - 4 * u, Math.max(47.8 * u, sideX + sideNeed + side));
  const sideW = pw - sideX - side;
  const day = d.day ? wrap(ctx, d.day, sideW, 1)[0] : '';
  const date = wrap(ctx, dateText, sideW, 1)[0];

  /* ---------- header ---------- */
  const plate = 11.2 * u, plateX = 0.58 * u;   // pelat logo putih (persegi)
  const hasLogo = !!(d.logo && (d.logo.naturalWidth || d.logo.width));
  const tx = hasLogo ? plateX + plate + 1.75 * u : 2 * u;
  const tw = pw - tx - side;
  const head = [];                             // { text, size, color, y = garis dasar dari atas huruf pertama }
  font(700, sInst);
  (d.instansi ? wrap(ctx, d.instansi.toUpperCase(), tw, 3) : []).forEach((t, i) =>
    head.push({ text: t, size: sInst, color: CAT.yellow, y: i ? head[head.length - 1].y + 4.83 * u : sInst * CAP }));
  font(700, sText);
  (d.title ? wrap(ctx, d.title, tw, 2) : []).forEach((t, i) => {
    const prev = head[head.length - 1];
    head.push({ text: t, size: sText, color: CAT.white, y: !prev ? sText * CAP : prev.y + (i ? 4.25 * u : 4.96 * u) });
  });
  const textH = head.length ? head[head.length - 1].y : 0;
  const hasHead = hasLogo || head.length > 0;
  const hh = hasHead ? Math.max(hasLogo ? 18.2 * u : 0, textH + 5.6 * u) : 0;
  const lineH = hasHead ? 0.46 * u : 0;        // garis kuning

  /* ---------- alamat & baris lain ---------- */
  font(400, sText);
  const rowX = 5.05 * u, rowW = pw - rowX - side, pitch = 4.25 * u;
  const rows = [];                             // { text, y, mark }
  let y = timeBase + 5.9 * u - pitch;
  const addRows = (text, max, mark) => wrap(ctx, text, rowW, max).forEach((t, i) => { y += pitch; rows.push({ text: t, y, mark: mark && i === 0 }); });
  if (d.address) addRows(d.address, 3, true);
  if (d.coords) addRows(d.coords, 1);
  if (d.petugas) addRows('Petugas: ' + d.petugas, 1);
  if (d.note) addRows(d.note, 2);
  const bh = rows.length ? y + 4.2 * u : timeBase + 3.5 * u;
  const ph = hh + lineH + bh;

  return {
    w: pw, h: ph,
    draw(x, y0) {
      const R = Math.round;
      const top = R(y0), left = R(x), right = R(x + pw), bottom = R(y0 + ph);
      const hb = R(y0 + hh), lb = R(y0 + hh + lineH);   // batas header / garis (piksel bulat: tanpa celah)
      ctx.save();
      rr(ctx, left, top, right - left, bottom - top, 0.67 * u); ctx.clip();
      if (hasHead) {
        ctx.fillStyle = CAT.head; ctx.fillRect(left, top, right - left, hb - top);
        ctx.fillStyle = CAT.yellow; ctx.fillRect(left, hb, right - left, lb - hb);
      }
      ctx.fillStyle = CAT.body; ctx.fillRect(left, lb, right - left, bottom - lb);
      ctx.restore();

      ctx.save();
      ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
      if (hasLogo) {
        const px = x + plateX, py = y0 + (hh - plate) / 2;
        rr(ctx, px, py, plate, plate, 0.35 * u); ctx.fillStyle = CAT.plate; ctx.fill();
        const iw = d.logo.naturalWidth || d.logo.width, ih = d.logo.naturalHeight || d.logo.height;
        const box = plate - 0.8 * u, k = Math.min(box / iw, box / ih);
        ctx.drawImage(d.logo, px + (plate - iw * k) / 2, py + (plate - ih * k) / 2, iw * k, ih * k);
      }
      const t0 = y0 + (hh - textH) / 2 + 0.17 * u;   // blok teks di tengah header
      head.forEach((l) => { font(700, l.size); ctx.fillStyle = l.color; ctx.fillText(l.text, x + tx, t0 + l.y); });

      const by = lb;                           // atas badan
      drawChevrons(ctx, x + 0.75 * u, by + 0.8 * u, pw - 1.2 * u, 1 * u, u, CAT.chevron);

      ctx.save();
      ctx.translate(x, by + timeBase); ctx.scale(TX, 1);
      font(400, sTime, CAT.time); ctx.fillStyle = CAT.yellow;
      ctx.fillText(d.time, timeX / TX, 0);
      if (d.sec) { font(400, sTime * 0.42, CAT.time); ctx.fillText(d.sec, (timeR - secW) / TX, 0); }
      ctx.restore();
      font(400, sText); ctx.fillStyle = CAT.white;
      if (day) ctx.fillText(day, x + sideX, by + digitTop + sText * CAP + 0.15 * u);
      ctx.fillText(date, x + sideX, by + timeBase);

      rows.forEach((r) => {
        if (r.mark) { ctx.fillStyle = CAT.marker; rr(ctx, x + 1.83 * u, by + r.y - sText * CAP / 2 - 1.08 * u, u, 2 * u, 0.15 * u); ctx.fill(); }
        ctx.fillStyle = CAT.white; ctx.fillText(r.text, x + rowX, by + r.y);
      });
      ctx.restore();
    }
  };
}

/* panah ">" berulang selebar w, tinggi h */
function drawChevrons(ctx, x, y, w, h, u, color) {
  const step = 1.17 * u, cw = 0.78 * u;
  const n = Math.floor((w - cw) / step) + 1;
  ctx.save();
  ctx.beginPath();
  for (let i = 0; i < n; i++) {
    const cx = x + i * step;
    ctx.moveTo(cx, y); ctx.lineTo(cx + cw, y + h / 2); ctx.lineTo(cx, y + h);
  }
  ctx.strokeStyle = color; ctx.lineWidth = 0.26 * u; ctx.lineJoin = 'miter'; ctx.lineCap = 'butt';
  ctx.stroke();
  ctx.restore();
}

const TEMPLATES = [
  { id: 'catatan', name: 'Catatan', fn: tplCatatan, margin: 2 },
  { id: 'klasik', name: 'Klasik', fn: tplKlasik, align: true },
  { id: 'kartu', name: 'Kartu', fn: tplKartu },
  { id: 'pita', name: 'Pita', fn: tplPita },
  { id: 'absensi', name: 'Absensi', fn: tplAbsensi },
  { id: 'laporan', name: 'Laporan', fn: tplLaporan },
  { id: 'minimal', name: 'Minimal', fn: tplMinimal, align: true }
];

export { TEMPLATES };
