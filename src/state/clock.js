/* The time printed on stamps: the phone's clock, or a date and time the user typed in. */
import { S } from './settings.js';
import { p2 } from '../core/format.js';

/* "2026-10-15T18:39" → Date in the phone's time zone (seconds 00), or null */
export function parseLocal(v) {
  const m = String(v || '').match(/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/);
  if (!m) return null;
  const d = new Date(+m[1], +m[2] - 1, +m[3], +m[4], +m[5], 0, 0);
  return Number.isNaN(d.getTime()) || d.getDate() !== +m[3] ? null : d;
}

export const toLocalValue = (d) => `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}T${p2(d.getHours())}:${p2(d.getMinutes())}`;

/* the typed time while "Manual" is on, otherwise null */
export const manualTime = () => (S.timeMode === 'manual' ? parseLocal(S.manualAt) : null);

/* the time for a stamp drawn right now */
export const stampNow = () => manualTime() || new Date();
