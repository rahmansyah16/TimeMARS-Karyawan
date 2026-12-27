/* Guards for data that comes from files, codes or storage. */

export const clampN = (v, lo, hi, def) => {
  const n = Number(v);
  return Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : def;
};

/* a string without control characters, at most `max` long */
export const sstr = (v, max, def = '') =>
  (typeof v === 'string' ? v : def).replace(/[\u0000-\u0009\u000b-\u001f]/g, ' ').slice(0, max);
