/* The four editor tabs: Tambah (add), Ubah (properties), Lapisan (layers), Kanvas (artboard). */
import { $, mkEl } from '../../core/dom.js';
import { mix } from '../../core/color.js';
import { rasterize } from '../../core/images.js';
import { mk, uid } from '../../stamp/design-model.js';
import { getImg } from '../../stamp/design-render.js';
import { FONTS, fontW, needFont } from '../../stamp/fonts.js';
import { ICON_NAMES, iconSvg } from '../../stamp/icons.js';
import { RESERVED_VARS } from '../../stamp/placeholders.js';
import { keyOut, cornerColor } from '../image-tools.js';
import { pickImage } from '../pick-image.js';
import { openCrop } from '../crop.js';
import { toast } from '../../ui/toast.js';
import { ed, r1, edLayer, pushHist, histSoon } from './state.js';
import { edDraw, edLayout, edPlaceSel, loadGuide, startColorPick } from './canvas.js';
import { grp, chips, numIn, rangeIn, segIn, togIn, colorIn } from './controls.js';

/* placeholders offered as "+ Jam", "+ Alamat", … */
const PH = [['Jam', '{time}'], ['Tanggal', '{date}'], ['Hari', '{day}'], ['Tgl panjang', '{dateLong}'], ['Tgl singkat', '{dateShort}'], ['Zona', '{tz}'], ['Tahun', '{year}'], ['Judul', '{title}'], ['Alamat', '{address}'], ['Koordinat', '{coords}'], ['Lat', '{lat}'], ['Long', '{lng}'], ['Petugas', '{petugas}'], ['Catatan', '{note}'], ['Instansi', '{instansi}']];

/* ready-made text layers for the Tambah tab */
const ADD_TEXT = {
  time: ['Jam', { text: '{time}', w: 26, h: 11, size: 10, weight: 700, valign: 'middle' }],
  date: ['Tanggal', { text: '{date}', w: 28, h: 4.8, size: 3.8, weight: 700 }],
  day: ['Hari', { text: '{day}', w: 24, h: 4.6, size: 3.6, weight: 600 }],
  dateLong: ['Hari & tanggal', { text: '{day}, {dateLong}', w: 46, h: 4.6, size: 3.4, weight: 600 }],
  tz: ['Zona waktu', { text: '{tz}', w: 10, h: 4, size: 3, weight: 700 }],
  title: ['Judul kegiatan', { text: '{title}', w: 50, h: 5, size: 3.8, weight: 700, collapse: 5.4 }],
  address: ['Alamat', { text: '{address}', w: 56, h: 7.4, size: 3, lines: 2, collapse: 7.8 }],
  coords: ['Koordinat', { text: '{coords}', w: 44, h: 3.8, size: 2.7, font: 'mono', weight: 500, collapse: 4.2 }],
  petugas: ['Petugas', { text: 'Petugas: {petugas}', w: 44, h: 4, size: 2.9, collapse: 4.4 }],
  note: ['Catatan', { text: '{note}', w: 56, h: 7, size: 2.9, lines: 2, collapse: 7.4 }],
  instansi: ['Instansi', { text: '{instansi}', w: 44, h: 4.4, size: 3.2, weight: 700, collapse: 4.8 }],
  free: ['Teks bebas', { text: 'Teks', w: 30, h: 5, size: 3.6, weight: 700 }]
};

/* ---------- tab switching ---------- */
export function setTab(t) {
  ed.tab = t;
  document.querySelectorAll('#edTabs button').forEach((b) => b.setAttribute('aria-selected', String(b.dataset.tab === t)));
  renderPanel();
}
export function renderPanel() {
  const P = $('#edPanel');
  P.textContent = '';
  if (ed.tab === 'add') panelAdd(P);
  else if (ed.tab === 'prop') panelProp(P);
  else if (ed.tab === 'layers') panelLayers(P);
  else panelBoard(P);
}

