/* Fonts used on stamps. Files are bundled (see styles/fonts.css); canvas still has to wait for them. */
import { emit } from '../core/events.js';

const FONT = '"Barlow", "Roboto Condensed", "Arial Narrow", system-ui, sans-serif';
const FONT_C = '"Barlow Condensed", "Barlow", "Arial Narrow", system-ui, sans-serif';
const FONT_M = 'ui-monospace, "Roboto Mono", Menlo, Consolas, monospace';
export { FONT };

/* font for the built-in templates: font = true/'condensed' | 'mono' | anything else = Barlow */
export function setFont(ctx, weight, size, font) {
  const fam = font === 'mono' ? FONT_M : (font === true || font === 'condensed') ? FONT_C : FONT;
  ctx.font = `${weight} ${size}px ${fam}`;
}

/* fonts offered in the design editor */
export const FONTS = {
  barlow: { name: 'Barlow', fam: '"Barlow"', w: [500, 600, 700, 800] },
  barlowc: { name: 'Barlow Condensed', fam: '"Barlow Condensed"', w: [600, 700] },
  jakarta: { name: 'Plus Jakarta Sans', fam: '"Plus Jakarta Sans"', w: [400, 500, 600, 700, 800] },
  montserrat: { name: 'Montserrat', fam: '"Montserrat"', w: [400, 500, 600, 700, 800] },
  oswald: { name: 'Oswald', fam: '"Oswald"', w: [300, 400, 500, 600, 700] },
  bebas: { name: 'Bebas Neue', fam: '"Bebas Neue"', w: [400] },
  teko: { name: 'Teko', fam: '"Teko"', w: [300, 400, 500, 600, 700] },
  playfair: { name: 'Playfair Display', fam: '"Playfair Display"', w: [400, 500, 600, 700, 800, 900] },
  mono: { name: 'Roboto Mono', fam: '"Roboto Mono"', w: [400, 500, 600, 700] },
  robotoc: { name: 'Roboto Condensed', fam: '"Roboto Condensed"', w: [400, 700] },
  saira: { name: 'Saira Extra Condensed', fam: '"Saira Extra Condensed"', w: [400] }
};

/* nearest weight the font actually has */
export function fontW(key, w) {
  const f = FONTS[key] || FONTS.barlow;
  return f.w.reduce((a, b) => (Math.abs(b - w) < Math.abs(a - w) ? b : a), f.w[0]);
}

export function fontStr(key, w, px, italic) {
  const f = FONTS[key] || FONTS.barlow;
  const fb = key === 'mono' ? 'ui-monospace, Menlo, monospace' : key === 'playfair' ? 'Georgia, serif' : 'system-ui, sans-serif';
  return `${italic ? 'italic ' : ''}${fontW(key, w)} ${px}px ${f.fam}, ${fb}`;
}

/* load a font once; everything that draws is told to redraw when it arrives */
const state = new Map();
export function needFont(key, w) {
  if (!document.fonts || !document.fonts.load) return Promise.resolve();
  const k = key + '|' + fontW(key, w);
  if (!state.has(k)) state.set(k, document.fonts.load(fontStr(key, w, 40), '08:42 Kamis Ag').then(() => emit('assets'), () => {}));
  return state.get(k);
}

/* the fonts of the built-in templates, needed before the first capture */
export const fontsReady = (async () => {
  if (!document.fonts || !document.fonts.load) return;
  const specs = ['500', '600', '700', '800'].map((w) => `${w} 40px "Barlow"`).concat(['600 40px "Barlow Condensed"', '700 40px "Barlow Condensed"',
    '400 40px "Roboto Condensed"', '700 40px "Roboto Condensed"', '400 40px "Saira Extra Condensed"']);
  try { await Promise.race([Promise.all(specs.map((s) => document.fonts.load(s, '08:42 Kamis LOKASI'))), new Promise((r) => setTimeout(r, 3000))]); }
  catch (e) { /* fall back to system fonts */ }
})();
