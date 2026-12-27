/* Loading and re-encoding images picked by the user. */

export function loadImage(file) {
  return new Promise((res, rej) => {
    const im = new Image();
    im.onload = () => res(im);
    im.onerror = () => rej(new Error('decode'));
    im.src = URL.createObjectURL(file);
  });
}

/* like loadImage, but SVGs without a size still get one */
export async function fileToImage(file) {
  const im = await loadImage(file);
  if (!im.naturalWidth || !im.naturalHeight) { im.width = im.width || 1000; im.height = im.height || 1000; }
  return im;
}

/* JPEG for photos; WebP (or PNG) when transparency matters */
export function encodeImage(c, alpha) {
  if (!alpha) return c.toDataURL('image/jpeg', 0.86);
  const w = c.toDataURL('image/webp', 0.9);
  return w.startsWith('data:image/webp') ? w : c.toDataURL('image/png');
}

/* draw an image (incl. SVG) to a bitmap no larger than maxSide */
export function rasterize(im, maxSide, alpha) {
  const iw = im.naturalWidth || im.width || 1000, ih = im.naturalHeight || im.height || 1000;
  const k = Math.min(1, maxSide / Math.max(iw, ih));
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(iw * k)); c.height = Math.max(1, Math.round(ih * k));
  c.getContext('2d').drawImage(im, 0, 0, c.width, c.height);
  return { src: encodeImage(c, alpha), w: c.width, h: c.height };
}
