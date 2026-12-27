/* What the page can do where it runs: inside Claude, or as a hosted/installed web app. */

/* Inside a Claude artifact viewer: no live camera or GPS, saving goes through Claude. */
export const IN_CLAUDE = !!(window.claude && typeof window.claude.use === 'function');

/* Claude's save-a-file capability (null elsewhere) */
export const downloadsP = IN_CLAUDE ? window.claude.use('downloads').catch(() => null) : Promise.resolve(null);

/* Web Share with files (e.g. straight to WhatsApp) on hosted copies */
export const canShareFiles = (() => {
  if (IN_CLAUDE || !navigator.canShare) return false;
  try { return navigator.canShare({ files: [new File([new Blob(['x'], { type: 'image/jpeg' })], 'x.jpg', { type: 'image/jpeg' })] }); }
  catch (e) { return false; }
})();
