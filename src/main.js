/*
 * TimeMARS Karyawan: the TimeMARS camera for staff. Each photo carries the team (Divisi),
 * stays on the phone, and is sent to the right Google Drive folder (services/drive-upload.js).
 * (Internal names such as storage keys and the CAPWAKTU share codes keep their old
 * spelling on purpose, so saved settings, designs and shared links keep working.)
 * This file only wires the features together; each lives in its own folder:
 *
 *   core/      small generic helpers (DOM, events, colors, formatting, storage)
 *   state/     the user's settings and saved designs
 *   services/  location (GPS + address lookup)
 *   stamp/     everything that draws a stamp
 *   camera/    viewfinder, taking photos, the photo viewer
 *   design/    design studio: generator, editor, Canva import, tracing
 *   ui/        main-screen parts: template strip, settings sheet, toast, install button
 */
import './styles/fonts.css';
import './styles/tokens.css';
import './styles/base.css';
import './styles/camera.css';
import './styles/studio.css';
import './styles/editor.css';
import './styles/viewer.css';
import './styles/motion.css';

import { on } from './core/events.js';
import { S } from './state/settings.js';
import { loadCustom } from './state/library.js';
import { startGps, locationStatus, currentLoc } from './services/location.js';
import { fontsReady, needFont } from './stamp/fonts.js';
import { loadLogo } from './stamp/logo.js';
import { stampData, previewData } from './stamp/data.js';
import { drawBackdrop } from './stamp/render.js';
import { renderCanvasTpl } from './stamp/design-render.js';
import { initViewfinder, drawOverlay, tick, startCamera } from './camera/viewfinder.js';
import { initCapture } from './camera/capture.js';
import { initViewer, isViewerOpen, closeViewer, viewerPrev, viewerNext } from './camera/viewer.js';
import { initStrip, scheduleThumbs, drawThumbs } from './ui/strip.js';
import { initSettingsSheet, isSheetOpen, closeSheet, updateTimeBadge } from './ui/settings-sheet.js';
import { initInstall } from './ui/install.js';
import { initShare, openFromHash, isIncomingOpen, closeIncoming } from './ui/share-ui.js';
import { initBackButton } from './ui/back-button.js';
import { initDivisi, isDivPickOpen, closeDivPick } from './ui/divisi-ui.js';
import { initDriveUi } from './ui/drive-ui.js';
import { initDriveUpload, up } from './services/drive-upload.js';
import { $ } from './core/dom.js';
import { el } from './ui/elements.js';
import { initPickImage } from './design/pick-image.js';
import { initCrop, isCropOpen, closeCrop } from './design/crop.js';
import { initStudio, openStudio, closeStudio, isStudioOpen, genRender } from './design/studio.js';
import { initEditor, openEditor, isEditorOpen, requestCloseEditor, redrawEditor } from './design/editor/index.js';
import { ARCHETYPES, FONT_SETS, generateDesign } from './design/generator.js';
import { PALETTES } from './design/palettes.js';
import { registerServiceWorker } from './pwa/register-sw.js';

function updateLocChip() {
  const st = locationStatus();
  el.locChip.dataset.state = st.state;
  el.locText.textContent = st.text;
}

/* ---------- features ---------- */
initStrip();
initViewfinder();
initCapture();
initViewer();
initSettingsSheet();
initInstall();
initShare();
initDivisi();
initDriveUi();
initPickImage();
initCrop();
initStudio();
initEditor();

/* ---------- how they talk to each other ---------- */
on('change', () => { updateLocChip(); updateTimeBadge(); drawOverlay(); scheduleThumbs(); });
on('location', () => { updateLocChip(); drawOverlay(); scheduleThumbs(); });
on('assets', () => { drawOverlay(); scheduleThumbs(); redrawEditor(); if (isStudioOpen()) genRender(); });
on('open:studio', openStudio);
on('open:editor', ({ spec, id, opts }) => openEditor(spec, id, opts));

/* the phone's back button closes the screen on top instead of leaving the app */
initBackButton([
  [el.viewer, closeViewer], [el.sheet, closeSheet], [$('#studio'), closeStudio],
  [$('#editor'), requestCloseEditor], [$('#crop'), closeCrop], [$('#shareIn'), closeIncoming], [$('#divPick'), closeDivPick]
]);

/* Escape closes the top-most layer; arrows browse photos in the viewer */
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') {
    if (isDivPickOpen()) closeDivPick();
    else if (isIncomingOpen()) closeIncoming();
    else if (isCropOpen()) closeCrop();
    else if (isEditorOpen()) requestCloseEditor();
    else if (isViewerOpen()) closeViewer();
    else if (isStudioOpen()) closeStudio();
    else if (isSheetOpen()) closeSheet();
  }
  if (isViewerOpen() && e.key === 'ArrowLeft') viewerPrev();
  if (isViewerOpen() && e.key === 'ArrowRight') viewerNext();
});

/* ---------- start ---------- */
delete S.fieldVals.__studio; delete S.fieldVals.__ed;
loadCustom().then(openFromHash);   // a colleague's link (…/#t=…) waits for the saved designs
updateLocChip();
updateTimeBadge();
loadLogo().then(() => { drawOverlay(); drawThumbs(); });
fontsReady.then(() => { drawOverlay(); drawThumbs(); });
tick();
startGps();
startCamera();
registerServiceWorker();
initDriveUpload();   // photos still waiting from last time go out now

/* hook for automated browser checks only */
if (navigator.webdriver) window.__cwTest = { ARCHETYPES, PALETTES, FONT_SETS, generateDesign, renderCanvasTpl, previewData, drawBackdrop, stampData, currentLoc, needFont, S, up };