/* ---------- layer operations ---------- */
function changeL(l, key, val, redrawPanel) { l[key] = val; edDraw(); histSoon(); if (redrawPanel) renderPanel(); }

function addLayer(l) {
  const A = ed.spec;
  l.x = r1(Math.max(0, Math.min(A.w - l.w, (A.w - l.w) / 2)));
  l.y = r1(Math.max(0, Math.min(A.h - l.h, (A.h - l.h) / 2)));
  A.layers.push(l);
  ed.sel = l.id; ed.dirty = true;
  pushHist(); edDraw(); setTab('prop');
}
export function deleteSelected() {
  const i = ed.spec.layers.findIndex((l) => l.id === ed.sel);
  if (i < 0) return;
  ed.spec.layers.splice(i, 1); ed.sel = null; ed.dirty = true;
  pushHist(); edDraw(); renderPanel();
}
function moveSelected(dir) {
  const L = ed.spec.layers, i = L.findIndex((l) => l.id === ed.sel), j = i + dir;
  if (i < 0 || j < 0 || j >= L.length) return;
  [L[i], L[j]] = [L[j], L[i]];
  ed.dirty = true; pushHist(); edDraw(); renderPanel();
}
function duplicate(l) {
  const c = JSON.parse(JSON.stringify(l));
  c.id = uid(); c.x = r1(c.x + 2); c.y = r1(c.y + 2);
  ed.spec.layers.splice(ed.spec.layers.indexOf(l) + 1, 0, c);
  ed.sel = c.id; ed.dirty = true; pushHist(); edDraw(); renderPanel();
}
function layerLabel(l) {
  if (l.t === 'text') return 'Teks: ' + (l.text.replace(/\{(\w+)(\|[^}]*)?\}/g, (m, k) => '‹' + ((PH.find((p) => p[1] === '{' + k + '}') || [k])[0]) + '›').slice(0, 40) || '(kosong)');
  return { rect: 'Kotak', ellipse: 'Lingkaran', icon: 'Ikon ' + (l.name || ''), logo: 'Logo instansi', image: 'Gambar' }[l.t] || l.t;
}

/* keep X/Y/W/H inputs in step while dragging */
export function syncNumbers() {
  const l = edLayer(ed.sel);
  if (!l || ed.tab !== 'prop') return;
  [['#edNx', l.x], ['#edNy', l.y], ['#edNw', l.w], ['#edNh', l.h]].forEach(([s, v]) => { const i = $(s); if (i && document.activeElement !== i) i.value = String(r1(v)); });
}

