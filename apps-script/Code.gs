/**
 * TimeMARS Karyawan – skrip Google (Apps Script)
 * ==============================================
 * 1. Menerima foto dari aplikasi TimeMARS Karyawan dan menaruhnya di
 *    <folder induk> / <tahun> / <periode> / M?H? / <divisi>, sesuai JAM DI STEMPEL
 *    (otomatis maupun manual).
 * 2. Setiap sore menyiapkan folder hari operasional berikutnya (mis. M2H1 + 5 subfolder).
 * 3. Mengecek folder setiap hari di jam yang ditentukan. Divisi yang belum mengirim foto
 *    dilaporkan ke grup WhatsApp lewat Fonnte.
 *
 * Semua yang biasa diubah ada di Sheet ini:
 *   Pengaturan  – kunci aplikasi, token Fonnte, ID grup WA, jam pengecekan
 *   Periode     – nomor periode dan tanggal M1H1-nya (25 → 2026-12-07, dst.)
 *   Libur       – tanggal tanpa operasional (boleh rentang)
 *   Log Foto    – setiap foto yang masuk
 *   Log Cek     – hasil setiap pengecekan dan pesan WA
 * Pemasangan: lihat PANDUAN-PEMASANGAN.txt, atau menu TimeMARS → Pasang / perbarui.
 */

const CFG = {
  FOLDER_INDUK: '1VP0xBPcyVZKAe6oVU755o-VVJQydirzx',   // folder dokumentasi di Google Drive
  ZONA: 'Asia/Jakarta',
  DIVISI: [
    { id: 'persiapan', nama: 'Persiapan', folder: '01 PERSIAPAN', cek: '01:00' },
    { id: 'pengolahan', nama: 'Pengolahan', folder: '02 PENGOLAHAN', cek: '06:00' },
    { id: 'pemorsian', nama: 'Pemorsian', folder: '03 PEMORSIAN', cek: '09:00' },
    { id: 'distribusi', nama: 'Distribusi', folder: '04 DISTRIBUSI', cek: '14:00' },
    { id: 'ompreng', nama: 'Ompreng', folder: '05 OMPRENGAN', cek: '19:00' }
  ],
  HARI_PER_MINGGU: 5,          // Senin–Jumat = H1–H5
  MINGGU_PER_PERIODE: 2,       // M1–M2
  PERSIAPAN_UNTUK_BESOK_MULAI_JAM: 12,   // foto Persiapan jam 12.00 ke atas = untuk hari operasional berikutnya
  OMPRENG_LEWAT_TENGAH_MALAM_SAMPAI_JAM: 4,   // foto Ompreng sebelum jam 04.00 = milik hari sebelumnya
  JAM_SIAPKAN_FOLDER_BESOK: 17,           // mulai jam ini folder hari operasional berikutnya dibuat
  BATAS_TELAT_CEK_MENIT: 120,             // cek yang terlewat lebih dari 2 jam (mis. skrip baru dipasang) tidak mengirim WA
  UKURAN_MAKS_MB: 20,
  FOLDER_LUAR_JADWAL: 'Di luar jadwal'
};

/* ======================================================================
 * Kalender operasional (fungsi murni – tidak memakai layanan Google)
 * ==================================================================== */

const pad2_ = (n) => (n < 10 ? '0' : '') + n;
/** '2026-12-14' → nomor hari sejak 1970 */
function hariKe_(ymd) {
  const p = String(ymd).split('-').map(Number);
  return Math.floor(Date.UTC(p[0], p[1] - 1, p[2]) / 864e5);
}
/** nomor hari → '2026-12-14' */
function keYmd_(n) {
  const t = new Date(n * 864e5);
  return t.getUTCFullYear() + '-' + pad2_(t.getUTCMonth() + 1) + '-' + pad2_(t.getUTCDate());
}
function hariMinggu_(n) { return new Date(n * 864e5).getUTCDay(); }   // 0 = Minggu
function hariKerja_(n, kal) { const w = hariMinggu_(n); return w >= 1 && w <= 5 && !kal.libur.has(n); }

