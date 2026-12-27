/*
 * The viewfinder: live camera when the browser allows it (hosted copy),
 * otherwise a sample scene; the stamp preview is drawn on top every second.
 */
import { S, persist } from '../state/settings.js';
import { IN_CLAUDE } from '../core/platform.js';
import { stampNow } from '../state/clock.js';
import { currentLoc } from '../services/location.js';
import { stampData } from '../stamp/data.js';
import { renderStamp, drawBackdrop } from '../stamp/render.js';
import { drawThumbs } from '../ui/strip.js';
import { el } from '../ui/elements.js';

export const cam = { stream: null, live: false, resume: false };
let frameAR = 3 / 4;

/* size the frame to the photo's aspect inside the free space */
export function fitFrame() {
  const r = el.stage.getBoundingClientRect();
  if (!r.width || !r.height) return;
  let w = r.width, h = w / frameAR;
  if (h > r.height) { h = r.height; w = h * frameAR; }
  w = Math.floor(w); h = Math.floor(h);
  el.frame.style.width = w + 'px';
  el.frame.style.height = h + 'px';
  const dpr = Math.min(window.devicePixelRatio || 1, 3);
  for (const c of [el.backdrop, el.overlay]) { c.width = Math.round(w * dpr); c.height = Math.round(h * dpr); }
  drawBackdrop(el.backdrop.getContext('2d'), el.backdrop.width, el.backdrop.height);
  drawOverlay();
}

export function drawOverlay() {
  const c = el.overlay;
  if (!c.width) return;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, c.width, c.height);
  renderStamp(ctx, c.width, c.height, stampData(stampNow(), currentLoc()), S.tpl);
}

/* redraw on each new second; thumbnails once a minute */
let lastMinute = -1;
export function tick() {
  drawOverlay();
  const now = Date.now();
  const min = Math.floor(now / 60000);
  if (min !== lastMinute) { lastMinute = min; drawThumbs(); }
  setTimeout(tick, 1000 - (now % 1000) + 8);
}

/* ---------- camera ---------- */
function stopCamera() {
  if (cam.stream) cam.stream.getTracks().forEach((t) => t.stop());
  cam.stream = null; cam.live = false;
}
function noCamera() {
  stopCamera();
  el.video.hidden = true; el.noCam.hidden = false; el.flip.hidden = true;
  el.frame.classList.remove('live');
  frameAR = 3 / 4; fitFrame();
}
export async function startCamera() {
  if (IN_CLAUDE || !navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) return noCamera();
  try {
    stopCamera();
    const st = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: { ideal: S.facing }, width: { ideal: 1920 }, height: { ideal: 1440 } } });
    cam.stream = st;
    el.video.srcObject = st;
    await el.video.play().catch(() => {});
    if (!el.video.videoWidth) await new Promise((r) => { el.video.onloadedmetadata = () => r(); setTimeout(r, 3000); });
    if (!el.video.videoWidth) throw new Error('no video');
    cam.live = true;
    el.video.hidden = false; el.noCam.hidden = true; el.flip.hidden = false;
    el.frame.classList.add('live');
    el.video.classList.toggle('mirror', S.facing === 'user');
    frameAR = el.video.videoWidth / el.video.videoHeight; fitFrame();
  } catch (e) { noCamera(); }
}

export function initViewfinder() {
  new ResizeObserver(() => fitFrame()).observe(el.stage);
  el.video.addEventListener('resize', () => {
    if (!cam.live || !el.video.videoWidth) return;
    const ar = el.video.videoWidth / el.video.videoHeight;
    if (Math.abs(ar - frameAR) > 0.01) { frameAR = ar; fitFrame(); }
  });
  /* release the camera while the app is in the background */
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && cam.live) { cam.resume = true; stopCamera(); }
    else if (!document.hidden && cam.resume) { cam.resume = false; startCamera(); }
  });
  el.flip.addEventListener('click', () => { S.facing = S.facing === 'user' ? 'environment' : 'user'; persist(); startCamera(); });
  fitFrame();
}
