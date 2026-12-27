/* The row of stamp templates under the viewfinder, with live thumbnails. */
import { emit, on } from '../core/events.js';
import { S, persist } from '../state/settings.js';
import { customById, isLoaded } from '../state/library.js';
import { TEMPLATES } from '../stamp/builtin-templates.js';
import { defaultCorner } from '../stamp/legacy-rows.js';
import { previewData } from '../stamp/data.js';
import { renderStamp, drawBackdrop } from '../stamp/render.js';
import { el } from './elements.js';
import { toast } from './toast.js';

let editHintShown = false;
let thumbsTimer = 0;

function allTemplates() {
  return TEMPLATES.map((t) => ({ id: t.id, name: t.name, custom: false }))
    .concat((S.custom || []).map((c) => ({ id: c.id, name: c.spec.name, custom: true, canvas: c.spec.kind === 'canvas' })));
}

/* make a template the active stamp; a saved design brings its own corner */
export function selectTpl(id) {
  S.tpl = id;
  const ct = customById(id);
  if (ct) S.pos = defaultCorner(ct.spec);
  el.strip.querySelectorAll('.tpl[data-id]').forEach((x) => x.setAttribute('aria-pressed', String(x.dataset.id === id)));
  persist();
  emit('change');
}

export function buildStrip() {
  el.strip.textContent = '';
  if (isLoaded() && !allTemplates().some((t) => t.id === S.tpl)) S.tpl = 'klasik';
  for (const t of allTemplates()) {
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'tpl' + (t.custom ? ' mine' : ''); b.dataset.id = t.id;
    b.setAttribute('aria-label', 'Template ' + t.name);
    b.setAttribute('aria-pressed', String(S.tpl === t.id));
    const c = document.createElement('canvas'); c.width = 96; c.height = 128;
    const s = document.createElement('span'); s.textContent = t.name;
    b.append(c, s);
    b.addEventListener('click', () => {
      const ct = t.canvas && customById(t.id);
      if (ct && S.tpl === t.id) { emit('open:editor', { spec: ct.spec, id: ct.id }); return; }
      selectTpl(t.id);
      if (ct && !editHintShown) { editHintShown = true; toast('Ketuk sekali lagi untuk mengedit desain ini'); }
    });
    el.strip.append(b);
  }
  const add = document.createElement('button');
  add.type = 'button'; add.className = 'tpl add'; add.setAttribute('aria-label', 'Buka studio desain');
  add.innerHTML = '<span class="add-box"><svg class="i" viewBox="0 0 24 24"><rect x="3" y="4" width="18" height="16" rx="3"/><path d="M12 9v6M9 12h6"/></svg></span><span>Desain</span>';
  add.addEventListener('click', () => emit('open:studio'));
  el.strip.append(add);
  drawThumbs();
}

export function drawThumbs() {
  const d = previewData();
  el.strip.querySelectorAll('.tpl[data-id]').forEach((b) => {
    const c = b.querySelector('canvas'), ctx = c.getContext('2d');
    drawBackdrop(ctx, c.width, c.height);
    renderStamp(ctx, c.width, c.height, d, b.dataset.id, Math.max(1, S.scale) * 1.1);
  });
}

export function scheduleThumbs() { clearTimeout(thumbsTimer); thumbsTimer = setTimeout(drawThumbs, 150); }

export function initStrip() {
  on('library', buildStrip);
  buildStrip();
}