/**
 * periode: [{ no: 25, mulai: '2026-12-07' }, …]  (mulai = tanggal M1H1)
 * libur:   [{ mulai: '2026-12-25', selesai: '2026-12-25' }, …]
 */
function buatKalender_(periode, libur) {
  const kal = { periode: [], libur: new Set() };
  for (const p of periode) if (p && p.no && /^\d{4}-\d{2}-\d{2}$/.test(p.mulai)) kal.periode.push({ no: Number(p.no), mulai: hariKe_(p.mulai) });
  kal.periode.sort((a, b) => a.mulai - b.mulai);
  for (const l of libur) {
    if (!l || !/^\d{4}-\d{2}-\d{2}$/.test(l.mulai)) continue;
    const a = hariKe_(l.mulai), b = /^\d{4}-\d{2}-\d{2}$/.test(l.selesai || '') ? hariKe_(l.selesai) : a;
    for (let n = a; n <= b && n - a < 400; n++) kal.libur.add(n);
  }
  return kal;
}

/**
 * Hari operasional untuk tanggal ymd, atau null (akhir pekan, libur, di luar periode).
 * Hari dihitung berurutan dari M1H1 periode: 5 hari kerja = 1 minggu, 2 minggu = 1 periode.
 * Setelah periode terakhir di tab Periode, periode berikutnya dianggap langsung menyambung
 * (26, 27, …). Jarak antara satu periode dan tanggal mulai periode berikutnya = masa libur.
 */
function infoHari_(ymd, kal) {
  const n = hariKe_(ymd);
  if (!hariKerja_(n, kal)) return null;
  let i = -1;
  for (let k = 0; k < kal.periode.length; k++) if (kal.periode[k].mulai <= n) i = k;
  if (i < 0) return null;
  const a = kal.periode[i], terakhir = i === kal.periode.length - 1;
  const perPeriode = CFG.HARI_PER_MINGGU * CFG.MINGGU_PER_PERIODE;
  let idx = 0, mulaiBlok = null;
  for (let k = a.mulai; k <= n; k++) {
    if (!hariKerja_(k, kal)) continue;
    if (idx % perPeriode === 0) mulaiBlok = k;
    if (k === n) break;
    idx++;
  }
  const blok = Math.floor(idx / perPeriode);
  if (blok > 0 && !terakhir) return null;   // masa jeda sebelum periode berikutnya
  const j = idx % perPeriode;
  const m = Math.floor(j / CFG.HARI_PER_MINGGU) + 1, h = (j % CFG.HARI_PER_MINGGU) + 1;
  return { tanggal: ymd, periode: a.no + blok, m: m, h: h, kode: 'M' + m + 'H' + h, tahun: keYmd_(mulaiBlok).slice(0, 4) };
}

/** hari operasional pertama sesudah tanggal ymd (paling jauh 30 hari), atau null */
function hariOperasionalBerikutnya_(ymd, kal) {
  const n = hariKe_(ymd);
  for (let k = 1; k <= 30; k++) { const info = infoHari_(keYmd_(n + k), kal); if (info) return info; }
  return null;
}

/**
 * Ke hari operasional mana sebuah foto masuk, dari divisi dan jam di stempel.
 * - Persiapan jam 12.00 ke atas = persiapan untuk hari operasional berikutnya
 *   (Minggu malam → Senin, Kamis malam → Jumat). Sebelum jam 12.00 = hari itu.
 * - Ompreng lewat tengah malam (sebelum jam 04.00) = milik hari sebelumnya.
 * - Divisi lain = hari itu juga.
 * Hasil null = di luar jadwal (akhir pekan, libur, di luar periode).
 */