/* ---------- Tambah ---------- */
function panelAdd(P) {
  P.append(grp('Teks otomatis (terisi sendiri saat memotret)', chips(Object.values(ADD_TEXT).map(([label, o]) => [label, () => addLayer(mk('text', 0, 0, o.w, o.h, { ...o, color: '#FFFFFF' }))]))));

  const fname = mkEl('input', { type: 'text', placeholder: 'Nama kolom, mis. Cuaca', 'aria-label': 'Nama kolom isian baru' });
  const addField = () => {
    const label = fname.value.trim();
    if (!label) { fname.focus(); return; }
    let id = label.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '').slice(0, 14) || 'kolom';
    if (!/^[a-z]/.test(id)) id = 'k_' + id;
    while (RESERVED_VARS.has(id) || ed.spec.fields.some((f) => f.id === id)) id += '2';
    ed.spec.fields.push({ id, label: label.slice(0, 24), example: label });
    addLayer(mk('text', 0, 0, 44, 4.4, { text: label + ': {' + id + '}', size: 3, weight: 600, color: '#FFFFFF', collapse: 4.8 }));
  };
  P.append(grp('Kolom isian sendiri',
    mkEl('p', { class: 'note', text: 'Untuk data yang diisi manual, mis. Cuaca, Nama proyek, No. SPK. Isinya diatur di menu Atur.' }),
    mkEl('div', { class: 'row' }, fname, mkEl('button', { type: 'button', class: 'btn sm', text: 'Tambah', onclick: addField }))));

  P.append(grp('Bentuk', chips([
    ['Kotak', () => addLayer(mk('rect', 0, 0, 40, 20, { fill: '#101418', opacity: 0.7 }))],
    ['Kotak bulat', () => addLayer(mk('rect', 0, 0, 40, 20, { fill: '#101418', opacity: 0.7, radius: 2.5 }))],
    ['Pil', () => addLayer(mk('rect', 0, 0, 24, 5.4, { fill: '#FFC21A', radius: 2.7 }))],
    ['Lingkaran', () => addLayer(mk('ellipse', 0, 0, 10, 10, { fill: '#FFC21A' }))],
    ['Garis', () => addLayer(mk('rect', 0, 0, 40, 0.3, { fill: '#FFFFFF', opacity: 0.6 }))],
    ['Garis tegak', () => addLayer(mk('rect', 0, 0, 0.7, 12, { fill: '#FFC21A' }))],
    ['Garis putus', () => addLayer(mk('rect', 0, 0, 40, 0.3, { fill: '#FFFFFF', dash: true }))],
    ['Strip proyek', () => addLayer(mk('rect', 0, 0, 60, 2.6, { fill: '#FFC21A', fill2: '#111111', pattern: 'stripes' }))],
    ['Gradien', () => addLayer(mk('rect', 0, 0, 50, 16, { fill: '#0E2A47', fill2: '#38BDF8', grad: 'd', radius: 2, opacity: 0.9 }))]
  ])));

  P.append(grp('Ikon', mkEl('div', { class: 'icon-grid' }, ...ICON_NAMES.map((n) =>
    mkEl('button', { type: 'button', class: 'icon-btn', 'aria-label': 'Ikon ' + n, html: iconSvg(n), onclick: () => addLayer(mk('icon', 0, 0, 3.4, 3.4, { name: n, color: '#FFC21A' })) })))));

  P.append(grp('Logo & gambar',
    chips([
      ['Logo instansi', () => addLayer(mk('logo', 0, 0, 8, 8, { round: true, showIf: 'logo' }))],
      ['Impor gambar (PNG/JPG/SVG)', () => pickImage((im) => {
        const r = rasterize(im, 1600, true), A = ed.spec;
        const k = Math.min((A.w * 0.9) / r.w, (A.h * 0.9) / r.h);
        addLayer(mk('image', 0, 0, r1(r.w * k), r1(r.h * k), { src: r.src }));
      })]
    ]),
    canvaGuide()));
}

/* how to make a background in Canva at the right size */
function canvaGuide() {
  const A = ed.spec, pxW = Math.round(A.w * 21.6), pxH = Math.round(A.h * 21.6);
  return mkEl('details', { class: 'guide' }, mkEl('summary', { text: 'Cara mendesain di Canva' }),
    mkEl('ol', {},
      mkEl('li', { text: `Di Canva, buat desain ukuran khusus ${pxW} × ${pxH} px (sama dengan kanvas ini).` }),
      mkEl('li', { text: 'Rancang latarnya: kotak, warna, garis, label tetap seperti "LOKASI", logo. Sisakan ruang kosong untuk jam, tanggal, dan alamat.' }),
      mkEl('li', { text: 'Bagikan → Unduh → PNG. Centang "Latar transparan" bila tersedia. Jika tidak, pakai latar polos lalu hapus warnanya di sini (pilih gambar → Hapus warna latar).' }),
      mkEl('li', { text: 'Kembali ke sini: Impor gambar, lalu tambahkan teks otomatis di atasnya.' })),
    mkEl('a', { class: 'link', href: 'https://www.canva.com/', target: '_blank', rel: 'noopener', text: 'Buka Canva' }));
}

