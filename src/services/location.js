/*
 * Where the photo is taken: live GPS (hosted copy) or a typed / saved place.
 * Emits 'location' whenever the status or address changes.
 */
import { S, changed } from '../state/settings.js';
import { emit } from '../core/events.js';
import { num } from '../core/format.js';
import { IN_CLAUDE } from '../core/platform.js';
import { toast } from '../ui/toast.js';

export const gps = { status: 'idle', lat: null, lng: null, acc: null, geoFail: false, geoBusy: false, lastGeoT: 0 };

export const gpsBlocked = () => gps.status === 'denied' || gps.status === 'unavailable' || gps.status === 'blocked';
export const effMode = () => (S.locMode === 'auto' && !gpsBlocked() ? 'auto' : 'manual');
export const activePlace = () => S.places.find((p) => p.id === S.activePlace) || null;

const locChanged = () => emit('location');

export function currentLoc() {
  if (effMode() === 'auto') {
    if (gps.status === 'ok') {
      /* an auto-filled address from somewhere else (e.g. no signal to refresh it) is left off rather than shown wrong */
      const stale = !S.addrDirty && S.addrAt && distM(S.addrAt, gps) > 300;
      return { lat: gps.lat, lng: gps.lng, address: stale ? '' : S.address, src: 'gps' };
    }
    return { lat: null, lng: null, address: S.address, src: 'wait' };
  }
  const lat = num(S.lat), lng = num(S.lng);
  const ok = lat != null && lng != null && Math.abs(lat) <= 90 && Math.abs(lng) <= 180;
  return { lat: ok ? lat : null, lng: ok ? lng : null, address: S.address, src: 'manual' };
}

export function startGps() {
  if (IN_CLAUDE) { gps.status = 'blocked'; return locChanged(); }
  if (!('geolocation' in navigator)) { gps.status = 'unavailable'; return locChanged(); }
  gps.status = 'waiting'; locChanged();
  try {
    navigator.geolocation.watchPosition((p) => {
      gps.status = 'ok'; gps.lat = p.coords.latitude; gps.lng = p.coords.longitude; gps.acc = p.coords.accuracy;
      locChanged(); maybeGeocode(false);
    }, (err) => {
      if (gps.status === 'ok') return;
      gps.status = err.code === 1 ? 'denied' : err.code === 3 ? 'timeout' : 'unavailable';
      locChanged();
    }, { enableHighAccuracy: true, maximumAge: 5000, timeout: 25000 });
  } catch (e) { gps.status = 'unavailable'; locChanged(); }
  window.addEventListener('online', () => { gps.geoFail = false; maybeGeocode(false); });
}

export function distM(a, b) {
  const R = 6371000, toR = Math.PI / 180;
  const dLat = (b.lat - a.lat) * toR, dLng = (b.lng - a.lng) * toR;
  const s = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * toR) * Math.cos(b.lat * toR) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(s));
}

/* "Jalan …, Desa, Kecamatan, Kota, Provinsi, Kode pos" from an OpenStreetMap answer */
function fmtAddr(j) {
  const a = (j && j.address) || {};
  const parts = [];
  const add = (s) => { if (s && !parts.includes(s)) parts.push(s); };
  add([a.road, a.house_number].filter(Boolean).join(' '));
  add(a.village || a.suburb || a.neighbourhood || a.hamlet || a.quarter);
  add(a.city_district || a.district || a.subdistrict);
  add(a.city || a.town || a.municipality || a.county || a.regency);
  add(a.state);
  add(a.postcode);
  return parts.length ? parts.join(', ') : (j && j.display_name) || '';
}

export async function reverseGeocode(lat, lng) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 8000);
  try {
    const r = await fetch(`https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${lat}&lon=${lng}&zoom=18&addressdetails=1&accept-language=id`, { signal: ctrl.signal });
    if (!r.ok) throw new Error('HTTP ' + r.status);
    return fmtAddr(await r.json());
  } finally { clearTimeout(timer); }
}

/* look the address up again when the phone moved, at most every 12 s */
export async function maybeGeocode(force) {
  if (IN_CLAUDE || effMode() !== 'auto' || gps.status !== 'ok' || gps.geoBusy) return;
  if (!force && S.addrDirty) return;
  const now = Date.now();
  if (!force && gps.geoFail && now - gps.lastGeoT < 60000) return;
  if (!force && S.addrAt && S.address && distM(S.addrAt, gps) < 40) return;
  if (!force && now - gps.lastGeoT < 12000) return;
  gps.geoBusy = true; gps.lastGeoT = now;
  const at = { lat: gps.lat, lng: gps.lng };
  try {
    const addr = await reverseGeocode(at.lat, at.lng);
    gps.geoFail = false;
    if (addr && (force || !S.addrDirty)) { S.address = addr; S.addrAt = at; S.addrDirty = false; changed(); locChanged(); }
    else locChanged();
  } catch (e) {
    gps.geoFail = true; locChanged();
    if (force) toast('Alamat otomatis tidak tersedia. Tulis alamat secara manual.');
  } finally { gps.geoBusy = false; }
}

/* text and state for the location chip in the header */
export function locationStatus() {
  if (effMode() === 'auto' && gps.status === 'ok') return { state: 'ok', text: `GPS ±${Math.max(1, Math.round(gps.acc || 0))} m` };
  if (effMode() === 'auto') return { state: 'wait', text: gps.status === 'timeout' ? 'Sinyal GPS lemah' : 'Mencari GPS…' };
  const loc = currentLoc(), pl = activePlace();
  if (loc.address || loc.lat != null) return { state: 'manual', text: pl ? pl.name : 'Lokasi manual' };
  return { state: 'none', text: 'Atur lokasi' };
}
