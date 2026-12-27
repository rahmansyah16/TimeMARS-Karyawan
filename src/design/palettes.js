/* Color palettes for the generator, including one taken from a picture. */
import { lum, mix, satur, rgbHex, colorDist, inkOn } from '../core/color.js';

const PALETTES = [
  { id: 'kuning', name: 'Konstruksi', bg: '#15181D', accent: '#FFC21A', ink: '#FFFFFF', muted: '#B9C0CA' },
  { id: 'hijau', name: 'Hijau gizi', bg: '#0D3B2E', accent: '#4ADE80', ink: '#F2FFF8', muted: '#A7D9C2' },
  { id: 'biru', name: 'Samudra', bg: '#0E2A47', accent: '#38BDF8', ink: '#F0F8FF', muted: '#9EC3E6' },
  { id: 'bata', name: 'Bata', bg: '#3A140F', accent: '#FF7A45', ink: '#FFF5F0', muted: '#E6B7A6' },
  { id: 'ungu', name: 'Anggur', bg: '#2A1240', accent: '#C084FC', ink: '#FBF5FF', muted: '#CDB4E6' },
  { id: 'toska', name: 'Toska', bg: '#053B3F', accent: '#2DD4BF', ink: '#F0FFFD', muted: '#9FD8D2' },
  { id: 'jingga', name: 'Jingga', bg: '#1F1308', accent: '#FF9F1C', ink: '#FFF8EE', muted: '#D9C2A3' },
  { id: 'mono', name: 'Hitam putih', bg: '#000000', accent: '#FFFFFF', ink: '#FFFFFF', muted: '#BDBDBD' },
  { id: 'kertas', name: 'Kertas merah', bg: '#FFFFFF', accent: '#E11D48', ink: '#111827', muted: '#5B6472' },
  { id: 'langit', name: 'Langit', bg: '#F4F8FF', accent: '#2563EB', ink: '#0F1B33', muted: '#51607A' },
  { id: 'merahputih', name: 'Merah putih', bg: '#FFFFFF', accent: '#D7263D', ink: '#1A1A1A', muted: '#5E5E5E' }
].map(finishPalette);
function finishPalette(p) {
  const light = lum(p.bg) > 0.6;
  const solid = lum(p.accent) > 0.9 ? (light ? '#111111' : '#FFC21A') : p.accent;
  return {
    ...p, light, solid, onSolid: inkOn(solid), onAccent: inkOn(p.accent),
    bg2: mix(p.bg, p.ink, 0.12),
    accPanel: Math.abs(lum(p.accent) - lum(p.bg)) < 0.25 ? p.ink : p.accent,
    accLight: lum(solid) > 0.62 ? mix(solid, '#000000', 0.38) : solid
  };
}
function extractColors(img, maxN) {
  const iw = img.naturalWidth || img.width, ih = img.naturalHeight || img.height;
  const k = 72 / Math.max(iw, ih);
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(iw * k)); c.height = Math.max(1, Math.round(ih * k));
  const g = c.getContext('2d', { willReadFrequently: true });
  g.drawImage(img, 0, 0, c.width, c.height);
  const data = g.getImageData(0, 0, c.width, c.height).data;
  const buckets = new Map();
  for (let i = 0; i < data.length; i += 4) {
    if (data[i + 3] < 128) continue;
    const key = ((data[i] >> 4) << 8) | ((data[i + 1] >> 4) << 4) | (data[i + 2] >> 4);
    const bk = buckets.get(key) || { n: 0, r: 0, g: 0, b: 0 };
    bk.n++; bk.r += data[i]; bk.g += data[i + 1]; bk.b += data[i + 2];
    buckets.set(key, bk);
  }
  const list = [...buckets.values()].map((bk) => ({ n: bk.n, hex: rgbHex(bk.r / bk.n, bk.g / bk.n, bk.b / bk.n) })).sort((a, b) => b.n - a.n);
  const out = [];
  for (const cnd of list) {
    if (out.every((o) => colorDist(o.hex, cnd.hex) > 52)) out.push(cnd);
    if (out.length >= (maxN || 8)) break;
  }
  return out;
}
function paletteFromColors(cols) {
  if (!cols || !cols.length) return null;
  const bg = (cols.find((c) => lum(c.hex) < 0.35) || cols[0]).hex;
  const light = lum(bg) > 0.6;
  const ink = light ? '#111827' : '#FFFFFF';
  const cand = cols.filter((c) => c.hex !== bg && Math.abs(lum(c.hex) - lum(bg)) > 0.18).sort((a, b) => satur(b.hex) - satur(a.hex));
  const accent = cand.length && satur(cand[0].hex) > 0.22 ? cand[0].hex : (light ? '#2563EB' : '#FFC21A');
  return finishPalette({ id: 'img', name: 'Dari gambar', bg, accent, ink, muted: mix(ink, bg, 0.35) });
}

export { PALETTES, finishPalette, extractColors, paletteFromColors };