/* ---------- Ubah ---------- */
function panelProp(P) {
  const l = edLayer(ed.sel);
  if (!l) { P.append(mkEl('p', { class: 'note', text: 'Ketuk elemen di kanvas untuk mengubahnya, atau tambah elemen baru di tab Tambah.' })); return; }
  P.append(mkEl('div', { class: 'prop-head' },
    mkEl('b', { text: layerLabel(l) }),
    chips([['Duplikat', () => duplicate(l)], ['Ke depan', () => moveSelected(1)], ['Ke belakang', () => moveSelected(-1)]])));
  P.lastChild.querySelector('.chips').append(mkEl('button', { type: 'button', class: 'chip-btn danger', text: 'Hapus', onclick: deleteSelected }));

  if (l.t === 'text') textProps(P, l);
  if (l.t === 'rect' || l.t === 'ellipse') shapeProps(P, l);
  if (l.t === 'icon') {
    P.append(grp('Ikon', mkEl('div', { class: 'icon-grid' }, ...ICON_NAMES.map((n) =>
      mkEl('button', { type: 'button', class: 'icon-btn' + (n === l.name ? ' on' : ''), 'aria-label': 'Ikon ' + n, html: iconSvg(n), onclick: () => changeL(l, 'name', n, true) })))));
    P.append(colorIn('Warna ikon', l.color, (c) => changeL(l, 'color', c || '#FFFFFF')), rangeIn('Tebal garis', 1, 4, 0.1, l.lw, (v) => changeL(l, 'lw', v), (v) => v.toFixed(1)));
  }
  if (l.t === 'logo') {
    P.append(grp('Logo', mkEl('p', { class: 'note', text: 'Memakai logo dari menu Atur → Instansi. Tanpa logo, elemen ini tidak tampil di foto.' }),
      mkEl('div', { class: 'toggles' }, togIn('Plat putih', l.plate, (v) => changeL(l, 'plate', v)), togIn('Bulat', l.round, (v) => changeL(l, 'round', v)))));
  }
  if (l.t === 'image') imageProps(P, l);
  commonProps(P, l);
}

function textProps(P, l) {
  const ta = mkEl('textarea', { rows: 2, class: 'code', id: 'edText', 'aria-label': 'Isi teks', value: l.text });
  ta.addEventListener('input', () => changeL(l, 'text', ta.value));
  const insert = (ph) => {
    const s = ta.selectionStart ?? ta.value.length, e = ta.selectionEnd ?? s;
    ta.value = ta.value.slice(0, s) + ph + ta.value.slice(e);
    ta.focus(); ta.selectionStart = ta.selectionEnd = s + ph.length;
    changeL(l, 'text', ta.value);
  };
  P.append(grp('Isi teks', ta, chips(PH.concat(ed.spec.fields.map((f) => [f.label, '{' + f.id + '}'])).map(([lab, ph]) => ['+ ' + lab, () => insert(ph)]))));

  const fontSel = mkEl('select', { 'aria-label': 'Huruf' }, ...Object.entries(FONTS).map(([k, f]) => mkEl('option', { value: k, text: f.name, selected: k === l.font })));
  fontSel.addEventListener('change', () => { l.font = fontSel.value; l.weight = fontW(l.font, l.weight); needFont(l.font, l.weight); edDraw(); histSoon(); renderPanel(); });
  const WEIGHT_NAMES = { 300: 'Tipis', 400: 'Biasa', 500: 'Sedang', 600: 'Semi tebal', 700: 'Tebal', 800: 'Sangat tebal', 900: 'Hitam' };
  const wSel = mkEl('select', { 'aria-label': 'Ketebalan' }, ...FONTS[l.font].w.map((w) => mkEl('option', { value: w, text: WEIGHT_NAMES[w], selected: w === fontW(l.font, l.weight) })));
  wSel.addEventListener('change', () => { l.weight = +wSel.value; needFont(l.font, l.weight); edDraw(); histSoon(); });
  P.append(grp('Huruf', mkEl('div', { class: 'two' }, fontSel, wSel), mkEl('div', { class: 'num-grid' },
    numIn('Ukuran', l.size, 0.1, (v) => changeL(l, 'size', Math.max(0.5, v))),
    numIn('Baris', l.lines, 1, (v) => changeL(l, 'lines', Math.max(1, Math.min(10, Math.round(v))))))));
  P.append(colorIn('Warna teks', l.color, (c) => changeL(l, 'color', c || '#FFFFFF')));
  P.append(grp('Perataan',
    segIn([['left', 'Kiri'], ['center', 'Tengah'], ['right', 'Kanan']], l.align, (v) => changeL(l, 'align', v)),
    segIn([['top', 'Atas'], ['middle', 'Tengah'], ['bottom', 'Bawah']], l.valign, (v) => changeL(l, 'valign', v))));
  P.append(grp('Gaya', mkEl('div', { class: 'toggles' },
    togIn('KAPITAL', l.upper, (v) => changeL(l, 'upper', v)), togIn('Miring', l.italic, (v) => changeL(l, 'italic', v)),
    togIn('Bayangan', l.shadow, (v) => changeL(l, 'shadow', v)), togIn('Kecilkan agar muat', l.fit, (v) => changeL(l, 'fit', v)),
    togIn('Garis tepi huruf', !!l.outline, (v) => changeL(l, 'outline', v ? '#000000' : null, true)),
    togIn('Rapatkan jika kosong', l.collapse > 0, (v) => changeL(l, 'collapse', v ? r1(l.h + 0.4) : 0))),
  rangeIn('Jarak huruf', -0.05, 0.4, 0.01, l.spacing, (v) => changeL(l, 'spacing', v), (v) => v.toFixed(2)),
  rangeIn('Jarak baris', 0.8, 1.8, 0.02, l.lh, (v) => changeL(l, 'lh', v), (v) => v.toFixed(2))));
  if (l.outline) {
    P.append(colorIn('Warna garis tepi huruf', l.outline, (c) => changeL(l, 'outline', c || '#000000')),
      rangeIn('Tebal garis tepi', 0.1, 1.5, 0.05, l.outlineW, (v) => changeL(l, 'outlineW', v), (v) => v.toFixed(2)));
  }
}