function tujuan_(divId, ymd, jam, kal) {
  let n = hariKe_(ymd);
  if (divId === 'persiapan') {
    if (jam >= CFG.PERSIAPAN_UNTUK_BESOK_MULAI_JAM) n += 1;
    for (let k = 0; k < 4; k++) { const info = infoHari_(keYmd_(n + k), kal); if (info) return info; }
    return null;
  }
  if (divId === 'ompreng' && jam < CFG.OMPRENG_LEWAT_TENGAH_MALAM_SAMPAI_JAM) n -= 1;
  return infoHari_(keYmd_(n), kal);
}

/** '01:00' / '1.00' / '01:00:00' → menit sejak tengah malam, atau null */
function keMenit_(s) {
  const m = /^\s*(\d{1,2})[:.](\d{2})/.exec(String(s || ''));
  return m ? Number(m[1]) * 60 + Number(m[2]) : null;
}

/** nama file di Drive: PEMORSIAN_20261214_060000_Budi_k3x9a1.jpg */
function namaFile_(div, ymd, hms, petugas, id) {
  const org = String(petugas || '').replace(/[^\p{L}\p{N} ]/gu, '').trim().replace(/\s+/g, '-').slice(0, 30);
  return [div.nama.toUpperCase(), ymd.replace(/-/g, ''), hms.replace(/:/g, ''), org, String(id || '').slice(-6)].filter(Boolean).join('_') + '.jpg';
}

/* ======================================================================
 * Aplikasi → skrip (Web app)
 * ==================================================================== */

function json_(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }

/** Tes sambungan dari aplikasi: …/exec?aksi=tes&key=… */
function doGet(e) {
  const q = (e && e.parameter) || {};
  if (q.aksi !== 'tes') return ContentService.createTextOutput('TimeMARS Karyawan aktif.');
  const set = pengaturan_();
  if (!set.kunci || q.key !== set.kunci) return json_({ ok: false, code: 'kunci', error: 'Kunci salah' });
  const hari = infoHari_(Utilities.formatDate(new Date(), CFG.ZONA, 'yyyy-MM-dd'), kalender_());
  return json_({ ok: true, info: hari ? 'Hari ini Periode ' + hari.periode + ' ' + hari.kode + '.' : 'Hari ini bukan hari operasional.' });
}

