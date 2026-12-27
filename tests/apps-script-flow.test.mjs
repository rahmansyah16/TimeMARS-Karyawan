/*
 * apps-script/Code.gs end to end against small in-memory stand-ins for Drive, Sheets,
 * triggers and Fonnte: setup, receiving photos, folder creation, the timed checks and WA.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

function makeGoogle(rootId) {
  let seq = 0;
  const folders = new Map();
  const mkFolder = (name, parent) => {
    const f = {
      id: 'f' + (++seq), name, parent, kids: [], files: [],
      getName: () => f.name, getUrl: () => 'https://drive.google.com/drive/folders/' + f.id,
      getFoldersByName: (n) => iter(f.kids.filter((k) => k.name === n)),
      createFolder: (n) => { const k = mkFolder(n, f); f.kids.push(k); return k; },
      getFilesByName: (n) => iter(f.files.filter((x) => x.name === n)),
      getFiles: () => iter(f.files),
      createFile: (blob) => { const x = { name: blob.name, bytes: blob.bytes, desc: '', setDescription: (d) => { x.desc = d; }, getUrl: () => 'https://drive.google.com/file/d/x' + (++seq), getName: () => x.name }; f.files.push(x); return x; }
    };
    folders.set(f.id, f);
    return f;
  };
  const iter = (a) => { let i = 0; return { hasNext: () => i < a.length, next: () => a[i++] }; };
  const root = mkFolder('Dokumentasi', null);
  folders.set(rootId, root);

  const sheets = new Map();
  const mkSheet = (name) => {
    const rows = [];
    const sh = {
      name, rows,
      getDataRange: () => ({ getValues: () => rows.map((r) => r.slice()), getDisplayValues: () => rows.map((r) => r.map((v) => String(v).replace(/^'/, ''))) }),
      getRange: (r, c, nr) => ({
        setValues: (vals) => { vals.forEach((row, i) => { rows[r - 1 + i] = rows[r - 1 + i] || []; row.forEach((v, j) => { rows[r - 1 + i][c - 1 + j] = v; }); }); return { setFontWeight() {} }; },
        setNumberFormat() {}, clearContent() { for (let i = r - 1; i < r - 1 + nr; i++) if (rows[i]) rows[i] = []; }
      }),
      setFrozenRows() {}, setColumnWidth() {}, appendRow: (row) => rows.push(row), getLastRow: () => rows.length
    };
    sheets.set(name, sh);
    return sh;
  };
  const ui = { alerts: [], alert: (...a) => ui.alerts.push(a.join(' ')), ButtonSet: { OK: 1 }, createMenu: () => ({ addItem() { return this; }, addSeparator() { return this; }, addToUi() {} }) };
  const props = new Map();
  const fetches = [];
  const triggers = [];
  const ctx = {
    DriveApp: { getFolderById: (id) => folders.get(id) },
    SpreadsheetApp: {
      getActiveSpreadsheet: () => ({ getSheetByName: (n) => sheets.get(n) || null, insertSheet: mkSheet, setSpreadsheetTimeZone() {}, setActiveSheet() {} }),
      getUi: () => ui
    },
    ScriptApp: {
      getProjectTriggers: () => triggers, deleteTrigger: (t) => triggers.splice(triggers.indexOf(t), 1),
      newTrigger: (fn) => ({ timeBased: () => ({ everyMinutes: (m) => ({ create: () => triggers.push({ fn, m, getHandlerFunction: () => fn }) }) }) })
    },
    LockService: { getScriptLock: () => ({ waitLock() {}, tryLock: () => true, releaseLock() {} }) },
    PropertiesService: { getScriptProperties: () => ({ getProperty: (k) => props.get(k) || null, setProperty: (k, v) => props.set(k, v), getProperties: () => Object.fromEntries(props), deleteProperty: (k) => props.delete(k) }) },
    UrlFetchApp: { fetch: (url, o) => { fetches.push({ url, o }); return { getContentText: () => JSON.stringify(url.endsWith('/send') ? { status: true, detail: 'success! message in queue' } : { status: true, data: [{ id: '1203@g.us', name: 'Tim SPPG' }] }), getResponseCode: () => 200 }; } },
    ContentService: { MimeType: { JSON: 'json' }, createTextOutput: (s) => ({ text: s, setMimeType() { return this; } }) },
    Utilities: {
      getUuid: () => '1234abcd-5678-90ef-1234-567890abcdef',
      base64Decode: (s) => Array.from(Buffer.from(s, 'base64')).map((b) => (b > 127 ? b - 256 : b)),
      newBlob: (bytes, mime, name) => ({ bytes, mime, name }),
      formatDate: (d, tz, fmt) => {
        const t = new Date(d.getTime() + 7 * 3600e3);   // Asia/Jakarta = UTC+7
        const p = (n) => String(n).padStart(2, '0');
        return fmt.replace('yyyy', t.getUTCFullYear()).replace('MM', p(t.getUTCMonth() + 1)).replace('dd', p(t.getUTCDate())).replace('HH', p(t.getUTCHours())).replace('mm', p(t.getUTCMinutes()));
      }
    },
    __now: Date.UTC(2026, 11, 13, 6, 0)
  };
  /* "now" for the script is ctx.__now; Date with arguments works as usual */
  ctx.Date = class extends Date { constructor(...a) { if (a.length) super(...a); else super(ctx.__now); } static now() { return ctx.__now; } };
  vm.createContext(ctx);
  vm.runInContext(readFileSync('apps-script/Code.gs', 'utf8'), ctx);
  const at = (y, mo, d, h, mi) => { ctx.__now = Date.UTC(y, mo - 1, d, h - 7, mi); };   // WIB wall time
  const path = (f) => { const p = []; while (f && f.parent) { p.unshift(f.name); f = f.parent; } return p.join('/'); };
  const find = (p) => { let f = root; for (const n of p.split('/')) { f = f && f.kids.find((k) => k.name === n); } return f || null; };
  return { ctx, root, sheets, ui, props, fetches, triggers, at, path, find };
}