function shapeProps(P, l) {
  P.append(colorIn('Warna isi', l.fill, (c) => { if (c) changeL(l, 'fill', c); }));
  P.append(grp('Isi', mkEl('div', { class: 'toggles' },
    togIn('Tanpa isi', l.noFill, (v) => changeL(l, 'noFill', v)),
    togIn('Gradien', !!l.fill2 && !l.pattern, (v) => { l.pattern = null; changeL(l, 'fill2', v ? mix(l.fill, '#FFFFFF', 0.35) : null, true); }),
    togIn('Strip proyek', l.pattern === 'stripes', (v) => { if (!l.fill2) l.fill2 = '#111111'; changeL(l, 'pattern', v ? 'stripes' : null, true); }),
    l.t === 'rect' && togIn('Putus-putus', l.dash, (v) => changeL(l, 'dash', v)))));
  if (l.fill2) {
    P.append(colorIn(l.pattern ? 'Warna strip kedua' : 'Warna gradien kedua', l.fill2, (c) => changeL(l, 'fill2', c || l.fill)));
    if (!l.pattern) P.append(grp('Arah gradien', segIn([['h', 'Mendatar'], ['v', 'Tegak'], ['d', 'Miring']], l.grad, (v) => changeL(l, 'grad', v))));
  }
  if (l.t === 'rect') P.append(rangeIn('Sudut bulat', 0, 20, 0.1, l.radius, (v) => changeL(l, 'radius', v), (v) => v.toFixed(1)));
  P.append(colorIn('Garis tepi', l.stroke, (c) => changeL(l, 'stroke', c), true),
    rangeIn('Tebal garis tepi', 0, 2, 0.05, l.strokeW, (v) => changeL(l, 'strokeW', v), (v) => v.toFixed(2)));
}

