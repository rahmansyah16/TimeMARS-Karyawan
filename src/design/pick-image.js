/* One shared file picker for images (examples, Canva exports, layer images). */
import { $ } from '../core/dom.js';
import { fileToImage } from '../core/images.js';
import { toast } from '../ui/toast.js';

let pending = null;

/* opens the picker; calls fn(image, file) once the user picked something readable */
export function pickImage(fn) {
  pending = fn;
  const input = $('#imgPick');
  input.value = '';
  input.click();
}

export function initPickImage() {
  $('#imgPick').addEventListener('change', async () => {
    const f = $('#imgPick').files[0];
    if (!f || !pending) return;
    try {
      const im = await fileToImage(f);
      const fn = pending; pending = null;
      fn(im, f);
    } catch (e) { toast('Gambar tidak bisa dibaca. Coba PNG, JPG, atau SVG.'); }
  });
}