const ROOT = '1VP0xBPcyVZKAe6oVU755o-VVJQydirzx';
const JPEG = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3, 4, 0xff, 0xd9]).toString('base64');
const post = (g, body) => JSON.parse(g.ctx.doPost({ postData: { contents: JSON.stringify(body) } }).text);

function installed() {
  const g = makeGoogle(ROOT);
  g.ctx.pasang();
  const atur = g.sheets.get('Pengaturan').rows;
  atur.find((r) => r[0] === 'Token Fonnte')[1] = 'TOKEN123';
  atur.find((r) => r[0] === 'ID grup WhatsApp')[1] = '1203@g.us';
  g.key = atur.find((r) => r[0] === 'Kunci')[1];
  return g;
}

test('setup creates the tabs, a key and one 5-minute trigger (also when run twice)', () => {
  const g = installed();
  assert.deepEqual([...g.sheets.keys()], ['Pengaturan', 'Periode', 'Libur', 'Log Foto', 'Log Cek']);
  assert.equal(g.key.length, 24);
  g.ctx.pasang();
  assert.equal(g.triggers.length, 1);
  assert.equal(g.triggers[0].fn, 'jadwal');
  assert.equal(g.triggers[0].m, 5);
});

test('a photo lands in tahun/periode/hari/divisi, once, with its details', () => {
  const g = installed();
  const body = { key: g.key, id: 'lx2abck3x9a1', divisi: 'pemorsian', stamp: '2026-12-14T06:00:00', manual: true, real: '2026-12-14T06:07:12', petugas: 'Budi', data: JPEG };
  const r = post(g, body);
  assert.equal(r.ok, true, r.error);
  assert.equal(r.path, '2026 / 25 / M2H1 / 03 PEMORSIAN');
  const folder = g.find('2026/25/M2H1/03 PEMORSIAN');
  assert.equal(folder.files.length, 1);
  assert.equal(folder.files[0].name, 'PEMORSIAN_20261214_060000_Budi_k3x9a1.jpg');
  assert.match(folder.files[0].desc, /diisi manual/);
  assert.match(folder.files[0].desc, /2026-12-14 06:07:12/);
  assert.equal(post(g, body).ok, true, 'sent again after a dropped connection');
  assert.equal(folder.files.length, 1, 'no duplicate');
  assert.equal(g.sheets.get('Log Foto').rows.length, 2);
});

