# TimeMARS Karyawan

Salinan TimeMARS untuk karyawan SPPG: setiap foto membawa **Divisi** (Persiapan, Pengolahan,
Pemorsian, Distribusi, Ompreng), tetap tersimpan di HP, dan otomatis terkirim ke folder
Google Drive yang sesuai (tahun / periode / M?H? / divisi). Skrip Google di `apps-script/`
menerima foto, menyiapkan folder, mengecek setiap divisi di jam yang ditentukan, dan mengirim
peringatan ke grup WhatsApp lewat Fonnte. Panduan: `apps-script/PANDUAN-PEMASANGAN.txt`.

Yang baru dibanding TimeMARS:
- `src/state/divisi.js`, `src/ui/divisi-ui.js` – pilihan divisi (menggantikan Judul), wajib sebelum memotret
- `src/services/drive-upload.js`, `src/ui/drive-ui.js` – antrean kirim ke Drive (tahan tanpa sinyal)
- `src/config.js` – alamat skrip & kunci bawaan (boleh kosong), template awal
- `src/core/app-id.js` – penyimpanan terpisah dari TimeMARS walau satu situs
- `apps-script/Code.gs` – skrip Google; diuji di `tests/apps-script*.test.mjs`

## Dasar: TimeMARS

TimeMARS: kamera stempel waktu & lokasi yang bisa di-install di HP, lengkap dengan studio desain stempel.

## Menjalankan

