/* Key-value storage in IndexedDB (saved designs, which can hold images; photos waiting to be sent). */
import { APP_ID } from './app-id.js';

let dbp = null;
const open = () => dbp || (dbp = new Promise((res, rej) => {
  try {
    const r = indexedDB.open(APP_ID, 1);
    r.onupgradeneeded = () => r.result.createObjectStore('kv');
    r.onsuccess = () => res(r.result);
    r.onerror = () => rej(r.error);
  } catch (e) { rej(e); }
}));

export const kv = {
  async get(k) {
    const db = await open();
    return new Promise((res, rej) => {
      const q = db.transaction('kv').objectStore('kv').get(k);
      q.onsuccess = () => res(q.result);
      q.onerror = () => rej(q.error);
    });
  },
  /* every key that starts with prefix, oldest first (keys are written with a time prefix) */
  async keys(prefix) {
    const db = await open();
    return new Promise((res, rej) => {
      const q = db.transaction('kv').objectStore('kv').getAllKeys();
      q.onsuccess = () => res(q.result.filter((k) => String(k).startsWith(prefix)).sort());
      q.onerror = () => rej(q.error);
    });
  },
  async del(k) {
    const db = await open();
    return new Promise((res, rej) => {
      const tx = db.transaction('kv', 'readwrite');
      tx.objectStore('kv').delete(k);
      tx.oncomplete = () => res();
      tx.onerror = () => rej(tx.error);
    });
  },
  async set(k, v) {
    const db = await open();
    return new Promise((res, rej) => {
      const tx = db.transaction('kv', 'readwrite');
      tx.objectStore('kv').put(v, k);
      tx.oncomplete = () => res();
      tx.onerror = () => rej(tx.error);
    });
  }
};
