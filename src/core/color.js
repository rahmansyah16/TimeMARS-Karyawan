/* Color helpers. Colors are '#RRGGBB' strings throughout the app. */

const NAMED = { white: '#FFFFFF', black: '#000000' };

/* normalise any accepted color to '#RRGGBB', or return def */
export function col(c, def) {
  if (typeof c !== 'string') return def;
  const v = c.trim();
  if (NAMED[v.toLowerCase()]) return NAMED[v.toLowerCase()];
  if (/^#[0-9a-f]{3}$/i.test(v)) return '#' + v.slice(1).split('').map((x) => x + x).join('').toUpperCase();
  if (/^#[0-9a-f]{6}([0-9a-f]{2})?$/i.test(v)) return v.slice(0, 7).toUpperCase();
  return def;
}

export function rgba(hex, a) {
  if (!hex) return 'transparent';
  if (a == null || a >= 1) return hex;
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${Math.max(0, a)})`;
}

export function hexRgb(h) { const n = parseInt(String(h).slice(1, 7), 16) || 0; return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; }
export function rgbHex(r, g, b) { return '#' + [r, g, b].map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('').toUpperCase(); }
export function lum(h) { const [r, g, b] = hexRgb(h); return (0.299 * r + 0.587 * g + 0.114 * b) / 255; }
export function mix(a, b, t) { const A = hexRgb(a), B = hexRgb(b); return rgbHex(A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t, A[2] + (B[2] - A[2]) * t); }
export function satur(h) { const [r, g, b] = hexRgb(h).map((v) => v / 255); const mx = Math.max(r, g, b), mn = Math.min(r, g, b); return mx === 0 ? 0 : (mx - mn) / mx; }
export function colorDist(a, b) { const A = hexRgb(a), B = hexRgb(b); return Math.hypot(A[0] - B[0], A[1] - B[1], A[2] - B[2]); }

/* readable text color on top of a background */
export function inkOn(hex) {
  const n = parseInt(hex.slice(1), 16);
  const L = (0.299 * ((n >> 16) & 255) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255;
  return L > 0.6 ? '#15120a' : '#ffffff';
}