/** Foto dari aplikasi. Isi (JSON): key, id, divisi, stamp "2026-12-14T06:00:00", manual, real, data (base64 JPEG), … */
function doPost(e) {
  try {
    const req = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    const set = pengaturan_();
    if (!set.kunci || req.key !== set.kunci) return json_({ ok: false, code: 'kunci', error: 'Kunci salah.' });
    const div = CFG.DIVISI.filter((d) => d.id === req.divisi)[0];
    if (!div) return json_({ ok: false, code: 'data', error: 'Divisi tidak dikenal.' });
    const st = /^(\d{4}-\d{2}-\d{2})T(\d{2}):(\d{2}):(\d{2})$/.exec(String(req.stamp || ''));
    if (!st) return json_({ ok: false, code: 'data', error: 'Waktu stempel tidak terbaca.' });
    const data = String(req.data || '');
    if (!data || data.length > CFG.UKURAN_MAKS_MB * 1.37 * 1048576) return json_({ ok: false, code: 'data', error: 'Foto kosong atau terlalu besar.' });
    const bytes = Utilities.base64Decode(data);
    if ((bytes[0] & 0xff) !== 0xff || (bytes[1] & 0xff) !== 0xd8) return json_({ ok: false, code: 'data', error: 'Bukan foto JPEG.' });

    const ymd = st[1], hms = st[2] + ':' + st[3] + ':' + st[4];
    const info = tujuan_(div.id, ymd, Number(st[2]), kalender_());
    const id = String(req.id || '').replace(/[^\w-]/g, '').slice(0, 40);
    const nama = namaFile_(div, ymd, hms, req.petugas, id);

    const lock = LockService.getScriptLock();
    lock.waitLock(30000);
    let tuj;
    try { tuj = folderTujuan_(info, div, ymd); } finally { lock.releaseLock(); }

    /* dikirim ulang (sinyal putus setelah tersimpan)? pakai file yang sudah ada */
    const ada = tuj.folder.getFilesByName(nama);
    let file = ada.hasNext() ? ada.next() : null;
    if (!file) {
      file = tuj.folder.createFile(Utilities.newBlob(bytes, 'image/jpeg', nama));
      const ket = [
        'Divisi: ' + div.nama,
        'Waktu di stempel: ' + ymd + ' ' + hms + (req.manual ? ' (diisi manual)' : ''),
        'Waktu foto diambil di HP: ' + String(req.real || '').replace('T', ' '),
        'Petugas: ' + String(req.petugas || '-').slice(0, 80),
        'Lokasi: ' + String(req.lokasi || '-').slice(0, 200),
        'Koordinat: ' + String(req.koordinat || '-').slice(0, 60),
        'ID: ' + id
      ].join('\n');
      file.setDescription(ket);
      log_('Log Foto', [new Date(), ymd + ' ' + hms, req.manual ? 'YA' : '', String(req.real || '').replace('T', ' '), div.nama,
        info ? info.periode : '', info ? info.kode : CFG.FOLDER_LUAR_JADWAL, String(req.petugas || '').slice(0, 80),
        String(req.lokasi || '').slice(0, 200), String(req.koordinat || '').slice(0, 60), nama, file.getUrl(), id, String(req.perangkat || '').slice(0, 160)]);
    }
    return json_({ ok: true, path: tuj.path, url: file.getUrl(), file: nama });
  } catch (err) {
    return json_({ ok: false, error: 'Skrip gagal: ' + (err && err.message ? err.message : err) });
  }
}

/* ======================================================================
 * Folder Drive
 * ==================================================================== */

function subfolder_(induk, nama) {
  const it = induk.getFoldersByName(nama);
  return it.hasNext() ? it.next() : induk.createFolder(nama);
}

/** folder hari (dan semua subfolder divisinya); div = null → hanya folder hari */
function folderHari_(info) {
  const thn = subfolder_(DriveApp.getFolderById(CFG.FOLDER_INDUK), info.tahun);
  const per = subfolder_(thn, String(info.periode));
  return subfolder_(per, info.kode);
}

function folderTujuan_(info, div, ymd) {
  if (info) {
    const hari = folderHari_(info);
    return { folder: subfolder_(hari, div.folder), path: [info.tahun, info.periode, info.kode, div.folder].join(' / ') };
  }
  const thn = subfolder_(DriveApp.getFolderById(CFG.FOLDER_INDUK), ymd.slice(0, 4));
  const luar = subfolder_(subfolder_(thn, CFG.FOLDER_LUAR_JADWAL), ymd);
  return { folder: subfolder_(luar, div.folder), path: [ymd.slice(0, 4), CFG.FOLDER_LUAR_JADWAL, ymd, div.folder].join(' / ') };
}

/** buat folder hari beserta 5 subfolder divisinya */
function siapkanHari_(info) {
  const hari = folderHari_(info);
  CFG.DIVISI.forEach((d) => subfolder_(hari, d.folder));
  return hari;
}

/* ======================================================================
 * Jadwal: berjalan setiap 5 menit (dipasang oleh pasang())
 * ==================================================================== */

