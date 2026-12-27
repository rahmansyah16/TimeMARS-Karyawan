/*
 * Studio desain: the generator, the three ways to design your own, and importing designs.
 */
import { $, mkEl } from '../core/dom.js';
import { emit } from '../core/events.js';
import { rasterize } from '../core/images.js';
import { S } from '../state/settings.js';
import { addCustom, decodeTpl } from '../state/library.js';
import { needFont } from '../stamp/fonts.js';
import { mk, sanCanvas } from '../stamp/design-model.js';
import { drawLayers } from '../stamp/design-render.js';
import { fieldVars } from '../stamp/placeholders.js';
import { previewData } from '../stamp/data.js';
import { drawBackdrop } from '../stamp/render.js';
import { getLogo, getPlaceholderLogo } from '../stamp/logo.js';
import { PALETTES, extractColors, paletteFromColors } from './palettes.js';
import { ARCHETYPES, FONT_SETS, generateDesign, pick, shuffled } from './generator.js';
import { pickImage } from './pick-image.js';
import { openCrop } from './crop.js';
import { selectTpl } from '../ui/strip.js';
import { importShared } from '../ui/share-ui.js';
import { toast } from '../ui/toast.js';

const box = () => $('#studio');
const gen = { items: [], sel: -1, pal: 'acak', imgPal: null, made: false };

export const isStudioOpen = () => !box().hidden;

export function openStudio() {
  box().hidden = false;
  $('#stClose').focus();
  renderPalChips();
  if (!gen.made) genMake(); else genRender();
}
export function closeStudio() { box().hidden = true; }

/* save a design, make it the active stamp */
function useDesign(spec, fieldVals) {
  selectTpl(addCustom(spec, fieldVals), true);
}
function openEditor(spec, opts) { closeStudio(); emit('open:editor', { spec, id: null, opts }); }

/* ---------- generator ---------- */
function renderPalChips() {
  const row = $('#genPal'); row.textContent = '';
  const chip = (id, label, colors) => mkEl('button', { type: 'button', class: 'pal', 'aria-pressed': String(gen.pal === id), onclick: () => { gen.pal = id; renderPalChips(); genMake(); } },
    ...(colors || []).map((c) => { const i = mkEl('i'); i.style.background = c; return i; }), label);
  row.append(chip('acak', 'Acak'));
  if (gen.imgPal) row.append(chip('img', 'Dari gambar', [gen.imgPal.bg, gen.imgPal.accent]));
  row.append(mkEl('button', { type: 'button', class: 'pal', onclick: () => pickImage((im) => {
    gen.imgPal = paletteFromColors(extractColors(im, 8));
    if (gen.imgPal) { gen.pal = 'img'; renderPalChips(); genMake(); toast('Warna diambil dari gambar'); }
  }) }, '+ Warna dari gambar'));
  for (const p of PALETTES) row.append(chip(p.id, p.name, [p.bg, p.accent]));
}

/* six different layouts; text widths are measured, so wait for the fonts first */
async function genMake() {
  const fonts = FONT_SETS.flatMap((f) => [needFont(f.d, f.dw), needFont(f.b, 600), needFont(f.b, 700)])
    .concat([needFont('playfair', 700), needFont('jakarta', 600), needFont('mono', 500), needFont('barlowc', 700)]);
  await Promise.race([Promise.all(fonts), new Promise((r) => setTimeout(r, 2500))]);
  const pals = gen.pal === 'acak'
    ? PALETTES.concat(gen.imgPal ? [gen.imgPal, gen.imgPal] : [])
    : [gen.pal === 'img' ? gen.imgPal : PALETTES.find((p) => p.id === gen.pal)];
  gen.items = shuffled(ARCHETYPES).slice(0, 6).map((a) => generateDesign(a, pick(pals), pick(FONT_SETS)));
  gen.sel = -1; gen.made = true;
  genRender();
}

export function genRender() {
  const grid = $('#genGrid'); grid.textContent = '';
  const d = previewData();
  const logo = getLogo() || (S.show.brand ? getPlaceholderLogo() : null);
  gen.items.forEach((spec, i) => {
    const band = spec.anchor.startsWith('band');
    const aw = band ? 100 : spec.w, pad = band ? 0 : 5, k = 9;
    const c = mkEl('canvas', { width: Math.round((aw + pad * 2) * k), height: Math.round((spec.h + (band ? 14 : pad * 2)) * k) });
    const g = c.getContext('2d');
    drawBackdrop(g, c.width, c.height);
    drawLayers(g, spec.layers, pad * k, c.height - (spec.h + (band ? 0 : pad)) * k, k, 0, { ...d.vars, ...fieldVars(spec, '__gen', true) }, logo, null);
    grid.append(mkEl('button', {
      type: 'button', class: 'gen-item', 'aria-pressed': String(gen.sel === i), 'aria-label': 'Pilih desain ' + spec.name,
      onclick: () => { gen.sel = i; genRender(); }
    }, c, mkEl('span', { text: spec.name })));
  });
  $('#genUse').disabled = $('#genEdit').disabled = gen.sel < 0;
}

