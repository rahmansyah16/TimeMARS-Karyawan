/* Image edits used by the editor: removing a plain background color, sampling a corner color. */
import { hexRgb, rgbHex } from '../core/color.js';
import { encodeImage } from '../core/images.js';
import { getImg } from '../stamp/design-render.js';

/* make every pixel close to `hex` transparent, with a soft edge */
export function keyOut(src, hex, tol) {
  return new Promise((res) => {
    const im = new Image();
    im.onload = () => {
      const c = document.createElement('canvas'); c.width = im.naturalWidth; c.height = im.naturalHeight;
      const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(im, 0, 0);
      const id = g.getImageData(0, 0, c.width, c.height), d = id.data;
      const [r0, g0, b0] = hexRgb(hex), t1 = tol, t2 = tol * 1.7;
      for (let i = 0; i < d.length; i += 4) {
        const dist = Math.hypot(d[i] - r0, d[i + 1] - g0, d[i + 2] - b0);
        if (dist <= t1) d[i + 3] = 0;
        else if (dist < t2) d[i + 3] = Math.round(d[i + 3] * (dist - t1) / (t2 - t1));
      }
      g.putImageData(id, 0, 0);
      res(encodeImage(c, true));
    };
    im.onerror = () => res(src);
    im.src = src;
  });
}

/* color of the top-left corner: usually the background of an exported design */
export function cornerColor(src) {
  const im = getImg(src);
  if (!im) return '#FFFFFF';
  const c = document.createElement('canvas'); c.width = c.height = 1;
  const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(im, 1, 1, 1, 1, 0, 0, 1, 1);
  const p = g.getImageData(0, 0, 1, 1).data;
  return rgbHex(p[0], p[1], p[2]);
}
