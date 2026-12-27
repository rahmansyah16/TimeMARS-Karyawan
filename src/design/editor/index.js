/* Design editor: open, close, save. Canvas interaction lives in canvas.js, tabs in panels.js. */
import { $ } from '../../core/dom.js';
import { S } from '../../state/settings.js';
import { addCustom, replaceCustom, customById } from '../../state/library.js';
import { sanCanvas } from '../../stamp/design-model.js';
import { assetsReady } from '../../stamp/design-render.js';
import { selectTpl } from '../../ui/strip.js';
import { toast } from '../../ui/toast.js';
import { ed, resetHistory, stepHistory } from './state.js';
import { edDraw, edLayout, loadGuide, initEditorCanvas, isEditorVisible } from './canvas.js';
import { setTab, renderPanel, syncNumbers, deleteSelected } from './panels.js';

export const isEditorOpen = isEditorVisible;
export const redrawEditor = () => { if (isEditorVisible()) edDraw(); };

/* spec is copied; editId is the saved design being changed (null = new design) */
export function openEditor(spec, editId, opts) {
  ed.spec = JSON.parse(JSON.stringify(spec));
  ed.editId = editId || null; ed.sel = null; ed.pick = null; ed.drag = null;
  ed.dirty = !editId;
  resetHistory();
  loadGuide();
  $('#edName').value = ed.spec.name;
  $('#editor').hidden = false;
  setTab((opts && opts.tab) || 'layers');
  requestAnimationFrame(edLayout);
  assetsReady(ed.spec).then(() => edDraw());
}

export function closeEditor() { $('#editor').hidden = true; ed.pick = null; $('#edHint').hidden = true; }

/* back asks once before throwing changes away */
export function requestCloseEditor() {
  if (!ed.dirty) return closeEditor();
  toast('Perubahan belum disimpan', { label: 'Buang', fn: closeEditor });
}

function undo(dir) {
  if (!stepHistory(dir)) return;
  loadGuide(); edLayout(); renderPanel();
}

function save() {
  let spec;
  try { spec = sanCanvas({ ...ed.spec, name: $('#edName').value.trim() || 'Desain saya' }); }
  catch (e) { toast('Desain belum bisa disimpan.'); return; }
  const vals = S.fieldVals.__ed; delete S.fieldVals.__ed;
  const id = ed.editId && customById(ed.editId) ? replaceCustom(ed.editId, spec, vals) : addCustom(spec, vals);
  selectTpl(id);
  ed.dirty = false;
  closeEditor();
  toast('Desain "' + spec.name + '" disimpan dan dipakai');
}

export function initEditor() {
  ed.hooks = {
    selectionChanged: () => { if (ed.sel && ed.tab !== 'prop') setTab('prop'); else renderPanel(); },
    syncNumbers,
    renderPanel,
    undo,
    remove: deleteSelected
  };
  initEditorCanvas();
  document.querySelectorAll('#edTabs button').forEach((b) => b.addEventListener('click', () => setTab(b.dataset.tab)));
  $('#edBack').addEventListener('click', requestCloseEditor);
  $('#edName').addEventListener('input', () => { ed.spec.name = $('#edName').value; ed.dirty = true; });
  $('#edUndo').addEventListener('click', () => undo(-1));
  $('#edRedo').addEventListener('click', () => undo(1));
  $('#edSave').addEventListener('click', save);
}