/* ---------- design your own ---------- */
function blankSpec() {
  return sanCanvas({ name: 'Desain saya', w: 70, h: 30, anchor: 'bl', margin: 3.5, layers: [
    mk('rect', 0, 0, 70, 30, { fill: '#101418', opacity: 0.72, radius: 2 }),
    mk('text', 3, 2.5, 30, 12, { text: '{time}', font: 'barlow', weight: 700, size: 11, valign: 'middle' }),
    mk('text', 35, 3.6, 32, 4.6, { text: '{date}', weight: 700, size: 3.6 }),
    mk('text', 35, 8.6, 32, 4.4, { text: '{day} · {tz}', weight: 500, size: 3.2, color: '#C9D0D8' }),
    mk('icon', 3, 17.4, 3, 3, { name: 'pin', color: '#FFC21A' }),
    mk('text', 7, 17, 60, 7, { text: '{address}', weight: 500, size: 2.9, lines: 2 }),
    mk('text', 7, 24.6, 60, 3.6, { text: '{coords}', font: 'mono', weight: 500, size: 2.5, color: '#C9D0D8' })
  ] });
}
/* the example becomes a see-through guide; the user places live text on top */
function startTrace() {
  pickImage((im) => openCrop(im, (crop) => {
    const w = 70, h = Math.max(6, Math.min(100, Math.round(w * crop.h / crop.w * 10) / 10));
    openEditor(sanCanvas({ name: 'Jiplakan', w, h, anchor: 'bl', margin: 3.5, guide: crop.src, guideOpacity: 0.6, layers: [] }), { tab: 'add' });
    toast('Tambahkan teks otomatis lalu geser ke posisi yang sama dengan contoh');
  }));
}
/* a background designed in Canva (or any app) becomes the bottom layer */
function startFromCanva() {
  pickImage((im) => {
    const r = rasterize(im, 1600, true);
    const w = 70, h = Math.max(4, Math.min(100, Math.round(w * r.h / r.w * 10) / 10));
    openEditor(sanCanvas({ name: 'Desain Canva', w, h, anchor: 'bl', margin: 3.5, layers: [mk('image', 0, 0, w, h, { src: r.src, fit: 'stretch' })] }), { tab: 'add' });
    toast('Tambahkan jam, tanggal, dan lokasi di area kosong desain Anda');
  });
}

function importDesign(text) {
  if (importShared(text)) { closeStudio(); return true; }   // link / CAPWAKTU3 code / shared .txt file
  let spec;
  try { spec = decodeTpl(text); }
  catch (e) { return false; }
  useDesign(spec);
  closeStudio();
  toast('Desain "' + spec.name + '" diimpor dan dipakai');
  return true;
}

export function initStudio() {
  box().querySelectorAll('[data-sclose]').forEach((b) => b.addEventListener('click', closeStudio));
  $('#genMore').addEventListener('click', () => genMake());
  $('#genUse').addEventListener('click', () => {
    const spec = gen.items[gen.sel];
    if (!spec) return;
    useDesign(JSON.parse(JSON.stringify(spec)));
    closeStudio();
    toast('Desain "' + spec.name + '" dipakai. Ketuk sekali lagi di daftar untuk mengedit.');
  });
  $('#genEdit').addEventListener('click', () => { const spec = gen.items[gen.sel]; if (spec) openEditor(spec); });
  $('#optBlank').addEventListener('click', () => openEditor(blankSpec(), { tab: 'add' }));
  $('#optTrace').addEventListener('click', startTrace);
  $('#optCanva').addEventListener('click', startFromCanva);
  $('#stFileBtn').addEventListener('click', () => { $('#stFile').value = ''; $('#stFile').click(); });
  $('#stFile').addEventListener('change', async () => {
    const f = $('#stFile').files[0];
    if (f && !importDesign(await f.text())) toast('File ini bukan template TimeMARS Karyawan yang valid.');
  });
  $('#stImport').addEventListener('click', () => {
    if (importDesign($('#stCode').value)) $('#stCode').value = '';
    else toast('Link atau kode tidak valid. Pastikan seluruh isinya ikut tersalin.');
  });
}