function jadwal() {
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(5000)) return;
  try {
    const set = pengaturan_(), kal = kalender_(), props = PropertiesService.getScriptProperties();
    const now = new Date();
    const ymd = Utilities.formatDate(now, CFG.ZONA, 'yyyy-MM-dd');
    const menit = keMenit_(Utilities.formatDate(now, CFG.ZONA, 'HH:mm'));
    const hariIni = infoHari_(ymd, kal);

    /* folder hari ini, dan menjelang sore folder hari operasional berikutnya (Persiapan mulai malam) */
    if (hariIni && !props.getProperty('siap_' + ymd)) { siapkanHari_(hariIni); props.setProperty('siap_' + ymd, '1'); }
    if (menit >= CFG.JAM_SIAPKAN_FOLDER_BESOK * 60 && !props.getProperty('siapBesok_' + ymd)) {
      const besok = hariOperasionalBerikutnya_(ymd, kal);
      if (besok) { siapkanHari_(besok); log_('Log Cek', [now, besok.tanggal, 'Periode ' + besok.periode + ' ' + besok.kode, '-', 'Folder disiapkan', '']); }
      props.setProperty('siapBesok_' + ymd, '1');
    }

    /* pengecekan per divisi */
    if (hariIni) {
      for (const d of CFG.DIVISI) {
        const jamCek = set.cek[d.id];
        if (jamCek == null || menit < jamCek) continue;
        const kunciCek = 'cek_' + ymd + '_' + d.id;
        if (props.getProperty(kunciCek)) continue;
        props.setProperty(kunciCek, '1');
        const telat = menit - jamCek > CFG.BATAS_TELAT_CEK_MENIT;
        const folder = subfolder_(siapkanHari_(hariIni), d.folder);
        const jumlah = hitungFoto_(folder);
        let wa = '';
        if (jumlah === 0 && !telat && set.kirimWA) wa = kirimWA_(set, pesanBelum_(hariIni, d, set.cekTeks[d.id], folder.getUrl()));
        log_('Log Cek', [now, ymd, 'Periode ' + hariIni.periode + ' ' + hariIni.kode, d.nama,
          jumlah ? jumlah + ' foto – aman' : telat ? 'Belum ada foto (cek terlambat, WA tidak dikirim)' : 'Belum ada foto', wa]);
      }
    }
    bersihkanCatatan_(props, ymd);
  } finally { lock.releaseLock(); }
}

function hitungFoto_(folder) {
  let n = 0;
  const it = folder.getFiles();
  while (it.hasNext() && n < 999) { it.next(); n++; }
  return n;
}

const NAMA_HARI_ = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
const NAMA_BULAN_ = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
function tanggalPanjang_(ymd) {
  const n = hariKe_(ymd), p = ymd.split('-').map(Number);
  return NAMA_HARI_[hariMinggu_(n)] + ', ' + p[2] + ' ' + NAMA_BULAN_[p[1] - 1] + ' ' + p[0];
}

function pesanBelum_(info, d, jam, url) {
  return [
    '⚠️ *Dokumentasi belum masuk*',
    'Periode ' + info.periode + ' · ' + info.kode + ' · ' + tanggalPanjang_(info.tanggal),
    'Tim *' + d.nama + '* belum mengirim foto sampai pukul ' + jam + '.',
    'Mohon segera foto dan kirim lewat TimeMARS Karyawan.',
    'Folder: ' + url
  ].join('\n');
}

/** hapus catatan pengecekan yang lebih tua dari 10 hari */
function bersihkanCatatan_(props, ymd) {
  if (props.getProperty('bersih_' + ymd)) return;
  const batas = keYmd_(hariKe_(ymd) - 10);
  const semua = props.getProperties();
  Object.keys(semua).forEach((k) => {
    const m = /_(\d{4}-\d{2}-\d{2})(?:_|$)/.exec(k);
    if (m && m[1] < batas) props.deleteProperty(k);
  });
  props.setProperty('bersih_' + ymd, '1');
}

/* ======================================================================
 * WhatsApp lewat Fonnte (https://fonnte.com)
 * ==================================================================== */