function imageProps(P, l) {
  P.append(grp('Gambar',
    segIn([['stretch', 'Isi penuh'], ['contain', 'Muat'], ['cover', 'Penuhi & potong']], l.fit, (v) => changeL(l, 'fit', v)),
    rangeIn('Sudut bulat', 0, 20, 0.1, l.radius, (v) => changeL(l, 'radius', v), (v) => v.toFixed(1))));
  /* turn a plain background (e.g. a free Canva export) transparent */
  const keyCol = mkEl('input', { type: 'color', value: cornerColor(l.src).toLowerCase(), 'aria-label': 'Warna latar yang dihapus' });
  let tol = 45;
  const apply = async () => {
    toast('Memproses gambar…');
    const src = await keyOut(l.src, keyCol.value, tol);
    changeL(l, 'src', src); getImg(src); pushHist();
    toast('Warna latar dihapus. Tekan urungkan bila kurang pas.');
  };
  P.append(grp('Hapus warna latar',
    mkEl('p', { class: 'note', text: 'Untuk PNG/JPG berlatar polos (mis. dari Canva gratis). Warna yang dipilih jadi transparan.' }),
    mkEl('div', { class: 'swatch-row' }, keyCol, mkEl('button', { type: 'button', class: 'chip-btn', text: 'Ambil dari kanvas', onclick: () => startColorPick((hex) => { keyCol.value = hex.toLowerCase(); }, 'Ketuk warna latar pada gambar') })),
    rangeIn('Toleransi', 10, 140, 1, tol, (v) => { tol = v; }),
    mkEl('button', { type: 'button', class: 'btn sm', text: 'Terapkan', onclick: apply })));
}

function commonProps(P, l) {
  const showOpts = [['', 'Selalu'], ['title', 'Ada judul'], ['address', 'Ada alamat'], ['coords', 'Ada koordinat'], ['petugas', 'Ada petugas'], ['note', 'Ada catatan'], ['instansi', 'Ada instansi'], ['logo', 'Ada logo']]
    .concat(ed.spec.fields.map((f) => [f.id, 'Ada ' + f.label]));
  const showSel = mkEl('select', { 'aria-label': 'Tampil jika' }, ...showOpts.map(([v, t]) => mkEl('option', { value: v, text: t, selected: v === l.showIf })));
  showSel.addEventListener('change', () => changeL(l, 'showIf', showSel.value));
  const band = ed.spec.anchor.startsWith('band');
  P.append(grp('Posisi & ukuran (satuan: % sisi pendek foto)',
    mkEl('div', { class: 'num-grid' },
      numIn('X', l.x, 0.1, (v) => changeL(l, 'x', v), 'edNx'), numIn('Y', l.y, 0.1, (v) => changeL(l, 'y', v), 'edNy'),
      numIn('Lebar', l.w, 0.1, (v) => changeL(l, 'w', Math.max(0.1, v)), 'edNw'), numIn('Tinggi', l.h, 0.1, (v) => changeL(l, 'h', Math.max(0.1, v)), 'edNh')),
    rangeIn('Transparansi', 0, 1, 0.01, l.opacity, (v) => changeL(l, 'opacity', v), (v) => Math.round(v * 100) + '%'),
    grp('Tampil jika', showSel),
    mkEl('div', { class: 'toggles' },
      togIn('Kunci posisi', l.lock, (v) => { changeL(l, 'lock', v); edPlaceSel(); }),
      band && togIn('Ikut lebar foto', l.ax === 's', (v) => changeL(l, 'ax', v ? 's' : 'l')),
      band && togIn('Tempel kanan', l.ax === 'r', (v) => changeL(l, 'ax', v ? 'r' : 'l')))));
}

