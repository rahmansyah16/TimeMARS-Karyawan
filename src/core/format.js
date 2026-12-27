/* Indonesian date/time formatting and small parsing helpers. */

export const DAYS = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
export const MON_S = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
export const MON_L = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];

export const p2 = (n) => String(n).padStart(2, '0');

/* WIB / WITA / WIT, otherwise GMT+x */
export function tzLabel(d) {
  const off = -d.getTimezoneOffset();
  if (off === 420) return 'WIB';
  if (off === 480) return 'WITA';
  if (off === 540) return 'WIT';
  const a = Math.abs(off);
  return 'GMT' + (off >= 0 ? '+' : '-') + Math.floor(a / 60) + (a % 60 ? ':' + p2(a % 60) : '');
}

export function fmtLong(d) {
  return `${DAYS[d.getDay()]}, ${d.getDate()} ${MON_L[d.getMonth()]} ${d.getFullYear()} ${p2(d.getHours())}:${p2(d.getMinutes())}:${p2(d.getSeconds())} ${tzLabel(d)}`;
}

/* tag: e.g. the team, TimeMARS_PEMORSIAN_20261214_060000.jpg */
export function fileName(d, tag) {
  return `TimeMARS_${tag ? tag + '_' : ''}${d.getFullYear()}${p2(d.getMonth() + 1)}${p2(d.getDate())}_${p2(d.getHours())}${p2(d.getMinutes())}${p2(d.getSeconds())}.jpg`;
}

/* accepts "106.8" and "106,8" */
export function num(v) {
  if (v === null || v === undefined) return null;
  const n = parseFloat(String(v).trim().replace(',', '.'));
  return Number.isFinite(n) ? n : null;
}

export function withTimeout(p, ms) {
  return Promise.race([p, new Promise((_, rej) => setTimeout(() => rej(new Error('timeout')), ms))]);
}