function kirimWA_(set, pesan) {
  if (!set.tokenFonnte || !set.grupWA) return 'WA tidak dikirim: token Fonnte / ID grup belum diisi';
  try {
    const r = UrlFetchApp.fetch('https://api.fonnte.com/send', {
      method: 'post', muteHttpExceptions: true,
      headers: { Authorization: set.tokenFonnte },
      payload: { target: set.grupWA, message: pesan }
    });
    const j = JSON.parse(r.getContentText() || '{}');
    return j.status === true || j.Status === true ? 'WA terkirim' : 'WA gagal: ' + (j.reason || j.detail || r.getResponseCode());
  } catch (err) { return 'WA gagal: ' + (err && err.message ? err.message : err); }
}

/* ======================================================================
 * Sheet: pengaturan, kalender, log
 * ==================================================================== */

const TAB_ = {
  pengaturan: 'Pengaturan', periode: 'Periode', libur: 'Libur', logFoto: 'Log Foto', logCek: 'Log Cek', grup: 'Grup WA'
};

function ss_() { return SpreadsheetApp.getActiveSpreadsheet(); }

/** nilai dari tab Pengaturan (kolom A = nama, B = nilai) */
function pengaturan_() {
  const sh = ss_().getSheetByName(TAB_.pengaturan);
  const map = {};
  if (sh) sh.getDataRange().getDisplayValues().forEach((r) => { if (r[0]) map[String(r[0]).trim().toLowerCase()] = String(r[1] || '').trim(); });
  const cek = {}, cekTeks = {};
  CFG.DIVISI.forEach((d) => {
    const teks = map['cek ' + d.nama.toLowerCase()] || d.cek;
    const m = keMenit_(teks);
    cek[d.id] = m == null ? keMenit_(d.cek) : m;
    cekTeks[d.id] = pad2_(Math.floor(cek[d.id] / 60)) + ':' + pad2_(cek[d.id] % 60);
  });
  return {
    kunci: map['kunci'] || '',
    tokenFonnte: map['token fonnte'] || '',
    grupWA: map['id grup whatsapp'] || '',
    kirimWA: !/^(tidak|no|0|false)$/i.test(map['kirim peringatan wa'] || 'YA'),
    cek: cek, cekTeks: cekTeks
  };
}

function keYmdSel_(v) {
  if (v instanceof Date && !isNaN(v)) return Utilities.formatDate(v, CFG.ZONA, 'yyyy-MM-dd');
  const s = String(v || '').trim();
  let m = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(s);
  if (m) return m[1] + '-' + pad2_(+m[2]) + '-' + pad2_(+m[3]);
  m = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/.exec(s);   // 07/12/2026
  if (m) return m[3] + '-' + pad2_(+m[2]) + '-' + pad2_(+m[1]);
  return '';
}

function kalender_() {
  const ss = ss_();
  const per = [], lib = [];
  const sp = ss.getSheetByName(TAB_.periode);
  if (sp) sp.getDataRange().getValues().slice(1).forEach((r) => { if (r[0] !== '' && r[1] !== '') per.push({ no: Number(r[0]), mulai: keYmdSel_(r[1]) }); });
  const sl = ss.getSheetByName(TAB_.libur);
  if (sl) sl.getDataRange().getValues().slice(1).forEach((r) => { if (r[0] !== '') lib.push({ mulai: keYmdSel_(r[0]), selesai: keYmdSel_(r[1]) || keYmdSel_(r[0]) }); });
  return buatKalender_(per, lib);
}

function log_(tab, baris) {
  const sh = ss_().getSheetByName(tab);
  if (sh) sh.appendRow(baris);
}

/* ======================================================================
 * Menu & pemasangan
 * ==================================================================== */

function onOpen() {
  SpreadsheetApp.getUi().createMenu('TimeMARS')
    .addItem('1. Pasang / perbarui', 'pasang')
    .addItem('2. Ambil daftar grup WhatsApp (Fonnte)', 'ambilGrupWA')
    .addItem('3. Tes kirim WhatsApp', 'tesWA')
    .addSeparator()
    .addItem('Siapkan folder hari operasional berikutnya', 'siapkanBesokSekarang')
    .addItem('Lihat hari operasional hari ini', 'lihatHariIni')
    .addToUi();
}