/* ---------- Lapisan ---------- */
function panelLayers(P) {
  const L = ed.spec.layers;
  if (!L.length) { P.append(mkEl('p', { class: 'note', text: 'Belum ada elemen. Buka tab Tambah.' })); return; }
  P.append(mkEl('p', { class: 'note', text: 'Paling atas = paling depan. Ketuk untuk memilih.' }));
  for (let i = L.length - 1; i >= 0; i--) {
    const l = L[i];
    P.append(mkEl('div', { class: 'layer-row' + (l.id === ed.sel ? ' on' : '') },
      mkEl('button', { type: 'button', class: 'nm', text: layerLabel(l), onclick: () => { ed.sel = l.id; edDraw(); setTab('prop'); } }),
      mkEl('button', { type: 'button', class: 'chip-btn', text: l.hidden ? 'Tampilkan' : 'Sembunyi', onclick: () => { l.hidden = !l.hidden; ed.dirty = true; pushHist(); edDraw(); renderPanel(); } })));
  }
}

/* ---------- Kanvas ---------- */
function panelBoard(P) {
  const A = ed.spec;
  const resize = (w, h) => { A.w = r1(w); A.h = r1(h); ed.dirty = true; histSoon(); edLayout(); };
  P.append(grp('Ukuran kanvas stempel (satuan: % sisi pendek foto)', mkEl('div', { class: 'num-grid' },
    numIn('Lebar', A.w, 0.5, (v) => { if (!A.anchor.startsWith('band')) resize(Math.max(8, Math.min(100, v)), A.h); }),
    numIn('Tinggi', A.h, 0.5, (v) => resize(A.w, Math.max(3, Math.min(100, v)))))));
  P.append(grp('Letak di foto',
    segIn([['bl', 'Kiri bawah'], ['br', 'Kanan bawah'], ['tl', 'Kiri atas'], ['tr', 'Kanan atas']], ['bl', 'br', 'tl', 'tr'].includes(A.anchor) ? A.anchor : '', (v) => { A.anchor = v; ed.dirty = true; histSoon(); }),
    segIn([['bc', 'Tengah bawah'], ['tc', 'Tengah atas'], ['band-b', 'Pita bawah'], ['band-t', 'Pita atas']], A.anchor, (v) => { A.anchor = v; if (v.startsWith('band')) A.w = 100; ed.dirty = true; histSoon(); edLayout(); renderPanel(); }),
    rangeIn('Jarak dari tepi foto', 0, 12, 0.5, A.margin, (v) => { A.margin = v; ed.dirty = true; histSoon(); })));

  const guideTools = A.guide ? mkEl('div', {},
    rangeIn('Kejelasan contoh', 0.05, 1, 0.05, A.guideOpacity, (v) => { A.guideOpacity = v; edDraw(); histSoon(); }, (v) => Math.round(v * 100) + '%'),
    chips([
      ['Ganti contoh', pickGuide],
      ['Jadikan latar desain', () => {
        A.layers.unshift(mk('image', 0, 0, A.w, A.h, { src: A.guide, fit: 'stretch' }));
        A.guide = null; ed.dirty = true; loadGuide(); pushHist(); edDraw(); renderPanel();
        toast('Contoh dijadikan gambar latar. Tutup teks lamanya dengan kotak berwarna.');
      }],
      ['Hapus contoh', () => { A.guide = null; ed.dirty = true; loadGuide(); pushHist(); edDraw(); renderPanel(); }]
    ]),
    ed.guidePal.length ? grp('Warna dari contoh', mkEl('div', { class: 'swatch-row' }, ...ed.guidePal.map((c) => { const s = mkEl('span', { class: 'sw', title: c }); s.style.background = c; return s; }))) : null)
    : chips([['Pilih gambar contoh', pickGuide]]);
  P.append(grp('Gambar contoh (panduan jiplak, tidak ikut tercetak)', guideTools));
  P.append(grp('Desain di Canva atau aplikasi lain', canvaGuide()));
}

function pickGuide() {
  pickImage((im) => openCrop(im, (c) => {
    const A = ed.spec;
    A.guide = c.src; A.guideOpacity = A.guideOpacity || 0.55;
    if (!A.anchor.startsWith('band')) A.h = Math.max(3, Math.min(100, r1(A.w * c.h / c.w)));
    ed.dirty = true; loadGuide(); pushHist(); edLayout(); renderPanel();
  }));
}
