/*
 * What the screen shows about sending to Google Drive: the cloud button in the header,
 * the "Kirim ke Google Drive" part of "Isi stempel", and the admin fields.
 */
import { $ } from '../core/dom.js';
import { on, emit } from '../core/events.js';
import { IN_CLAUDE } from '../core/platform.js';
import { S, persist } from '../state/settings.js';
import { up, driveReady, kick, retryNow, testConnection } from '../services/drive-upload.js';
import { toast } from './toast.js';

function ago(t) {
  const m = Math.round((Date.now() - t) / 60000);
  return m < 1 ? 'baru saja' : m < 60 ? m + ' menit lalu' : Math.round(m / 60) + ' jam lalu';
}

function render() {
  const btn = $('#cloudBtn'), n = $('#cloudCount');
  const state = !driveReady() ? 'off' : up.blocked || (up.error && up.pending) ? 'warn' : up.sending ? 'busy' : up.pending ? 'wait' : 'ok';
  btn.dataset.state = state;
  n.hidden = !up.pending;
  n.textContent = String(up.pending);
  btn.setAttribute('aria-label', 'Kirim ke Google Drive: ' + statusText());

  const note = $('#driveNote');
  if (!note) return;
  note.className = 'note' + (state === 'ok' ? ' ok' : state === 'warn' || state === 'off' ? ' warn' : '');
  note.textContent = statusText();
  if (document.activeElement !== $('#f_driveUrl')) $('#f_driveUrl').value = S.drive.url || '';
  if (document.activeElement !== $('#f_driveKey')) $('#f_driveKey').value = S.drive.key || '';
  if (!driveReady()) $('#driveAdmin').open = true;
}

function statusText() {
  if (IN_CLAUDE) return 'Di dalam Claude foto tidak dikirim ke Drive. Pakai aplikasi TimeMARS Karyawan yang dipasang dari link.';
  if (!driveReady()) return 'Belum tersambung ke Google Drive. Minta link pengaturan dari admin, atau isi Pengaturan admin di bawah.';
  if (up.blocked) return 'Pengiriman berhenti: ' + up.error + ' Periksa kunci di Pengaturan admin.';
  if (up.sending) return `Mengirim ke Drive… (${up.pending} foto menunggu)`;
  if (up.pending) return `${up.pending} foto menunggu dikirim. ${up.error || ''}`.trim();
  if (up.lastAt) return `Semua foto sudah terkirim. Terakhir ${ago(up.lastAt)} ke ${up.lastPath}.`;
  return 'Tersambung. Setiap foto otomatis dikirim ke folder divisi di Google Drive.';
}

function saveFields() {
  S.drive = { url: $('#f_driveUrl').value.trim(), key: $('#f_driveKey').value.trim() };
  persist();
  retryNow();
  render();
}

export function initDriveUi() {
  $('#cloudBtn').addEventListener('click', () => emit('open:settings', { section: 'drive' }));
  $('#driveSend').addEventListener('click', () => { retryNow(); toast(up.pending ? 'Mengirim ulang foto yang menunggu…' : 'Tidak ada foto yang menunggu'); });
  $('#driveTest').addEventListener('click', async () => {
    toast('Menghubungi skrip Google…');
    const r = await testConnection();
    toast(r.ok ? 'Tersambung ✓ ' + r.info : 'Gagal: ' + r.error);
  });
  $('#f_driveUrl').addEventListener('change', saveFields);
  $('#f_driveKey').addEventListener('change', saveFields);
  on('upload', render);
  on('sheet:fill', render);
  on('change', () => { if (driveReady() && up.pending) kick(); });
  render();
}
