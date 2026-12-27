/*
 * The calendar rules of apps-script/Code.gs, run in Node (no Google services needed).
 * Cases come from the real Drive folder: 2026 / 25 / M1H1 (Mon 7 Dec) … M1H5 (Fri 11 Dec).
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const ctx = vm.createContext({});
vm.runInContext(readFileSync('apps-script/Code.gs', 'utf8') + '\n;this.api = { buatKalender_, infoHari_, tujuan_, hariOperasionalBerikutnya_, keMenit_, namaFile_, CFG };', ctx);
const { buatKalender_, infoHari_, tujuan_, hariOperasionalBerikutnya_, keMenit_, namaFile_, CFG } = ctx.api;

const KAL = buatKalender_([{ no: 25, mulai: '2026-12-07' }, { no: 26, mulai: '2027-01-08' }], []);
const where = (div, ymd, jam, kal = KAL) => { const i = tujuan_(div, ymd, jam, kal); return i ? `${i.tahun}/${i.periode}/${i.kode}` : null; };

test('days of period 25 match the folders already in Drive', () => {
  assert.equal(infoHari_('2026-12-07', KAL).kode, 'M1H1');
  assert.equal(infoHari_('2026-12-11', KAL).kode, 'M1H5');
  assert.equal(infoHari_('2026-12-14', KAL).kode, 'M2H1');     // tomorrow (Monday)
  assert.equal(infoHari_('2026-12-18', KAL).kode, 'M2H5');
  assert.equal(infoHari_('2026-12-13', KAL), null, 'Sunday is not operational');
});

test('Persiapan from the evening before counts for the next operational day', () => {
  assert.equal(where('persiapan', '2026-12-10', 21), '2026/25/M1H5');   // real photo: Thu 21:25 → M1H5
  assert.equal(where('persiapan', '2026-12-13', 19), '2026/25/M2H1');   // Sunday night → Monday
  assert.equal(where('persiapan', '2026-12-14', 3), '2026/25/M2H1');    // special menu: 03:00 on the day
  assert.equal(where('persiapan', '2026-12-14', 11), '2026/25/M2H1');
  assert.equal(where('persiapan', '2026-12-14', 12), '2026/25/M2H2');
});

test('other teams use the day on the stamp; Ompreng after midnight belongs to the day before', () => {
  assert.equal(where('pengolahan', '2026-12-11', 2), '2026/25/M1H5');   // real photo: Fri 02:45
  assert.equal(where('pemorsian', '2026-12-14', 6), '2026/25/M2H1');
  assert.equal(where('distribusi', '2026-12-18', 14), '2026/25/M2H5');
  assert.equal(where('ompreng', '2026-12-14', 22), '2026/25/M2H1');
  assert.equal(where('ompreng', '2026-12-15', 1), '2026/25/M2H1');
  assert.equal(where('distribusi', '2026-12-19', 10), null, 'Saturday → "Di luar jadwal"');
});

test('school holiday between period 25 and 26, then period 26 in a 2027 folder', () => {
  assert.equal(infoHari_('2026-12-21', KAL), null);
  assert.equal(infoHari_('2027-01-07', KAL), null);
  assert.equal(where('pemorsian', '2027-01-08', 9), '2027/26/M1H1');
  assert.equal(where('pemorsian', '2027-01-11', 9), '2027/26/M1H2');
  assert.equal(where('persiapan', '2026-12-18', 20), null, 'Friday night before the holiday');
  assert.equal(hariOperasionalBerikutnya_('2026-12-18', KAL).tanggal, '2027-01-08');
});

test('after the last listed period the next ones follow on; holidays are skipped', () => {
  assert.equal(infoHari_('2027-01-21', KAL).kode, 'M2H5');
  const p27 = infoHari_('2027-01-22', KAL);
  assert.equal(`${p27.periode} ${p27.kode}`, '27 M1H1');
  const withHoliday = buatKalender_([{ no: 26, mulai: '2027-01-08' }], [{ mulai: '2027-01-11', selesai: '2027-01-11' }]);
  assert.equal(infoHari_('2027-01-11', withHoliday), null);
  assert.equal(infoHari_('2027-01-12', withHoliday).kode, 'M1H2');
});

test('check times and file names', () => {
  assert.equal(keMenit_('01:00'), 60);
  assert.equal(keMenit_('1:00:00'), 60);
  assert.equal(keMenit_('19.00'), 1140);
  const div = CFG.DIVISI[2];
  assert.equal(namaFile_(div, '2026-12-14', '06:00:00', 'Budi Santoso', 'lx2abc9k3x9a1'), 'PEMORSIAN_20261214_060000_Budi-Santoso_k3x9a1.jpg');
  assert.equal(namaFile_(div, '2026-12-14', '06:00:00', '', 'abc'), 'PEMORSIAN_20261214_060000_abc.jpg');
});
