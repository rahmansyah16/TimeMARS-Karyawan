/* Reads capture time and GPS position from a JPEG's EXIF block. */

function readExif(buf) {
  const out = {};
  const v = new DataView(buf);
  if (v.byteLength < 4 || v.getUint16(0) !== 0xFFD8) return out;
  let off = 2;
  while (off + 4 <= v.byteLength) {
    if (v.getUint8(off) !== 0xFF) break;
    const marker = v.getUint8(off + 1);
    if (marker === 0xDA || marker === 0xD9) break;
    const len = v.getUint16(off + 2);
    if (marker === 0xE1 && off + 10 <= v.byteLength && v.getUint32(off + 4) === 0x45786966) { parseTiff(v, off + 10, out); break; }
    off += 2 + len;
  }
  return out;
}
function parseTiff(v, t, out) {
  try {
    const le = v.getUint16(t) === 0x4949;
    const u16 = (o) => v.getUint16(o, le), u32 = (o) => v.getUint32(o, le);
    if (u16(t + 2) !== 42) return;
    const SZ = { 1: 1, 2: 1, 3: 2, 4: 4, 5: 8, 7: 1, 9: 4, 10: 8 };
    const ifd = (o) => {
      const tags = {};
      if (o + 2 > v.byteLength) return tags;
      const n = u16(o);
      for (let i = 0; i < n; i++) {
        const e = o + 2 + i * 12;
        if (e + 12 > v.byteLength) break;
        tags[u16(e)] = { type: u16(e + 2), count: u32(e + 4), valOff: e + 8 };
      }
      return tags;
    };
    const at = (tag) => ((SZ[tag.type] || 1) * tag.count <= 4 ? tag.valOff : t + u32(tag.valOff));
    const str = (tag) => { const o = at(tag); let s = ''; for (let i = 0; i < tag.count && o + i < v.byteLength; i++) { const c = v.getUint8(o + i); if (!c) break; s += String.fromCharCode(c); } return s; };
    const rat = (o) => u32(o) / (u32(o + 4) || 1);
    const ifd0 = ifd(t + u32(t + 4));
    const parseDate = (s) => {
      const m = s.match(/(\d{4}):(\d{2}):(\d{2})[ T](\d{2}):(\d{2}):(\d{2})/);
      if (!m || +m[1] < 1990) return null;
      const d = new Date(+m[1], +m[2] - 1, +m[3], +m[4], +m[5], +m[6]);
      return isNaN(d) ? null : d;
    };
    if (ifd0[0x8769]) {
      const ex = ifd(t + u32(ifd0[0x8769].valOff));
      const dt = ex[0x9003] || ex[0x9004];
      if (dt) out.date = parseDate(str(dt));
    }
    if (!out.date && ifd0[0x0132]) out.date = parseDate(str(ifd0[0x0132]));
    if (!out.date) delete out.date;
    if (ifd0[0x8825]) {
      const g = ifd(t + u32(ifd0[0x8825].valOff));
      if (g[2] && g[4]) {
        const la = at(g[2]), lo = at(g[4]);
        let lat = rat(la) + rat(la + 8) / 60 + rat(la + 16) / 3600;
        let lng = rat(lo) + rat(lo + 8) / 60 + rat(lo + 16) / 3600;
        if (g[1] && str(g[1]).toUpperCase() === 'S') lat = -lat;
        if (g[3] && str(g[3]).toUpperCase() === 'W') lng = -lng;
        if (Number.isFinite(lat) && Number.isFinite(lng) && (lat || lng) && Math.abs(lat) <= 90 && Math.abs(lng) <= 180) out.gps = { lat, lng };
      }
    }
  } catch (e) { /* malformed EXIF: ignore */ }
}

export { readExif };
