/* "Pasang" button: the browser offers installing only on a hosted copy (not inside Claude). */
import { $ } from '../core/dom.js';
import { toast } from './toast.js';

let installEvt = null;

function showInstall(on) {
  $('#installBtn').hidden = !on;
  $('#top').classList.toggle('can-install', on);
}

export function initInstall() {
  window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); installEvt = e; showInstall(true); });
  window.addEventListener('appinstalled', () => { installEvt = null; showInstall(false); toast('TimeMARS Karyawan sudah terpasang di layar utama'); });
  $('#installBtn').addEventListener('click', async () => {
    if (!installEvt) return;
    const evt = installEvt;
    installEvt = null;
    try { evt.prompt(); await evt.userChoice; } catch (e) { /* prompt dismissed */ }
    showInstall(false);
  });
}