Butuh [Node.js](https://nodejs.org) versi 20 atau lebih baru.

```bash
npm install          # sekali saja
npm run dev          # buka di browser untuk dikembangkan (otomatis memuat ulang saat file diubah)
npm run build        # hasil siap upload ada di dist/app/
npm run build:artifact   # satu file untuk Claude: dist/capwaktu-artifact.html
npm run lint         # cek kesalahan kode
npm test             # uji otomatis (jalankan npm run build dulu)
```

Untuk `npm test`, pasang Playwright sekali: `npm i -D playwright && npx playwright install chromium`.

### Memasang di HP
Unggah **isi folder `dist/app/`** ke hosting HTTPS (mis. GitHub Pages), buka alamatnya di Chrome Android, lalu ketuk **Pasang**.

## Fitur

- **Waktu manual**: Atur → Waktu → Manual, isi tanggal dan jam. Selama aktif, layar kamera menampilkan penanda "Manual · …".
- **Bagikan template**: Atur → Bagikan (atau tombol Bagikan di Template saya). Rekan membuka link, lalu ketuk *Pakai template ini*. Bisa juga lewat file .txt atau kode (Desain → Impor).
- **Simpan otomatis**: setiap foto langsung tersimpan ke folder Download di HP (tampil di Galeri / Google Foto). Bisa dimatikan di Atur → Penyimpanan.

## Menambah teks di foto

Buka `src/stamp/extras.js` dan isi `text` pada posisi yang diinginkan (atas, kiri, kanan, pojok).
Contoh: `{ where: 'right', text: '{instansi} · {dateLong} {time}', ... }`.
Isi kartu template sendiri ada di `src/stamp/builtin-templates.js` (mis. fungsi `tplCatatan`).

## Struktur folder

```
capwaktu/
├── index.html              Kerangka halaman (semua layar & panel)
├── public/                 Disalin apa adanya: manifest + ikon aplikasi
├── src/
│   ├── main.js             Titik awal: menyalakan fitur & menghubungkannya
│   ├── core/               Alat umum kecil
│   │   ├── dom.js            $() dan mkEl() untuk membuat elemen
│   │   ├── events.js         Bus event antar-fitur ('change', 'library', …)
│   │   ├── format.js         Tanggal/jam Indonesia, WIB/WITA/WIT, nama file
│   │   ├── color.js          Hitung & ubah warna
│   │   ├── sanitize.js       Penjaga data dari file/kode
│   │   ├── images.js         Membaca & mengecilkan gambar
│   │   ├── storage.js        IndexedDB (penyimpanan desain)
│   │   └── platform.js       Di dalam Claude atau di HP? (kamera, simpan, bagikan)
│   ├── state/
│   │   ├── settings.js       Pengaturan pengguna (judul, lokasi, tampilan…)
│   │   ├── clock.js          Jam stempel: jam HP atau tanggal & jam manual
│   │   ├── library.js        "Template saya": simpan, hapus, impor kode lama
│   │   └── share.js          Paket "Bagikan template": buat, kompres, periksa, buka
│   ├── services/
│   │   └── location.js       GPS, alamat otomatis (OpenStreetMap), tempat tersimpan
│   ├── stamp/              Semua yang menggambar stempel
│   │   ├── data.js           Isi stempel untuk satu waktu & tempat
│   │   ├── render.js         Pilih & gambar stempel aktif
│   │   ├── builtin-templates.js  7 template bawaan
│   │   ├── canvas-kit.js     Alat gambar: teks terbungkus, tumpukan, baris jam
│   │   ├── design-model.js   Model desain bebas (lapisan teks/kotak/ikon/logo/gambar)
│   │   ├── design-render.js  Menggambar desain bebas + rapatkan baris kosong
│   │   ├── legacy-rows.js    Desain lama (versi AI) agar tetap bisa dipakai
│   │   ├── placeholders.js   {time}, {address}, … dan kolom isian sendiri
│   │   ├── extras.js         Teks tambahan di foto (atas, kiri, kanan…) di luar kartu template
│   │   ├── fonts.js · icons.js · logo.js · exif.js
│   ├── camera/
│   │   ├── viewfinder.js     Kamera langsung / pratinjau + stempel tiap detik
│   │   ├── capture.js        Memotret, foto galeri, waktu & GPS dari EXIF
│   │   ├── shots.js          Foto sesi ini
│   │   ├── save.js           Simpan ke HP (otomatis setelah memotret, atau tombol Simpan)
│   │   └── viewer.js         Lihat, simpan, bagikan, hapus foto
│   ├── design/             Studio desain
│   │   ├── studio.js         Lembar studio: generator, rancang sendiri, impor
│   │   ├── generator.js      12 gaya tata letak
│   │   ├── palettes.js       Palet warna + warna dari gambar
│   │   ├── crop.js           Pilih area stempel pada gambar contoh
│   │   ├── image-tools.js    Hapus warna latar (untuk ekspor Canva)
│   │   ├── pick-image.js     Pemilih gambar bersama
│   │   └── editor/
│   │       ├── index.js        Buka, tutup, simpan
│   │       ├── state.js        Keadaan editor + riwayat urungkan
│   │       ├── canvas.js       Gambar artboard, geser, ubah ukuran, snap, ambil warna
│   │       ├── panels.js       Tab Tambah / Ubah / Lapisan / Kanvas
│   │       └── controls.js     Kontrol formulir (warna, slider, pilihan)
│   ├── ui/                 Bagian layar utama
│   │   ├── elements.js       Elemen layar utama
│   │   ├── strip.js          Deretan template + thumbnail
│   │   ├── settings-sheet.js Lembar "Isi stempel" (waktu, kegiatan, lokasi, tampilan, penyimpanan)
│   │   ├── share-ui.js       Bagikan template ke rekan + dialog "Template dari rekan"
│   │   ├── back-button.js    Tombol kembali HP menutup layar teratas, bukan keluar aplikasi
│   │   ├── install.js        Tombol "Pasang"
│   │   └── toast.js          Pesan singkat
│   ├── pwa/                Service worker (jalan tanpa sinyal)
│   ├── styles/             CSS per bagian (tokens, base, camera, studio, editor, viewer)
│   └── assets/fonts/       Huruf yang dibundel (bekerja offline)
├── scripts/build-artifact.mjs  Menggabungkan hasil build menjadi satu file untuk Claude
├── tests/                  Uji otomatis + gambar contoh
└── vite.config.js          Pengaturan build (aplikasi & file Claude)
```

### Alur data singkat
1. Pengguna mengubah sesuatu → `state/settings.js` menyimpan lalu mengirim event `change`.
2. `main.js` mendengar event itu → menggambar ulang pratinjau (`camera/viewfinder.js`) dan thumbnail (`ui/strip.js`).
3. Saat memotret, `camera/capture.js` memanggil `stamp/render.js` untuk menggambar stempel ke foto ukuran penuh.

Fitur tidak saling memanggil secara langsung kalau bisa dihindari; mereka berkomunikasi lewat `core/events.js`.
