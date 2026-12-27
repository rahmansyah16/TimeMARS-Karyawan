/* Registers the offline service worker on hosted builds (not in dev, not inside Claude). */
import { IN_CLAUDE } from '../core/platform.js';

export function registerServiceWorker() {
  if (__ARTIFACT__ || IN_CLAUDE || !import.meta.env.PROD || !('serviceWorker' in navigator)) return;
  if (location.protocol !== 'https:' && location.hostname !== 'localhost') return;
  window.addEventListener('load', () => { navigator.serviceWorker.register('./sw.js').catch(() => {}); });
}