function siapkanTab_(nama, header, isiAwal) {
  const ss = ss_();
  let sh = ss.getSheetByName(nama);
  if (!sh) {
    sh = ss.insertSheet(nama);
    sh.getRange(1, 1, 1, header.length).setValues([header]).setFontWeight('bold');
    sh.setFrozenRows(1);
    if (isiAwal && isiAwal.length) sh.getRange(2, 1, isiAwal.length, isiAwal[0].length).setValues(isiAwal);
  }
  return sh;
}

function pasang() {
  const ss = ss_();
  ss.setSpreadsheetTimeZone(CFG.ZONA);
  const kunciBaru = Utilities.getUuid().replace(/-/g, '').slice(0, 24);
  const atur = siapkanTab_(TAB_.pengaturan, ['Nama', 'Nilai', 'Keterangan'], [
    ['Kunci', kunciBaru, 'Diisi di aplikasi (Atur → Kirim ke Google Drive → Pengaturan admin). Jangan disebar di luar karyawan.'],
    ['Token Fonnte', '', 'fonnte.com → Device → salin Token'],
    ['ID grup WhatsApp', '', 'Menu TimeMARS → 2. Ambil daftar grup WhatsApp, lalu salin ID (…@g.us) ke sini'],
    ['Kirim peringatan WA', 'YA', 'YA / TIDAK'],
    ['Cek Persiapan', "'01:00", 'Jam pengecekan (format JJ:MM)'],
    ['Cek Pengolahan', "'06:00", ''],
    ['Cek Pemorsian', "'09:00", ''],
    ['Cek Distribusi', "'14:00", ''],
    ['Cek Ompreng', "'19:00", '']
  ]);
  atur.setColumnWidth(1, 170); atur.setColumnWidth(2, 260); atur.setColumnWidth(3, 520);
  const per = siapkanTab_(TAB_.periode, ['Periode', 'Tanggal M1H1', 'Catatan'], [
    [25, '2026-12-07', 'Senin 7 Des 2026 = M1H1'],
    [26, '2027-01-08', 'PERKIRAAN – ubah bila tanggal pasti berbeda']
  ]);
  per.getRange('B:B').setNumberFormat('yyyy-mm-dd');
  siapkanTab_(TAB_.libur, ['Mulai', 'Selesai', 'Keterangan'], []).getRange('A:B').setNumberFormat('yyyy-mm-dd');
  siapkanTab_(TAB_.logFoto, ['Diterima', 'Waktu stempel', 'Manual?', 'Waktu foto di HP', 'Divisi', 'Periode', 'Hari', 'Petugas', 'Lokasi', 'Koordinat', 'Nama file', 'Link', 'ID', 'Perangkat']);
  siapkanTab_(TAB_.logCek, ['Waktu', 'Tanggal', 'Hari operasional', 'Divisi', 'Hasil', 'WhatsApp']);

  /* satu pemicu tiap 5 menit menjalankan semua jadwal (lebih tepat daripada pemicu harian) */
  ScriptApp.getProjectTriggers().forEach((t) => { if (t.getHandlerFunction() === 'jadwal') ScriptApp.deleteTrigger(t); });
  ScriptApp.newTrigger('jadwal').timeBased().everyMinutes(5).create();

  const induk = DriveApp.getFolderById(CFG.FOLDER_INDUK);   // memastikan izin Drive
  const set = pengaturan_();
  SpreadsheetApp.getUi().alert('TimeMARS Karyawan terpasang',
    'Folder induk: ' + induk.getName() + '\n' +
    'Kunci aplikasi: ' + set.kunci + '\n\n' +
    'Langkah berikutnya:\n' +
    '1. Terapkan > Deployment baru > Aplikasi web (Jalankan sebagai: Saya, Akses: Siapa saja), salin URL-nya.\n' +
    '2. Isi Token Fonnte, lalu menu TimeMARS > 2. Ambil daftar grup WhatsApp.\n' +
    '3. Di aplikasi: Atur > Kirim ke Google Drive > Pengaturan admin: isi URL dan kunci.',
    SpreadsheetApp.getUi().ButtonSet.OK);
}

