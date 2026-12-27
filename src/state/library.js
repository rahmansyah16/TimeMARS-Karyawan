/*
 * Saved designs ("Template saya"), stored in IndexedDB.
 * Emits 'library' whenever the list changes.
 */
import { S, persist } from './settings.js';
import { emit } from '../core/events.js';
import { kv } from '../core/storage.js';
import { APP_ID } from '../core/app-id.js';
import { sanitizeAny } from '../stamp/design-model.js';
import { toast } from '../ui/toast.js';

let loaded = false;
export const isLoaded = () => loaded;

export const customById = (id) => (S.custom || []).find((c) => c.id === id) || null;

/* designs change only on deliberate actions (save, import, delete), so write straight away */
export async function persistCustom() {
  try { await kv.set('custom', S.custom); try { localStorage.removeItem(APP_ID + '.custom.v1'); } catch (e) { /* ignore */ } }
  catch (e) {
    try { localStorage.setItem(APP_ID + '.custom.v1', JSON.stringify(S.custom)); }
    catch (e2) { toast('Penyimpanan HP penuh. Hapus desain yang tidak dipakai.'); }
  }
}

/* read designs (IndexedDB → localStorage fallback → old settings field) */
export async function loadCustom() {
  let list = null;
  try { list = await kv.get('custom'); } catch (e) { list = null; }
  if (!Array.isArray(list)) { try { list = JSON.parse(localStorage.getItem(APP_ID + '.custom.v1') || 'null'); } catch (e) { list = null; } }
  const legacy = !Array.isArray(list);
  if (legacy) list = S.custom || [];
  S.custom = list.map((c) => { try { return c && c.id ? { id: String(c.id), spec: sanitizeAny(c.spec) } : null; } catch (e) { return null; } }).filter(Boolean);
  loaded = true;
  persist();
  if (legacy && S.custom.length) persistCustom();
  emit('library');
}

export function addCustom(spec, fieldVals) {
  const id = 'c' + Date.now().toString(36) + Math.floor(Math.random() * 99);
  S.custom.push({ id, spec });
  if (fieldVals) S.fieldVals[id] = fieldVals;
  persistCustom();
  emit('library');
  return id;
}

export function replaceCustom(id, spec, fieldVals) {
  const ct = customById(id);
  if (!ct) return null;
  ct.spec = spec;
  if (fieldVals) S.fieldVals[id] = { ...(S.fieldVals[id] || {}), ...fieldVals };
  persistCustom();
  emit('library');
  return id;
}

/* remove; returns a function that puts it back */
export function removeCustom(ct) {
  const i = S.custom.indexOf(ct);
  if (i < 0) return () => {};
  const vals = S.fieldVals[ct.id], wasActive = S.tpl === ct.id;
  S.custom.splice(i, 1); delete S.fieldVals[ct.id];
  if (wasActive) S.tpl = 'klasik';
  persistCustom(); persist(); emit('library');
  return () => {
    S.custom.splice(i, 0, ct);
    if (vals) S.fieldVals[ct.id] = vals;
    if (wasActive) S.tpl = ct.id;
    persistCustom(); persist(); emit('library');
  };
}

/* ---------- older design codes (CAPWAKTU1/2) and design files (.json) ---------- */
/* accepts a code, raw JSON, or the contents of a design file; new shares use state/share.js */
export function decodeTpl(code) {
  const t = String(code || '').trim();
  if (t.startsWith('{')) return sanitizeAny(JSON.parse(t));
  const m = t.match(/CAPWAKTU[12]:([A-Za-z0-9+/=\s]+)/);
  if (!m) throw new Error('format');
  const bin = atob(m[1].replace(/\s+/g, ''));
  return sanitizeAny(JSON.parse(new TextDecoder().decode(Uint8Array.from(bin, (c) => c.charCodeAt(0)))));
}