test('Sunday-night Persiapan goes to Monday; a Saturday photo to "Di luar jadwal"', () => {
  const g = installed();
  assert.equal(post(g, { key: g.key, id: 'a1', divisi: 'persiapan', stamp: '2026-12-13T21:30:00', data: JPEG }).path, '2026 / 25 / M2H1 / 01 PERSIAPAN');
  assert.equal(post(g, { key: g.key, id: 'a2', divisi: 'distribusi', stamp: '2026-12-19T10:00:00', data: JPEG }).path, '2026 / Di luar jadwal / 2026-12-19 / 04 DISTRIBUSI');
});

test('wrong key, unknown team, bad time or not a JPEG are refused', () => {
  const g = installed();
  assert.equal(post(g, { key: 'salah', divisi: 'pemorsian', stamp: '2026-12-14T06:00:00', data: JPEG }).code, 'kunci');
  assert.equal(post(g, { key: g.key, divisi: 'dapur', stamp: '2026-12-14T06:00:00', data: JPEG }).code, 'data');
  assert.equal(post(g, { key: g.key, divisi: 'pemorsian', stamp: '14/12/2026', data: JPEG }).code, 'data');
  assert.equal(post(g, { key: g.key, divisi: 'pemorsian', stamp: '2026-12-14T06:00:00', data: Buffer.from('hello').toString('base64') }).code, 'data');
  assert.equal(JSON.parse(g.ctx.doGet({ parameter: { aksi: 'tes', key: g.key } }).text).ok, true);
  assert.equal(JSON.parse(g.ctx.doGet({ parameter: { aksi: 'tes', key: 'x' } }).text).ok, false);
});

test('checks: a team without photos is reported to the WA group once; teams with photos are not', () => {
  const g = installed();
  g.at(2026, 12, 14, 0, 50);
  g.ctx.jadwal();
  assert.ok(g.find('2026/25/M2H1/05 OMPRENGAN'), 'today\'s folders are made');
  assert.equal(g.fetches.length, 0, 'nothing due yet');

  g.at(2026, 12, 14, 1, 2);                // Persiapan check, no photo
  g.ctx.jadwal();
  assert.equal(g.fetches.length, 1);
  assert.equal(g.fetches[0].o.payload.target, '1203@g.us');
  assert.equal(g.fetches[0].o.headers.Authorization, 'TOKEN123');
  assert.match(g.fetches[0].o.payload.message, /Periode 25 · M2H1 · Senin, 14 Desember 2026/);
  assert.match(g.fetches[0].o.payload.message, /Tim \*Persiapan\* belum mengirim foto sampai pukul 01:00/);
  g.at(2026, 12, 14, 1, 7);
  g.ctx.jadwal();
  assert.equal(g.fetches.length, 1, 'not reported twice');

  post(g, { key: g.key, id: 'p1', divisi: 'pengolahan', stamp: '2026-12-14T05:10:00', data: JPEG });
  g.at(2026, 12, 14, 6, 3);
  g.ctx.jadwal();
  assert.equal(g.fetches.length, 1, 'Pengolahan sent a photo');
  const log = g.sheets.get('Log Cek').rows.map((r) => r[3] + ': ' + r[4]);
  assert.ok(log.includes('Pengolahan: 1 foto – aman'), log.join(' | '));
});

test('a late first run does not flood the group; tomorrow\'s folder appears in the evening', () => {
  const g = installed();
  g.at(2026, 12, 14, 15, 0);               // installed in the afternoon
  g.ctx.jadwal();
  const sent = g.fetches.filter((f) => f.url.endsWith('/send'));
  assert.equal(sent.length, 1, 'only Distribusi (14:00) is recent enough to report');
  assert.match(sent[0].o.payload.message, /Distribusi/);
  g.at(2026, 12, 14, 17, 5);
  g.ctx.jadwal();
  assert.ok(g.find('2026/25/M2H2/01 PERSIAPAN'), 'M2H2 ready before Persiapan starts at 19:00');
});

test('no checks on Sunday or during the school holiday', () => {
  const g = installed();
  g.at(2026, 12, 13, 9, 5);
  g.ctx.jadwal();
  g.at(2026, 12, 23, 9, 5);
  g.ctx.jadwal();
  assert.equal(g.fetches.length, 0);
});

test('WA group list from Fonnte goes to a "Grup WA" tab', () => {
  const g = installed();
  g.ctx.ambilGrupWA();
  assert.deepEqual(g.sheets.get('Grup WA').rows[1], ['1203@g.us', 'Tim SPPG']);
});