/** daftar grup WhatsApp dari Fonnte ke tab "Grup WA" */
function ambilGrupWA() {
  const set = pengaturan_(), ui = SpreadsheetApp.getUi();
  if (!set.tokenFonnte) { ui.alert('Isi dulu Token Fonnte di tab Pengaturan.'); return; }
  const ambil = () => JSON.parse(UrlFetchApp.fetch('https://api.fonnte.com/get-whatsapp-group', { method: 'post', headers: { Authorization: set.tokenFonnte }, muteHttpExceptions: true }).getContentText() || '{}');
  let j = ambil();
  if (!(j.status === true && Array.isArray(j.data))) {
    /* daftar grup belum pernah diperbarui di Fonnte: perbarui sekali (jangan sering – bisa diblokir WA) */
    UrlFetchApp.fetch('https://api.fonnte.com/fetch-group', { method: 'post', headers: { Authorization: set.tokenFonnte }, muteHttpExceptions: true });
    j = ambil();
  }
  if (!(j.status === true && Array.isArray(j.data))) { ui.alert('Daftar grup tidak bisa diambil: ' + (j.detail || j.reason || 'periksa token dan pastikan perangkat Fonnte tersambung')); return; }
  const sh = siapkanTab_(TAB_.grup, ['ID grup', 'Nama grup'], []);
  sh.getRange(2, 1, Math.max(1, sh.getLastRow()), 2).clearContent();
  if (j.data.length) sh.getRange(2, 1, j.data.length, 2).setValues(j.data.map((g) => [g.id, g.name]));
  ss_().setActiveSheet(sh);
  ui.alert(j.data.length + ' grup ditemukan di tab "Grup WA". Salin ID grup yang dituju ke tab Pengaturan, baris "ID grup WhatsApp".');
}

function tesWA() {
  const set = pengaturan_();
  const r = kirimWA_(set, '✅ Tes TimeMARS Karyawan: pesan pengingat dokumentasi akan dikirim ke grup ini.');
  SpreadsheetApp.getUi().alert(r);
}

function siapkanBesokSekarang() {
  const ymd = Utilities.formatDate(new Date(), CFG.ZONA, 'yyyy-MM-dd');
  const besok = hariOperasionalBerikutnya_(ymd, kalender_());
  if (!besok) { SpreadsheetApp.getUi().alert('Tidak ada hari operasional dalam 30 hari ke depan (cek tab Periode dan Libur).'); return; }
  const f = siapkanHari_(besok);
  SpreadsheetApp.getUi().alert('Folder siap: ' + [besok.tahun, besok.periode, besok.kode].join(' / ') + ' (' + tanggalPanjang_(besok.tanggal) + ')\n' + f.getUrl());
}

function lihatHariIni() {
  const ymd = Utilities.formatDate(new Date(), CFG.ZONA, 'yyyy-MM-dd');
  const kal = kalender_(), h = infoHari_(ymd, kal), b = hariOperasionalBerikutnya_(ymd, kal);
  SpreadsheetApp.getUi().alert(
    'Hari ini (' + tanggalPanjang_(ymd) + '): ' + (h ? 'Periode ' + h.periode + ' ' + h.kode : 'bukan hari operasional') + '\n' +
    'Hari operasional berikutnya: ' + (b ? 'Periode ' + b.periode + ' ' + b.kode + ' – ' + tanggalPanjang_(b.tanggal) : 'belum ada (cek tab Periode)'));
}
