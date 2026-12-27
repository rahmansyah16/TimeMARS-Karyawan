/* The organisation logo the user uploaded, ready to draw. */
import { S } from '../state/settings.js';
import { FONT } from './fonts.js';

let logoImg = null;

export const getLogo = () => logoImg;

export function loadLogo() {
  return new Promise((res) => {
    if (!S.logo) { logoImg = null; return res(); }
    const im = new Image();
    im.onload = () => { logoImg = im; res(); };
    im.onerror = () => { logoImg = null; res(); };
    im.src = S.logo;
  });
}

/* grey "LOGO" circle shown in previews when no logo is set yet */
let placeholder = null;
export function getPlaceholderLogo() {
  if (placeholder) return placeholder;
  const c = document.createElement('canvas'); c.width = c.height = 120;
  const g = c.getContext('2d');
  g.fillStyle = '#d7dbe0'; g.beginPath(); g.arc(60, 60, 58, 0, Math.PI * 2); g.fill();
  g.fillStyle = '#5b6573'; g.font = '700 30px ' + FONT; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('LOGO', 60, 62);
  return (placeholder = c);
}
